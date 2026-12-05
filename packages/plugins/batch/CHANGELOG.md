# Changelog

All notable changes to the `@tempo-kit/plugin-batch` project will be documented in this file.

## [2.0.1] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation and REPL sandbox links to `https://tempo-kit.web.app`.

## [2.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-batch` to `@tempo-kit/plugin-batch`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [2.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-batch` to `@tempo-kit/plugin-batch`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [1.2.1] - 2026-10-02

### Enhanced
- **Runtime Introspection & Branding**:
  - Added `[Symbol.toStringTag]` getter returning `'Tempo.BatchOrchestrator'` on `BatchOrchestrator` for structured runtime type identification and DevTools inspection.

## [1.2.0] - 2026-09-18

### Added
- **Subpath Side-Effect Installation (`/install`)**:
  - Added dedicated `@tempo-kit/plugin-batch/install` entrypoint for zero-boilerplate side-effect registration on the global `Tempo` instance via `autoInstall`.
  - Configured `package.json` with `"sideEffects": ["./dist/install.js"]` to ensure the root package entrypoint remains 100% pure and tree-shakeable.

## [1.1.0] - 2026-09-08

### Added & Enhanced
- **Worker Thread Runtime Flag Inheritance (`execArgv`)**:
  - Configured `BatchOrchestrator` to forward `process.execArgv` to spawned worker threads.
  - Workers automatically inherit native runtime flags (such as `--harmony-temporal`) or custom loader configurations (`--import`) without bundling or depending on a polyfill, strictly preserving Tempo's zero-dependency, native-first Temporal philosophy.
- **Shorthand Mutation Parsing**:
  - Added support for relative duration shorthand strings (e.g. `+1d`, `+1w`, `+1h`, `+1m`) alongside `{ Term: Value }` mutation objects.

## [1.0.2] - 2026-08-20

### Fixed
- **Peer Dependencies**: Expanded peerDependency range to support Tempo v4.0.0.

## [1.0.0] - 2026-06-29

### Added
- Initial release of the `tempo-plugin-batch` community plugin.
- Implements `BatchOrchestrator` for extreme-throughput parallel processing of Tempo mutation tasks.
- Utilizes a graceful degradation architecture: attempts lock-free `SharedArrayBuffer` mapping, gracefully falling back to `postMessage` arrays on unsupported environments.
- Adds the `Tempo.batch(epochs, mutationArgs)` namespace for executing mutations across millions of timestamps simultaneously without blocking the main event loop.
