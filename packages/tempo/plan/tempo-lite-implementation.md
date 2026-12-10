# Implementation Plan: `tempo-kit/lite` (v5.x Opt-In Diet Entry)

> **Target Package**: `tempo-kit` (`packages/tempo`)  
> **Target Release / Branch**: Separate PR after PR #134 is resolved and merged, targeting `v5.2.0` npm publication  
> **SemVer Classification**: **Minor** (`5.2.0`) — purely additive `./lite` subpath export and `#tempo/lite` alias; existing `tempo-kit` and `tempo-kit/core` entry points remain 100% backwards-compatible.  
> **Go / No-Go Gate**: Measured bundle-size reduction of `tempo-kit/lite` vs `tempo-kit/core` and `tempo-kit` (full) must demonstrate a **significant win in reduced byte-size** (raw & gzipped) to justify releasing the new subpath.  
> **Estimated Effort**: **1.5–2 engineering days (~10–14 hours)** across implementation, module-guard verification, bundle-size auditing, tests, and documentation.

---

## 1. Purpose & Strategy

Rather than waiting for `v6.0.0` to introduce breaking changes to `tempo-kit/core`, this plan introduces `tempo-kit/lite` in `v5.x`:

- **`tempo-kit/lite`** becomes the ultra-lean, zero-default-module entry point where all optional capabilities (`ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`, `SandboxModule`, `TermModule`, `ConfigModule`, `GeoModule`) are **strictly opt-in** via `Tempo.use(...)`.
- **`tempo-kit/core`** is refactored into a thin compatibility wrapper around `./lite.index.js` that pre-registers `[SandboxModule, TermModule, ConfigModule, GeoModule]`, preserving full backwards compatibility for existing v5.x callers while carrying a `@deprecated` notice targeting `v6.0.0`.
- **v6 Optionality**: In `v6.0.0`, `tempo-kit/core` can either be removed cleanly after a deprecation window or retained as a legacy alias, while `tempo-kit/lite` consumers experience zero migration churn.

---

## 2. Effort Breakdown

| Phase | Scope | Est. Effort | Complexity |
| :--- | :--- | :--- | :--- |
| **1. Entry Points & Package Wiring** *(Completed)* | `lite.index.ts`, thin `core.index.ts` wrapper, `package.json` (`#tempo/lite`, `./lite`), build/type resolution | 2–3 hrs | Low |
| **2. Opt-In Module & Strippable Feature Audit** *(Completed)* | Verify module guards in bare mode; aggressively audit `tempo-kit` (full) for additional strippable/opt-in features | 4–5 hrs | Medium |
| **3. Bundle & Tree-Shaking Audit** *(Completed — GO)* | Verify `rollup.config.js` / `tsdown` / consumer bundler output size for `tempo-kit/lite` vs `tempo-kit/core` | 2 hrs | Medium |
| **4. Test Suite** *(Completed)* | Unit & fresh-import dist tests for `tempo-kit/lite` (bare + selective `Tempo.use(...)` combinations) | 2–3 hrs | Low–Medium |
| **5. Documentation & Release Prep** *(Completed)* | User docs promoting `tempo-kit/lite`, deprecation notice on `tempo-kit/core`, `llms.txt`, `CHANGELOG.md` | 2 hrs | Low |

---

## 3. Detailed Implementation Steps

### Phase 1: Entry Points & Package Exports *(Completed)*
1. **Create `packages/tempo/src/lite.index.ts`**:
   - Import `Tempo` from `./tempo.class.js`, `getRuntime` and `onRegistryReset` from `#tempo/support`.
   - Register `getRuntime().modules['Tempo'] = Tempo;` and re-register on `onRegistryReset`.
   - Drain `getRuntime().modules['$pendingAutoInstalls']` if present.
   - Re-export `{ enums, Token, Snippet, Match, Default, Guard }` from `#tempo/support`, `{ Interval, type IntervalStep, type IntervalDurationLike }` from `./interval.index.js`, type exports from `./tempo.type.js`, and `*` + `default` from `./tempo.class.js`.
   - Register **no** optional modules (`SandboxModule`, `TermModule`, `ConfigModule`, `GeoModule`, `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`).
2. **Refactor `packages/tempo/src/core.index.ts`**:
   - Add `@deprecated` JSDoc notice recommending `tempo-kit/lite` with explicit `Tempo.use(...)` opt-ins.
   - Import `Tempo` and re-export everything from `./lite.index.js`.
   - Install `coreModules = [SandboxModule, TermModule, ConfigModule, GeoModule]` on load and `onRegistryReset`.
3. **Update `packages/tempo/package.json`**:
   - Add `"#tempo/lite"` under `"imports"` pointing to `./dist/lite.index.js`.
   - Add `"./lite"` under `"exports"` with `"types": "./dist/lite.index.d.ts"`, `"import": "./dist/lite.index.js"`, and `"default": "./dist/lite.index.js"`.
   - Ensure individual opt-in module subpaths (e.g., `./config`, `./geo`, `./term`, `./sandbox`, `./parse`, `./format`, `./mutate`, `./duration`) are cleanly exported so `tempo-kit/lite` consumers can import only what they need.

### Phase 2: Opt-In Module Boundary & Strippable Feature Audit *(Completed)*
1. **Startup & Discovery in Bare Mode** *(Verified)*:
   - Confirmed `new Tempo('2026-09-02T12:00:00Z')` works with zero modules installed (`.iso`, `.ts`, `.toString()`, `.toDateTime()`).
   - Confirmed `Tempo.extend()` throws for missing `SandboxModule`, `Tempo.bootstrap()` rejects for missing `ConfigModule`, and `defineTerm()` / `Tempo.use(Term)` throws for missing `TermModule`.
2. **Selective Composition** *(Verified)*:
   - Verified `FormatModule`, `ParseModule`, `MutateModule`, and `DurationModule` work independently on `tempo-kit/lite`.
3. **Aggressive Audit of `tempo-kit` (Full) for Additional Strippable Features** *(Completed)*:
   - **Immediate `v5.x` opt-in boundary (`tempo-kit/lite`)**: Excludes `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`, `TermsModule`, `SandboxModule`, `TermModule`, `ConfigModule`, and `GeoModule`.
   - **Deferred `v6.0.0` extraction candidates** (static imports in `tempo.class.ts` / `support/*`):
     - `engine.pattern.js` (`8.0 KB` raw) + `support.default.js` (`15.7 KB` raw) + `engine.guard.js`: eagerly imported by `tempo.class.ts` (`setPatterns`), even without `ParseModule`/`FormatModule`.
     - `engine.alias.js` (`6.9 KB` raw): eagerly bound in `tempo.class.ts`, even without `MutateModule`/`TermModule`.
     - `support.init.js` (`23.3 KB` raw) + `international.library.js` (`14.9 KB` raw): locale/discovery init helpers statically coupled to `tempo.class.ts`.
     - `interval.class.js` (`6.8 KB` raw): statically imported and re-exported by `lite.index.ts` / `tempo.class.ts`.

### Phase 3: Bundle & Tree-Shaking Verification *(Completed — GO)*
Measured with Rollup + `@rollup/plugin-node-resolve` + Terser (`@js-temporal/polyfill` externalized):

| Entry | Raw | Minified | Gzipped | vs `tempo-kit` (full) | vs `tempo-kit/core` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `tempo-kit/lite` | `364,896 B` | `136,764 B` | `43,949 B` | **`-46.5%` gzip** | **`-15.2%` gzip** |
| `tempo-kit/core` | `424,180 B` | `160,528 B` | `51,829 B` | `-36.9%` gzip | — |
| `tempo-kit` (full) | `653,071 B` | `256,551 B` | `82,139 B` | — | — |

**Decision:** **GO** — `tempo-kit/lite` cuts **119.8 KB minified (38.2 KB gzipped)** vs `tempo-kit` (full) and **23.8 KB minified (7.9 KB gzipped)** vs `tempo-kit/core`. Deeper `tempo.class.ts` static splits remain deferred to `v6.0.0`.

### Phase 4: Tests *(Completed)*
1. Add `packages/tempo/test/core/lite.core.test.ts` covering:
   - Bare `tempo-kit/lite` instantiation and getters with no modules registered.
   - Explicit error messages when invoking `Tempo.extend()`, `Tempo.bootstrap()`, or `Tempo.use(Term)` without their opt-in modules.
   - Selective opt-in combinations (`FormatModule`, `ParseModule`, `MutateModule`, `DurationModule`, `GeoModule`, `ConfigModule`, `SandboxModule`, `TermModule`).
   - `tempo-kit/core` backwards-compatibility parity (all 4 default modules still active).

### Phase 5: Documentation & Release Notes *(Completed)*
1. Update `packages/tempo/doc/` (Quick Start / Core Concepts / Migration notes) to recommend `tempo-kit/lite` for bundle-sensitive applications and mark `tempo-kit/core` as deprecated for `v6.0.0`.
2. Update `packages/tempo/public/llms.txt` and `packages/tempo/CHANGELOG.md` under the target `5.x` minor release.

---

## 4. Verification Plan
- `npm run build:library && npm run build --workspace=tempo-kit` exits `0` with clean `.d.ts` resolution for `./lite` and `./core`.
- `npm test --workspace=tempo-kit` passes 100% of existing core/full tests plus the new `lite.core.test.ts` suite.
- Consumer import smoke test against built `dist/lite.index.js` confirms `Object.keys` / `getRuntime().modules` contains only `'Tempo'` (no pre-installed optional modules).
