
## Future Horizons / Exploratory Proposals (Post-v5.0 GA)

For features and architectural investigations targeted beyond the initial v5.0 General Availability release, refer to active exploratory RFCs:

* **Optional Formatter & Semicolon Policy (`biome.json` / `.prettierrc`)** *(deferred; decide post-v5)*:
  - Evaluate whether to add a repository-wide formatter config (`semi: true`) and clean up remaining un-semicoloned files (e.g. VitePress theme files) without blocking the v5.0.0 release.

* **`Temporal`-Native / `Tempo`-Optional Term Evaluation** *(low-priority thought experiment)*:
  - Currently, a consumer wanting to evaluate a Term plugin (e.g. `QuarterTerm`) on a `Temporal.ZonedDateTime` can import `tempo-kit/lite` with `TermModule` to provide the lightweight `Tempo` wrapper mechanism without loading optional modules (`FormatModule`, `DurationModule`, `MutateModule`, `ParseModule`).
  - **Future exploration** (if standalone `Temporal.ZonedDateTime` in → `Temporal` out is ever desired):
    1. *Accept raw `ZonedDateTime` as `this`/anchor*: Replace `fallback.constructor` in term helpers such as `toIsoTempo` (`packages/plugins/.terms/src/term.quarter.ts`) with `getHost(fallback)`.
    2. *True `Tempo`-free `getTermRange` & `defineSpan`*: `defineSpan` already falls back to `Temporal.Duration` when `DurationModule` and `Host.duration` are absent; adding a `raw` / host-optional path in `getTermRange` (`packages/tempo/src/plugin/term/term.util.ts`) to return `Temporal.ZonedDateTime` directly for `span.start` / `span.end` (when no `Host` is present) would allow range-based terms to run purely on `Temporal` primitives.

* **Bundle Size Optimization (`tempo-kit` & `tempo-kit/lite`)**:
  - **Shipped in `v5.2.0`**:
    1. ✅ *`*.core.ts` / `*.library.ts` subfolder splits & dead-code isolation*: Split `serialize/`, `storage/`, and `mapper.core.ts`, and decoupled `stringify` from `primitives/*.library.ts`.
    2. ✅ *`tempo-kit/lite` (`43.9 KB` gzipped, `-46.5%` vs full)*: Introduced the zero-default-module opt-in entry point (`SandboxModule`, `TermModule`, `ConfigModule`, `GeoModule`, `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`, and `tempo-kit/interval` all opt-in), and marked `tempo-kit/core` as `@deprecated` for `v6.0.0` removal/aliasing.
  - **Next Pass (`v5.x` / `v6.0.0`)**: See [bundle-size-optimization.md](./bundle-size-optimization.md) for the remaining static-coupling splits (`PatternCompiler`, `AliasEngine`, `support.init.js`, and `#library` wrapper audits) and `tempo-kit/core` retirement.

* **Dev Environment & Dependency Maintenance**:
  - Periodic workspace dependency and security hygiene pass across root and packages:
    1. *Tooling & doc-stack bumps*: Review and bump `rollup` / `@rollup/*`, `typedoc`, `vue`, `vitepress`, `vitest`, `markdown-it-mathjax`, `mermaid` and `typescript` via `npm run update:check` (and `update:patch` / `update:minor` / `update:all`, followed by `npm install` or `npm run lock:sync`).
    2. *Security audit*: Run `npm audit` / `npm audit fix` to resolve transitive vulnerability advisories.
    3. *Verification*: Validate the updated toolchain with `npm run build:all`, `npm test`, `npm run test:dist`, and `npm run docs:build`.

