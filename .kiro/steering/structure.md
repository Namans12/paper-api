# Project Structure

```
/
├── src/
│   ├── domain/          # Pure business logic, no I/O
│   │   ├── types.ts     # All shared types and constants (Bin, Sheet, Reading, etc.)
│   │   └── reconcile.ts # Row classification and resolution logic
│   ├── store/
│   │   ├── db.ts        # IndexedDB store (openStore factory, all DB operations)
│   │   └── ids.ts       # Sheet ID generation
│   ├── sheet/           # Sheet layout and rendering
│   │   ├── layout.ts    # Physical layout constants (box positions, fiducial centres)
│   │   ├── SheetSvg.tsx # SVG print template
│   │   ├── qr.ts        # QR encode/decode helpers
│   │   ├── raster.ts    # RGBA type and rasterisation
│   │   └── simulate.ts  # Synthetic photo generation (FIXTURE)
│   ├── geometry/
│   │   └── homography.ts # Homography and affine-fit math
│   ├── reader/          # Photo reading pipeline
│   │   ├── read.ts      # Main readSheet() entry point
│   │   ├── fiducials.ts # Corner-square detection (Otsu threshold, solid-square finder)
│   │   └── image.ts     # Image utilities (grayscale, downscale, bilinear sample)
│   ├── app/             # React UI
│   │   ├── App.tsx      # Root shell, tab routing, reset
│   │   ├── StoreContext.tsx   # Store provider and useStore hook
│   │   ├── ImportContext.tsx  # Cross-panel import trigger
│   │   ├── DeskPanel.tsx      # Bin status editor
│   │   ├── SheetsPanel.tsx    # Sheet list and issue
│   │   ├── ImportPanel.tsx    # Photo import, review, confirm
│   │   ├── ReviewScreen.tsx   # Row-by-row conflict review UI
│   │   ├── PrintView.tsx      # Printable sheet page (hash-routed)
│   │   ├── ReceiptView.tsx    # Receipt display
│   │   ├── FixtureMaker.tsx   # Synthetic photo tool
│   │   ├── canvas.ts          # Canvas/image helpers for the UI
│   │   ├── fixtureLabel.ts    # FIXTURE watermark logic
│   │   └── styles.css         # All styles
│   └── main.tsx         # React entry point
├── scripts/
│   └── capture-test.ts  # CLI tool for real-photo accuracy testing
├── captures/            # Real test photos + answers.json (gitignored except example)
├── docs/                # Supplementary documentation
├── dist/                # Production build output (git-ignored)
├── index.html           # Vite HTML entry
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Architectural patterns

- **Layer separation**: `domain/` has no imports from `store/`, `app/`, or `reader/`. It only uses `types.ts`. Keep it that way.
- **Store interface**: `db.ts` exports a `Store` interface and an `openStore()` factory. React components access it only through `StoreContext`, never by calling `openStore()` directly.
- **Contexts**: `StoreContext` owns the DB instance and a `bump()` counter to trigger re-fetches. `ImportContext` lets any panel initiate a photo import without prop-drilling.
- **Test files**: co-located with source as `*.test.ts` / `*.test.tsx`. Property tests use the `.property.test.ts` suffix.
- **Hash routing**: no router library. `App.tsx` reads `window.location.hash` for `#/print/<id>` and `#/receipt/<id>` routes.
- **No global state library**: all state is local React state or comes from the store via async calls.
