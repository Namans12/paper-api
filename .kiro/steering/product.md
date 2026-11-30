# Product: Paper API

Paper API bridges a stocktake desk (digital) and a stocktake sheet (paper). It prints a sheet that records each bin's status and revision at the moment of printing, reads a phone photo of the marked sheet using computer-vision, and shows every conflict between what was printed, what the desk now says, and what the person wrote. A reviewer resolves each row (keep desk / accept paper / defer) and applies all changes in one transaction, producing a receipt.

## Core concepts

- **Bin**: a stockable item with a status (`ready` | `needs-inspection` | `unavailable`) and a monotonic revision number.
- **Sheet**: a snapshot of all bin statuses at issue time, identified by a unique ID encoded in a QR code on the printed page.
- **Reading**: what the photo shows for one row (`blank` | `mark` | `double` | `uncertain`).
- **Row class**: `no-observation` | `agreement` | `clean-edit` | `conflict` | `needs-reading`.
- **Receipt**: the immutable record of a confirmed batch of changes.

## Key safety rules

- Unclear marks (`double`, `uncertain`) always require human review; they are never auto-applied.
- If the photo cannot be identified or aligned, it is rejected rather than guessed at.
- If the desk changed while reviewing, affected rows re-enter review.
- Each sheet produces exactly one receipt. Re-importing an applied sheet shows the original receipt and changes nothing.
- All data lives in the browser only (IndexedDB `paper-api`). No network calls, no accounts.
