# Tech Stack

## Runtime & language

- **Node 22** (development only; the app itself runs entirely in the browser)
- **TypeScript 5** — strict mode, `noEmit`, `isolatedModules`, target ES2022
- **React 18** (JSX transform via `react-jsx`)

## Build system

- **Vite 5** with `@vitejs/plugin-react`
- **Vitest 2** for unit and property tests (runs in Node environment, globals enabled)

## Key libraries

| Library | Purpose |
|---|---|
| `idb` | Typed IndexedDB wrapper for all persistence |
| `jsqr` | QR code decoding from pixel data |
| `qrcode` | QR code generation (sheet printing) |
| `fast-check` | Property-based testing |
| `fake-indexeddb` | In-memory IndexedDB for tests |
| `pngjs` / `jpeg-js` | Image decoding in scripts/capture-test |
| `tsx` | Running TypeScript scripts directly |

## Common commands

```bash
npm run dev          # start Vite dev server
npm run build        # typecheck + Vite production build
npm run preview      # serve the dist/ build locally
npm test             # run all Vitest unit/property tests
npm run typecheck    # tsc --noEmit only
npm run capture-test # real-photo accuracy test (requires captures/answers.json)
```

## TypeScript notes

- Path resolution uses `moduleResolution: bundler`
- `vitest/globals` and `node` types are included globally (no per-file imports needed for `describe`, `it`, `expect`)
- `scripts/` and `vite.config.ts` are included in the TS project alongside `src/`
