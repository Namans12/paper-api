import 'fake-indexeddb/auto';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { openStore, type ConfirmRequest, type ConfirmResult } from './db';
import { STATUSES, type Bin, type Receipt, type Reading, type RowDecision, type Status } from '../domain/types';

const status = fc.constantFrom<Status>(...STATUSES);
const reading: fc.Arbitrary<Reading> = fc.oneof(
  fc.constant<Reading>({ kind: 'blank' }),
  status.map((s): Reading => ({ kind: 'mark', status: s })),
  fc.array(status, { minLength: 2, maxLength: 3 }).map((statuses): Reading => ({ kind: 'double', statuses })),
  fc.constant<Reading>({ kind: 'uncertain' }),
);
const decision: fc.Arbitrary<RowDecision> = fc.record(
  {
    choice: fc.constantFrom('accept-paper' as const, 'keep-desk' as const, 'defer' as const),
    reading: fc.oneof(
      fc.constant<Reading>({ kind: 'blank' }),
      status.map((s): Reading => ({ kind: 'mark', status: s })),
    ),
  },
  { requiredKeys: [] },
);

type Cmd =
  | { t: 'deskEdit'; bin: number; status: Status }
  | { t: 'prepare'; readings: Reading[] }
  | { t: 'confirm'; decisions: RowDecision[] }
  | { t: 'concurrentConfirm'; decisions: RowDecision[] }
  | { t: 'rescan' };

const cmd: fc.Arbitrary<Cmd> = fc.oneof(
  fc.record({ t: fc.constant('deskEdit' as const), bin: fc.integer({ min: 0, max: 5 }), status }),
  fc.record({ t: fc.constant('prepare' as const), readings: fc.array(reading, { minLength: 6, maxLength: 6 }) }),
  fc.record({ t: fc.constant('confirm' as const), decisions: fc.array(decision, { minLength: 6, maxLength: 6 }) }),
  fc.record({ t: fc.constant('concurrentConfirm' as const), decisions: fc.array(decision, { minLength: 6, maxLength: 6 }) }),
  fc.record({ t: fc.constant('rescan' as const) }),
);

const byId = (bins: Bin[]) => Object.fromEntries(bins.map((b) => [b.id, b]));

describe('store invariants under command sequences', () => {
  it('keeps one receipt, applies only applied rows, never overwrites newer desk edits', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(cmd, { minLength: 1, maxLength: 14 }), async (cmds) => {
        const store = await openStore(crypto.randomUUID());
        try {
          const sheet = await store.issueSheet();
          const ids = sheet.rows.map((r) => r.binId);
          let prepared: { readings: Reading[]; revs: number[] } | undefined;
          let committed = false;
          // Expected rev per bin: 1 + desk edits + applied writes.
          const expectedRev: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 1]));

          const buildReq = (decisions: RowDecision[]): ConfirmRequest => ({
            sheetId: sheet.id,
            rows: ids.map((binId, i) => ({
              binId, deskRevSeen: prepared!.revs[i], observed: prepared!.readings[i], decision: decisions[i],
            })),
          });

          const check = async (before: Record<string, Bin>, results: ConfirmResult[], revsAtConfirm?: number[]) => {
            const after = byId(await store.listBins());
            const receipt = await store.getReceipt(sheet.id);
            const receipts = (await store.listSheets()).filter((s) => s.receipt).length;
            expect(receipts).toBeLessThanOrEqual(1); // (a)
            const committedResults = results.filter((r) => r.kind === 'committed');
            expect(committedResults.length).toBeLessThanOrEqual(1);
            if (committedResults.length === 1 && receipt) {
              committed = true;
              for (const row of receipt.rows) {
                const applied = row.outcome === 'applied';
                // (b) + (d)
                if (applied) {
                  expect(after[row.binId].rev).toBe(before[row.binId].rev + 1);
                  expect(after[row.binId].status).toBe(row.finalStatus);
                  expectedRev[row.binId] += 1;
                } else {
                  expect(after[row.binId].rev).toBe(before[row.binId].rev);
                  expect(after[row.binId].status).toBe(before[row.binId].status);
                }
              }
              expect(receipt.appliedCount).toBe(receipt.rows.filter((r) => r.outcome === 'applied').length);
              // (c) a commit is only possible when no sheet bin moved since prepare.
              expect(revsAtConfirm).toEqual(prepared!.revs);
            } else {
              for (const id of ids) expect(after[id]).toEqual(before[id]); // rejected / already: no writes
            }
            for (const id of ids) expect(after[id].rev).toBe(expectedRev[id]);
          };

          for (const c of cmds) {
            const before = byId(await store.listBins());
            if (c.t === 'deskEdit') {
              await store.setBinStatus(ids[c.bin], c.status);
              expectedRev[ids[c.bin]] += 1;
            } else if (c.t === 'prepare') {
              const p = await store.prepareReview(sheet.id, c.readings);
              if (p.kind === 'review') {
                prepared = { readings: c.readings, revs: p.rows.map((r) => r.input.deskRev) };
                expect(p.rows.map((r) => r.input.deskRev)).toEqual(ids.map((id) => before[id].rev));
              } else expect(p.kind).toBe(committed ? 'receipt' : 'unknown-sheet');
              expect(byId(await store.listBins())).toEqual(before);
            } else if (c.t === 'rescan') {
              const p = await store.prepareReview(sheet.id, prepared?.readings ?? ids.map((): Reading => ({ kind: 'blank' })));
              expect(p.kind).toBe(committed ? 'receipt' : 'review');
              expect(byId(await store.listBins())).toEqual(before);
            } else if (prepared) {
              const revsAtConfirm = ids.map((id) => before[id].rev);
              const req = buildReq(c.decisions);
              const results =
                c.t === 'confirm' ? [await store.confirm(req)] : await Promise.all([store.confirm(req), store.confirm(req)]);
              if (!committed && !results.some((r) => r.kind === 'committed')) {
                // (c) stale prepare must be rejected as stale (or unresolved), never committed
                if (revsAtConfirm.some((r, i) => r !== prepared!.revs[i])) {
                  expect(results.every((r) => r.kind === 'stale')).toBe(true);
                }
              }
              await check(before, results, revsAtConfirm);
            }
          }
        } finally {
          store.close();
        }
      }),
      { numRuns: 60 },
    );
  });
});

// Feature: paper-reconciliation, Property 8: Stale desk edit always aborts confirmation
describe('Property 8: Stale desk edit always aborts confirmation', () => {
  it('returns stale for every bin whose revision changed, writes nothing, creates no receipt', async () => {
    // Arbitrary: which bins (by index 0–5) get a desk edit after prepare, and what status to set
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1, maxLength: 6 }).map((arr) => [...new Set(arr)]),
        status,
        async (staleBinIndices, newStatus) => {
          const store = await openStore(crypto.randomUUID());
          try {
            const sheet = await store.issueSheet();
            const ids = sheet.rows.map((r) => r.binId);

            // Prepare review with all-blank readings (simplest valid set)
            const readings: Reading[] = ids.map(() => ({ kind: 'blank' }));
            const prep = await store.prepareReview(sheet.id, readings);
            if (prep.kind !== 'review') return; // should always be 'review' on a fresh store

            // Snapshot revisions at prepare time
            const revsAtPrepare = prep.rows.map((r) => r.input.deskRev);

            // Apply a desk edit to each of the chosen stale bins
            const staleBinIds = staleBinIndices.map((i) => ids[i]);
            for (const binId of staleBinIds) {
              await store.setBinStatus(binId, newStatus);
            }

            // Snapshot bin state before confirm (to check no writes occurred)
            const binsBeforeConfirm = Object.fromEntries(
              (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
            );

            // Build confirm request using the stale revisions captured at prepare time
            const req: ConfirmRequest = {
              sheetId: sheet.id,
              rows: ids.map((binId, i) => ({
                binId,
                deskRevSeen: revsAtPrepare[i],
                observed: readings[i],
                decision: {},
              })),
            };

            const result = await store.confirm(req);

            // 6.1: must return stale naming every bin whose revision changed
            expect(result.kind).toBe('stale');
            if (result.kind === 'stale') {
              for (const binId of staleBinIds) {
                expect(result.binIds).toContain(binId);
              }
              // Every ID in the result must actually be stale
              const binsAfter = Object.fromEntries(
                (await store.listBins()).map((b) => [b.id, b.rev]),
              );
              for (const binId of result.binIds) {
                const revAtPrepare = revsAtPrepare[ids.indexOf(binId)];
                expect(binsAfter[binId]).not.toBe(revAtPrepare);
              }
            }

            // 6.2: no bin writes — every bin's rev and status unchanged from before confirm
            const binsAfterConfirm = Object.fromEntries(
              (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
            );
            expect(binsAfterConfirm).toEqual(binsBeforeConfirm);

            // 6.2: no receipt created
            const receipt = await store.getReceipt(sheet.id);
            expect(receipt).toBeUndefined();
          } finally {
            store.close();
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

// Feature: paper-reconciliation, Property 9: One receipt per sheet — idempotent confirmation
describe('Property 9: One receipt per sheet — idempotent confirmation', () => {
  // Helper: build a fully-resolved confirm request from a prepared review.
  // Generates a mix of blank rows (no-observation) and clean-edit rows (mark differing from desk,
  // resolved with accept-paper) so that at least some bins are written and the
  // "no bin written twice" assertion is exercised meaningfully.
  async function buildRequestWithCleanEdits(
    store: Awaited<ReturnType<typeof openStore>>,
    // per-row: true = clean-edit mark + accept-paper, false = blank
    rowIsCleanEdit: boolean[],
  ): Promise<ConfirmRequest | null> {
    const sheet = await store.issueSheet();
    const ids = sheet.rows.map((r) => r.binId);
    const prep = await store.prepareReview(sheet.id, ids.map(() => ({ kind: 'blank' })));
    if (prep.kind !== 'review') return null;
    // For each row, pick a mark status that differs from the current desk status to force a clean edit.
    const STATUSES_LIST = ['ready', 'needs-inspection', 'unavailable'] as const;
    const readings: Reading[] = prep.rows.map((row, i) => {
      if (!rowIsCleanEdit[i]) return { kind: 'blank' } as Reading;
      const deskStatus = row.input.desk;
      const markStatus = STATUSES_LIST.find((s) => s !== deskStatus) ?? 'needs-inspection';
      return { kind: 'mark', status: markStatus } as Reading;
    });
    // Re-prepare with the actual readings we intend to use
    const prep2 = await store.prepareReview(sheet.id, readings);
    if (prep2.kind !== 'review') return null;
    return {
      sheetId: sheet.id,
      rows: ids.map((binId, i) => ({
        binId,
        deskRevSeen: prep2.rows[i].input.deskRev,
        observed: readings[i],
        decision: rowIsCleanEdit[i] ? { choice: 'accept-paper' as const } : {},
      })),
    };
  }

  it('sequential: second confirm always returns already with the same receipt', async () => {
    // Requirement 7.1: a second call finds the existing receipt and returns it without further writes.
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const store = await openStore(crypto.randomUUID());
        try {
          // At least one clean-edit row so something is written, making "no double-write" meaningful.
          const req = await buildRequestWithCleanEdits(store, [true, false, true, false, true, false]);
          if (!req) throw new Error('prepare unexpectedly failed');

          const binsBeforeFirst = Object.fromEntries(
            (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
          );

          // First confirm — must commit
          const first = await store.confirm(req);
          expect(first.kind).toBe('committed');
          if (first.kind !== 'committed') return;

          const binsAfterFirst = Object.fromEntries(
            (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
          );

          // 7.1: Second sequential confirm — must return already with the same receipt
          const second = await store.confirm(req);
          expect(second.kind).toBe('already');
          if (second.kind === 'already') {
            expect(second.receipt).toEqual(first.receipt);
          }

          // 7.1: No bin write on the second call — bins unchanged from after the first commit
          const binsAfterSecond = Object.fromEntries(
            (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
          );
          expect(binsAfterSecond).toEqual(binsAfterFirst);

          // Sanity: only one receipt stored
          const sheets = await store.listSheets();
          const receiptCount = sheets.filter((s) => s.receipt).length;
          expect(receiptCount).toBe(1);

          void binsBeforeFirst; // referenced for clarity in future debugging
        } finally {
          store.close();
        }
      }),
      { numRuns: 50 },
    );
  });

  it('concurrent: exactly one committed result, the other returns already with the same receipt', async () => {
    // Requirement 7.2: concurrent confirmations — exactly one wins, the other returns the committed receipt.
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const store = await openStore(crypto.randomUUID());
        try {
          const req = await buildRequestWithCleanEdits(store, [true, true, false, true, false, true]);
          if (!req) throw new Error('prepare unexpectedly failed');

          const binsBeforeConcurrent = Object.fromEntries(
            (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
          );

          // 7.2: Fire two confirmations concurrently
          const [r1, r2] = await Promise.all([store.confirm(req), store.confirm(req)]);
          const results: ConfirmResult[] = [r1, r2];

          const committed = results.filter((r) => r.kind === 'committed');
          const already = results.filter((r) => r.kind === 'already');

          // Exactly one committed result
          expect(committed.length).toBe(1);
          // The other must be 'already'
          expect(already.length).toBe(1);

          // 7.2: Both return the same receipt value
          const committedReceipt = (committed[0] as { kind: 'committed'; receipt: Receipt }).receipt;
          const alreadyReceipt = (already[0] as { kind: 'already'; receipt: Receipt }).receipt;
          expect(alreadyReceipt).toEqual(committedReceipt);

          // 7.4: Exactly one receipt stored
          const sheets = await store.listSheets();
          const receiptCount = sheets.filter((s) => s.receipt).length;
          expect(receiptCount).toBe(1);

          // 7.2: No bin written twice — each applied bin should have rev incremented by exactly
          // one (not two), because only one of the two concurrent calls should have written.
          const binsAfter = Object.fromEntries(
            (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
          );
          for (const row of committedReceipt.rows) {
            const before = binsBeforeConcurrent[row.binId];
            const after = binsAfter[row.binId];
            if (row.outcome === 'applied') {
              // Written exactly once: rev incremented by 1, not 2
              expect(after.rev).toBe(before.rev + 1);
              expect(after.status).toBe(row.finalStatus);
            } else {
              // Not written at all
              expect(after).toEqual(before);
            }
          }
        } finally {
          store.close();
        }
      }),
      { numRuns: 50 },
    );
  });

  it('idempotent across many sequential repeats: only ever one committed result', async () => {
    // Requirement 7.1, 7.3: N sequential confirm calls produce exactly one committed and N-1 already results.
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }),
        async (repeatCount) => {
          const store = await openStore(crypto.randomUUID());
          try {
            const req = await buildRequestWithCleanEdits(store, [true, false, true, false, false, true]);
            if (!req) throw new Error('prepare unexpectedly failed');

            const results: ConfirmResult[] = [];
            for (let i = 0; i < repeatCount; i++) {
              results.push(await store.confirm(req));
            }

            const committed = results.filter((r) => r.kind === 'committed');
            const already = results.filter((r) => r.kind === 'already');

            expect(committed.length).toBe(1);
            expect(already.length).toBe(repeatCount - 1);

            // Every already result carries the same receipt as the committed one
            const ref = (committed[0] as { kind: 'committed'; receipt: Receipt }).receipt;
            for (const a of already) {
              if (a.kind === 'already') expect(a.receipt).toEqual(ref);
            }

            // 7.4: Unique-constraint enforcement — only one stored receipt
            const sheets = await store.listSheets();
            expect(sheets.filter((s) => s.receipt).length).toBe(1);
          } finally {
            store.close();
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

// Feature: paper-reconciliation, Property 11: Receipt records every sheet row regardless of outcome
describe('Property 11: Receipt records every sheet row regardless of outcome', () => {
  it('receipt has one ReceiptRow per sheet row in order, all fields present, appliedCount correct', async () => {
    // We need a mix of outcomes. Use decisions that produce a variety:
    // blank → no-observation, mark matching desk → agreement, mark differing + clean → applied,
    // mark differing + keep-desk → kept-desk, defer → deferred.
    // We build a small set of arbitrary decisions and readings per row.
    const decisionForRow: fc.Arbitrary<{ reading: Reading; decision: RowDecision }> = fc.oneof(
      // blank reading, no decision → no-observation
      fc.constant({ reading: { kind: 'blank' } as Reading, decision: {} }),
      // defer → deferred
      fc.record({
        reading: fc.oneof(
          fc.constant<Reading>({ kind: 'blank' }),
          status.map((s): Reading => ({ kind: 'mark', status: s })),
        ),
        decision: fc.constant<RowDecision>({ choice: 'defer' }),
      }),
      // mark + keep-desk → kept-desk (we use keep-desk to avoid needing to know desk value)
      fc.record({
        reading: status.map((s): Reading => ({ kind: 'mark', status: s })),
        decision: fc.constant<RowDecision>({ choice: 'keep-desk' }),
      }),
      // mark + accept-paper (may produce applied or agreement depending on desk)
      fc.record({
        reading: status.map((s): Reading => ({ kind: 'mark', status: s })),
        decision: fc.constant<RowDecision>({ choice: 'accept-paper' }),
      }),
    );

    await fc.assert(
      fc.asyncProperty(
        fc.array(decisionForRow, { minLength: 6, maxLength: 6 }),
        async (rowInputs) => {
          const store = await openStore(crypto.randomUUID());
          try {
            const sheet = await store.issueSheet();
            const ids = sheet.rows.map((r) => r.binId);

            // Prepare review
            const readings: Reading[] = rowInputs.map((r) => r.reading);
            const prep = await store.prepareReview(sheet.id, readings);
            if (prep.kind !== 'review') return; // unexpected; skip

            const revsAtPrepare = prep.rows.map((r) => r.input.deskRev);

            // Build confirm request
            const req: ConfirmRequest = {
              sheetId: sheet.id,
              rows: ids.map((binId, i) => ({
                binId,
                deskRevSeen: revsAtPrepare[i],
                observed: readings[i],
                decision: rowInputs[i].decision,
              })),
            };

            const result = await store.confirm(req);
            expect(result.kind, `Property 11: expected committed but got ${result.kind}`).toBe('committed');
            if (result.kind !== 'committed') return; // narrow type for TS

            const receipt = result.receipt;

            // 9.5a: exactly one ReceiptRow per sheet binId, in the same order
            expect(receipt.rows).toHaveLength(ids.length);
            for (let i = 0; i < ids.length; i++) {
              expect(receipt.rows[i].binId).toBe(ids[i]);
            }

            // 9.5b: required fields present on every row
            for (const row of receipt.rows) {
              expect(row).toHaveProperty('deskAtReview');
              expect(row).toHaveProperty('deskRevAtReview');
              expect(row).toHaveProperty('observed');
              expect(row).toHaveProperty('outcome');
              expect(row).toHaveProperty('finalStatus');
            }

            // 9.5c: appliedCount equals the number of rows with outcome 'applied'
            const expectedApplied = receipt.rows.filter((r) => r.outcome === 'applied').length;
            expect(receipt.appliedCount).toBe(expectedApplied);
          } finally {
            store.close();
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

// Feature: paper-reconciliation, Property 10: Applied rows increment bin revision by exactly one; non-applied rows leave bin unchanged
describe('Property 10: Applied rows increment bin revision by exactly one; non-applied rows leave bin unchanged', () => {
  it('after a committed confirmation, applied rows have rev+1 and correct status; all others are unchanged', async () => {
    // Arbitrary: a decision for each of the 6 bins that can produce a committed confirmation.
    // To guarantee a committed result we need every row to be resolvable.
    // We generate decisions with concrete choices (never leaving a conflict unresolved).
    const resolveableDecision: fc.Arbitrary<RowDecision> = fc.oneof(
      // blank reading + no choice → no-observation (always resolved)
      fc.constant<RowDecision>({}),
      // explicitly defer (always resolved regardless of class)
      fc.constant<RowDecision>({ choice: 'defer' }),
      // keep-desk (resolved for clean-edit and conflict)
      fc.constant<RowDecision>({ choice: 'keep-desk' }),
      // accept-paper with a mark correction so needs-reading rows resolve too
      status.map((s): RowDecision => ({ choice: 'accept-paper', reading: { kind: 'mark', status: s } })),
    );

    await fc.assert(
      fc.asyncProperty(
        fc.array(resolveableDecision, { minLength: 6, maxLength: 6 }),
        // Optionally apply some desk edits after issue but before review, to exercise conflict rows.
        fc.array(fc.record({ bin: fc.integer({ min: 0, max: 5 }), status }), { minLength: 0, maxLength: 4 }),
        async (decisions, deskEdits) => {
          const store = await openStore(crypto.randomUUID());
          try {
            const sheet = await store.issueSheet();
            const ids = sheet.rows.map((r) => r.binId);

            // Apply optional desk edits before prepare (creates potential conflicts)
            for (const edit of deskEdits) {
              await store.setBinStatus(ids[edit.bin], edit.status);
            }

            // Prepare review with all-blank readings so every row starts as no-observation.
            // We rely on the decision's correction reading (if any) to change the classification.
            const readings: Reading[] = ids.map(() => ({ kind: 'blank' }));
            const prep = await store.prepareReview(sheet.id, readings);
            if (prep.kind !== 'review') return; // unexpected; skip this run

            // Build the confirm request using the stale-safe revisions from prepare
            const req: ConfirmRequest = {
              sheetId: sheet.id,
              rows: ids.map((binId, i) => ({
                binId,
                deskRevSeen: prep.rows[i].input.deskRev,
                observed: readings[i],
                decision: decisions[i],
              })),
            };

            // Snapshot bin state immediately before confirm
            const binsBeforeMap = Object.fromEntries(
              (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
            );

            const result = await store.confirm(req);

            // The request uses deskRevSeen from prepare and no desk edits occur between
            // prepare and confirm, so the confirmation must always commit.
            expect(result.kind, `Property 10: expected committed but got ${result.kind}`).toBe('committed');
            if (result.kind !== 'committed') return; // narrow type for TS

            const receipt = result.receipt;
            const binsAfterMap = Object.fromEntries(
              (await store.listBins()).map((b) => [b.id, { rev: b.rev, status: b.status }]),
            );

            for (const row of receipt.rows) {
              const before = binsBeforeMap[row.binId];
              const after = binsAfterMap[row.binId];
              if (row.outcome === 'applied') {
                // 9.4: rev incremented by exactly one
                expect(after.rev, `applied bin ${row.binId} rev`).toBe(before.rev + 1);
                // 9.5: status equals the finalStatus recorded on the receipt row
                expect(after.status, `applied bin ${row.binId} status`).toBe(row.finalStatus);
              } else {
                // 9.4 / 9.5: non-applied rows leave the bin completely unchanged
                expect(after.rev, `non-applied bin ${row.binId} rev`).toBe(before.rev);
                expect(after.status, `non-applied bin ${row.binId} status`).toBe(before.status);
              }
            }

            // Sanity-check appliedCount
            const expectedApplied = receipt.rows.filter((r) => r.outcome === 'applied').length;
            expect(receipt.appliedCount).toBe(expectedApplied);
          } finally {
            store.close();
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

// Feature: try-sample-sheet, Property 2: insertSheet round-trip
describe('Property 2: insertSheet round-trip', () => {
  const sheetId = fc.stringMatching(/^[a-z0-9]{10}$/);
  const issuedAt = fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31') }).map((d) => d.toISOString());
  const issuedRow = fc.record({
    binId: fc.string({ minLength: 1, maxLength: 20 }),
    label: fc.string({ minLength: 0, maxLength: 50 }),
    printedStatus: fc.constantFrom<Status>(...STATUSES),
    printedRev: fc.integer({ min: 1, max: 9999 }),
  });
  const sheet = fc.record({
    id: sheetId,
    layout: fc.constant('stocktake-v1' as const),
    issuedAt,
    rows: fc.array(issuedRow, { minLength: 1, maxLength: 10 }),
  });

  it('insertSheet then getSheet deep-equals the original sheet', async () => {
    await fc.assert(
      fc.asyncProperty(sheet, async (s) => {
        const store = await openStore(crypto.randomUUID());
        try {
          await store.insertSheet(s);
          const fetched = await store.getSheet(s.id);
          expect(fetched).toEqual(s);
        } finally {
          store.close();
        }
      }),
      { numRuns: 50 },
    );
  });
});

// Feature: try-sample-sheet, Property 3: insertSheet duplicate rejection with no overwrite
describe('Property 3: insertSheet duplicate rejection with no overwrite', () => {
  const sheetId = fc.stringMatching(/^[a-z0-9]{10}$/);
  const issuedAt = fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31') }).map((d) => d.toISOString());
  const issuedRow = fc.record({
    binId: fc.string({ minLength: 1, maxLength: 20 }),
    label: fc.string({ minLength: 0, maxLength: 50 }),
    printedStatus: fc.constantFrom<Status>(...STATUSES),
    printedRev: fc.integer({ min: 1, max: 9999 }),
  });
  const sheet = fc.record({
    id: sheetId,
    layout: fc.constant('stocktake-v1' as const),
    issuedAt,
    rows: fc.array(issuedRow, { minLength: 1, maxLength: 10 }),
  });

  it('second insertSheet throws and the original sheet is unchanged', async () => {
    await fc.assert(
      fc.asyncProperty(sheet, async (s) => {
        const store = await openStore(crypto.randomUUID());
        try {
          await store.insertSheet(s);
          await expect(store.insertSheet(s)).rejects.toThrow();
          const fetched = await store.getSheet(s.id);
          expect(fetched).toEqual(s);
        } finally {
          store.close();
        }
      }),
      { numRuns: 50 },
    );
  });
});
