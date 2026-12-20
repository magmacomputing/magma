# Implementation Plan: Opt-In `(lat, lng) → TimeZone` Resolution in `@tempo-kit/plugin-geo`

## Goal
Allow callers who pass explicit geographic coordinates (`{ lat, lng }`) to opt into resolving an IANA `timezone` (and `sphere` / `country` metadata when available) asynchronously through `@tempo-kit/plugin-geo`, without introducing network I/O or async behavior into `tempo-kit` core or `tempo-fns`.

---

## Existing Primitives to Leverage
1. **`tempo-lib/runtime/mapper.library.ts`**:
   - `reverseGeocode(coords, opts)` already normalizes `(lat, lng)`, keys a bounded spatial cache via `getSpatialCacheKey(lat, lng, opts)` (`reverseGeoCache`), and delegates to `provider.reverseGeocode(coerced, opts)` when configured.
   - `resolveGeoCoordinates(target, opts)` resolves coordinates from instance/call-site/IP/hardware sources.
2. **`@tempo-kit/plugin-geo` (`packages/plugins/geo/src/index.ts`)**:
   - `t.geoLocate(opts)` (async) already infers `sphere` from `latitude`, sets `timeZone` when `mergedGeo.timezone` is present (`setTimezone !== false`), and syncs `locale` when `country` is present.
   - `Tempo.geo.resolve(target, opts)` and `t.geoLookup(opts)` already expose async resolution.

---

## Gap
When explicit `{ lat, lng }` are passed without `timezone`, `resolveGeoCoordinates()` returns `{ latitude, longitude }` immediately without calling `reverseGeocode()`—so `coords.timezone` remains `undefined` in `t.geoLocate()` and `Tempo.geo.resolve()`.

---

## Non-Goals & Core Guarantees
- **No bundled offline spatial database:** We will **not** ship a timezone polygon/spatial mini-DB for synchronous lookups; `plugin-geo` stays lightweight and relies on async `reverseGeocode` / provider calls.
- **`new Tempo({ geo: { lat, lng } })` stays synchronous & timezone-neutral:** Users do **not** need `plugin-geo` to pass `{ geo: { lat, lng } }` to `new Tempo(...)`. Without `plugin-geo` (and in `new Tempo(...)` itself), coordinates are stored synchronously with **no** timezone inference and **no** network requests.

---

## Proposed Design

### 1. No New Flag Needed (`setTimezone` + `reverse` Already Cover All Cases)
- **`t.geoLocate(opts)`** already has `setTimezone` (default `true`). When `setTimezone !== false` and `timezone` is missing on explicit `(lat, lng)` (or stashed) coordinates, `t.geoLocate()` automatically resolves `timezone` via `reverseGeocode()`.
- When `setTimezone: false` is passed, `t.geoLocate()` skips the timezone-driven `reverseGeocode()` call (unless `reverse: true` / `autoReverse: true` is also set for `city`/`country`).
- **`new Tempo({ geo: { lat, lng } })`** stays 100% synchronous with **no** timezone inference and **no** network requests.

### 2. Resolution Flow in `reverseGeocode()` & `t.geoLocate()`
1. **`reverseGeocode()` (`packages/library/src/common/runtime/mapper.library.ts`)**:
   - Extract the IANA timezone from BigDataCloud's `data.localityInfo.informative` entry where `description === 'time zone'` (e.g., `America/New_York`) or from `res.timezone` when using a custom `GeoProvider` / `reverseEndpoint`.
   - Include `timezone` in the `reverseGeoCache` payload (`BoundedCache`, 2-decimal `~1.1 km` spatial buckets, 24h TTL) so repeated lookups are deduplicated.
   - Preserve any explicit `coerced.timezone` passed by the caller (`isString(coerced.timezone) ? coerced.timezone : resolvedTimezone`).
   - Open-ocean / unresolvable fallback: when BigDataCloud returns no land timezone, compute `Etc/GMT±N` from longitude with IANA's inverted sign (`const h = Math.max(-12, Math.min(12, Math.round(lng / 15))); h === 0 ? 'UTC' : \`Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}\``).
2. **`t.geoLocate()` (`packages/plugins/geo/src/index.ts`)**:
   - When `setTimezone !== false` and `timezone` is missing on the resolved coordinates, pass `reverse: true` (or trigger `reverseGeocode()`) so `mergedGeo.timezone` is populated in a single fetch alongside `city`/`country`, and applied via `this.set({ timeZone: targetTz })`.

### 3. Bounded Spatial Cache
- Reuse `reverseGeoCache` + `getSpatialCacheKey(lat, lng, opts)` in `mapper.library.ts` (already rounds coordinates to limit cache cardinality).
- Ensure `reverseGeoCache` has an explicit max-entry bound / LRU eviction so long-running server processes cannot grow unboundedly.
- Support `refresh: true` to bypass the cache when fresh resolution is needed.

### 4. Documentation Updates
- Document `await t.geoLocate({ lat: 40.7128, lng: -74.006 })` (auto-resolving `timezone` + `sphere`) and `setTimezone: false` in `packages/plugins/geo/README.md` and `doc/`.

---

## Verification Plan
1. Unit tests in `packages/plugins/geo/test/` and `packages/library/test/`:
   - `t.geoLocate({ lat, lng })` (default `setTimezone: true`): resolves `timezone` (`America/New_York`), infers `sphere` (`north`), and updates `t.timeZoneId`.
   - `t.geoLocate({ lat, lng, setTimezone: false })`: skips `reverseGeocode` (unless `reverse: true` is set) and leaves `t.timeZoneId` unchanged.
   - Cache hit on nearby rounded coordinates avoids duplicate provider calls; `refresh: true` bypasses cache.
   - Explicit `timezone` alongside `{ lat, lng }` skips lookup and preserves explicit `timezone`.
   - Open-ocean fallback: returns `Etc/GMT±N` (with IANA inverted sign) when no land zone resolves.
   - Offline/error resilience: provider failure degrades gracefully without throwing.
2. Future follow-up: evaluate how `CelestialPlugin` or other plugins can optionally consume `t.geoLocate()` or cached `timezone` metadata.
