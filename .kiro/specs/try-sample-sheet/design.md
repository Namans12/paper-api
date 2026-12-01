# Design Document

## Overview

The "Try a sample sheet" feature lets a user run the complete Paper API flow in a fresh browser with no printer. It uses a pre-bundled sample sheet and JPEG photo from `public/sample/`. The sample runs in its own IndexedDB database (`paper-api-sample`) so the user's real data is never touched.

The feature adds one new Store method (`insertSheet`), one new module (`SampleRunner.ts`), small additions to `StoreContext`, `App.tsx`, and `DeskPanel.tsx`, and two new test files. No code in `src/reader/` or `src/domain/` is changed.

## Architecture

```mermaid
flowchart TD
    subgraph "App.tsx"
        A[sampleKey counter] -->|> 0| B["<StoreProvider dbName='paper-api-sample'>"]
        A -->|=== 0| C["<StoreProvider> (real DB)"]
        B --> D[Shell remounts with new store]
        C --> D
    end

    subgraph "Shell (inside StoreProvider)"
        D --> E[useEffect on sampleKey]
        E -->|first render in sample mode| F[runSample]
        F -->|store.reset + insertSheet + setBinStatus| G[Sample DB setup]
        G -->|fetch JPEG + fileToRGBA| H[startImport]
        H --> I[ImportPanel run() — same path as manual import]
        I --> J[readSheet → prepareReview → ReviewScreen]
    end

    K[DeskPanel] -->|onTrySample click| A
    L[Sample banner] -->|leaveSample click| A
```

The critical architectural constraint is that `runSample` calls the existing `startImport` from `ImportContext` rather than calling `readSheet` or `prepareReview` directly. This guarantees the sample follows the identical code path as a manually-uploaded photo (Requirement 4 AC 2).

## Components and Interfaces

### 1. `insertSheet` — `src/store/db.ts`

**Interface addition:**
```typescript
export interface Store {
  // ... existing methods ...
  name: string; // read-only; set to the dbName the store was opened with
  insertSheet(sheet: Sheet): Promise<void>;
}
```

**Implementation:** A single-object-store transaction on `'sheets'` using `add()`. The IDB `add()` method throws a `ConstraintError` on a duplicate key, which propagates to the caller without any wrapping. `put()` is not used because it would silently overwrite an existing sheet.

```typescript
async insertSheet(sheet: Sheet) {
  const tx = db.transaction('sheets', 'readwrite');
  await tx.store.add(sheet);
  await tx.done;
},
```

The `name` property is set once during `openStore(dbName)` and never changes:

```typescript
const store: Store = {
  name: dbName,
  // ... other methods ...
};
```

### 2. `StoreContext` — `src/app/StoreContext.tsx`

**New prop on `StoreProvider`:**
```typescript
interface StoreProviderProps {
  children: ReactNode;
  dbName?: string; // defaults to DB_NAME ('paper-api')
}
```

**Context value gains `isSample`:**
```typescript
interface StoreCtx {
  store: Store;
  version: number;
  bump(): void;
  isSample: boolean;
}
```

**State shape:** The provider holds `{ store: Store; name: string } | null` — a tuple that keeps the opened store and the name it was opened with together. This prevents serving a stale store during the brief window when `dbName` changes but the new store has not yet opened.

When `dbName` changes:
1. The effect synchronously sets the state to `null`, causing the provider to render "Opening…" rather than serving the stale store to children.
2. `openStore(dbName ?? DB_NAME)` is called. Only after it resolves does the state update to `{ store: newStore, name: dbName ?? DB_NAME }`.
3. The cleanup captures `opened`, a local variable set only when the promise resolves. This guarantees the correct store is closed: on the first run `opened` is `null` (nothing to close), and on subsequent runs it holds the store opened by that specific effect invocation.

```typescript
const [openedStore, setOpenedStore] = useState<{ store: Store; name: string } | null>(null);

useEffect(() => {
  setOpenedStore(null);
  let cancelled = false;
  let opened: Store | null = null;
  const target = dbName ?? DB_NAME;
  openStore(target).then(
    (s) => {
      if (cancelled) { s.close(); return; }
      opened = s;
      setOpenedStore({ store: s, name: target });
    },
    (e) => { if (!cancelled) setError(String(e?.message ?? e)); },
  );
  return () => { cancelled = true; opened?.close(); };
}, [dbName]);
```

The provider renders its "Opening…" state whenever `openedStore === null || openedStore.name !== (dbName ?? DB_NAME)`. This second condition (`openedStore.name !== requested`) ensures that children never receive a store whose name differs from what `App` currently requests — not even for a single render between the `dbName` prop changing and the state being set to `null`. This is a structural guarantee, not a timing assumption.

**`isSample` derivation:** derived from `openedStore?.name === 'paper-api-sample'` — the name of the store that actually opened, not from the requested `dbName` prop. This guarantees `isSample` is only `true` once the sample store is fully open.

**`Shell` key:** `Shell` must be keyed from the name of the store that actually opened, not from the requested mode. `App` derives `isSample` from the opened store and passes it down. `Shell`'s key is `openedStore.name` (equivalently: `isSample ? 'sample' : 'real'` where `isSample` is derived from the opened store). This guarantees that `Shell` only remounts — and therefore `runSample` only runs — after the new store has fully opened and is in context.

**BroadcastChannel:** The `BroadcastChannel` opened inside `StoreProvider` MUST use the same name as the database: `new BroadcastChannel(dbName ?? DB_NAME)`. This prevents sample-mode store changes from signalling tabs that are in real mode and vice versa.

### 3. `App.tsx` — sample mode state and wiring

`App` holds `sampleKey: number` (initially `0`). Sample mode is active when `sampleKey > 0`. `sampleKey` is never persisted; on reload the app always starts in normal mode.

```typescript
function App() {
  const [sampleKey, setSampleKey] = useState(0);
  const startSample = useCallback(() => setSampleKey((k) => k + 1), []);
  const leaveSample = useCallback(() => setSampleKey(0), []);
  const isSample = sampleKey > 0;
  // ...
  return (
    <StoreProvider dbName={isSample ? 'paper-api-sample' : undefined}>
      {print ? <PrintView ... /> : (
        <Shell
          key={sampleKey === 0 ? 'real' : `sample-${sampleKey}`}
          onTrySample={startSample}
          onLeaveSample={leaveSample}
        />
      )}
    </StoreProvider>
  );
}
```

**Re-entry:** `startSample` always increments `sampleKey` even if already in sample mode. Each increment produces a new `Shell` key (`sample-1`, `sample-2`, …), which remounts `Shell` and re-runs the setup effect. This satisfies Requirement 3.6 (re-entry reruns setup).

**Hash-route clearing:** Hash routes (`#/receipt/<id>`, `#/print/<id>`) live in `window.location.hash`, which is not part of React state and is not cleared by remounting `Shell`. Therefore:

- **On entering sample mode** (inside `startSample`, before the state update takes effect): clear any active hash route with `if (window.location.hash.startsWith('#/receipt/') || window.location.hash.startsWith('#/print/')) window.location.hash = ''`.
- **On leaving sample mode** (inside `leaveSample`): same hash-clearing logic before `setSampleKey(0)`.

**Print button in sample mode:** When `isSample` is true, only the Print button on each sheet card in `SheetsPanel` must be hidden — the "Issue new sheet" button must remain visible and functional. Rationale: a print link opens `#/print/<id>` in a new tab that starts in real mode and would show "Sheet not found" because the sample sheet exists only in `paper-api-sample`. The fix is scoped to the Print button alone. `SheetsPanel` receives a new optional `hidePrint?: boolean` prop; when true, the Print button (`window.open('#/print/...')`) on each sheet card is hidden, but `issueBtn` and all other actions (Make FIXTURE photo, Receipt) remain visible.

Passing a key to `Shell` based on `sampleKey` unmounts and remounts it when the mode toggles. This clears all in-flight React state — `pending`, `tab`, `resetKey`, any open review or receipt — fulfilling R6 AC 6 and R6 AC 7 without ad-hoc cleanup logic.

### 4. Sample banner

Rendered inside `Shell` when `isSample` is true. It reads `isSample` from `useStore()`. The "Leave sample" button calls the `onLeaveSample` prop passed down from `App`.

```tsx
{isSample && (
  <div className="banner banner-info sample-banner" role="status">
    <span>Sample mode: separate demo data, your own data is untouched</span>
    <button type="button" onClick={onLeaveSample}>Leave sample</button>
  </div>
)}
```

The banner appears at the top of the main content area, above the tab panels.

### 5. `SampleRunner.ts` — `src/app/SampleRunner.ts` (new)

A single exported async function:

```typescript
import type { Store } from '../store/db';
import type { RGBA } from '../sheet/raster';
import { fileToRGBA } from './canvas';
import type { ImportSource } from './ImportContext';
import type { Sheet } from '../domain/types';

export async function runSample(
  store: Store,
  startImport: (img: RGBA, source: ImportSource) => void,
): Promise<void> {
  if (store.name !== 'paper-api-sample') {
    throw new Error('runSample must only be called with the sample store');
  }
  const jsonResp = await fetch('/sample/sample.json');
  if (!jsonResp.ok) throw new Error(`Failed to fetch sample.json: ${jsonResp.status}`);
  const sampleData = await jsonResp.json();
  await store.reset();
  await store.insertSheet(sampleData.sheet as Sheet);
  await store.setBinStatus('bin-4', 'unavailable');
  const photoResp = await fetch(`/sample/${sampleData.photo}`);
  if (!photoResp.ok) throw new Error(`Failed to fetch sample photo: ${photoResp.status}`);
  const blob = await photoResp.blob();
  const rgba = await fileToRGBA(blob);
  startImport(rgba, 'fixture');
}
```

**Safety guard:** `runSample` checks `store.name === 'paper-api-sample'` as its first statement and throws immediately if the check fails. This prevents accidental invocation against the real database even if `App`'s mode logic has a bug.

**No JSON import from `public/`:** `sample.json` is fetched at runtime via `fetch('/sample/sample.json')` rather than imported as an ES module. Vite warns against importing files from `public/` in JS, and `tsconfig` has no `resolveJsonModule`.

`SampleRunner.ts` imports from `src/store/db.ts` (types only), `src/app/canvas.ts`, `src/domain/types.ts`, and `src/app/ImportContext.tsx` (the `ImportSource` type). It does not import from `src/reader/` or `src/domain/reconcile.ts`.

### 6. `DeskPanel` changes — `src/app/DeskPanel.tsx`

Two new optional props:

```typescript
export function DeskPanel({
  onNavigate,
  onTrySample,
  sampleLoading,
}: {
  onNavigate?: (t: Tab) => void;
  onTrySample?: () => void;
  sampleLoading?: boolean;
}) { ... }
```

The `hero-cta` div gains the new button alongside the existing one:

```tsx
<div className="hero-cta">
  <button type="button" className="primary" onClick={() => onNavigate?.('sheets')}>
    Start with a sheet <Icon.Arrow size={16} />
  </button>
  {onTrySample && (
    <button type="button" onClick={onTrySample} disabled={sampleLoading}>
      {sampleLoading ? 'Setting up…' : 'Try a sample sheet'}
    </button>
  )}
</div>
```

### 7. Shell wiring — `src/app/App.tsx`

`Shell` gains two new props: `onTrySample` and `onLeaveSample`. It manages a `sampleLoading` boolean that is set to `true` when `onTrySample` is clicked and cleared once `runSample` resolves or rejects. Because `Shell` is remounted when `sampleKey` changes, the `sampleLoading` state is naturally reset on each transition.

The `useEffect` that launches `runSample` runs after the sample `StoreProvider` mounts. Because `Shell` is keyed to `openedStore.name` (resolved by `StoreProvider`), `Shell` only mounts — and this effect only runs — after the new store is fully open and in context. There is no race where `store` could be the old real store.

```typescript
// Inside Shell (only reached when isSample === true)
const { store, isSample } = useStore();
const { startImport } = useImport(); // from ImportContext

useEffect(() => {
  if (!isSample) return;
  setSampleLoading(true);
  runSample(store, startImport)
    .catch((e) => setError(String(e)))
    .finally(() => setSampleLoading(false));
}, [isSample, store]); // store is stable for the lifetime of this Shell mount
```

`startImport` (from `ImportContext`) already calls `setTab('import')`, so the app navigates to the Import & review tab automatically — no additional navigation logic is needed.

## Data Models

No new persistent data models. The existing `Sheet` type (from `src/domain/types.ts`) is used by `insertSheet` without modification.

The `sample.json` file defines:
- `sheet`: a `Sheet` object with a fixed `id`, `layout`, `issuedAt`, and 6 `IssuedRow` values.
- `deskEdit`: the `setBinStatus` call to apply after inserting the sheet (`bin-4` → `unavailable`).
- `expectedReadings`: the 6 readings that `readSheet` must return for the bundled JPEG.

The `StoreCtx` interface gains one boolean field (`isSample`) with no persistence impact.

**Store interface diff:**
```typescript
// New field and method added to the Store interface in src/store/db.ts
name: string; // read-only; the dbName the store was opened with
insertSheet(sheet: Sheet): Promise<void>;
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Cross-store isolation

*For any* two distinct store names `A` and `B`, any write operation (insertSheet, setBinStatus, issueSheet, confirm) performed via a store opened with name `A` SHALL leave the state of a store opened with name `B` byte-for-byte unchanged.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

### Property 2: `insertSheet` round-trip

*For any* valid `Sheet` object `s`, calling `insertSheet(s)` on a store that does not already contain `s.id`, then calling `getSheet(s.id)`, SHALL return a value deeply equal to `s`.

**Validates: Requirements 2.2, 2.4, 8.1**

### Property 3: `insertSheet` duplicate rejection with no overwrite

*For any* valid `Sheet` object `s`, after `insertSheet(s)` has succeeded once, a second call to `insertSheet(s)` SHALL throw, and a subsequent call to `getSheet(s.id)` SHALL still return the original `s` unchanged — no partial write, no overwrite.

**Validates: Requirements 2.3, 2.5, 8.2**

## Error Handling

| Failure point | Behaviour |
|---|---|
| `store.name !== 'paper-api-sample'` on `runSample` entry | `runSample` throws `'runSample must only be called with the sample store'`; Shell catches it and displays an error |
| `fetch('/sample/sample.json')` returns non-2xx | `runSample` throws; Shell catches it and displays an error |
| `store.reset()` throws | `runSample` throws; Shell catches it, sets an error message, does not proceed to photo fetch |
| `store.insertSheet()` throws (unexpected) | Same as above |
| `store.setBinStatus()` throws | Same as above |
| `fetch('/sample/<photo>')` returns non-2xx or network error | `runSample` throws; Shell catches it and displays an error |
| `fileToRGBA(blob)` throws | `runSample` throws; Shell catches and displays an error |
| `readSheet` returns `ok: false` | Handled by the existing `ImportPanel.run()` error path; standard failure message is shown |
| `insertSheet` duplicate key | IDB `ConstraintError` propagates to the caller (no wrapping); the first insert's data is preserved |
| `StoreProvider` fails to open the sample DB | Existing `StoreProvider` error UI: "Could not open the local database: …" |

No new error types are introduced. All failure paths surface through existing UI error display patterns already in `Shell` and `ImportPanel`.

## Testing Strategy

### Unit / example-based tests — `src/app/sample.test.ts` (new)

**Test 1 — reader accuracy on the bundled JPEG:**
```
1. fs.readFileSync('public/sample/fixture-sample-sheet.jpg')
2. Decode with jpeg-js to get RGBA pixel data
3. Call readSheet(rgba)
4. Assert result.ok === true
5. Assert result.rows[i].reading matches expectedReadings[i] for all 6 rows
   (mark:ready, mark:needs-inspection, mark:ready, mark:needs-inspection, blank, double)
```
This test stays in `sample.test.ts` and does not modify `src/reader/read.test.ts`.

**Test 2 — setup sequence produces correct row classifications:**
```
1. openStore(crypto.randomUUID()) via fake-indexeddb
2. store.reset()
3. store.insertSheet(sampleSheet) — load sample.json with JSON.parse(fs.readFileSync('public/sample/sample.json', 'utf8'))
4. store.setBinStatus('bin-4', 'unavailable')
5. store.prepareReview(sampleSheet.id, readingsFromTest1)
6. For each ReviewRow, assert classify(row.input):
   bin-1 → agreement, bin-2 → clean-edit, bin-3 → clean-edit,
   bin-4 → conflict, bin-5 → no-observation, bin-6 → needs-reading
```
Both Test 1 and Test 2 read files with `fs.readFileSync` (Node), not via `fetch`. This is consistent with how the JPEG is read in Test 1.

**Test 3 — `runSample` guard rejects non-sample store:**
```
1. openStore(crypto.randomUUID()) via fake-indexeddb  — name is NOT 'paper-api-sample'
2. Call runSample(store, () => {})
3. Assert it throws (the guard fires)
4. Assert store.listBins() still returns the seed bins (store was not modified)
```

**Test 4 — cross-store isolation (Property 1):**
```
1. Open two fake-indexeddb stores with distinct names (crypto.randomUUID() each) — call them storeA and storeB.
2. On storeB: issue a sheet via store.issueSheet() and edit a bin with store.setBinStatus().
3. Snapshot storeB: capture bins, sheets, and receipts arrays.
4. Run the full sample sequence on storeA: reset() → insertSheet(sampleSheet) →
   setBinStatus('bin-4', 'unavailable') → prepareReview() → confirm() with the
   following per-row decisions:
     - bin-1: {} (agreement, no decision needed)
     - bin-2: { choice: 'accept-paper' } (clean-edit)
     - bin-3: { choice: 'accept-paper' } (clean-edit)
     - bin-4: { choice: 'keep-desk' } (conflict)
     - bin-5: {} (no-observation, no decision needed)
     - bin-6: { choice: 'defer' } (needs-reading — must have a decision or confirm() returns unresolved)
   Assert that the confirm() result has kind === 'committed' before proceeding.
5. After the sample confirm, re-fetch bins, sheets, and receipts from storeB.
6. Assert they deep-equal the snapshot from step 3.
```
This test validates Requirement 1 AC 4 (the isolation invariant) and is tagged as "Property 1: Cross-store isolation".

### Property-based tests — `src/store/db.property.test.ts` (extend)

**Property 2 test** — `insertSheet` round-trip:
- Arbitrary: a valid `Sheet` with an arbitrary `id` (10-char alphanumeric), `issuedAt` (ISO string), and `rows` array of 1–10 `IssuedRow` values with arbitrary `binId`, `label`, `printedStatus`, and `printedRev`.
- Opens a fresh fake-indexeddb store per run.
- Asserts `(await store.getSheet(s.id))` deep-equals `s`.
- 50 runs (matching existing property tests) via `fast-check`.
- Tag: `Feature: try-sample-sheet, Property 2: insertSheet round-trip`

**Property 3 test** — `insertSheet` duplicate rejection:
- Same arbitrary `Sheet` generator.
- First `insertSheet(s)` succeeds.
- Second `insertSheet(s)` is awaited and expected to throw.
- After the throw, `getSheet(s.id)` must deep-equal the original `s`.
- 50 runs (matching existing property tests).
- Tag: `Feature: try-sample-sheet, Property 3: insertSheet duplicate rejection with no overwrite`

Both property tests use `fake-indexeddb` (already a dev dependency) so they run in the Node environment under Vitest without a browser. The test file already imports `fake-indexeddb/auto` at the top, so no new setup is needed.

### What is not property-tested

The sample setup sequence (Requirement 3), banner rendering (Requirement 6), button placement (Requirement 7), and the `readSheet` pipeline (Requirement 4–5) are either UI integration behaviors, one-shot DOM/fetch operations, or already covered by the existing reader property test (`src/reader/read.property.test.ts`). These are tested with the example-based tests above plus existing tests.
