# Requirements Document

## Introduction

The "Try a sample sheet" feature lets a judge or evaluator run the complete Paper API flow — desk → sheet → photo import → review → receipt — in a fresh browser with no printer, in under a minute. It uses a pre-bundled sample sheet and photo that already exist in the repository. The sample operates in its own isolated IndexedDB database so the user's real data is never touched.

## Glossary

- **Sample_Mode**: a session-only state in which the app uses the `paper-api-sample` IndexedDB database instead of the real `paper-api` database.
- **Sample_Sheet**: the sheet defined in `public/sample/sample.json`, including its pre-set bins, desk edit, and bundled JPEG photo.
- **Sample_Database**: the IndexedDB database opened as `paper-api-sample` via `openStore('paper-api-sample')`.
- **Real_Database**: the IndexedDB database opened as `paper-api`, which the app uses outside Sample Mode.
- **Store**: the object returned by `openStore()` in `src/store/db.ts`, which exposes all persistence operations.
- **StoreContext**: the React context in `src/app/StoreContext.tsx` that provides the Store to all components.
- **Reader**: the photo-reading pipeline in `src/reader/read.ts`, accessed via `readSheet()`.
- **ReviewScreen**: the React component in `src/app/ReviewScreen.tsx` that handles row-by-row conflict resolution.
- **FIXTURE**: a label applied to a photo that was generated synthetically rather than taken with a camera; `public/sample/fixture-sample-sheet.jpg` is a FIXTURE photo.
- **insertSheet**: a new method on the Store interface that stores a Sheet exactly as given, rejecting duplicates.

## Requirements

### Requirement 1: Isolated Sample Database

**User Story:** As an evaluator, I want the sample to use its own database, so that trying the demo never affects my real stocktake data.

#### Acceptance Criteria

1. WHEN Sample Mode is active, THE Store SHALL read from and write to the `paper-api-sample` IndexedDB database exclusively.
2. WHEN Sample Mode is active, THE Store SHALL never open, read from, or write to the `paper-api` IndexedDB database.
3. WHEN Sample Mode is not active, THE Store SHALL use the `paper-api` IndexedDB database as normal, unchanged by any prior sample session.
4. WHEN the user enters Sample Mode, completes the sample review (applies the receipt), and then leaves Sample Mode, THE Real_Database's bins, sheets, and receipts SHALL be byte-for-byte identical to what they were before Sample Mode was entered.

---

### Requirement 2: insertSheet Store Method

**User Story:** As a developer, I want a store method that inserts a sheet exactly as provided, so that the sample setup can store the pre-defined sheet without altering it.

#### Acceptance Criteria

1. THE Store SHALL expose an `insertSheet(sheet: Sheet): Promise<void>` method.
2. WHEN `insertSheet` is called with a Sheet whose `id` does not already exist in the sheets store, THE Store SHALL persist the Sheet with all fields (`id`, `layout`, `issuedAt`, `rows`) exactly as given, without modification.
3. WHEN `insertSheet` is called with a Sheet whose `id` already exists in the sheets store, THE Store SHALL throw an error and leave the existing Sheet record unchanged.
4. FOR ALL valid Sheet objects `s`, calling `insertSheet(s)` then `getSheet(s.id)` SHALL return a value deeply equal to `s` (round-trip property).
5. FOR ALL valid Sheet objects `s`, after a second `insertSheet(s)` throws, calling `getSheet(s.id)` SHALL return the original `s` unchanged (no partial write, no overwrite).

---

### Requirement 3: Sample Setup Sequence

**User Story:** As an evaluator, I want the sample to set up all required data automatically, so that I can reach the review screen without any manual configuration.

#### Acceptance Criteria

1. WHEN the user enters Sample Mode, THE App SHALL call `store.reset()` on the Sample_Database, which clears all sheets, receipts, and bins and reseeds the bins to their initial values.
2. WHEN the Sample_Database has been reset, THE App SHALL call `insertSheet` with the Sheet from `public/sample/sample.json` to store it exactly as defined (same `id`, `layout`, `issuedAt`, and `rows`).
3. WHEN the Sheet has been stored, THE App SHALL call `setBinStatus('bin-4', 'unavailable')` on the Sample_Database, incrementing bin-4's revision from 1 to 2.
4. WHEN setup is complete, bin-4's revision in the Sample_Database SHALL be 2, while the sheet records bin-4's printed revision as 1, creating a conflict for that row.
5. IF any step of the setup sequence throws an error, THEN THE App SHALL display an error message and SHALL NOT proceed to the photo import step.
6. WHEN the user enters Sample Mode a second time — including after a sample receipt has already been applied — THE App SHALL run the full setup sequence again (reset → insertSheet → setBinStatus), so the same review is presented again from scratch.

---

### Requirement 4: Photo Import Without Shortcuts

**User Story:** As an evaluator, I want the sample to run through the real reader pipeline, so that the demo accurately reflects how the product processes a real photo.

#### Acceptance Criteria

1. WHEN setup completes, THE App SHALL fetch `/sample/fixture-sample-sheet.jpg` as a Blob, then convert it to RGBA via `fileToRGBA`.
2. WHEN the RGBA image is ready, THE App SHALL call `readSheet` on that image using the same code path as a manually uploaded photo.
3. WHEN `readSheet` succeeds, THE App SHALL call `prepareReview` on the Sample_Database using the returned sheet ID and readings.
4. WHEN `prepareReview` returns a `review` result, THE App SHALL pass it to ReviewScreen with `fixture: true` so the FIXTURE label is shown.
5. THE App SHALL NOT pre-compute readings, bypass `readSheet`, or inject results directly into ReviewScreen.
6. IF `readSheet` fails, THEN THE App SHALL display the standard failure message and SHALL NOT proceed to ReviewScreen.

---

### Requirement 5: Row Classifications from the Bundled Photo

**User Story:** As an evaluator, I want the sample to demonstrate all important row classes, so that I can observe agreement, clean edits, conflicts, blanks, and double marks in one flow.

#### Acceptance Criteria

1. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `mark:ready` for bin-1.
2. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `mark:needs-inspection` for bin-2.
3. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `mark:ready` for bin-3.
4. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `mark:needs-inspection` for bin-4.
5. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `blank` for bin-5.
6. WHEN the bundled photo is processed through `readSheet` and `prepareReview` with the Sample_Database state after setup, THE Reader SHALL produce a reading of `double` for bin-6.
7. THE Vitest test suite SHALL include a test in `src/app/sample.test.ts` that reads `public/sample/fixture-sample-sheet.jpg` from disk using Node's `fs` and `jpeg-js`, calls `readSheet`, and asserts that every row's reading matches the `expectedReadings` array in `sample.json` (`mark:ready`, `mark:needs-inspection`, `mark:ready`, `mark:needs-inspection`, `blank`, `double`). This test SHALL NOT be placed in `src/reader/read.test.ts` so the reader's existing tests remain untouched.
8. THE Vitest test suite SHALL include a test in `src/app/sample.test.ts` that: opens a store backed by `fake-indexeddb` via `openStore(randomUUID)`, runs the full setup sequence: `store.reset()`, `store.insertSheet(sampleSheet)`, `store.setBinStatus('bin-4', 'unavailable')`, calls `store.prepareReview(sampleSheet.id, readingsFromAbove)` where `readingsFromAbove` are the six readings asserted in AC 7, and asserts that the returned `ReviewRow` array classifies the rows as: bin-1 `agreement`, bin-2 `clean-edit`, bin-3 `clean-edit`, bin-4 `conflict`, bin-5 `no-observation`, bin-6 `needs-reading`. (Classification is determined by `classify(row.input)` from `src/domain/reconcile.ts`.)

---

### Requirement 6: Sample Mode Banner

**User Story:** As an evaluator, I want a persistent banner while in sample mode, so that I always know I am not touching my real data.

#### Acceptance Criteria

1. WHILE Sample Mode is active, THE App SHALL display a banner containing the text "Sample mode: separate demo data, your own data is untouched".
2. WHILE Sample Mode is active, THE App SHALL display a "Leave sample" button within the banner.
3. WHEN the user clicks "Leave sample", THE App SHALL deactivate Sample Mode and switch back to the Real_Database without reloading the page.
4. WHEN the page is reloaded, THE App SHALL start in normal mode using the Real_Database, regardless of whether the previous session was in Sample Mode.
5. THE App SHALL NOT persist Sample Mode state to IndexedDB, localStorage, or any other durable storage.
6. WHEN the user leaves Sample Mode (via "Leave sample" button), THE App SHALL close any open sample review, receipt, or pending import so that no sample screen remains connected to the Real_Database after the transition.
7. WHEN the user enters Sample Mode, THE App SHALL close any open real review, receipt, or pending import in the Real_Database before switching databases.

---

### Requirement 7: Try a Sample Sheet Button Placement

**User Story:** As an evaluator, I want to start the sample from the Desk tab's "How it works" card, so that I can find the entry point without navigating away from the landing page.

#### Acceptance Criteria

1. THE DeskPanel SHALL render a "Try a sample sheet" button inside the `hero-cta` div, alongside the existing "Start with a sheet" button.
2. WHEN the user clicks "Try a sample sheet", THE App SHALL enter Sample Mode and begin the setup sequence defined in Requirement 3.
3. WHILE Sample Mode setup is in progress, THE "Try a sample sheet" button SHALL be disabled or replaced with a loading indicator so it cannot be clicked twice.
4. WHEN setup and photo reading finish, THE App SHALL switch to the Import & review tab showing the sample review, so the evaluator is taken directly to the review screen without any manual navigation.

---

### Requirement 8: Property-Based Tests for insertSheet

**User Story:** As a developer, I want property-based tests for `insertSheet`, so that round-trip correctness and duplicate rejection are verified across arbitrary Sheet values.

#### Acceptance Criteria

1. THE test suite SHALL include a property-based test in `src/store/db.property.test.ts` that, for any valid `Sheet` object, asserts that `insertSheet(sheet)` followed by `getSheet(sheet.id)` returns a value deeply equal to the original sheet (round-trip property).
2. THE test suite SHALL include a property-based test in `src/store/db.property.test.ts` that, for any valid `Sheet` object, asserts that a second call to `insertSheet` with the same sheet ID throws, and that `getSheet(sheet.id)` still returns the original sheet unchanged after the rejection.
