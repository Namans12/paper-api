// Feature: paper-reconciliation, Property 1: Blank reading always produces no-observation

import * as fc from 'fast-check';
import { classify, resolveRow } from './reconcile';
import type { RowInput, RowDecision, Status, Reading } from './types';

const arbStatus: fc.Arbitrary<Status> = fc.constantFrom(
  'ready' as const,
  'needs-inspection' as const,
  'unavailable' as const,
);

const arbRev = fc.integer({ min: 1, max: 100 });

const arbBlankRowInput: fc.Arbitrary<RowInput> = fc.record({
  printed: arbStatus,
  printedRev: arbRev,
  desk: arbStatus,
  deskRev: arbRev,
  reading: fc.constant({ kind: 'blank' as const }),
});

const arbNonDeferDecision: fc.Arbitrary<RowDecision> = fc.oneof(
  fc.constant({}),
  fc.constant({ choice: 'accept-paper' as const }),
  fc.constant({ choice: 'keep-desk' as const }),
);

/**
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5
 */
describe('Property 1: Blank reading always produces no-observation', () => {
  it('classify returns no-observation for any blank input', () => {
    fc.assert(
      fc.property(arbBlankRowInput, (input) => {
        expect(classify(input)).toBe('no-observation');
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with non-defer decision returns resolved no-observation, write: false, finalStatus === desk', () => {
    fc.assert(
      fc.property(arbBlankRowInput, arbNonDeferDecision, (input, decision) => {
        const result = resolveRow(input, decision);
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('no-observation');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: defer returns resolved deferred, write: false, finalStatus === desk', () => {
    fc.assert(
      fc.property(arbBlankRowInput, (input) => {
        const result = resolveRow(input, { choice: 'defer' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('deferred');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 2: Agreement mark never writes the bin

const arbAgreementRowInput: fc.Arbitrary<RowInput> = arbStatus.chain((desk) =>
  fc.record({
    printed: arbStatus,
    printedRev: arbRev,
    desk: fc.constant(desk),
    deskRev: arbRev,
    reading: fc.constant({ kind: 'mark' as const, status: desk }),
  }),
);

/**
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4
 */
describe('Property 2: Agreement mark never writes the bin', () => {
  it('classify returns agreement when mark equals desk status', () => {
    fc.assert(
      fc.property(arbAgreementRowInput, (input) => {
        expect(classify(input)).toBe('agreement');
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with non-defer decision returns resolved agreement, write: false, finalStatus === desk', () => {
    fc.assert(
      fc.property(arbAgreementRowInput, arbNonDeferDecision, (input, decision) => {
        const result = resolveRow(input, decision);
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('agreement');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: defer returns resolved deferred, write: false, finalStatus === desk', () => {
    fc.assert(
      fc.property(arbAgreementRowInput, (input) => {
        const result = resolveRow(input, { choice: 'defer' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('deferred');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 3: Clean-edit classification and resolution

const arbTwoDistinctStatuses: fc.Arbitrary<{ desk: Status; markStatus: Status }> = arbStatus.chain(
  (desk) =>
    fc.constantFrom(...(['ready', 'needs-inspection', 'unavailable'] as const).filter((s) => s !== desk)).map(
      (markStatus) => ({ desk, markStatus }),
    ),
);

const arbCleanEditRowInput: fc.Arbitrary<RowInput> = fc.record({
  printed: arbStatus,
  printedRev: arbRev,
  deskRev: arbRev,
}).chain(({ printed, printedRev, deskRev }) =>
  arbTwoDistinctStatuses.map(({ desk, markStatus }) => ({
    printed,
    printedRev,
    desk,
    deskRev: printedRev, // clean-edit requires deskRev === printedRev
    reading: { kind: 'mark' as const, status: markStatus },
  })),
);

/**
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4
 */
describe('Property 3: Clean-edit classification and resolution', () => {
  it('classify returns clean-edit for mark with status !== desk and deskRev === printedRev', () => {
    fc.assert(
      fc.property(arbCleanEditRowInput, (input) => {
        expect(classify(input)).toBe('clean-edit');
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with no decision returns resolved applied, write: true, finalStatus === reading.status', () => {
    fc.assert(
      fc.property(arbCleanEditRowInput, (input) => {
        const result = resolveRow(input, {});
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('applied');
          expect(result.write).toBe(true);
          if (input.reading.kind === 'mark') {
            expect(result.finalStatus).toBe(input.reading.status);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: accept-paper returns resolved applied, write: true, finalStatus === reading.status', () => {
    fc.assert(
      fc.property(arbCleanEditRowInput, (input) => {
        const result = resolveRow(input, { choice: 'accept-paper' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('applied');
          expect(result.write).toBe(true);
          if (input.reading.kind === 'mark') {
            expect(result.finalStatus).toBe(input.reading.status);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: keep-desk returns resolved kept-desk, write: false', () => {
    fc.assert(
      fc.property(arbCleanEditRowInput, (input) => {
        const result = resolveRow(input, { choice: 'keep-desk' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('kept-desk');
          expect(result.write).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: defer returns resolved deferred, write: false', () => {
    fc.assert(
      fc.property(arbCleanEditRowInput, (input) => {
        const result = resolveRow(input, { choice: 'defer' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('deferred');
          expect(result.write).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 4: Conflict classification and resolution

const arbTwoDifferentRevs: fc.Arbitrary<{ printedRev: number; deskRev: number }> = fc
  .tuple(arbRev, arbRev)
  .filter(([a, b]) => a !== b)
  .map(([printedRev, deskRev]) => ({ printedRev, deskRev }));

const arbConflictRowInput: fc.Arbitrary<RowInput> = fc
  .tuple(arbTwoDistinctStatuses, arbTwoDifferentRevs, arbStatus)
  .map(([{ desk, markStatus }, { printedRev, deskRev }, printed]) => ({
    printed,
    printedRev,
    desk,
    deskRev,
    reading: { kind: 'mark' as const, status: markStatus },
  }));

/**
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.7
 */
describe('Property 4: Conflict classification and resolution', () => {
  it('classify returns conflict for mark with status !== desk and deskRev !== printedRev', () => {
    fc.assert(
      fc.property(arbConflictRowInput, (input) => {
        expect(classify(input)).toBe('conflict');
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with no choice returns state: unresolved', () => {
    fc.assert(
      fc.property(arbConflictRowInput, (input) => {
        const result = resolveRow(input, {});
        expect(result.state).toBe('unresolved');
        if (result.state === 'unresolved') {
          expect(result.cls).toBe('conflict');
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: accept-paper returns resolved applied, write: true', () => {
    fc.assert(
      fc.property(arbConflictRowInput, (input) => {
        const result = resolveRow(input, { choice: 'accept-paper' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('applied');
          expect(result.write).toBe(true);
          if (input.reading.kind === 'mark') {
            expect(result.finalStatus).toBe(input.reading.status);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: keep-desk returns resolved kept-desk, write: false', () => {
    fc.assert(
      fc.property(arbConflictRowInput, (input) => {
        const result = resolveRow(input, { choice: 'keep-desk' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('kept-desk');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with choice: defer returns resolved deferred, write: false', () => {
    fc.assert(
      fc.property(arbConflictRowInput, (input) => {
        const result = resolveRow(input, { choice: 'defer' });
        expect(result.state).toBe('resolved');
        if (result.state === 'resolved') {
          expect(result.outcome).toBe('deferred');
          expect(result.write).toBe(false);
          expect(result.finalStatus).toBe(input.desk);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 5: Ambiguous marks are always unresolved without a correction

const arbAmbiguousRowInputP5: fc.Arbitrary<RowInput> = fc.record({
  printed: arbStatus,
  printedRev: arbRev,
  desk: arbStatus,
  deskRev: arbRev,
  reading: fc.oneof(
    fc.array(arbStatus, { minLength: 1, maxLength: 3 }).map((statuses) => ({ kind: 'double' as const, statuses })),
    fc.constant({ kind: 'uncertain' as const }),
  ),
});

/**
 * Validates: Requirements 5.1, 5.2
 */
describe('Property 5: Ambiguous marks are always unresolved without a correction', () => {
  it('classify returns needs-reading for double or uncertain reading', () => {
    fc.assert(
      fc.property(arbAmbiguousRowInputP5, (input) => {
        expect(classify(input)).toBe('needs-reading');
      }),
      { numRuns: 100 },
    );
  });

  it('resolveRow with empty decision returns state: unresolved, cls: needs-reading', () => {
    fc.assert(
      fc.property(arbAmbiguousRowInputP5, (input) => {
        const result = resolveRow(input, {});
        expect(result.state).toBe('unresolved');
        if (result.state === 'unresolved') {
          expect(result.cls).toBe('needs-reading');
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: paper-reconciliation, Property 6: Correction equivalence for needs-reading rows

const arbCorrectedReading: fc.Arbitrary<Reading> = fc.oneof(
  fc.constant({ kind: 'blank' as const }),
  fc.record({ kind: fc.constant('mark' as const), status: arbStatus }),
);

/**
 * Validates: Requirements 5.3
 */
describe('Property 6: Correction equivalence for needs-reading rows', () => {
  it('resolveRow(input, { reading: r }) equals resolveRow({ ...input, reading: r }, {})', () => {
    fc.assert(
      fc.property(arbAmbiguousRowInputP5, arbCorrectedReading, (input, r) => {
        const result1 = resolveRow(input, { reading: r });
        const result2 = resolveRow({ ...input, reading: r }, {});
        expect(result1).toEqual(result2);
      }),
      { numRuns: 100 },
    );
  });
});
