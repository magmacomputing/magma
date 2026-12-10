# Plan: Aggressive Bundle-Size Optimization (`tempo-kit` & `tempo-kit/lite`)

> **Target Package**: `tempo-kit` (`packages/tempo`)  
> **Baseline**: `v5.2.0` (`tempo-kit/lite` launched at `43.9 KB` gzipped, `-46.5%` vs `tempo-kit`)  
> **Goal**: Audit and reduce static internal coupling inside `tempo.class.ts`, `support/*`, and `#library` imports to push `tempo-kit/lite` closer to ~20–25 KB gzipped and trim `tempo-kit` (full) without breaking `tempo-kit/lite`'s public contract.

---

## 1. `v5.2.0` Measured Baseline (Rollup + Terser, `@js-temporal/polyfill` externalized)

| Entry | Raw | Minified | Gzipped | vs `tempo-kit` (full) | vs `tempo-kit/core` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `tempo-kit/lite` | `364,896 B` | `136,764 B` | `43,949 B` | **`-46.5%` gzip** | **`-15.2%` gzip** |
| `tempo-kit/core` *(deprecated)* | `424,180 B` | `160,528 B` | `51,829 B` | `-36.9%` gzip | — |
| `tempo-kit` (full) | `653,071 B` | `256,551 B` | `82,139 B` | — | — |

### Top Static Contributors Inside `tempo-kit/lite` (`364.9 KB` Raw)

| Module | Raw Bytes | Notes |
| :--- | ---: | :--- |
| `packages/tempo/dist/tempo.class.js` | `74,528` | Core class + static helpers + init/pattern/alias wiring |
| `packages/tempo/dist/support/support.init.js` | `23,251` | Init/discovery/locale bootstrapping |
| `packages/tempo/dist/support/support.plugin.js` | `18,346` | Plugin/term/module registration & tuple handling |
| `packages/tempo/dist/lib/runtime/proxy.library.js` | `15,805` | Proxy wrappers (`secure`, `proxify`, `delegate`, `indexedArray`, `dynamicProxy`) |
| `packages/tempo/dist/support/support.default.js` | `15,708` | `datePattern`, `Snippet`, `Match`, `Default`, `Guard` |
| `packages/tempo/dist/lib/runtime/international.library.js` | `14,949` | `Intl` locale/format/hemisphere helpers |
| `packages/tempo/dist/lib/runtime/decorator.library.js` | `13,036` | `@Immutable`, `@Mutable`, `@Serializable`, `@Branded` |
| `packages/tempo/dist/support/support.enum.js` | `13,015` | `enums` definitions |
| `packages/tempo/dist/support/support.util.js` | `11,950` | Shared support helpers & logging |
| `packages/tempo/dist/engine/engine.pattern.js` | `8,030` | `PatternCompiler` (pulled in by `Tempo.init` → `setPatterns`) |
| `packages/tempo/dist/engine/engine.alias.js` | `6,886` | `AliasEngine` (pulled in by `tempo.class.ts` even without `MutateModule`/`TermModule`) |

---

## 2. Candidate Extractions & Refactors

### Track A: Non-Breaking Internal Splits (`v5.x` Minor/Patch Safe)
These shrink `tempo-kit/lite` transparently for callers who already import `tempo-kit/lite` and opt in via `Tempo.use(...)`:

1. **Decouple `PatternCompiler` + `createMasterGuard` + `support.default.js` (`~28 KB` raw)**
   - Currently `Tempo.init()` calls `setPatterns(state)` unconditionally, pulling `engine.pattern.js`, `engine.guard.js`, and `support.default.js` into `tempo.class.ts`.
   - Defer `setPatterns` / `PatternCompiler` registration to `ParseModule` / `FormatModule` (or a lazy hook registered when those modules install).
2. **Decouple `AliasEngine` (`~6.9 KB` raw)**
   - Move `AliasEngine` instantiation out of `tempo.class.ts` so it is only pulled in when `MutateModule` or `TermModule` is registered.
3. **Slim `support.init.js` & `international.library.js` Coupling (`~38 KB` raw)**
   - Separate eager locale/Intl metadata helpers used only by `FormatModule`/`ParseModule` from bare `Tempo` construction (`timeZone` + `Temporal.ZonedDateTime`).
4. **Audit `#library` Helpers Imported by `tempo.class.ts`**
   - Audit `proxy.library.js`, `decorator.library.js`, and `reflection.library.js` usage in `tempo.class.ts` to replace heavy runtime wrappers where plain frozen/lightweight primitives suffice.

### Track B: Major-Version Cleanups (`v6.0.0` Candidates)
1. **Remove or Alias `tempo-kit/core`**:
   - Drop `core.index.ts` (or alias it to `lite.index.ts`) once the `v5.x` deprecation window closes.

---

## 3. Verification Criteria
- Measure `raw`, `minified`, and `gzipped` bytes via Rollup + Terser after each Track A split.
- Verify `npm run build:all && npm test` (including `lite.core.test.ts` and `constructor.core.test.ts`) passes 100%.
