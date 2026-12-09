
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
    1. ✅ *`*.core.ts` / `*.library.ts` subfolder split pattern* *(done in v5.2.0)*: Split lightweight core helpers into `serialize/` (`serialize.core.ts`, `serialize.stringify.ts`, `serialize.objectify.ts`), `storage/` (`storage.core.ts` with `getJsonStorage` / `setJsonStorage`, `storage.object.ts`, `storage.signal.ts`), and `mapper.core.ts`, keeping `*.library.ts` barrels unchanged. Reduced `tempo-kit/core` to **152.8 KB / 50.0 KB gz** (`tempo-kit/core` + `FormatModule` + `MutateModule`: **195.3 KB / 62.3 KB gz**; `serialize.objectify.js` dropped).
    2. ✅ *Pure tree-shaking / dead-code isolation* *(done in v5.2.0)*: Decoupled `stringify` from `primitives/*.library.ts` (`coercion`, `string`, `array`) so bundlers drop `serialize.stringify.js` completely. Reduced `tempo-kit/core` to **149.7 KB / 48.9 KB gz** (`tempo-kit/core` + `FormatModule` + `MutateModule`: **192.2 KB / 61.2 KB gz**).
    3. ✅ *Prepare `SandboxModule`* *(done in v5.2.0)*: Extracted `src/module/module.sandbox.ts` into a standalone `SandboxModule` (automatically included in full `tempo-kit` and `tempo-kit/core` during v5.x for SemVer compatibility: **150.0 KB / 49.1 KB gz**; ready to become opt-in in v6.0.0 to save ~3.4 KB / 1.0 KB gz).
  - **Major (`v6.0.0` — Breaking)**:
    1. *Make Term engine opt-in in `tempo-kit/core`* *(hook groundwork `TermModule` in `src/module/module.term.ts` done in v5.2.0; auto-registered in `core.index.ts` during v5.x)*: Remove `TermModule` auto-registration from `core.index.ts` in v6.0.0 so `tempo-kit/core` drops `term.util.js` (~14.7 KB) unless `TermModule` is explicitly registered (while full `tempo-kit` keeps it included).
    2. *Make `SandboxModule` (`Tempo.extend()`) opt-in in `tempo-kit/core` (~3.4 KB raw / 1.0 KB gz)*: Remove `SandboxModule` auto-registration from `core.index.ts` in v6.0.0 while keeping it built into full `tempo-kit`.
    3. *Make `ConfigModule` (`Tempo.bootstrap()` / `tempo.config.*`, ~14.2 KB raw) and `GeoModule` (`{ geo }` / coordinate hemisphere inference, ~6.8 KB raw) opt-in in `tempo-kit/core`*: Hook groundwork (`src/module/module.config.ts`, `src/module/module.geo.ts`) done in v5.2.0; remove auto-registration from `core.index.ts` in v6.0.0 while keeping both built into full `tempo-kit`.

