# Requirements Document

## Introduction

The paper reconciliation feature determines the outcome for each row on a photographed stocktake sheet by comparing what was printed on the sheet, what the desk currently records, and what the volunteer marked. It classifies every row, routes ambiguous rows to a human reviewer, applies confirmed changes to the desk in a single atomic transaction, and produces an immutable receipt. This specification covers the full reconciliation lifecycle: row classification, review routing, stale-desk detection, confirmation atomicity, and idempotent receipt handling.

## Glossary

- **Bin**: A stockable item with a label, a status (`ready` | `needs-inspection` | `unavailable`), and a monotonic revision number.
- **Sheet**: An immutable snapshot of all bin statuses captured at issue time, identified by a unique sheet ID encoded in a QR code on the printed page.
- **Reading**: What the photo shows for one row: `blank` (no box marked), `mark` (exactly one box clearly marked), `double` (two or more boxes marked), or `uncertain` (a mark that cannot be reliably decoded).
- **Printed status**: The bin status recorded in the sheet row at issue time.
- **Printed revision**: The bin revision number recorded in the sheet row at issue time.
- **Desk status**: The bin's current status at the time of review.
- **Desk revision**: The bin's current revision number at the time of review.
- **Row class**: The classification assigned to a row after comparing the reading, printed status, and desk status: `no-observation` | `agreement` | `clean-edit` | `conflict` | `needs-reading`.
- **Blank row**: A row whose reading is `blank`. The volunteer made no observation.
- **Explicit mark**: A row whose reading is `mark`. It is a fresh observation even when it equals the printed or desk value.
- **Deferred row**: A row for which the reviewer chose physical recheck. The desk value is preserved and the deferral is recorded on the receipt.
- **Desk changed**: The bin's current revision differs from the printed revision recorded in the sheet.
- **Receipt**: The immutable record produced by a confirmed batch of changes, keyed by sheet ID.
- **Reconciler**: The system component that classifies rows, routes review, and resolves decisions.
- **Reviewer**: The human operator who resolves conflicts and unclear marks during the review step.
- **Confirmation**: The atomic IndexedDB transaction that recomputes all resolutions, writes accepted changes, and stores the receipt.

---

## Requirements

### Requirement 1: Blank Row Handling

**User Story:** As a reviewer, I want blank rows to be recorded as no-observation, so that the desk value is preserved when the volunteer made no mark.

#### Acceptance Criteria

1. WHEN a row's reading is `blank`, THE Reconciler SHALL classify the row as `no-observation`.
2. WHEN a row is classified as `no-observation`, THE Reconciler SHALL preserve the current desk status as the final status.
3. WHEN a row is classified as `no-observation`, THE Reconciler SHALL resolve the row without requiring a reviewer decision.
4. WHEN a row is classified as `no-observation`, THE Reconciler SHALL record an outcome of `no-observation` on the receipt.
5. WHEN a row is classified as `no-observation`, THE Reconciler SHALL NOT write any change to the bin.

---

### Requirement 2: Agreement

**User Story:** As a reviewer, I want rows where the mark matches the desk value to be recorded as agreements, so that confirmed correct states are captured without redundant writes.

#### Acceptance Criteria

1. WHEN a row's reading is `mark` and the marked status equals the current desk status, THE Reconciler SHALL classify the row as `agreement`.
2. WHEN a row is classified as `agreement`, THE Reconciler SHALL resolve the row without requiring a reviewer decision.
3. WHEN a row is classified as `agreement`, THE Reconciler SHALL record an outcome of `agreement` on the receipt.
4. WHEN a row is classified as `agreement`, THE Reconciler SHALL NOT write any change to the bin.

---

### Requirement 3: Clean Edit

**User Story:** As a reviewer, I want rows where the mark differs from the desk but the desk has not changed since printing to be classified as clean edits, so that straightforward field corrections can be applied without manual conflict resolution.

#### Acceptance Criteria

1. WHEN a row's reading is `mark`, the marked status differs from the current desk status, and the desk revision equals the printed revision, THE Reconciler SHALL classify the row as `clean-edit`.
2. WHEN a row is classified as `clean-edit` and no reviewer choice is recorded, THE Reconciler SHALL resolve the row with an outcome of `applied` and write the marked status to the bin.
3. WHEN a row is classified as `clean-edit` and the reviewer chooses `keep-desk`, THE Reconciler SHALL resolve the row with an outcome of `kept-desk` and NOT write any change to the bin.
4. WHEN a row is classified as `clean-edit` and the reviewer chooses `defer`, THE Reconciler SHALL resolve the row with an outcome of `deferred` and NOT write any change to the bin.

---

### Requirement 4: Conflict

**User Story:** As a reviewer, I want rows where the mark differs from the desk and the desk has changed since printing to require an explicit decision, so that field observations never silently overwrite a desk edit.

#### Acceptance Criteria

1. WHEN a row's reading is `mark`, the marked status differs from the current desk status, and the desk revision differs from the printed revision, THE Reconciler SHALL classify the row as `conflict`.
2. WHEN a row is classified as `conflict` and no reviewer choice is recorded, THE Reconciler SHALL leave the row unresolved.
3. WHEN a row is classified as `conflict` and the reviewer chooses `accept-paper`, THE Reconciler SHALL resolve the row with an outcome of `applied` and write the marked status to the bin.
4. WHEN a row is classified as `conflict` and the reviewer chooses `keep-desk`, THE Reconciler SHALL resolve the row with an outcome of `kept-desk` and NOT write any change to the bin.
5. WHEN a row is classified as `conflict` and the reviewer chooses `defer`, THE Reconciler SHALL resolve the row with an outcome of `deferred` and NOT write any change to the bin.
6. WHEN one or more rows are unresolved conflicts, THE Reconciler SHALL block confirmation until every conflict row has a reviewer choice.
7. WHEN a row's reading is `mark`, the marked status equals the printed status, the desk revision differs from the printed revision, and the marked status differs from the current desk status, THE Reconciler SHALL classify the row as `conflict`.

---

### Requirement 5: Unclear and Double Marks

**User Story:** As a reviewer, I want rows with unclear or double marks to require explicit human interpretation, so that ambiguous field observations never produce automatic changes.

#### Acceptance Criteria

1. WHEN a row's reading is `double` or `uncertain`, THE Reconciler SHALL classify the row as `needs-reading`.
2. WHEN a row is classified as `needs-reading` and no reviewer correction is recorded, THE Reconciler SHALL leave the row unresolved.
3. WHEN a row is classified as `needs-reading` and the reviewer provides a correction reading of `blank` or `mark`, THE Reconciler SHALL re-classify the row using the corrected reading and proceed according to the resulting class.
4. WHEN a row is classified as `needs-reading` and the reviewer chooses `defer`, THE Reconciler SHALL resolve the row with an outcome of `deferred` and NOT write any change to the bin.
5. WHEN one or more rows are unresolved `needs-reading` rows, THE Reconciler SHALL block confirmation until every such row has a reviewer correction or a defer choice.

---

### Requirement 6: Desk Edit During Review (Stale Detection)

**User Story:** As a reviewer, I want any desk edit made while review is open to cause the affected rows to re-enter review, so that a concurrent desk change is never silently overwritten.

#### Acceptance Criteria

1. WHEN the Confirmation transaction reads a bin whose current revision differs from the desk revision seen during review preparation, THE Reconciler SHALL classify that bin as stale.
2. WHEN one or more bins are stale, THE Reconciler SHALL write no changes to any bin and SHALL NOT create a receipt.
3. WHEN one or more bins are stale, THE Reconciler SHALL return the stale bin identifiers so the UI can reload fresh data for those rows.
4. WHEN stale rows are reloaded, THE Reconciler SHALL allow the reviewer to re-evaluate only the affected rows using the updated desk values.
5. WHILE stale detection is active, THE Reconciler SHALL check every row in the confirmation request within a single read-write transaction before performing any write.

---

### Requirement 7: One Receipt Per Sheet

**User Story:** As a reviewer, I want confirming the same sheet twice to return the existing receipt rather than applying changes again, so that duplicate submissions or concurrent confirmations produce exactly one receipt and one set of writes.

#### Acceptance Criteria

1. WHEN a Confirmation transaction finds an existing receipt for the sheet ID, THE Reconciler SHALL return that receipt and SHALL NOT apply any further changes.
2. WHEN two Confirmation transactions for the same sheet ID execute concurrently and one completes first, THE Reconciler SHALL ensure the second transaction detects the committed receipt and returns it without writing any additional changes.
3. WHEN a sheet has an existing receipt and a reviewer attempts to re-import or re-confirm that sheet, THE Reconciler SHALL present the existing receipt rather than opening a new review.
4. THE Reconciler SHALL enforce the one-receipt-per-sheet rule using a unique constraint on the receipt store keyed by sheet ID.

---

### Requirement 8: Separate Sheets with Identical Rows

**User Story:** As a reviewer, I want two sheets that share the same set of bins to be reviewed and confirmed independently, so that each sheet's field observations are applied against its own printed baseline, not a shared one.

#### Acceptance Criteria

1. WHEN two sheets are issued at different times and contain the same bin IDs, THE Reconciler SHALL evaluate each sheet's rows against the printed status and revision captured at the time that sheet was issued.
2. WHEN two sheets with the same bin IDs are confirmed, THE Reconciler SHALL create a separate receipt for each sheet.
3. WHEN the first of two such sheets is confirmed and writes changes to one or more bins, THE Reconciler SHALL reflect the updated bin state when the second sheet is reviewed, not the state at the time the second sheet was issued.

---

### Requirement 9: Confirmation Atomicity

**User Story:** As a system operator, I want all bin writes for a confirmed sheet to be applied in a single atomic transaction, so that partial updates are impossible and the desk is always in a consistent state.

#### Acceptance Criteria

1. THE Reconciler SHALL perform all bin reads, all resolution computations, all bin writes, and the receipt write for a single confirmation within one IndexedDB read-write transaction.
2. WHEN any step within the confirmation transaction fails, THE Reconciler SHALL roll back all writes within that transaction and leave all bins and the receipt store unchanged.
3. WHEN the confirmation request's set of bin IDs does not match the set stored in the sheet, THE Reconciler SHALL reject the request without writing any changes.
4. WHEN all rows resolve successfully within the transaction, THE Reconciler SHALL increment each written bin's revision number by one.
5. THE Reconciler SHALL record the final status, the desk status at review time, the desk revision at review time, the observed reading, and the outcome for every row on the receipt, regardless of whether the row produced a write.
6. WHEN the confirmation request names a sheet ID that is not stored, THE Reconciler SHALL reject it as an unknown sheet without writing any changes.
