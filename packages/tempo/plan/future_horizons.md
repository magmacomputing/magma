
## Future Horizons / Exploratory Proposals (Post-v5.0 GA)

For features and architectural investigations targeted beyond the initial v5.0 General Availability release, refer to active exploratory RFCs:

* **Optional Formatter & Semicolon Policy (`biome.json` / `.prettierrc`)** *(deferred; decide post-v5)*:
  - Evaluate whether to add a repository-wide formatter config (`semi: true`) and clean up remaining un-semicoloned files (e.g. VitePress theme files) without blocking the v5.0.0 release.

* **`Temporal`-Native / `Tempo`-Optional Term Evaluation** *(low-priority thought experiment)*:
  - Currently, a consumer wanting to evaluate a Term plugin (e.g. `QuarterTerm`) on a `Temporal.ZonedDateTime` can import `tempo-kit/core` to provide the lightweight `Tempo` wrapper mechanism without loading optional modules (`FormatModule`, `DurationModule`, `MutateModule`, `ParseModule`).
  - **Future exploration** (if standalone `Temporal.ZonedDateTime` in → `Temporal` out is ever desired):
    1. *Accept raw `ZonedDateTime` as `this`/anchor*: Replace `fallback.constructor` in term helpers such as `toIsoTempo` (`packages/plugins/.terms/src/term.quarter.ts`) with `getHost(fallback)`.
    2. *True `Tempo`-free `getTermRange` & `defineSpan`*: `defineSpan` already falls back to `Temporal.Duration` when `DurationModule` and `Host.duration` are absent; adding a `raw` / host-optional path in `getTermRange` (`packages/tempo/src/plugin/term/term.util.ts`) to return `Temporal.ZonedDateTime` directly for `span.start` / `span.end` (when no `Host` is present) would allow range-based terms to run purely on `Temporal` primitives.

* **Bundle Size Optimization (`tempo-kit/core` Diet Pass)** *(candidate for v6.0.0)*:
  - **Measured v5.2 baseline (`rolldown`, minified / gzipped)**:
    - `tempo-kit/core`: **155.8 KB / 50.9 KB gz** (`tempo.class.js` 66.3 KB raw, `support.init.js` 21.0 KB, `international.library.js` 18.3 KB, `serialize.library.js` 15.7 KB, `proxy.library.js` 15.4 KB, `term.util.js` 14.7 KB, `engine.pattern.js` 7.0 KB, `support.sandbox.js` 8.4 KB, `mapper.library.js` 8.2 KB)
    - `tempo-kit/core` + `FormatModule` + `MutateModule`: **198.4 KB / 63.2 KB gz**
    - Full `tempo-kit` CDN bundle (`tempo.bundle.esm.min.js`): **310.3 KB / 100.0 KB gz**
    - `tempo-fns` global bundle (`tempo-fns.global.js`): **186.7 KB / 41.5 KB gz** (individual ESM functions tree-shake smaller)
    - *(Note: `BenchmarkModule` is already excluded from `tempo.index.ts` and `tempo.bundle.js`.)*
  - **Minor (`v5.x` — Non-Breaking)**:
    1. *Internal `serialize.library.js` & `mapper.library.js` tree-shaking (~24 KB raw)*: Replace any unnecessary internal imports in `tempo.class.ts` / `support.*` with minimal local helpers so bundlers can drop serialization and mapper code unless imported from `tempo-kit/library`.
    2. *Pure tree-shaking / dead-code isolation*: Any internal module splits that preserve all existing public methods on both `tempo-kit` and `tempo-kit/core`.
  - **Major (`v6.0.0` — Breaking)**:
    1. *Make Term engine strictly opt-in in `tempo-kit/core` (~22 KB raw)*: Move static `term.util.js`, `engine.term.js`, and `engine.pattern.js` imports out of `tempo.class.ts` and `module.*` behind a registered `TermsModule` hook interface (breaking for any `tempo-kit/core` consumer expecting `.term` / `#term` without `Tempo.use(TermsModule)`, while full `tempo-kit` remains unchanged).
    2. *Move `support.sandbox.js` (`Tempo.extend()`) out of `tempo-kit/core` (~8.4 KB raw)*: Make `Tempo.extend()` opt-in for `tempo-kit/core` (breaking removal from `core` static surface) while keeping it built into full `tempo-kit`.

