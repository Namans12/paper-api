---
inclusion: fileMatch
fileMatchPattern: ["src/reader/**", "src/sheet/**", "src/geometry/**"]
---
# Photo reader safety (binding)

- Never offer a wrong status as a clean mark. When unsure, return `uncertain` or `double`, or reject the photo with a reason.
- Do not loosen MARK_THRESHOLD, EMPTY_THRESHOLD, INK_RATIO, REGISTRATION_MIN, BOX_HITS_MIN, SIDE_HITS_MIN, MAX_UNREGISTERED_BOXES, the QR agreement tolerance, or the area-ratio check. A change needs a measured real-photo result (`npm run capture-test`) and a new regression test.
- All sheet geometry comes from `src/sheet/layout.ts`. The printed SVG, the test raster and the reader must agree.
- Keep the adversarial tests in `src/reader/read.test.ts` (covered corner squares, merged dark objects) unchanged, and keep the property test passing.
- If real photos fail with `alignment-mismatch` (a curled page), the fix is per-box local re-registration, not looser gates.