# Design Document

## Overview

The paper-reconciliation feature is fully implemented in the existing codebase. This document describes the architecture and behaviour of the four modules that together fulfil the reconciliation lifecycle: `src/domain/reconcile.ts`, `src/domain/types.ts`, `src/app/review-model.ts`, and `src/store/db.ts`. It also names the correctness properties that the forthcoming property-based tests must verify.

No production code changes are planned. The tasks that follow this design add property-based tests only; the design serves as the specification those tests are written against.

---

## Architecture

The reconciliation lifecycle crosses three layers:

```mermaid
flowchart TD
    A[Photo → Reading[]] --> B[store.prepareReview]
    B --> C[ReviewRow[]]
    C --> D[review-model: initReview / decide / canConfirm]
    D --> E[ConfirmRequest]
    E --> F[store.confirm — single IDB transaction]
    F --> G{outcome}
    G -->|committed| H[Receipt]
    G -->|stale| I[refreshAfterStale → re-review]
    G -->|already| H
```

**Layer separation:**
- `domain/` contains only pure functions with no I/O. `reconcile.ts` and `types.ts` have no imports from `store/` or `app/`.
- `store/db.ts` owns all IndexedDB operations. React components reach it only via `StoreContext`; they never call `openStore()` directly.
- `app/review-model.ts` is a pure-function state machine for the review UI. It calls `domain/reconcile.ts` but never touches the store directly.

---

## Components and Interfaces

### `src/domain/types.ts`

Defines all shared types. Key types used throughout reconciliation:

| Type | Purpose |
|---|---|
| `Status` | `'ready' \| 'needs-inspection' \| 'unavailable'` |
| `Bin` | Stockable item: `{ id, label, status, rev, updatedAt, source }` |
| `Sheet` | Immutable snapshot at issue time: `{ id, layout, issuedAt, rows: IssuedRow[] }` |
| `IssuedRow` | Per-row snapshot: `{ binId, label, printedStatus, printedRev }` |
| `Reading` | Photo result for one row: `blank \| mark \| double \| uncertain` |
| `RowClass` | Classification: `no-observation \| agreement \| clean-edit \| conflict \| needs-reading` |
| `RowDecision` | Reviewer input: `{ reading?: Reading; choice?: Choice }` |
| `RowInput` | All data needed to classify one row: `{ printed, printedRev, desk, deskRev, reading }` |
| `Resolution` | Either `{ state: 'resolved'; cls; outcome; finalStatus; write }` or `{ state: 'unresolved'; cls }` |
| `Receipt` | Immutable confirmation record: `{ sheetId, confirmedAt, rows: ReceiptRow[], appliedCount }` |
| `ReceiptRow` | Per-row receipt record including `observed`, optional `corrected`, `outcome`, `finalStatus` |

### `src/domain/reconcile.ts`

Two exported pure functions:

**`classify(input: RowInput): RowClass`**
Classifies a row based solely on `input.reading` and the desk/printed state:
- `blank` → `no-observation`
- `mark` where `reading.status === desk` → `agreement`
- `mark` where `reading.status !== desk` and `deskRev === printedRev` → `clean-edit`
- `mark` where `reading.status !== desk` and `deskRev !== printedRev` → `conflict`
- `double` or `uncertain` → `needs-reading`

**`resolveRow(input: RowInput, decision: RowDecision): Resolution`**
Applies a reviewer decision on top of a classification. Internally calls `effectiveReading` to substitute a reviewer-provided correction for `double`/`uncertain` readings. Resolution rules:

| Class | Decision | Resolution |
|---|---|---|
| `no-observation` | any except `defer` | resolved, outcome `no-observation`, write false |
| `no-observation` | `defer` | resolved, outcome `deferred`, write false |
| `agreement` | any except `defer` | resolved, outcome `agreement`, write false |
| `agreement` | `defer` | resolved, outcome `deferred`, write false |
| `clean-edit` | none / `accept-paper` | resolved, outcome `applied`, write true |
| `clean-edit` | `keep-desk` | resolved, outcome `kept-desk`, write false |
| `clean-edit` | `defer` | resolved, outcome `deferred`, write false |
| `conflict` | none | unresolved |
| `conflict` | `accept-paper` | resolved, outcome `applied`, write true |
| `conflict` | `keep-desk` | resolved, outcome `kept-desk`, write false |
| `conflict` | `defer` | resolved, outcome `deferred`, write false |
| `needs-reading` | none / no correction | unresolved |
| `needs-reading` | correction (`blank`/`mark`) | re-classified under corrected reading |
| `needs-reading` | `defer` | resolved, outcome `deferred`, write false |

The `defer` choice short-circuits all classification: it is checked before switching on `cls`.

### `src/app/review-model.ts`

A pure-function state machine over `ReviewState` (a `sheetId` and an array of `ReviewRowState`). No side effects; no store access.

| Function | Responsibility |
|---|---|
| `initReview(sheetId, rows, readings)` | Constructs initial `ReviewState` by zipping `ReviewRow[]` with `Reading[]` |
| `decide(state, binId, decision)` | Returns a new `ReviewState` with one row's decision replaced |
| `rowView(row)` | Calls `resolveRow` and maps the resolution to a UI badge |
| `canConfirm(state)` | Returns true iff every row's resolution is `state: 'resolved'` |
| `sortedRows(state)` | Conflict rows first, then needs-reading, then sheet order; uses the photographed (observed) class so cards do not reorder mid-decision |
| `toConfirmRequest(state)` | Serialises `ReviewState` into a `ConfirmRequest` for the store |
| `refreshAfterStale(state, fresh, staleIds)` | Updates only the stale rows with fresh desk data, clears their decisions, sets a staleness notice, preserves observed readings and all other rows' decisions |

### `src/store/db.ts`

The `Store` interface (returned by `openStore()`) exposes all persistence operations. The IndexedDB schema has three object stores:

| Store | Key | Value |
|---|---|---|
| `bins` | `id` | `Bin` |
| `sheets` | `id` | `Sheet` |
| `receipts` | `sheetId` | `Receipt` |

The `receipts` store uses `add()` (not `put()`), which throws `ConstraintError` on a duplicate key. This enforces the one-receipt-per-sheet rule under concurrent confirmation.

**`prepareReview(sheetId, readings)`** — read-only transaction over all three stores. Returns:
- `{ kind: 'unknown-sheet' }` if the sheet ID is not found
- `{ kind: 'receipt', receipt }` if a receipt already exists
- `{ kind: 'review', sheet, rows }` otherwise, with live desk values snapshotted into each `RowInput`

**`confirm(req)`** — single read-write transaction over all three stores. Steps inside the transaction:
1. Load sheet; return `unknown-sheet` if absent.
2. Load existing receipt; return `already` if present.
3. Validate that the request's bin IDs exactly match the sheet's bin IDs; return `mismatch` if not.
4. Load all bins; compare each bin's current revision against `deskRevSeen`; return `stale` with the offending IDs if any differ.
5. Call `resolveRow` for every row; collect unresolved rows; return `unresolved` if any exist.
6. Write all updated bins (rev + 1 each) and `add` the receipt in the same transaction.
7. On `ConstraintError` (concurrent win), read back the committed receipt and return `already`.

---

## Data Models

### Row classification decision table

```
reading.kind  | mark == desk? | deskRev == printedRev? | RowClass
--------------+---------------+------------------------+---------------
blank         | —             | —                      | no-observation
mark          | yes           | —                      | agreement
mark          | no            | yes                    | clean-edit
mark          | no            | no                     | conflict
double        | —             | —                      | needs-reading
uncertain     | —             | —                      | needs-reading
```

### Revision semantics

A `Bin`'s `rev` is a monotonic counter. It starts at 1 (seed). Every `setBinStatus` call increments it by 1. Every confirmed `applied` row increments it by 1. The confirmation transaction compares each bin's live `rev` against the `deskRevSeen` recorded at review-preparation time; any difference is a stale condition.

### Receipt completeness

The receipt includes a `ReceiptRow` for every row in the sheet, regardless of outcome. Rows with `outcome: 'applied'` have `write: true` in the resolution; all others leave the bin unchanged. The `appliedCount` field equals the count of rows with `outcome === 'applied'`.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Blank reading always produces no-observation

*For any* `RowInput` whose `reading` is `blank`, regardless of printed status, desk status, or revision values, `classify` SHALL return `'no-observation'` and `resolveRow` with any decision other than `defer` SHALL return a resolved outcome of `'no-observation'` with `finalStatus` equal to the desk status and `write` equal to `false`. WHEN the decision is `choice: 'defer'`, `resolveRow` SHALL return a resolved outcome of `'deferred'` with `write` equal to `false` and `finalStatus` equal to the desk status.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5**

---

### Property 2: Agreement mark never writes the bin

*For any* `RowInput` where `reading.kind === 'mark'` and `reading.status === input.desk`, `classify` SHALL return `'agreement'` and `resolveRow` with any decision other than `defer` SHALL return a resolved outcome of `'agreement'` with `write` equal to `false` and `finalStatus` equal to `input.desk`. WHEN the decision is `choice: 'defer'`, `resolveRow` SHALL return a resolved outcome of `'deferred'` with `write` equal to `false` and `finalStatus` equal to `input.desk`.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

---

### Property 3: Clean-edit classification and resolution

*For any* `RowInput` where `reading.kind === 'mark'`, `reading.status !== input.desk`, and `input.deskRev === input.printedRev`, `classify` SHALL return `'clean-edit'`. When `resolveRow` is called with no decision or with `choice: 'accept-paper'`, the outcome SHALL be `'applied'`, `finalStatus` SHALL equal `reading.status`, and `write` SHALL be `true`. When called with `choice: 'keep-desk'`, the outcome SHALL be `'kept-desk'` with `write` equal to `false`. When called with `choice: 'defer'`, the outcome SHALL be `'deferred'` with `write` equal to `false`.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

---

### Property 4: Conflict classification and resolution

*For any* `RowInput` where `reading.kind === 'mark'`, `reading.status !== input.desk`, and `input.deskRev !== input.printedRev`, `classify` SHALL return `'conflict'`. When `resolveRow` is called with no decision (or no `choice`), the result SHALL be `state: 'unresolved'`. When called with `choice: 'accept-paper'`, the outcome SHALL be `'applied'` with `write` equal to `true`. When called with `choice: 'keep-desk'`, the outcome SHALL be `'kept-desk'` with `write` equal to `false`. When called with `choice: 'defer'`, the outcome SHALL be `'deferred'` with `write` equal to `false`.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.7**

---

### Property 5: Ambiguous marks are always unresolved without a correction

*For any* `RowInput` where `reading.kind` is `'double'` or `'uncertain'`, `classify` SHALL return `'needs-reading'` and `resolveRow` with an empty decision SHALL return `state: 'unresolved'` with `cls: 'needs-reading'`.

**Validates: Requirements 5.1, 5.2**

---

### Property 6: Correction equivalence for needs-reading rows

*For any* `RowInput` where `reading.kind` is `'double'` or `'uncertain'`, and for any corrected reading `r` where `r.kind` is `'blank'` or `'mark'`, `resolveRow(input, { reading: r })` SHALL return the same resolution as `resolveRow({ ...input, reading: r }, {})`.

**Validates: Requirements 5.3**

---

### Property 7: canConfirm blocks until all rows are resolved

*For any* `ReviewState` containing one or more rows whose `resolveRow` result is `state: 'unresolved'`, `canConfirm` SHALL return `false`. `canConfirm` SHALL return `true` only when every row's resolution is `state: 'resolved'`.

**Validates: Requirements 4.6, 5.5**

---

### Property 8: Stale desk edit always aborts confirmation

*For any* confirmation request where at least one bin's current revision differs from the `deskRevSeen` recorded in that request row, `store.confirm` SHALL return `{ kind: 'stale', binIds: [...] }` naming every such bin, and SHALL make no writes to any bin or the receipt store.

**Validates: Requirements 6.1, 6.2, 6.3**

---

### Property 9: One receipt per sheet — idempotent confirmation

*For any* sheet, calling `store.confirm` more than once (sequentially or concurrently) SHALL result in exactly one receipt stored and exactly one `{ kind: 'committed' }` result. Every subsequent call after the first committed result SHALL return `{ kind: 'already', receipt }` with the same receipt value. No bin write from the first confirmation SHALL be repeated.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

---

### Property 10: Applied rows increment bin revision by exactly one; non-applied rows leave bin unchanged

*For any* committed confirmation, every row with `outcome: 'applied'` in the receipt SHALL correspond to a bin whose `rev` increased by exactly 1 and whose `status` equals `receiptRow.finalStatus`. Every row with any other outcome SHALL correspond to a bin whose `rev` and `status` are unchanged from their values at the moment `confirm` was called.

**Validates: Requirements 9.1, 9.4, 9.5**

---

### Property 11: Receipt records every sheet row regardless of outcome

*For any* committed confirmation, the receipt SHALL contain exactly one `ReceiptRow` for every `binId` in the sheet, in the same order, with `deskAtReview`, `deskRevAtReview`, `observed`, `outcome`, and `finalStatus` all present. The `appliedCount` field SHALL equal the number of rows whose `outcome` is `'applied'`.

**Validates: Requirements 9.5**

---

### Property 12: refreshAfterStale preserves observed readings and non-stale decisions

*For any* `ReviewState`, a list of fresh `ReviewRow[]`, and a subset of stale bin IDs, `refreshAfterStale` SHALL update only the rows whose `binId` appears in the stale list (replacing their desk data and clearing their decisions), leave all other rows completely unchanged (including their decisions), and preserve each stale row's `observed` reading.

**Validates: Requirements 6.4**

---

## Error Handling

| Condition | Where caught | Response |
|---|---|---|
| Sheet ID not in store | `store.confirm`, `store.prepareReview` | `{ kind: 'unknown-sheet' }` |
| Bin IDs in request don't match sheet | `store.confirm` | `{ kind: 'mismatch' }` |
| Bin revised between prepare and confirm | `store.confirm` | `{ kind: 'stale', binIds }` |
| Unresolved row in confirm request | `store.confirm` | `{ kind: 'unresolved', binIds }` |
| Concurrent confirmation (ConstraintError) | `store.confirm` catch block | reads committed receipt, returns `{ kind: 'already', receipt }` |
| `readings.length` ≠ `sheet.rows.length` | `store.prepareReview` | throws synchronously |
| Correction reading is not `blank` or `mark` | `resolveRow` → `effectiveReading` | throws synchronously |
| IDB transaction failure | IndexedDB auto-abort | all writes rolled back; `tx.done` rejects |

The `store.confirm` path is careful to `await tx.done` only on success paths. The `ConstraintError` path catches and reads back the winning receipt from outside the aborted transaction.

---

## Testing Strategy

### Unit tests (existing)

The existing example-based tests cover concrete scenarios:

- `src/domain/reconcile.test.ts` — one test per classification/resolution combination from the acceptance examples, plus edge cases (desk reverted to printed value still conflicts; invalid correction throws).
- `src/store/db.test.ts` — end-to-end store scenarios: bin-4 conflict, stale detection, concurrent confirmation, corrected receipt row, mismatched bin IDs, independent sheets.
- `src/app/review-model.test.ts` — review state machine: badge mapping, sort order, `toConfirmRequest`, `refreshAfterStale`, needs-reading correction flow.

### Property-based tests (to be added)

The tasks for this spec add property-based tests using **fast-check**. Each property test targets one or more of the correctness properties above. Tests run with a minimum of 100 iterations per property. Store-level properties (Properties 8–11) run with `numRuns: 50` to keep the full test suite within the 180-second CI timeout.

Property tests are co-located with the module under test:

| File | Properties covered |
|---|---|
| `src/domain/reconcile.property.test.ts` | Properties 1–6 |
| `src/app/review-model.property.test.ts` | Properties 7, 12 |
| `src/store/db.property.test.ts` *(extend existing)* | Properties 8–11 (`numRuns: 50`) |

Each test is tagged with a comment in the format:
`// Feature: paper-reconciliation, Property N: <property title>`

The existing `src/store/db.property.test.ts` already covers aspects of Properties 8–11 through a command-sequence model. The new tasks extend that file and add the two new files above.

**Unit tests** catch specific examples and edge cases; **property tests** verify that the invariants hold across the full input space. Neither replaces the other.
