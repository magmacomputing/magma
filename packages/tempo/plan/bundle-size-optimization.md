# Plan: Aggressive Bundle-Size Optimization (`tempo-kit` & `tempo-kit/lite`)

> **Target Package**: `tempo-kit` (`packages/tempo`)  
> **Baseline**: `v5.2.2` (`tempo-kit/lite` at `44,544 B` / `43.5 KiB` [`44.5 KB`] gzipped, **`-47.7%`** vs `tempo-kit`)  
> **SemVer Classification**:
> - **Track A**: **Minor / Patch (`v5.x`)** — purely internal lazy-loading and module decoupling; `tempo-kit/lite`, `tempo-kit`, and `tempo-kit/interval` public contracts remain 100% backwards-compatible.
> - **Track B**: **Major (`v6.0.0`)** — removal or aliasing of deprecated `tempo-kit/core`.
> **Estimated Effort**: **2.5–3.5 engineering days (~18–26 hours)** across 4 small stacked PRs (`~4–7 hrs` each).  
> **Goal**: Reduce static coupling inside `tempo.class.ts`, `support/*`, and `#library` imports to push `tempo-kit/lite` closer to ~20–25 KB gzipped and trim `tempo-kit` (full).

---

## 1. `v5.2.2` Measured Baseline (Rollup + Terser, `@js-temporal/polyfill` & `tslib` externalized)

| Entry | Raw | Minified | Gzipped | vs `tempo-kit` (full) | vs `tempo-kit/core` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `tempo-kit/lite` | `369,388 B` | `138,787 B` | `44,544 B` (`43.5 KiB`) | **`-47.7%` gzip** | **`-16.0%` gzip** |
| `tempo-kit/core` *(deprecated)* | `432,441 B` | `164,141 B` | `53,038 B` (`51.8 KiB`) | `-37.7%` gzip | — |
| `tempo-kit` (full) | `674,199 B` | `265,909 B` | `85,163 B` (`83.2 KiB`) | — | — |

### Top Static Contributors Inside `tempo-kit/lite` (`369.4 KB` Raw)

| Module | Raw Bytes | Target Stack Layer | Notes |
| :--- | ---: | :--- | :--- |
| `packages/tempo/dist/tempo.class.js` | `78,861` | All | Core class + static helpers + init/pattern/alias wiring |
| `packages/tempo/dist/lib/runtime/international.library.js` | `30,240` | PR 3 | `Intl` locale/format/hemisphere helpers |
| `packages/tempo/dist/support/support.plugin.js` | `27,188` | — | Plugin/term/module registration & tuple handling |
| `packages/tempo/dist/support/support.init.js` | `24,958` | PR 3 | Init/discovery/locale bootstrapping |
| `packages/tempo/dist/lib/runtime/proxy.library.js` | `18,231` | PR 4 | Proxy wrappers (`secure`, `proxify`, `delegate`, `indexedArray`, `dynamicProxy`) |
| `packages/tempo/dist/lib/runtime/decorator.library.js` | `17,588` | PR 4 | `@Immutable`, `@Mutable`, `@Serializable`, `@Branded` |
| `packages/tempo/dist/support/support.util.js` | `16,581` | — | Shared support helpers & logging |
| `packages/tempo/dist/support/support.default.js` | `16,507` | PR 1 | `datePattern`, `Snippet`, `Match`, `Default`, `Guard` |
| `packages/tempo/dist/support/support.enum.js` | `13,678` | — | `enums` definitions |
| `packages/tempo/dist/engine/engine.pattern.js` | `8,689` | PR 1 | `PatternCompiler` (pulled in by `Tempo.init` → `setPatterns`) |
| `packages/tempo/dist/engine/engine.alias.js` | `7,184` | PR 2 | `AliasEngine` (pulled in by `tempo.class.ts` even without `MutateModule`/`TermModule`) |

---

## 2. Stacked PR Execution Strategy (`gh-stack`)

Rather than one large refactor PR, execute Track A as **4 small, independently reviewable stacked PRs** using GitHub Stacks (`gh extension install github/gh-stack`):

```text
main ← PR #1 (PatternCompiler + Guard) ← PR #2 (AliasEngine) ← PR #3 (Init/Intl split) ← PR #4 (#library audit)
```

- Every PR stays well under CodeRabbit's 100-file cap (`~5–15` files per layer) and has its own isolated Rollup byte-size delta.
- When PR #1 merges into `main`, GitHub Stacks automatically rebases PR #2 onto `main` and retargets its base branch.

---

## 3. Detailed Phases

### Track A: Non-Breaking Internal Splits (`v5.x` Minor/Patch Safe)

1. **Stack PR 1 — Decouple `PatternCompiler` + `createMasterGuard` + `support.default.js` (`~28 KB` raw)** *(Est. 5–7 hrs)*
   - Move `setPatterns(state)` / `PatternCompiler` / `createMasterGuard` registration behind a lazy hook populated when `ParseModule` or `FormatModule` installs.
   - Verify `Tempo.init()` without `ParseModule`/`FormatModule` does not pull `engine.pattern.js`, `engine.guard.js`, or `support.default.js` into `tempo-kit/lite`.
2. **Stack PR 2 — Decouple `AliasEngine` (`~6.9 KB` raw)** *(Est. 3–4 hrs)*
   - Move `AliasEngine` instantiation out of `tempo.class.ts` so it is only loaded when `MutateModule` or `TermModule` is registered.
3. **Stack PR 3 — Slim `support.init.js` & `international.library.js` Coupling (`~38 KB` raw)** *(Est. 6–8 hrs)*
   - Separate eager locale/Intl metadata helpers used only by `FormatModule`/`ParseModule` from bare `Tempo` construction (`timeZone` + `Temporal.ZonedDateTime`).
4. **Stack PR 4 — Audit `#library` Helpers Imported by `tempo.class.ts`** *(Est. 4–6 hrs)*
   - Audit `proxy.library.js`, `decorator.library.js`, and `reflection.library.js` usage in `tempo.class.ts` to replace heavy runtime wrappers where plain frozen/lightweight primitives suffice.

### Track B: Major-Version Cleanups (`v6.0.0`)
1. **Remove or Alias `tempo-kit/core`**:
   - Drop `core.index.ts` (or alias it to `lite.index.ts`) once the `v5.x` deprecation window closes.

---

## 4. Per-PR Verification Gate
- Measure `raw`, `minified`, and `gzipped` bytes via Rollup + Terser (`@js-temporal/polyfill` externalized) before/after each PR in the stack.
- Run `npm run build:all`, `npm test --workspace=tempo-kit`, and root `npm test` (confirming `lite.core.test.ts` and `constructor.core.test.ts` pass 100%).
- Run local `/review` (`coderabbit review --agent`) on each stack layer before pushing.
