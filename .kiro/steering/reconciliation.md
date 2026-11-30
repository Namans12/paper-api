---
inclusion: fileMatch
fileMatchPattern: ["src/domain/**", "src/store/**", "src/app/review-model.ts", "src/app/ReviewScreen.tsx"]
---
# Reconciliation rules (binding)

Words we use:
- **Blank row**: no box marked. The volunteer made no observation. Keep the desk value.
- **Explicit mark**: exactly one box clearly marked. It is a fresh observation, even when it equals the printed value.
- **Deferred row**: the reviewer chose a physical recheck. Keep the desk value and record the deferral on the receipt.
- **Desk changed**: the bin's current revision differs from the revision printed on the sheet.

Rules:
1. A mark that equals the desk value is an agreement. Never rewrite the bin.
2. A mark that differs, when the desk did not change, is a clean edit. Apply it unless the reviewer keeps the desk value.
3. A mark that differs, when the desk did change, is a conflict. A person must choose: keep desk, accept paper, or defer.
4. A double or unclear mark needs a person to read it from the crop, or to defer the row.
5. Never apply an unresolved row. Never silently overwrite a desk edit.
6. One confirmation is one IndexedDB read-write transaction over bins, sheets and receipts. It recomputes every resolution from stored data. If any reviewed bin changed, it writes nothing and returns the bin for fresh review. The receipt is keyed by sheet ID, so each sheet gets at most one receipt.
7. Any rule change needs an example test in `src/domain/reconcile.test.ts`, and the invariants in `src/store/db.property.test.ts` must still pass.

The acceptance examples are in `docs/acceptance-examples.md`.