// Feature: paper-reconciliation, Property 7: canConfirm blocks until all rows are resolved

import * as fc from 'fast-check';
import type { ReviewRow } from '../store/db';
import type { Reading, RowDecision, Status } from '../domain/types';
import { canConfirm, initReview, decide, type ReviewRowState } from './review-model';

// --- Shared arbitraries ---

const arbStatus: fc.Arbitrary<Status> = fc.constantFrom(
  'ready' as const,
  'needs-inspection' as const,
  'unavailable' as const,
);

const arbRev = fc.integer({ min: 1, max: 100 });

/** Two statuses guaranteed to be distinct. */
const arbTwoDistinctStatuses = arbStatus.chain((s1) =>
  fc
    .constantFrom(...(['ready', 'needs-inspection', 'unavailable'] as const).filter((s) => s !== s1))
    .map((s2) => ({ s1, s2 })),
);

/** Two revision numbers guaranteed to be different. */
const arbTwoDifferentRevs = fc
  .tuple(arbRev, arbRev)
  .filter(([a, b]) => a !== b)
  .map(([printedRev, deskRev]) => ({ printedRev, deskRev }));

// --- Row input builders ---

/** A ReviewRow whose reading guarantees classification as `no-observation` (always auto-resolved). */
const arbBlankReviewRow = (n: number): fc.Arbitrary<ReviewRow> =>
  fc
    .record({ printed: arbStatus, printedRev: arbRev, desk: arbStatus, deskRev: arbRev })
    .map(({ printed, printedRev, desk, deskRev }) => ({
      binId: `bin-${n}`,
      label: `Bin ${n}`,
      input: { printed, printedRev, desk, deskRev, reading: { kind: 'blank' as const } },
    }));

/** A ReviewRow whose reading guarantees classification as `agreement` (auto-resolved, no write). */
const arbAgreementReviewRow = (n: number): fc.Arbitrary<ReviewRow> =>
  fc
    .record({ printed: arbStatus, printedRev: arbRev, deskRev: arbRev })
    .chain(({ printed, printedRev, deskRev }) =>
      arbStatus.map((desk) => ({
        binId: `bin-${n}`,
        label: `Bin ${n}`,
        input: {
          printed,
          printedRev,
          desk,
          deskRev,
          reading: { kind: 'mark' as const, status: desk },
        },
      })),
    );

/** A ReviewRow whose reading guarantees classification as `conflict` (unresolved without a decision). */
const arbConflictReviewRow = (n: number): fc.Arbitrary<ReviewRow> =>
  fc
    .tuple(arbTwoDistinctStatuses, arbTwoDifferentRevs, arbStatus)
    .map(([{ s1: desk, s2: markStatus }, { printedRev, deskRev }, printed]) => ({
      binId: `bin-${n}`,
      label: `Bin ${n}`,
      input: { printed, printedRev, desk, deskRev, reading: { kind: 'mark' as const, status: markStatus } },
    }));

/** A ReviewRow whose reading guarantees classification as `needs-reading` (unresolved without a correction). */
const arbNeedsReadingReviewRow = (n: number): fc.Arbitrary<ReviewRow> =>
  fc
    .record({ printed: arbStatus, printedRev: arbRev, desk: arbStatus, deskRev: arbRev })
    .chain(({ printed, printedRev, desk, deskRev }) =>
      fc
        .oneof(
          arbStatus.chain((_s) => fc.array(fc.constantFrom('ready' as const, 'needs-inspection' as const, 'unavailable' as const), { minLength: 1, maxLength: 3 }).map((statuses) => ({ kind: 'double' as const, statuses }))),
          fc.constant({ kind: 'uncertain' as const }),
        )
        .map((reading) => ({
          binId: `bin-${n}`,
          label: `Bin ${n}`,
          input: { printed, printedRev, desk, deskRev, reading },
        })),
    );

// --- Reading generators (match the row's input.reading) ---

/** Blank reading (matches a blank ReviewRow's reading). */
const arbBlankReading: fc.Arbitrary<Reading> = fc.constant({ kind: 'blank' });

/** Mark reading where the status equals the desk status (matches an agreement ReviewRow). */
const arbAgreementReading = (desk: Status): fc.Arbitrary<Reading> =>
  fc.constant({ kind: 'mark' as const, status: desk });

/** Mark reading where the status differs from desk (conflict row reading). */
const arbConflictReading = (markStatus: Status): fc.Arbitrary<Reading> =>
  fc.constant({ kind: 'mark' as const, status: markStatus });

/** Ambiguous reading for a needs-reading row. */
const arbAmbiguousReading: fc.Arbitrary<Reading> = fc.oneof(
  arbStatus.chain((_s) => fc.array(fc.constantFrom('ready' as const, 'needs-inspection' as const, 'unavailable' as const), { minLength: 1, maxLength: 3 }).map((statuses) => ({ kind: 'double' as const, statuses }))),
  fc.constant({ kind: 'uncertain' as const }),
);

// ---------------------------------------------------------------------------
// Helpers to build ReviewState directly via initReview + optional decide()
// ---------------------------------------------------------------------------

/**
 * Builds a state from an arbitrary list of rows, all resolved (blank or agreement).
 * Returns the state plus a parallel array of readings.
 */
const arbAllResolvedState = fc
  .integer({ min: 1, max: 6 })
  .chain((n) => {
    const rowArbs = Array.from({ length: n }, (_, i) =>
      fc.oneof(arbBlankReviewRow(i + 1), arbAgreementReviewRow(i + 1)),
    );
    return fc.tuple(...(rowArbs as [fc.Arbitrary<ReviewRow>, ...fc.Arbitrary<ReviewRow>[]]));
  })
  .map((rows) => {
    const readings: Reading[] = rows.map((r) => r.input.reading);
    return { rows, readings };
  });

/**
 * Builds a state where at least one row is a conflict (unresolved) and the rest are
 * resolved (blank or agreement). Returns the state along with the index of the conflict row.
 */
const arbStateWithUnresolvedConflict = fc
  .integer({ min: 1, max: 5 })
  .chain((resolvedCount) => {
    const conflictIndex = resolvedCount; // last slot is the conflict row
    const resolvedArbs = Array.from({ length: resolvedCount }, (_, i) =>
      fc.oneof(arbBlankReviewRow(i + 1), arbAgreementReviewRow(i + 1)),
    );
    const conflictArb = arbConflictReviewRow(resolvedCount + 1);

    if (resolvedArbs.length === 0) {
      return fc.tuple(conflictArb).map((rows) => ({
        rows: [...rows] as ReviewRow[],
        conflictBinId: rows[0].binId,
      }));
    }

    return fc
      .tuple(
        ...(resolvedArbs as [fc.Arbitrary<ReviewRow>, ...fc.Arbitrary<ReviewRow>[]]),
        conflictArb,
      )
      .map((rows) => ({
        rows: rows as ReviewRow[],
        conflictBinId: rows[conflictIndex].binId,
      }));
  })
  .map(({ rows, conflictBinId }) => {
    const readings: Reading[] = rows.map((r) => r.input.reading);
    return { rows, readings, conflictBinId };
  });

/**
 * Builds a state where at least one row needs reading (unresolved) and the rest are resolved.
 */
const arbStateWithUnresolvedNeedsReading = fc
  .integer({ min: 1, max: 5 })
  .chain((resolvedCount) => {
    const ambigIndex = resolvedCount;
    const resolvedArbs = Array.from({ length: resolvedCount }, (_, i) =>
      fc.oneof(arbBlankReviewRow(i + 1), arbAgreementReviewRow(i + 1)),
    );
    const ambigArb = arbNeedsReadingReviewRow(resolvedCount + 1);

    if (resolvedArbs.length === 0) {
      return fc.tuple(ambigArb).map((rows) => ({
        rows: [...rows] as ReviewRow[],
        ambigBinId: rows[0].binId,
      }));
    }

    return fc
      .tuple(
        ...(resolvedArbs as [fc.Arbitrary<ReviewRow>, ...fc.Arbitrary<ReviewRow>[]]),
        ambigArb,
      )
      .map((rows) => ({
        rows: rows as ReviewRow[],
        ambigBinId: rows[ambigIndex].binId,
      }));
  })
  .map(({ rows, ambigBinId }) => {
    const readings: Reading[] = rows.map((r) => r.input.reading);
    return { rows, readings, ambigBinId };
  });

/**
 * Validates: Requirements 4.6, 5.5
 */
describe('Property 7: canConfirm blocks until all rows are resolved', () => {
  it('canConfirm returns true when all rows are blank (no-observation — auto-resolved)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }).chain((n) =>
          fc.tuple(
            ...(Array.from({ length: n }, (_, i) =>
              arbBlankReviewRow(i + 1),
            ) as [fc.Arbitrary<ReviewRow>, ...fc.Arbitrary<ReviewRow>[]]),
          ).map((rows) => ({ rows: rows as ReviewRow[], readings: rows.map(() => ({ kind: 'blank' as const })) })),
        ),
        ({ rows, readings }) => {
          const state = initReview('S1', rows, readings);
          expect(canConfirm(state)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns true when all rows are agreement (auto-resolved)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }).chain((n) =>
          fc.tuple(
            ...(Array.from({ length: n }, (_, i) =>
              arbAgreementReviewRow(i + 1),
            ) as [fc.Arbitrary<ReviewRow>, ...fc.Arbitrary<ReviewRow>[]]),
          ).map((rows) => ({
            rows: rows as ReviewRow[],
            readings: rows.map((r) => r.input.reading),
          })),
        ),
        ({ rows, readings }) => {
          const state = initReview('S1', rows, readings);
          expect(canConfirm(state)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns false when at least one row is an unresolved conflict', () => {
    fc.assert(
      fc.property(arbStateWithUnresolvedConflict, ({ rows, readings, conflictBinId }) => {
        const state = initReview('S1', rows, readings);
        expect(canConfirm(state)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns true after the conflict row receives an explicit decision', () => {
    const arbDecisionForConflict: fc.Arbitrary<RowDecision> = fc.constantFrom(
      { choice: 'accept-paper' as const },
      { choice: 'keep-desk' as const },
      { choice: 'defer' as const },
    );

    fc.assert(
      fc.property(
        arbStateWithUnresolvedConflict,
        arbDecisionForConflict,
        ({ rows, readings, conflictBinId }, decision) => {
          let state = initReview('S1', rows, readings);
          // Before decision: should be blocked
          expect(canConfirm(state)).toBe(false);
          // After decision on the conflict row
          state = decide(state, conflictBinId, decision);
          expect(canConfirm(state)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns false when at least one row is an unresolved needs-reading', () => {
    fc.assert(
      fc.property(arbStateWithUnresolvedNeedsReading, ({ rows, readings }) => {
        const state = initReview('S1', rows, readings);
        expect(canConfirm(state)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns true after a needs-reading row receives a valid correction', () => {
    // Correct the ambiguous row to blank (always resolves as no-observation)
    fc.assert(
      fc.property(arbStateWithUnresolvedNeedsReading, ({ rows, readings, ambigBinId }) => {
        let state = initReview('S1', rows, readings);
        expect(canConfirm(state)).toBe(false);
        state = decide(state, ambigBinId, { reading: { kind: 'blank' } });
        expect(canConfirm(state)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('canConfirm returns false if any single row among many resolved rows is unresolved', () => {
    // Mix: several auto-resolved rows + one unresolved conflict
    fc.assert(
      fc.property(arbStateWithUnresolvedConflict, ({ rows, readings, conflictBinId }) => {
        const state = initReview('S1', rows, readings);
        // The state has at least one resolved row and exactly one unresolved conflict
        expect(canConfirm(state)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 12: refreshAfterStale preserves observed readings and non-stale decisions

import { refreshAfterStale } from './review-model';

// --- Arbitraries for Property 12 ---

/** Any reading (all four kinds). */
const arbAnyReading: fc.Arbitrary<Reading> = fc.oneof(
  fc.constant({ kind: 'blank' as const }),
  arbStatus.map((status) => ({ kind: 'mark' as const, status })),
  arbStatus.chain((_s) => fc.array(fc.constantFrom('ready' as const, 'needs-inspection' as const, 'unavailable' as const), { minLength: 1, maxLength: 3 }).map((statuses) => ({ kind: 'double' as const, statuses }))),
  fc.constant({ kind: 'uncertain' as const }),
);

/** Any valid RowDecision — may have a reading correction and/or a choice. */
const arbRowDecision: fc.Arbitrary<import('../domain/types').RowDecision> = fc.record({
  reading: fc.option(
    fc.oneof(
      fc.constant({ kind: 'blank' as const }),
      arbStatus.map((status) => ({ kind: 'mark' as const, status })),
    ),
    { nil: undefined },
  ),
  choice: fc.option(
    fc.constantFrom('accept-paper' as const, 'keep-desk' as const, 'defer' as const),
    { nil: undefined },
  ),
});

/** A ReviewRowState with a fully arbitrary reading, decision, and optional staleNotice. */
const arbReviewRowState = (n: number): fc.Arbitrary<ReviewRowState> =>
  fc
    .record({
      printed: arbStatus,
      printedRev: arbRev,
      desk: arbStatus,
      deskRev: arbRev,
    })
    .chain(({ printed, printedRev, desk, deskRev }) =>
      fc.tuple(arbAnyReading, arbRowDecision, fc.option(fc.string(), { nil: undefined })).map(
        ([observed, decision, staleNotice]) => ({
          binId: `bin-${n}`,
          label: `Bin ${n}`,
          input: { printed, printedRev, desk, deskRev, reading: observed },
          observed,
          decision,
          ...(staleNotice !== undefined ? { staleNotice } : {}),
        }),
      ),
    );

/** A ReviewRow (fresh data from the store) with the same binId as a ReviewRowState. */
const arbFreshReviewRow = (binId: string): fc.Arbitrary<ReviewRow> =>
  fc
    .record({
      printed: arbStatus,
      printedRev: arbRev,
      desk: arbStatus,
      deskRev: arbRev,
    })
    .chain(({ printed, printedRev, desk, deskRev }) =>
      arbAnyReading.map((reading) => ({
        binId,
        label: `${binId} label`,
        input: { printed, printedRev, desk, deskRev, reading },
      })),
    );

/**
 * Builds an arbitrary ReviewState (1–6 rows), a fresh ReviewRow[] that covers every row's binId,
 * and a subset of those binIds marked as stale.
 */
const arbRefreshScenario = fc
  .integer({ min: 1, max: 6 })
  .chain((n) => {
    const rowArbs = Array.from({ length: n }, (_, i) =>
      arbReviewRowState(i + 1),
    ) as [fc.Arbitrary<ReviewRowState>, ...fc.Arbitrary<ReviewRowState>[]];
    return fc.tuple(...rowArbs);
  })
  .chain((rows) => {
    const binIds = rows.map((r) => r.binId);
    // fresh data for every bin in the state
    const freshArbs = binIds.map((id) => arbFreshReviewRow(id)) as [
      fc.Arbitrary<ReviewRow>,
      ...fc.Arbitrary<ReviewRow>[],
    ];
    // arbitrary subset of binIds to mark as stale (at least one to make the test interesting)
    const staleSubsetArb = fc
      .subarray(binIds, { minLength: 0, maxLength: binIds.length })
      .map((s) => s as string[]);
    return fc.tuple(fc.tuple(...freshArbs), staleSubsetArb).map(([freshRows, staleIds]) => ({
      rows: rows as ReviewRowState[],
      freshRows: freshRows as ReviewRow[],
      staleIds,
    }));
  })
  .map(({ rows, freshRows, staleIds }) => ({
    state: { sheetId: 'S1', rows },
    freshRows,
    staleIds,
  }));

/**
 * Validates: Requirements 6.4
 */
describe('Property 12: refreshAfterStale preserves observed readings and non-stale decisions', () => {
  it('stale rows have updated desk data, cleared decisions, staleNotice set, and preserved observed reading', () => {
    fc.assert(
      fc.property(
        // ensure at least one stale row
        arbRefreshScenario.filter(({ staleIds }) => staleIds.length > 0),
        ({ state, freshRows, staleIds }) => {
          const result = refreshAfterStale(state, freshRows, staleIds);

          for (const staleId of staleIds) {
            const original = state.rows.find((r) => r.binId === staleId)!;
            const updated = result.rows.find((r) => r.binId === staleId)!;
            const fresh = freshRows.find((f) => f.binId === staleId)!;

            // observed reading is preserved from the original row
            expect(updated.observed).toEqual(original.observed);

            // the input reading is the original observed reading (not the fresh one)
            expect(updated.input.reading).toEqual(original.observed);

            // desk-related fields come from the fresh row
            expect(updated.input.desk).toBe(fresh.input.desk);
            expect(updated.input.deskRev).toBe(fresh.input.deskRev);
            expect(updated.input.printed).toBe(fresh.input.printed);
            expect(updated.input.printedRev).toBe(fresh.input.printedRev);

            // decision is cleared
            expect(updated.decision).toEqual({});

            // staleNotice is set (truthy)
            expect(updated.staleNotice).toBeTruthy();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('non-stale rows are identical (reference-equal) to their originals', () => {
    fc.assert(
      fc.property(
        arbRefreshScenario,
        ({ state, freshRows, staleIds }) => {
          const result = refreshAfterStale(state, freshRows, staleIds);

          for (const row of state.rows) {
            if (staleIds.includes(row.binId)) continue;
            const resultRow = result.rows.find((r) => r.binId === row.binId);
            // refreshAfterStale returns the same object reference for non-stale rows
            expect(resultRow).toBe(row);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('stale rows with no matching fresh entry are left unchanged', () => {
    fc.assert(
      fc.property(
        // Build a scenario then remove all fresh rows so no stale row has a fresh counterpart
        arbRefreshScenario.filter(({ staleIds }) => staleIds.length > 0),
        ({ state, staleIds }) => {
          const result = refreshAfterStale(state, [], staleIds);

          for (const staleId of staleIds) {
            const original = state.rows.find((r) => r.binId === staleId)!;
            const updated = result.rows.find((r) => r.binId === staleId)!;
            // no fresh entry — row must be the same reference
            expect(updated).toBe(original);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('result always has the same number of rows as the original state', () => {
    fc.assert(
      fc.property(arbRefreshScenario, ({ state, freshRows, staleIds }) => {
        const result = refreshAfterStale(state, freshRows, staleIds);
        expect(result.rows.length).toBe(state.rows.length);
      }),
      { numRuns: 100 },
    );
  });

  it('sheetId is preserved after refresh', () => {
    fc.assert(
      fc.property(arbRefreshScenario, ({ state, freshRows, staleIds }) => {
        const result = refreshAfterStale(state, freshRows, staleIds);
        expect(result.sheetId).toBe(state.sheetId);
      }),
      { numRuns: 100 },
    );
  });
});
