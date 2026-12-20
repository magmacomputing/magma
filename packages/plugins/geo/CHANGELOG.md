# Changelog

All notable changes to the `@tempo-kit/plugin-geo` project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.1.0] - 2026-12-19

### Added
- **ISO 3166-2 `subdivision` Field (`mapper.core.ts`, `mapper.library.ts`)**: Added `subdivision` (e.g., `'US-NY'`, `'AU-NSW'`) to `GeoConfig`, `CoordinateInput`, `GEO_PROPERTIES`, `getStashedGeo()`, `reverseGeocode()` (from BigDataCloud's `principalSubdivisionCode`), and `reverseGeoCache`.
- **Coordinate-to-TimeZone Resolution (`t.geoLocate`, `reverseGeocode`)**: Extracts IANA `timezone` from BigDataCloud's `localityInfo.informative` (`description === 'time zone'`) and caches it in the 2-decimal `BoundedCache`, with an inverted-sign `Etc/GMT±N` fallback for open-water BigDataCloud responses with no locality fields.

### Changed
- **Default TimeZone Enrichment in `t.geoLocate()`**: When `setTimezone !== false` and no explicit `timezone` or `reverse` / `autoReverse` option is supplied, `t.geoLocate({ lat, lng })` now calls `reverseGeocode(..., { reverse: 'timezone' })` (which hits `api.bigdatacloud.net` unless a custom `GeoProvider` supplies `timezone`; if a custom provider omits `timezone`, it falls back to BigDataCloud unless `fallback: false` is set). Pass `setTimezone: false`, `reverse: false` (plus `autoReverse: false` if plugin options enable `autoReverse: true`), or an explicit `timezone` to skip the timezone-only request. When `autoReverse: true` or `reverse: true` is configured, `setTimezone: false` or an explicit `timezone` alone does not prevent full reverse lookup; disable full reverse lookup as well (`reverse: false` and `autoReverse: false`) to skip that request.
- **Expanded Full Reverse Check (`enrichWithReverse`)**: `reverse: true` / `autoReverse: true` now also enriches when `subdivision` or `timezone` is missing.

## [3.0.1] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation and REPL sandbox links to `https://tempo-kit.web.app`.

## [3.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-geo` to `@tempo-kit/plugin-geo`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [3.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-geo` to `@tempo-kit/plugin-geo`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [2.0.0] - 2026-10-23

### Breaking Changes
- **API Surface Symmetry (`Tempo.geo.set`)**:
  - Renamed the static namespace method `Tempo.geo.stash()` to `Tempo.geo.set()` for clean semantic symmetry with `Tempo.geo.get()` and `Tempo.geo.clear()`.
  - Updated namespace TypeScript interface definition and documentation examples.

## [1.4.2] - 2026-10-03

### Changed
- **Internal Cleanups & Compatibility**:
  - Replaced prototype `Object.hasOwn` with the unified `hasOwn` helper from `@magmacomputing/tempo/plugin/sdk`.
  - Streamlined timezone string validation with `isText`.
  - Added comprehensive documentation for use cases, patterns, and cultural synchronization.

## [1.4.1] - 2026-09-28

### Fixed
- **Polymorphic Options in `Tempo.geo.resolve`**:
  - Support single-argument options usage (e.g. `Tempo.geo.resolve({ reverse: true })`) when target coordinates are omitted.
- **Deterministic Return Schema**:
  - Normalized cold IP geolocation responses through `assembleGeoConfig` to eliminate leaking provider transport metadata (`query`, `status`) and guarantee a consistent `GeoConfig` return shape across cold, cached, and reverse lookups.
- **Auto-Reverse on Stashed / Looked-up Coordinates**:
  - Automatically triggers reverse geocoding when `{ reverse: true }` is specified on coordinates that lack locality (`city` / `country`) metadata.

## [1.4.0] - 2026-09-27

### Added
- **Reverse Geocoding & Spatial Deduplication (`Tempo.geo.reverse`)**:
  - Reverse geocodes coordinates to address/locality metadata with source-partitioned 2-decimal spatial `BoundedCache` (~1.1 km resolution, 24h TTL) and `{ refresh: true }` cache bypass.
  - Opt-in reverse geocoding during `.geoLocate()` via `t.geoLocate({ reverse: true })` when coordinates exist without locality metadata.
- **Dependency on `@magmacomputing/tempo-fns`**:
  - Imported pure `resolveCulturalLocale` and `type LocaleSyncMode` from `@magmacomputing/tempo-fns`.

### Changed (Clean Break)
- **Extracted GIS Math & Navigation to `@magmacomputing/tempo-plugin-spatial`**:
  - Removed GIS calculations (`haversineDistance`, `calculateBearing`, `calculateMidpoint`, `calculateVelocity`, `isImpossibleTravel`, `isWithin`, `inBoundingBox`, `solarOffset`) and instance methods (`geoDistance`, `geoSolarOffset`) from `tempo-plugin-geo` to keep the core lean and focused solely on coordinate resolution, hardware/IP detection, and geocoding.
  - GIS navigation and spatial geometry are now available via the dedicated `@magmacomputing/tempo-plugin-spatial` plugin under the immutable `Tempo.spatial` namespace.

## [1.3.0] - 2026-09-25

### Added
- **Pluggable Geocoding Provider Gateway (`GeoProvider`)**:
  - `GeoProvider` interface: Standardized adapter interface for custom geocoding and geolocation providers (`lookup`, `reverseGeocode`, `forwardGeocode`).
  - `Tempo.geo.setProvider(provider)` & `Tempo.geo.getProvider()`: Global registration of custom geolocation providers on the static namespace.
  - `Tempo.geo.reverse(coords, options?)`: Reverse geocodes coordinates to address/locality metadata.
  - `Tempo.geo.forward(query, options?)`: Forward geocodes place query strings to resolved coordinates.
  - Call-site provider override: `t.geoLocate({ provider })` to dynamically override provider per operation.
  - Automatic 24-hour BoundedCache integration and graceful failover to default environment lookup.
- **Navigation & Transit Analytics (`Tempo.geo` Static Namespace)**:
  - `Tempo.geo.velocity(from, to, options?)`: Calculates travel speed between two timestamped geographic instances or coordinate objects in `km/h`, `mph`, or `m/s`.
  - `Tempo.geo.isImpossibleTravel(from, to, options?)`: Evaluates physical travel feasibility against commercial aviation thresholds (default: 900 km/h) for cybersecurity anomaly detection and impossible travel prevention.
  - `Tempo.geo.bearing(from, to, options?)`: Computes Great-Circle forward azimuth compass bearing in degrees (0° to 360°).
  - `Tempo.geo.midpoint(from, to)`: Computes Great-Circle geographic midpoint with automatic hemisphere inference (`{ latitude, longitude, sphere }`).
- **Spatial Boundaries & Geofencing (`Tempo.geo` Static Namespace)**:
  - `Tempo.geo.isWithin(from, to, maxDistance, unit?)`: Radial proximity query evaluating whether coordinates are within a specified distance (`'km'`, `'miles'`, `'m'`).
  - `Tempo.geo.inBoundingBox(coords, bbox)`: Spatial containment test evaluating if coordinates fall within rectangular bounding box, including antimeridian crossing (180° longitude wrap).
- **Automated Cultural Sync (`t.geoLocate({ setLocale })`)**:
  - `LocaleSyncMode`: Synchronizes BCP 47 locale during `.geoLocate()` with default regional adaptation (`true` / `'regional'`), preserving source language while adapting the cultural calendar (e.g. `en-US` ➜ `en-SA` for Saturday-start weeks and Friday/Saturday weekends).
  - Supports `'native'` (e.g. `ar-SA`), custom BCP 47 tags (`'es-SA'`, `'fr-CH'`), and opt-out (`false` / `'none'`).
- **Exported Standalone Functional Utilities**:
  - Direct named exports: `calculateBearing`, `calculateMidpoint`, `calculateVelocity`, `isImpossibleTravel`, `isWithin`, `inBoundingBox`, `resolveCulturalLocale`, and types `BearingOptions`, `VelocityOptions`, `ImpossibleTravelOptions`, `BoundingBox`, `LocaleSyncMode`, `TimeUnit`.

## [1.2.0] - 2026-09-18

### Added
- **`/install` Subpath Side-Effect Entry Point**:
  - Added dedicated `@tempo-kit/plugin-geo/install` subpath for one-line side-effect installation (`import '@tempo-kit/plugin-geo/install'`).
  - Automatically mounts `Tempo.geo` on `globalThis.Tempo` or imported `Tempo` while preserving 100% tree-shakeability for the main package entry point.

## [1.1.0] - 2026-09-16

### Added
- **Plugin Options Merging & Callable Plugin Support**:
  - `GeoPlugin.install` now accepts resolved options passed by `Tempo.use(GeoPlugin, options)` or `Tempo.use(GeoPlugin(options))` or tuple syntax `[GeoPlugin, options]`.
  - Merges class defaults (`installedClass.config?.pluginOptions?.geo`), plugin registration options, instance options, and call-site options prior to coordinate resolution and lookup.
  - Ensures call-site options override configured defaults (such as `timeout` and `highAccuracy`) while preserving existing coordinate resolution behavior.

## [1.0.0] - 2026-09-08

### Changed (Breaking Changes)
- **Consolidated `Tempo.geo` Namespace**:
  - Removed loose static methods mounted directly on the `Tempo` root class (`Tempo.geoLookup`, `Tempo.resolveGeoCoordinates`, `Tempo.serverGeoLocation`, `Tempo.geoLocation`) to prevent flat base class pollution.
  - All static geolocation utilities are now organized under the dedicated, immutable **`Tempo.geo`** namespace (`Tempo.geo.lookup`, `Tempo.geo.resolve`, `Tempo.geo.server`, `Tempo.geo.browser`, `Tempo.geo.stash`, `Tempo.geo.clear`, `Tempo.geo.get`, and `Tempo.geo.current`).
  - Standalone tree-shakeable functions (`geoLookup`, `resolveGeoCoordinates`, `serverGeoLocation`, etc.) remain available as direct named exports from the package for tree-shaking.
- **Storage Key Scoping**:
  - Standardized ambient coordinate storage on `_magma_geo_`.

### Added
- **24-Hour TTL Caching & Multi-Tenant Partitioning**:
  - Added automatic 24-hour TTL caching for `Tempo.geo.lookup()` with `{ refresh: true }` cache bypass support.
  - Added multi-tenant partitioning in `Tempo.geo.stash()`, `Tempo.geo.get()`, and `Tempo.geo.clear()`, scoping storage under `_magma_geo_:<tenant-id>`.
  - Added `Tempo.geo.current` read-only getter to inspect active ambient coordinates snapshot.
- **Immutability Hardening**:
  - The `Tempo.geo` namespace and attached utilities are recursively frozen via `deepFreeze()`.
- **Stable Community Release**:
  - Official 1.0.0 release of `@tempo-kit/plugin-geo`.
  - Configured npm Trusted Publisher automation for CI/CD publishing with Sigstore provenance.

## [0.1.0] - 2026-09-07

### Added
- **Initial Community Release (Bootstrap)**:
  - Decoupled IP geolocation lookup and browser hardware location services from core `@magmacomputing/tempo`.
  - Exported functional utilities: `geoLookup()`, `resolveGeoCoordinates()`, `serverGeoLocation()`, `serverGeoCoords()`, `serverMapHemisphere()`, `geoLocation()`, `coerceGeo()`, `getStashedGeo()`.
  - Exported `GeoPlugin` installing `geoLocate()` and `geoLookup()` on Tempo instances alongside static helpers on `Tempo`.
