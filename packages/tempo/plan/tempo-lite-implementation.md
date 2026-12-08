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
| **1. Entry Points & Package Wiring** | `lite.index.ts`, thin `core.index.ts` wrapper, `package.json` (`#tempo/lite`, `./lite`), build/type resolution | 2–3 hrs | Low |
| **2. Opt-In Module & Strippable Feature Audit** | Verify module guards in bare mode; aggressively audit `tempo-kit` (full) for additional strippable/opt-in features | 4–5 hrs | Medium |
| **3. Bundle & Tree-Shaking Audit** | Verify `rollup.config.js` / `tsdown` / consumer bundler output size for `tempo-kit/lite` vs `tempo-kit/core` | 2 hrs | Medium |
| **4. Test Suite** | Unit & fresh-import dist tests for `tempo-kit/lite` (bare + selective `Tempo.use(...)` combinations) | 2–3 hrs | Low–Medium |
| **5. Documentation & Release Prep** | User docs promoting `tempo-kit/lite`, deprecation notice on `tempo-kit/core`, `llms.txt`, `CHANGELOG.md` | 2 hrs | Low |

---

## 3. Detailed Implementation Steps

### Phase 1: Entry Points & Package Exports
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

### Phase 2: Opt-In Module Boundary & Strippable Feature Audit
1. **Startup & Discovery in Bare Mode**:
   - Confirm `new Tempo(...)` works with zero modules installed (UTC/zone/ISO getters, `.toString()`, `.toDateTime()`, `.ts`, `.iso`).
   - Confirm `Tempo.init({ geo: ... })` warns cleanly after startup when `GeoModule` is absent (already guarded in `support.init.ts`), and `Tempo.bootstrap()` / `Tempo.extend()` / `Tempo.use(Term)` throw clear, actionable errors telling the caller which module to register (`ConfigModule`, `SandboxModule`, `TermModule`).
2. **Selective Composition**:
   - Verify common minimal combinations work independently:
     - `lite` + `FormatModule`
     - `lite` + `ParseModule`
     - `lite` + `MutateModule`
     - `lite` + `DurationModule`
     - `lite` + `TermModule` + custom `Term`
3. **Aggressive Audit of `tempo-kit` (Full) for Additional Strippable Features**:
   - Audit `tempo.index.ts`, `tempo.class.ts`, `support/*`, and `engine/*` to identify any non-essential or heavyweight capabilities still pulled in eagerly by `tempo-kit` (full) or shared `tempo.class.ts` imports—for example:
     - Default civic terms (`TermsModule`: `QuarterTerm`, `SeasonTerm`, `TimelineTerm`) vs. `TermModule` engine.
     - Config file discovery (`ConfigModule`), geolocation (`GeoModule`), benchmarking (`BenchmarkModule`), and sandbox/cloning (`SandboxModule`).
     - Localized snippet/pattern generation, legacy v4/alias tables, or heavy `#library` utilities pulled into `tempo.class.ts` statically.
   - Classify each candidate into:
     - **Immediate `v5.x` opt-in boundary** (excluded from `tempo-kit/lite`, kept in `tempo-kit`).
     - **Deferred `v6.0.0` extraction** (features requiring breaking removal from `tempo-kit` full or deeper `tempo.class.ts` refactoring).

### Phase 3: Bundle & Tree-Shaking Verification
1. Run `npm run build --workspace=tempo-kit` and inspect emitted `dist/lite.index.js` and `dist/core.index.js`.
2. Measure tree-shaken consumer bundle sizes (e.g., via Rollup/esbuild) for:
   - `import { Tempo } from 'tempo-kit/lite'`
   - `import { Tempo } from 'tempo-kit/core'`
   - `import { Tempo } from 'tempo-kit'`
3. Record raw and gzipped byte comparisons in the PR description as the explicit **Go / No-Go** metric; proceed only if the byte-size reduction over `tempo-kit/core` and `tempo-kit` is substantial enough to justify a new public subpath.
4. Note any static imports inside `tempo.class.ts` that still pull shared engine/support code, and record any deeper internal splits that remain deferred to `v6.0.0`.

### Phase 4: Tests
1. Add `packages/tempo/test/core/lite.core.test.ts` covering:
   - Bare `tempo-kit/lite` instantiation and getters with no modules registered.
   - Explicit error messages when invoking `Tempo.extend()`, `Tempo.bootstrap()`, or `Tempo.use(Term)` without their opt-in modules.
   - Selective opt-in combinations (`FormatModule`, `ParseModule`, `MutateModule`, `DurationModule`, `GeoModule`, `ConfigModule`, `SandboxModule`, `TermModule`).
   - `tempo-kit/core` backwards-compatibility parity (all 4 default modules still active).

### Phase 5: Documentation & Release Notes
1. Update `packages/tempo/doc/` (Quick Start / Core Concepts / Migration notes) to recommend `tempo-kit/lite` for bundle-sensitive applications and mark `tempo-kit/core` as deprecated for `v6.0.0`.
2. Update `packages/tempo/public/llms.txt` and `packages/tempo/CHANGELOG.md` under the target `5.x` minor release.

---

## 4. Verification Plan
- `npm run build:library && npm run build --workspace=tempo-kit` exits `0` with clean `.d.ts` resolution for `./lite` and `./core`.
- `npm test --workspace=tempo-kit` passes 100% of existing core/full tests plus the new `lite.core.test.ts` suite.
- Consumer import smoke test against built `dist/lite.index.js` confirms `Object.keys` / `getRuntime().modules` contains only `'Tempo'` (no pre-installed optional modules).
