# Implementation Plan: paper-reconciliation

## Overview

Add property-based tests for all 12 correctness properties defined in the design. No production code changes are planned. The tasks create two new test files and extend one existing test file, using fast-check with at least 100 iterations for domain/review-model properties and `numRuns: 50` for store-level properties. Each test is tagged with a comment in the format `// Feature: paper-reconciliation, Property N: <title>`.

## Tasks

- [x] 1. Create `src/domain/reconcile.property.test.ts` with Properties 1–3
  - [x] 1.1 Write property test for blank reading (Property 1)
    - Generate arbitrary `RowInput` with `reading: { kind: 'blank' }` and arbitrary printed/desk/rev values
    - Assert `classify` returns `'no-observation'`
    - Assert `resolveRow` with any non-defer decision returns resolved `no-observation`, `write: false`, `finalStatus === desk`
    - Assert `resolveRow` with `choice: 'defer'` returns resolved `deferred`, `write: false`, `finalStatus === desk`
    - Tag: `// Feature: paper-reconciliation, Property 1: Blank reading always produces no-observation`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [x] 1.2 Write property test for agreement mark (Property 2)
    - Generate arbitrary `RowInput` where `reading.kind === 'mark'` and `reading.status === input.desk`
    - Assert `classify` returns `'agreement'`
    - Assert `resolveRow` with any non-defer decision returns resolved `agreement`, `write: false`, `finalStatus === desk`
    - Assert `resolveRow` with `choice: 'defer'` returns resolved `deferred`, `write: false`, `finalStatus === desk`
    - Tag: `// Feature: paper-reconciliation, Property 2: Agreement mark never writes the bin`
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 1.3 Write property test for clean-edit classification and resolution (Property 3)
    - Generate arbitrary `RowInput` where `reading.kind === 'mark'`, `reading.status !== input.desk`, `deskRev === printedRev`
    - Assert `classify` returns `'clean-edit'`
    - Assert `resolveRow` with no decision or `choice: 'accept-paper'` returns resolved `applied`, `write: true`, `finalStatus === reading.status`
    - Assert `resolveRow` with `choice: 'keep-desk'` returns resolved `kept-desk`, `write: false`
    - Assert `resolveRow` with `choice: 'defer'` returns resolved `deferred`, `write: false`
    - Tag: `// Feature: paper-reconciliation, Property 3: Clean-edit classification and resolution`
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 2. Add Properties 4–6 to `src/domain/reconcile.property.test.ts`
  - [x] 2.1 Write property test for conflict classification and resolution (Property 4)
    - Generate arbitrary `RowInput` where `reading.kind === 'mark'`, `reading.status !== input.desk`, `deskRev !== printedRev`
    - Assert `classify` returns `'conflict'`
    - Assert `resolveRow` with no choice returns `state: 'unresolved'`
    - Assert `resolveRow` with `choice: 'accept-paper'` returns resolved `applied`, `write: true`
    - Assert `resolveRow` with `choice: 'keep-desk'` returns resolved `kept-desk`, `write: false`
    - Assert `resolveRow` with `choice: 'defer'` returns resolved `deferred`, `write: false`
    - Tag: `// Feature: paper-reconciliation, Property 4: Conflict classification and resolution`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7_

  - [x] 2.2 Write property test for ambiguous marks unresolved without correction (Property 5)
    - Generate arbitrary `RowInput` where `reading.kind` is `'double'` or `'uncertain'`
    - Assert `classify` returns `'needs-reading'`
    - Assert `resolveRow` with empty decision returns `state: 'unresolved'`, `cls: 'needs-reading'`
    - Tag: `// Feature: paper-reconciliation, Property 5: Ambiguous marks are always unresolved without a correction`
    - _Requirements: 5.1, 5.2_

  - [x] 2.3 Write property test for correction equivalence (Property 6)
    - Generate arbitrary `RowInput` where `reading.kind` is `'double'` or `'uncertain'`
    - Generate arbitrary corrected reading `r` where `r.kind` is `'blank'` or `'mark'`
    - Assert `resolveRow(input, { reading: r })` equals `resolveRow({ ...input, reading: r }, {})`
    - Tag: `// Feature: paper-reconciliation, Property 6: Correction equivalence for needs-reading rows`
    - _Requirements: 5.3_

- [x] 3. Checkpoint — domain property tests complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Create `src/app/review-model.property.test.ts` with Properties 7 and 12
  - [x] 4.1 Write property test for canConfirm blocks until all rows resolved (Property 7)
    - Generate arbitrary `ReviewState` values containing a mix of resolved and unresolved rows
    - Assert `canConfirm` returns `false` when any row's `resolveRow` result is `state: 'unresolved'`
    - Assert `canConfirm` returns `true` only when every row is `state: 'resolved'`
    - Use at least 100 iterations
    - Tag: `// Feature: paper-reconciliation, Property 7: canConfirm blocks until all rows are resolved`
    - _Requirements: 4.6, 5.5_

  - [x] 4.2 Write property test for refreshAfterStale (Property 12)
    - Generate arbitrary `ReviewState`, arbitrary fresh `ReviewRow[]`, and an arbitrary subset of stale bin IDs
    - Assert stale rows have updated desk data, cleared decisions, `staleNotice` set, and preserved `observed` reading
    - Assert non-stale rows are identical (deep equal) to their originals
    - Use at least 100 iterations
    - Tag: `// Feature: paper-reconciliation, Property 12: refreshAfterStale preserves observed readings and non-stale decisions`
    - _Requirements: 6.4_

- [x] 5. Extend `src/store/db.property.test.ts` with Properties 8–11
  - [x] 5.1 Write property test for stale desk edit aborts confirmation (Property 8)
    - Generate confirmation scenarios where at least one bin's revision differs from `deskRevSeen`
    - Assert `store.confirm` returns `{ kind: 'stale', binIds: [...] }` naming every stale bin
    - Assert no bin writes and no receipt created after a stale result
    - Use `numRuns: 50`
    - Tag: `// Feature: paper-reconciliation, Property 8: Stale desk edit always aborts confirmation`
    - _Requirements: 6.1, 6.2, 6.3_

  - [x] 5.2 Write property test for one receipt per sheet (Property 9)
    - Generate sequential and concurrent `store.confirm` calls for the same sheet
    - Assert exactly one `{ kind: 'committed' }` result across all calls
    - Assert every subsequent call returns `{ kind: 'already', receipt }` with the same receipt value
    - Assert no bin write is repeated
    - Use `numRuns: 50`
    - Tag: `// Feature: paper-reconciliation, Property 9: One receipt per sheet — idempotent confirmation`
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 5.3 Write property test for applied rows increment revision by exactly one (Property 10)
    - After a committed confirmation, assert each row with `outcome: 'applied'` corresponds to a bin whose `rev` increased by exactly 1 and `status` equals `receiptRow.finalStatus`
    - Assert each row with any other outcome corresponds to a bin whose `rev` and `status` are unchanged
    - Use `numRuns: 50`
    - Tag: `// Feature: paper-reconciliation, Property 10: Applied rows increment bin revision by exactly one; non-applied rows leave bin unchanged`
    - _Requirements: 9.1, 9.4, 9.5_

  - [x] 5.4 Write property test for receipt records every sheet row (Property 11)
    - After a committed confirmation, assert the receipt contains exactly one `ReceiptRow` for every `binId` in the sheet, in the same order
    - Assert `deskAtReview`, `deskRevAtReview`, `observed`, `outcome`, and `finalStatus` are all present on every row
    - Assert `appliedCount` equals the count of rows whose `outcome` is `'applied'`
    - Use `numRuns: 50`
    - Tag: `// Feature: paper-reconciliation, Property 11: Receipt records every sheet row regardless of outcome`
    - _Requirements: 9.5_

- [x] 6. Final checkpoint — all property tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Sub-tasks marked with `*` are optional and can be skipped for a faster run, but each tests a distinct correctness property and is recommended
- Domain and review-model properties (tasks 1–4) run with at least 100 iterations; store properties (task 5) run with `numRuns: 50`
- The existing test in `src/store/db.property.test.ts` already exercises aspects of Properties 8–11 via a command-sequence model; the new sub-tasks in task 5 add targeted, focused assertions for each property individually
- No production code is modified unless a property test reveals a real bug; in that case, fix the bug in the production module and add an example test to `src/domain/reconcile.test.ts` per the reconciliation rules
- All test files are co-located with their source module and use the `.property.test.ts` suffix

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2", "2.3"] },
    { "id": 4, "tasks": ["3"] },
    { "id": 5, "tasks": ["4.1"] },
    { "id": 6, "tasks": ["4.2", "5.1"] },
    { "id": 7, "tasks": ["5.2", "5.3", "5.4"] },
    { "id": 8, "tasks": ["6"] }
  ]
}
```
