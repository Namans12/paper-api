# Implementation Plan: Try a Sample Sheet

## Overview

Implement the "Try a sample sheet" feature by layering changes bottom-up: store layer first, then context plumbing, then the sample runner module, and finally the UI wiring. Each task is independently shippable and verifiable.

## Tasks

- [x] 1. Add `name` property and `insertSheet` method to the store, and extend the property test suite
  - Add `name: string` as a read-only property to the `Store` interface in `src/store/db.ts`; set it to `dbName` on the returned store object inside `openStore()`
  - Add `insertSheet(sheet: Sheet): Promise<void>` to the `Store` interface and implement it using a `'readwrite'` transaction on `'sheets'` with `add()` (not `put()`), so a duplicate key causes an IDB `ConstraintError` to propagate to the caller without wrapping
  - Extend `src/store/db.property.test.ts` with two new 50-run property tests:
    - **Property 2: `insertSheet` round-trip** — for any valid `Sheet`, `insertSheet(s)` then `getSheet(s.id)` must deep-equal `s`
    - **Property 3: `insertSheet` duplicate rejection** — for any valid `Sheet`, a second `insertSheet(s)` must throw, and `getSheet(s.id)` must still deep-equal the original `s`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 8.1, 8.2_

- [x] 2. Update `StoreContext` to accept a `dbName` prop and expose `isSample`
  - Change provider state to `{ store: Store; name: string } | null` in `src/app/StoreContext.tsx`
  - Add `dbName?: string` prop to `StoreProvider`; the effect must use a local `opened` variable (captured only when the promise resolves) for cleanup via `opened?.close()`, not a closure-captured value
  - Render "Opening…" when `openedStore === null || openedStore.name !== (dbName ?? DB_NAME)` to prevent children from ever receiving a store whose name does not match the current request
  - Derive `isSample` from `openedStore?.name === 'paper-api-sample'` (from the opened store, not from the prop) and add it to `StoreCtx`
  - Open `BroadcastChannel` with `dbName ?? DB_NAME` so sample-mode mutations do not signal real-mode tabs
  - _Requirements: 1.1, 1.2, 1.3, 6.4, 6.5_

- [x] 3. Create `SampleRunner.ts` and example-based tests (Tests 1–3)
  - Create `src/app/SampleRunner.ts` with a single exported `runSample(store, startImport)` function that:
    - Guards `store.name !== 'paper-api-sample'` and throws immediately if the check fails
    - Fetches `/sample/sample.json`, checks `resp.ok`, then calls `store.reset()`, `store.insertSheet(sampleData.sheet)`, `store.setBinStatus('bin-4', 'unavailable')`
    - Fetches `/sample/${sampleData.photo}`, checks `resp.ok`, converts to RGBA via `fileToRGBA`, then calls `startImport(rgba, 'fixture')`
  - Create `src/app/sample.test.ts` with three tests:
    - **Test 1 (reader accuracy):** read `public/sample/fixture-sample-sheet.jpg` from disk with `fs.readFileSync` + `jpeg-js`, call `readSheet`, assert all 6 readings match `expectedReadings` from `sample.json`
    - **Test 2 (row classifications):** open a `fake-indexeddb` store, run `reset() → insertSheet(sampleSheet) → setBinStatus('bin-4', 'unavailable') → prepareReview(...)`, assert `classify(row.input)` for all 6 rows: `agreement`, `clean-edit`, `clean-edit`, `conflict`, `no-observation`, `needs-reading`
    - **Test 3 (guard):** open a `fake-indexeddb` store with a non-sample name, assert `runSample` throws, assert `store.listBins()` is unchanged
  - _Requirements: 3.1, 3.2, 3.3, 3.5, 4.1, 4.2, 4.5, 5.1–5.8_

- [x] 4. Wire `App.tsx`, `DeskPanel.tsx`, `SheetsPanel.tsx`, and sample banner
  - In `src/app/App.tsx`:
    - Replace `sampleMode: boolean` with `sampleKey: number` (initially `0`); `startSample` increments it, `leaveSample` resets to `0`; both clear `window.location.hash` for `#/receipt/` and `#/print/` prefixes before the state update
    - Pass `dbName={sampleKey > 0 ? 'paper-api-sample' : undefined}` to `StoreProvider`
    - Key `Shell` as `sampleKey === 0 ? 'real' : \`sample-${sampleKey}\`` so it remounts on every mode change
    - Pass `onTrySample={startSample}` and `onLeaveSample={leaveSample}` to `Shell`
    - Inside `Shell`, run a `useEffect` (deps: `[isSample, store]`) that calls `runSample(store, startImport)` when `isSample` is true, managing a `sampleLoading` boolean and catching errors with `setError`
    - Render the sample banner inside `Shell` when `isSample` is true (text: "Sample mode: separate demo data, your own data is untouched"; "Leave sample" button calls `onLeaveSample`)
    - Pass `hidePrint={isSample}` to `SheetsPanel`
  - In `src/app/DeskPanel.tsx`: add `onTrySample?: () => void` and `sampleLoading?: boolean` props; add "Try a sample sheet" button (disabled when `sampleLoading`) in the `hero-cta` div next to "Start with a sheet"
  - In `src/app/SheetsPanel.tsx`: add `hidePrint?: boolean` prop; when true, hide only the Print button on each sheet card (keep all other actions)
  - _Requirements: 3.4, 3.6, 4.3, 4.4, 6.1, 6.2, 6.3, 6.6, 6.7, 7.1, 7.2, 7.3, 7.4_

- [x] 5. Add cross-store isolation test (Test 4) to `src/app/sample.test.ts`
  - Open two `fake-indexeddb` stores with distinct `crypto.randomUUID()` names (`storeA`, `storeB`)
  - On `storeB`: call `store.issueSheet()` and `store.setBinStatus()`; snapshot its bins, sheets, and receipts
  - On `storeA`: run the full sample sequence — `reset() → insertSheet(sampleSheet) → setBinStatus('bin-4', 'unavailable') → prepareReview() → confirm()` — with per-row decisions: bin-2 and bin-3 `accept-paper`, bin-4 `keep-desk`, bin-6 `defer`; assert the `confirm()` result has `kind === 'committed'`
  - Re-fetch `storeB`'s bins, sheets, and receipts and assert they deep-equal the pre-step snapshot
  - This test validates Property 1 (cross-store isolation)
  - _Requirements: 1.4_

- [x] 6. Final checkpoint — ensure all tests pass
  - Run `npm test` and confirm all tests pass, including the new property tests in `db.property.test.ts` and all four tests in `sample.test.ts`
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] }
  ]
}
```
