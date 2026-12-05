# Changelog

All notable changes to the `@tempo-kit/plugin-ticker` project will be documented in this file.

## [3.0.1] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation and REPL sandbox links to `https://tempo-kit.web.app`.

## [3.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-ticker` to `@tempo-kit/plugin-ticker`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.


### Added
- **TC39 Signal Reactivity (`ticker.signal`, `ticker.toSignal()`)**:
  - Added `ticker.signal` getter returning a `ReadonlySignal<Tempo>` bound to the ticker cadence.
  - Added `ticker.toSignal(fallback?)` method returning an explicit reactive signal initialized to seed or custom fallback value.
  - Added auto-disposable static constructor `Tempo.ticker.signal(interval)` returning a `ReadonlySignal<Tempo> & Disposable` that stops and tears down the underlying ticker when disposed or garbage collected.
### Fixed & Changed
- **Null Schedule Option Handling**:
  - Updated `options.interval` fallback guard to check `isNullish` on `seconds`, `cron`, and `rrule` so explicit `null` schedule options (e.g. `{ interval: 60, cron: null }`) do not bypass the configured `interval`.
- **Tempo v5.0.0 Guard & Enum Alignment**:
  - Migrated internal presence checks to `isNotNullish` / `isNullish` and updated duration/element key lookups to static `Enum.has(...)`.
### Fixed & Memory Safety
- **Signal Lifecycle & Retained Ticker Ownership**:
  - Managed mutual lifetime ownership between ticker proxies and derived signal wrappers (`ticker.signal`, `ticker.toSignal()`) ensuring the underlying ticker remains active and updates reactive consumers (e.g. `Signify.computed`) even when the temporary ticker proxy is dropped and only the signal wrapper is retained.
  - Preserved automatic teardown upon signal disposal (`signal.dispose()`, `signal[Symbol.dispose]()`), and ensured both proxy and signal wrapper are collected cleanly without circular leaks when dropped by consumer code.

## [2.6.1] - 2026-10-06

### Fixed
- **Standardized Diagnostic Logging & Error Boundaries**:
  - Routed error messages in catch mode through [`logError`](../../tempo/src/plugin/plugin.sdk.ts) from `@magmacomputing/tempo/plugin/sdk`.
  - Added support for `{ silent: true }` configuration to suppress expected error output during tests and headless tasks.

## [2.6.0] - 2026-10-02

### Added
- **NTP Clock Drift Compensation (`ntp: true`)**:
  - Integrated optional NTP clock synchronization support via `options.ntp: true`.
  - When enabled, seeds ticker cadence baseline from `Tempo.ntp.now()` and compensates cadence scheduling delays against remote server drift (`Tempo.ntp.offset`).
  - Added graceful fallback to system clock if `@magmacomputing/tempo-plugin-ntp` is not loaded or uncalibrated.
  - Added `ntp: boolean` status flag to `ticker.info` and `Tempo.tickers` snapshot registry.

### Changed & Refactored
- **Runtime Introspection & Branding (`Symbol.toStringTag`)**:
  - Added `[Symbol.toStringTag]` getter returning `'Tempo.Ticker'` on `TickerInstance` for structured runtime type identification and DevTools inspection.
- **Reactive Stream Engine Migration (`Reactive<Tempo>`)**:
  - Re-architected internal async iteration, push event dispatching, and pull queuing to delegate directly to `Reactive<Tempo>` from the Tempo Plugin SDK (`#library`).
  - Eliminated manual promise queue state and listener dispatch boilerplate.
  - Added native direct pull support (`await ticker.pull()`) and composable termination (`ticker.until(signal)`).

## [2.5.1] - 2026-09-29

### Added & Changed
- **Dual-Layer Lifecycle & Automatic GC Finalization (`FinalizationRegistry`)**:
  - Integrated `Finalizer.register` from `@magmacomputing/tempo/plugin/sdk` / `#library/finalizer.class.js`.
  - Registered Ticker proxy instances with the garbage collection finalizer: if user code drops a Ticker handle without calling `.stop()`, the Garbage Collector automatically stops the ticker and tears down underlying `setTimeout` / `setInterval` timer handles.
  - Upgraded internal active registry `ACTIVE_TICKERS` to store `WeakRef<Ticker.Instance>` entries, ensuring active tickers are not strongly pinned in memory and dead references are automatically pruned during `Tempo.tickers` inspection.
  - Updated documentation (`resource-management.md`) to reflect the dual-layer lifecycle model (deterministic `using` / `stop()` + background GC safety-net).

## [2.5.0] - 2026-09-18

### Added
- **Subpath Side-Effect Installation (`/install`)**:
  - Added dedicated `@tempo-kit/plugin-ticker/install` entrypoint for zero-boilerplate side-effect registration on the global `Tempo` instance via `autoInstall`.
  - Configured `package.json` with `"sideEffects": ["./dist/install.js"]` to ensure the root package entrypoint remains 100% pure and tree-shakeable.

## [2.4.0] - 2026-09-16

### Added
- **Colocated Plugin Options & Factory Support**:
  - Exported `TickerPluginOptions` interface for typed call-site configuration.
  - Updated `TickerPlugin.install()` to accept resolved plugin options from `Tempo.use(TickerPlugin({ ... }))` or `[TickerPlugin, { ... }]`.
  - Configured plugin options are automatically applied as defaults to all subsequent `Tempo.ticker()` calls on the host class.
  - Added support for the top-level `interval` option key, which automatically resolves cron strings, RFC 5545 RRULE patterns, numeric seconds, and seed timestamps.

## [2.3.1] - 2026-09-06

### Changed & Security
- **Deterministic Resource Disposal (`[Symbol.dispose]` / `[Symbol.asyncDispose]`)**:
  - Upgraded Ticker instances to use `Proxy.revocable()`.
  - Calling `[Symbol.dispose]()` or `[Symbol.asyncDispose]()` (e.g. via TC39 `using ticker = Tempo.ticker(...)`) permanently revokes the proxy handle, preventing zombie operations or memory leaks.
  - Calling `ticker.stop()` remains non-destructive, allowing safe inspection of `ticker.info` and stopped status.

## [2.3.0] - 2026-08-20

### Changed
- **Community Edition Transition**: Open-sourced under the MIT license as a native Community plugin within the Magma monorepo.
- Removed obfuscation and proprietary license key requirement.

### Added
- **5-Field Cron Expression Support**: Added native support for standard 5-part cron syntax (e.g. `Tempo.ticker("0 9 * * 1-5")` or `{ cron: "*/15 * * * *" }`) powered by `@magmacomputing/tempo-fns`.
- **RFC 5545 RRULE Support**: Integrated native RRULE string and `TempoRecurrenceRule` support into `Ticker` and `Ticker.Options`. Tickers can now step using deterministic calendar recurrence rules (e.g. `FREQ=DAILY;INTERVAL=1`, `FREQ=WEEKLY;BYDAY=MO`).
- **Snapshot Alignment**: Included `rrule?: string` on `Ticker.Snapshot` and `info` properties so active tickers list their active recurrence rule.

## [2.2.1] - 2026-07-18

### Changed
- **Ticker Plugin Documentation**: Expanded the Ticker documentation to explicitly clarify the difference between snapping (using directional shorthands like `>`) and relative shifting (using numeric values).

## [2.2.0] - 2026-07-06

### Added
- **Shorthand Duration Keys**: `Ticker.Options` now natively supports Tempo shorthand keys (e.g., `yy`, `mm`, `ww`, `dd`, `hh`, `mi`, `ss`, etc.). This enables writing compact and highly ergonomic intervals (e.g., `Tempo.ticker({ mi: 5, ss: 30 })`), achieving total API consistency with the broader v3.6.0 Tempo ecosystem.

## [1.0.4] - 2026-06-11

### Added
- **Label Identification**: Added the `label?: string` property to `Ticker.Options`. Developers can now easily tag and group tickers without needing external memory-tracking structures (like `WeakMap`). This label is natively exposed on `Tempo.tickers` snapshots.

### Fixed
- **NPM Registry Metadata**: Explicitly added `README.md`, `CHANGELOG.md`, and `LICENSE` to the `files` array in `package.json` to ensure the npmjs.com registry correctly renders package documentation.
- **Test Integrity**: Updated internal test fixtures to correctly align with Tempo Core's standard capitalization and the recent rename of the `period` term to `timeOfDay`.

## [1.0.0] - 2026-06-01

### Added
- Initial release of the Ticker plugin.
- A highly accurate and CPU-efficient periodic timer designed as an alternative to native `setInterval`.
- Features pause, resume, reset, and configurable jitter compensation.
- Supports both `EventEmitter` and callback-based listener patterns.
