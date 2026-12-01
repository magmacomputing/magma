# Implementation Plan: Plugin Build Pipeline Modernization (`tsup` → `tsdown`) & Config Rationalization

> **Status**: Proposed (Scheduled alongside `tempo-kit@5.1.0` work)
> **Target Scope**: `packages/plugins/*` (all 14 community plugins) & root `package.json`
> **Estimated Effort**: **~2.5–3.5 hours (~0.5 engineering days)**
> - **Shared Config & Rollup Plugin (`tsdown.shared.ts`)**: ~1 hour
> - **Mechanical Swap Across 14 Plugins + `tempo-cli` Audit**: ~45 minutes
> - **`plugin-ai` & `plugin-geo` Config Rationalization**: ~30–45 minutes
> - **Full Build, Test & IIFE Bundle Verification**: ~30–45 minutes
> **SemVer Classification**: **None / Internal Tooling (Patch if a plugin's `dist` changes)** — Pure build-pipeline migration producing identical ESM (`dist/*.js`), browser IIFE (`dist/*.global.min.js`), and TypeScript declaration (`dist/*.d.ts`) outputs with zero breaking changes to any public API. *(If `mapper.library.js` is re-exported from `tempo-kit/library` to rationalize `plugin-geo`, that additive export folds cleanly into `tempo-kit@5.1.0` Minor.)*

---

## 1. Motivation

- `tsup` is in maintenance mode; its authors and the VoidZero team built **`tsdown`** (powered by **Rolldown**, Rust) as its direct successor.
- All 14 plugins in `packages/plugins/*` already share a single centralized config (`packages/plugins/tsup.shared.ts`), while `tempo-kit` uses Rollup and `tempo-lib` uses pure `tsc`.
- Migrating to `tsdown` unifies the monorepo onto the Rollup/Rolldown plugin ecosystem, accelerates plugin builds, and eliminates two of the three custom esbuild workaround plugins currently in `tsup.shared.ts`.

---

## 2. Shared Architecture (`packages/plugins/tsdown.shared.ts`)

Replace `packages/plugins/tsup.shared.ts` with a `createPluginConfig(options)` factory returning a clean two-target array (`[esmConfig, iifeConfig]`, or `[esmConfig]` when `formats: ['esm']`):

1. **Eliminate `iife-globals` esbuild plugin**: Use native Rolldown `outputOptions.globals` (`@js-temporal/polyfill` → `Temporal`, `tempo-kit` → `Magma.Tempo`, `tempo-kit/plugin/sdk` → `Magma.pluginSdk`, `tempo-kit/plugin` → `Magma.plugin`).
2. **Eliminate `esm-external` esbuild plugin**: Separate `esmConfig` (`external: [/^tempo-kit/, /^@magmacomputing\/tempo/]`, `minify: false`) from `iifeConfig` (`noExternal` for plugin SDK wrapper, `minify: true`, `globalName: \`Magma.plugins.${pkgName}\``, `.global.min.js` extension).
3. **Port `auto-inject-version` to a ~15-line Rollup/Rolldown plugin**: Standard `resolveId` + `load` hooks injecting each plugin's `package.json` `version` into `definePlugin` / `defineTerm`.

---

## 3. Plugin Config Rationalization

Audit of the 3 plugins that currently diverge from the standard 5-line config:

| Plugin | Current Divergence | Rationalization Action |
| :--- | :--- | :--- |
| **`plugin-ai`** | `dts: true` alongside `"build": "tsup && tsc"` | **Remove `dts: true`** (redundant — `tsc` already emits and overwrites all `.d.ts` files). |
| **`plugin-batch`** | `format: ['esm']` (Node `worker_threads` plugin) | **Keep** via `createPluginConfig({ entry: ['src/index.ts', 'src/install.ts', 'src/worker.ts'], formats: ['esm'] })`. |
| **`plugin-geo`** | 25 lines of `dts.compilerOptions.paths` + `noExternal: [/^tempo-lib/, ...]` + `tsc --noEmit` | Switch `isString`/`isNumber`/`isObject`/`isText`/`isSafeKey`/`MutableObject` imports in `geo/src/index.ts` to `tempo-kit/library`. Evaluate moving/re-exporting `mapper.library.js` (runtime/server/browser) so `geo` drops its private `tempo-lib/*` dependency and uses standard `"tsdown && tsc"` like all other 13 plugins. |

### Target Uniform Plugin Pattern
- Every plugin's `package.json`: `"build": "tsdown && tsc"` (zero bundler `.d.ts` reliance).
- Every plugin's `tsdown.config.ts`: 3–5 lines calling `createPluginConfig(...)`.

---

## 4. Migration Steps

1. **Dependencies**: Swap `"tsup": "^9.0.0"` → `"tsdown": "^0.23.7"` in root `package.json` and run `npm run lock:sync`.
2. **Shared Helper**: Create `packages/plugins/tsdown.shared.ts` and remove `packages/plugins/tsup.shared.ts`.
3. **14 Plugins**: Replace each `packages/plugins/<name>/tsup.config.ts` with `tsdown.config.ts`, update `"build"` scripts in each plugin's `package.json`, and rationalize `plugin-ai` & `plugin-geo`.
4. **Tooling Check**: Audit `packages/tempo-cli/` and `packages/plugins/.bin/` for any hardcoded references to `tsup` or `tsup.config.ts`.

---

## 5. Verification Plan

1. `npm run build:plugins` — verify all 14 plugins build cleanly (ESM `.js`, IIFE `.global.min.js`, and `tsc` `.d.ts`).
2. Compare output file lists (`dist/*`) across all 14 plugins against `package.json` `"exports"` maps (ensuring zero missing entrypoints or broken `.global.min.js` filenames).
3. Verify `auto-inject-version` stamps the exact `package.json` version into built plugin ESM & IIFE outputs.
4. Smoke-test browser IIFE global bindings (`Magma.plugins.<name>`) for at least `cultural`, `dialects`, and `celestial`.
5. Run full plugin tests & docs build:
   - `npm run test:plugins` (or per-workspace `vitest`)
   - `node packages/plugins/.bin/check-plugins.mjs main`
   - `npm run docs:build --workspace=tempo-kit`
