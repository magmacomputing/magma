# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [5.4.0] - 2026-12-31

### Added
- **`Interval.from()` & `interval.clamp(point)` (`interval.class.ts`)**: Added static `Interval.from(start, end)` factory (parity with `Tempo.from()` / `Temporal.*.from()`) and instance `clamp(point)` returning `point` clamped inclusively to `[start, end]` while respecting open-ended `null` bounds.
- **`Interval.engulfs()`, `Interval.gap()`, & `Interval.difference()` (`interval.class.ts`)**: Added half-open `[start, end)` set operations respecting open-ended `null` bounds — `engulfs(other)` (`boolean`), `gap(other)` (`Interval | null`), and `difference(other)` (`Interval[]` returning 0, 1, or 2 pieces).
- **`isTrue()` & `isFalse()` (`assertion.library.ts`)**: Added primitive boolean-literal type guards (`obj is true` / `obj is false`) alongside `isBoolean()`.
- **`rruleToText()` & `BYMONTHDAY` / `WKST` (`rrule.library.ts`)**: Added human-readable English RRULE formatter `rruleToText(input)` accepting an RRULE string or `ParsedRRule`; added `BYMONTHDAY` (positive, negative, and intersection with `BYDAY` in `MONTHLY`) and `WKST` parsing.

### Fixed
- **RRULE Expansion Fixes (`rrule.library.ts`)**: Aligned `WEEKLY` + `BYDAY` to `WKST` (default `MO`) so `INTERVAL > 1` stays within the same week, and sorted/deduplicated `BYSETPOS` selections chronologically.
- **Skip Accessor Getters in `deepFreeze()` (`utility.library.ts`)**: Replaced `ownEntries()` traversal with a `Reflect.ownKeys()` descriptor check skipping `desc.get` / `desc.set`, preventing `secure()` / `deepFreeze()` from prematurely invoking lazy getters (or throwing on optional-module getters such as `TermSpan.interval` when `Interval` is not loaded).

## [5.3.0] - 2026-12-15

### Added
- **`Enum.create()` (`enumerate.library.ts`)**: Added `Enum.create()` as the primary enum constructor (paralleling `Object.create()`), while retaining `Enum.from()` as an `@internal` supported alias.

### Changed
- **Tempo-Aligned Storage Namespaces (`filestore.library.ts`, `mapper.library.ts`, `mapper.core.ts`)**: Renamed default ephemeral storage keys and temp directory from `_magma_*` / `magma_*` to `_tempo_*` / `tempo_*`:
  - `DEFAULT_ROOT_DIR`: `magma_filestore` → `tempo_filestore` (under `os.tmpdir()`)
  - Browser `MapStore` `MAP_KEY`: `_magma_browser_map_` → `_tempo_browser_map_`
  - Geo cache `MAP_KEY`: `_magma_geo_` → `_tempo_geo_`
  - *Migration note*: Existing ephemeral cache entries or temp files under the previous `_magma_*` / `magma_filestore` names are not read after upgrading.

## [5.0.0] - 2026-12-01

### Added & Architecture
- **Unforgeable Brand Verification & `@Branded` Class Decorator (`decorator.library`, `assertion.library`, `string.library`)**:
  - Implemented `@Branded` class decorator in `#library/decorator.library.js` that stamps an unforgeable brand Symbol onto `Target.prototype` (non-enumerable, non-writable, non-configurable).
  - Automatically defines `[Symbol.toStringTag]` on `Target.prototype` if not already defined, eliminating redundant `@StringTag` annotations.
  - Automatically attaches a static `is<ClassName>()` predicate method (e.g. `Pledge.isPledge(val)`) and wires `[Symbol.hasInstance]` for runtime brand validation via `val instanceof Target`.
  - Supports direct usage (`@Branded`), configured string tag (`@Branded('CustomName')`), or custom symbol (`@Branded(mySymbol, 'CustomName')`), with minification safety.
  - Exported `isBranded<T>(val, brand)` in `#library/assertion.library.js` providing a unified, cross-realm safe type guard for branded objects and functions.
  - Exported `capitalize<T>(str)` in `#library/string.library.js` preserving camelCase, PascalCase, and acronym casing for method name generation.
  - Hardened `Pledge`, `Finalizer`, `WeakCache`, `BoundedCache`, `Reactive`, `ReactiveSubscription`, `Interval`, `ScopedSet`, `Logger`, and `WebStore` with `@Branded` and exported standalone `isPledge`, `isFinalizer`, `isWeakCache`, `isBoundedCache`, `isReactive`, `isInterval`, `isScopedSet`, `isLogger`, and `isWebStore` type guards.

- **TC39 Signals Core Reactive Engine (`Signify`)**:
  - Implemented zero-dependency, memory-safe reactive primitives conforming to the TC39 Signals proposal in `#library/signify.library.js`.
  - Added `Signify.state(initialValue, options?)` (`Signify.State`) supporting custom `equals` comparators, `.get()`, `.set()`, `.value`, and epoch tracking.
  - Added `Signify.computed(computation, options?)` (`Signify.Computed`) with fine-grained dependency tracking, topological memoization, and lazy recomputation.
  - Added `Signify.watcher(callback)` (`Signify.Watcher`) with batch notification, `.watch()`, `.unwatch()`, and `.getPending()` tracking.
  - Added `Signify.effect(callback)` for standalone reactive side-effects with automatic lifecycle registration.
  - Added `Signify.untrack(fn)` and `Signify.batch(fn)` to isolate computations and batch signal graph notifications.
  - Extracted `ReactiveSource` abstract base class with O(1) consumer tracking via `WeakMap`, periodic dead-reference cleanup sweeps, and `WeakRef` + `Finalizer` leak prevention.
  - Added forward-compatible runtime detection delegating to native `globalThis.Signal` when present.
- **Reactive Stream & Async Reactive Bridges (`reactive.class.ts`, `pledge.class.ts`, `storage.library.ts`)**:
  - Added `Reactive.prototype.toSignal(options?)` converting push-based asynchronous event streams into synchronous pull-based `ReadonlySignal<T>` instances with microtask queue deduplication and automatic `Finalizer` cleanup.
  - Added `Reactive.fromSignal(signal)` converting TC39 signals into observable `Reactive<T>` streams with error containment and teardown.
  - Added `Pledge.prototype.toSignal()` bridging promise resolution and rejection state (`pending`, `fulfilled`, `rejected`) and resolved values into reactive signals.
  - Added `Storage.prototype.toSignal(key, options?)` creating synchronized reactive Web Storage signals across tabs with duplicate listener isolation and `Finalizer` unregistration.
- **Locale Calendar Preference Metadata (`international.library`)**:
  - Added `calendar: string` property to the `ResolvedLocaleInfo` interface.
  - Implemented preferred and locale-specified calendar resolution via `Intl.Locale.prototype.getCalendars()` (defaulting to cultural regional calendar when no `-u-ca-*` extension is present), allowing runtime inspection of a locale's resolved calendar (e.g. `'gregory'`, `'buddhist'`, `'hebrew'`) via `resolveLocaleInfo(locale).calendar`.
- **Julian Day Calculation (`calendar.library`)**:
  - Exported `toJulianDay()` in `#library/calendar.library.js` with overloads accepting discrete `(year, month, day)` integers, a native JavaScript `Date` (UTC), or an object with `{ year, month, day }` components (including Temporal date objects).
  - Exported `EPOCH_JULIAN_DAY` constant (`2_440_588` for Unix epoch 1970-01-01), computing the astronomical integer Julian Day Number using pure civil integer arithmetic.
- **High-Performance Numeric Index Array Conversion (`primitive.library`)**:
  - Exported `toArray()` in `#library/primitive.library.js` for zero-overhead numeric-index array conversions (`ArrayLike<T> -> T[]`).
  - Bypasses custom `[Symbol.iterator]` overrides to safeguard array serialization against iterator pollution, avoids per-element closure allocations and `mapFn` overhead, and resolves multi-module circular dependencies between runtime reflection and coercion.

### Breaking Changes
- **Enumify Static Reflection Architecture & Prototype Removal (`enumerate.library`, `type.library`)**:
  - Removed all prototype methods (`.has()`, `.get()`, `.keys()`, `.values()`, `.entries()`, `.invert()`, `.keyOf()`, `.includes()`, `.count()`, `.extend()`, `.forEach()`, `.filter()`, `.map()`) from `enumify` instances.
  - Introduced static `Enum` reflection utility suite (`Enum.has()`, `Enum.hasOwn()`, `Enum.get()`, `Enum.keys()`, `Enum.values()`, `Enum.entries()`, `Enum.invert()`, `Enum.keyOf()`, `Enum.includes()`, `Enum.count()`, `Enum.derive()`).
  - Enum instances now only retain `[Symbol.iterator]` and `[Symbol.toStringTag]`, making them pure data structures immune to member property shadowing (e.g. enum members named `has`, `get`, `keys`, `values`, `entries`, or `derive` no longer collide with reflection methods).
  - Replaced prototype `memoizeMethod` with dedicated, module-scoped `WeakMap` caches (`keysCache`, `valuesCache`, `entriesCache`, `invertCache`) for O(1) performance with zero string serialization overhead and leak-free GC cleanup.
  - Added custom `Enum[Symbol.hasInstance]` supporting `val instanceof Enum` type/runtime brand checking.
  - Strongly-typed `Enum.derive()` overloads using `Omit<T, keyof E> & E` so shadowed keys overwrite types correctly without resolving to `never`.
  - Removed obsolete v4 prototype exclusion types (`EnumMethodKeys`, `IgnoreOfMap`, `EnumMethodExclusions`, and `IgnoreOf`), simplifying `KeyOf<T>` and `OwnOf<T>` to directly exclude `WellKnownSymbols`.
  - Updated `Enumify` class constructor to accept `Property<any> | readonly any[]`.

### Changed & Hardened
- **Civil Days to Calendar Overload & Integer Validation (`calendar.library`)**:
  - Enhanced `civilToDays()` with flexible input overloads matching `toJulianDay()`: accepts discrete `(year, month, day)` numbers, a JavaScript `Date` (UTC), or an object with `{ year, month, day }` properties.
  - Added strict integer assertions (`Number.isInteger`) ensuring non-integer inputs throw a `RangeError` early rather than propagating corrupted fractional day calculations.
- **Pure Integer Calendar Arithmetic (`calendar.library`, `rrule.library`)**:
  - Eliminated legacy `Date` object instantiations across calendar calculation algorithms, migrating fully to pure integer arithmetic for leap year, day-of-year, and ISO week date resolution.
  - Hardened pre-1970 calculations and negative astronomical years across RRULE recurrence expansions and calendar operations.

## [4.7.0] - 2026-10-16

### Added & Hardened
- **Safe Object Key Assertions (`hasKey`, `hasOwn`, `hasKeys`, `hasAnyOf`, `hasNoneOf`)**:
  - Exported `hasKey(obj, key, ...guards)` with TypeScript overloads supporting key existence narrowing and spread type assertions via case-insensitive type tags (`'String'`, `'number'`, `'unknown'`, `'any'`) and predicate functions (`isString`, `isNumber`, `isFunction<T>`).
  - Overloaded `hasOwn(obj, key, ...guards)` with matching spread type assertions for own properties.
  - Exported `hasKeys(obj, ...keys)` for conjunction (`AND` across all keys).
  - Exported `hasAnyOf(obj, ...keys)` for disjunction (`OR` across candidate keys).
  - Exported `hasNoneOf(obj, ...keys)` for exclusion (`NOT` / none of candidate keys).
  - Asserts property existence via `in` operator (or `Object.hasOwn`), safely unwrapping Proxies, safe against `null`, `undefined`, and non-object primitives without throwing exceptions.
  - Added comprehensive test suites in `packages/library/test/common/primitives/assertion.library.test.ts`.
- **Roman Numeral Conversion Routines (`number.library`)**:
  - Exported `toRoman(num: number): string` in `#library/number.library.js`, converting positive integers (1–3999) to standard subtractive Roman numeral strings (e.g. `2026` → `'MMXXVI'`, `14` → `'XIV'`). Safely returns `''` for non-integers or values outside range.
  - Exported `fromRoman(roman: string): number` in `#library/number.library.js`, parsing case-insensitive Roman numeral strings into integer values (1–3999) validated against standard strict Roman numeral syntax (`RE_ROMAN_NUMERALS`), returning `NaN` for malformed or non-numeral strings.
  - Comprehensive unit test suite with full round-trip validation added in `packages/library/test/common/primitives/number.library.test.ts`.
- **Calendar & Temporal Resolution Helpers (`calendar.library`, `temporal.library`)**:
  - Exported `resolveDayOfYear(year: number, dayOfYear: number)` in `#library/calendar.library.js`, resolving 1-indexed day-of-year (1–366) to `{ month, day }` using pure integer arithmetic.
  - Exported `getIsoWeek(z)` in `#library/calendar.library.js`, computing `{ weekOfYear, yearOfWeek }` using standard ISO 8601 rules.
  - Exported `fromIsoWeek(isoYear: number, isoWeek: number, isoDay?: number)` in `#library/calendar.library.js`, resolving ISO week date components to calendar `{ year, month, day }`.
  - Exported `resolveIsoCalendarYear(targetIsoYear: number, month: number, day: number)` in `#library/calendar.library.js`, resolving calendar year for ISO week-numbering year boundary edge cases.
  - Exported `resolveTwoDigitYear(yy: number, pivot?: number, reference?)` in `#library/temporal.library.js`, resolving two-digit years into 4-digit years with a configurable sliding century pivot window.
  - Exported `resolveFractionalSeconds(raw?: string): SubsecondParts` in `#library/temporal.library.js`, parsing up to 9 digits of subsecond fractions into integer millisecond, microsecond, and nanosecond components.
  - Unit test suites added in `packages/library/test/common/temporal/calendar.library.test.ts` and `packages/library/test/common/temporal/temporal.library.test.ts`.

## [4.6.0] - 2026-10-11

### Added & Hardened
- **Safe Key Exclusion & UnsafeKey Type (`object.library`, `assertion.library`, `type.library`)**:
  - Exported `UnsafeKey` type derived from internal `UNSAFE_KEYS` (`'__proto__'`, `'constructor'`, `'prototype'`).
  - Updated `isSafeKey` type guard to narrow return types to `key is Exclude<PropertyKey, UnsafeKey>`.
  - Updated `ifDefined` to return `Omit<T, UnsafeKey>`, ensuring filtered own enumerable properties like `constructor` are omitted from the resulting return type.
  - Enhanced `ValueOf<T>` to accept `readonly any[]` (tuples/arrays) without needing a specialized `ElementOf` utility type.

## [4.5.1] - 2026-10-05

### Added & Hardened
- **Extensibility Marking (`markExtensible`)**:
  - Exported `markExtensible<T>(obj: T): T` in `#library/symbol.library.js`, tagging objects with `sym.$Extensible` to exempt them from recursive deep-freezing traversals in `deepFreeze` and `proxify`.
  - Updated symbol marking helpers (`markConfig`, `markExtensible`) to use `isObject` from assertion library.

## [4.4.3] - 2026-09-29

### Added
- **Weak-Value Object Cache (`WeakCache`, `weakcache.class`)**:
  - Introduced `WeakCache<K = string, V extends WeakKey = WeakKey>` in `#library/weakcache.class.js`, providing map-like caching for objects held weakly via `WeakRef` with automatic garbage-collector pruning via `FinalizationRegistry`.
  - Implemented dedicated per-entry unregister token handles, enabling arbitrary primitive string and numeric keys without runtime `TypeError` exceptions.
  - Decorated with `@StringTag('WeakCache')` and equipped with `getOrSet(key, factory)`, `has(key)`, `delete(key)`, `clear()`, and `isWeakCache` properties.
  - Added unit test suite in `packages/library/test/common/runtime/weakcache.class.test.ts`.
- **Garbage Collection Resource Finalizer (`Finalizer`, `finalizer.class`)**:
  - Introduced `Finalizer<T = void>` class in `#library/finalizer.class.js` with self-guarding, idempotent `Finalizer.register(target, cleanup, unregisterToken?)` helper.
  - Wraps native `FinalizationRegistry` with exception isolation (`try/catch`), typed cleanup payloads, and unified deterministic/GC teardown execution.
  - Added unit test suite in `packages/library/test/common/runtime/finalizer.class.test.ts`.
- **Dangling Promise Auto-Finalization (`Pledge`, `pledge.class`)**:
  - Integrated `Finalizer.register` into `Pledge` to automatically reject abandoned, unreferenced pending promises upon garbage collection, preventing hung `await`ers.
- **Temporal Object Interning & Timezone Offset Caching (`temporal.library`)**:
  - Integrated `WeakCache` into `toZonedDateTime()` and `toPlainDate()` to canonicalize parsed `Temporal.ZonedDateTime` and `Temporal.PlainDate` instances for identical ISO strings, eliminating duplicate heap object allocations and regex parsing on repeated inputs.
  - Added permanent memoization for `getOffsets()` to eliminate redundant `Temporal.ZonedDateTime.from()` evaluations during daylight saving time (`isDST`) lookups.

## [4.3.0] - 2026-09-14


### Added
- **Compact Tagged-String Serialization (`serialize.library`)**:
  - Modernized `stringify()` to output compact tagged strings for primitive leaf types by default (`compact: true`), significantly reducing byte overhead for storage, caching, and IPC:
    - BigInt: `"~n" + val.toString()` (e.g. `"~n123"`), saving 8 bytes over legacy envelopes.
    - Date: `"~t" + val.getTime()` using millisecond epochs (e.g. `"~t1704067200000"`), saving 21 bytes (55%) over legacy envelopes and 11 bytes (40%) over ISO 8601 strings while eliminating timezone parsing ambiguity.
    - Undefined: `"~u"`, saving 15 bytes over legacy envelopes while cleanly retaining object property keys.
    - Symbol: `"~y@@(name)"` (global via `Symbol.for`) and `"~y@(name)"` (local via `Symbol()`), saving 10 bytes (40%) over single-key object wrappers.
    - Safe Escaping: Automatically escapes strings starting with `~` with a leading `~` (`"~hello"` -> `"~~hello"`), guaranteeing collision-free, lossless round-tripping.
  - Retained full backward compatibility: passing `{ compact: false }` outputs legacy single-key object envelopes (`{"$BigInt": 123}`, `{"$Date": "..."}`, `{"$Undefined": "void"}`, `{"$Symbol": "..."}`).
  - Updated `objectify()` to transparently deserialize both compact tagged strings and legacy single-key envelopes back into their native JavaScript instances.
  - Streamlined `stringize()` recursion by utilizing a module-scoped `activeCompact` state guarded by a synchronous `try...finally` stack frame, eliminating redundant parameter passing across recursive call sites.
- **Fast Synchronous Keyed Digest (`fastDigest`, `serialize.library`)**:
  - Introduced `fastDigest(str, secret?)` in `#library/serialize.library.js`, providing a high-performance synchronous 64-bit keyed hashing algorithm.
  - Defaults to an internal ephemeral runtime salt (deterministic within a single runtime process, differing across process restarts), producing a 16-character hex digest without asynchronous event-loop delays while preserving a strict unidirectional dependency graph.
- **Integrity Signed Serialization (`StringifyOptions.signed`, `serialize.library`)**:
  - Added `signed?: boolean` and `secret?: string` to `StringifyOptions`, wrapping output strings with an integrity signature prefix (`$sig:<digest>:<payload>`).
  - Added signature verification in `objectify()` with support for a strict `requireSigned?: boolean` policy, rejecting modified or unsigned payloads without deserializing them. Designed as a lightweight integrity check for trusted internal state rather than forgery-resistant protection; callers requiring authenticated or cryptographic payloads should use `signJWS()` and `verifyHmac()`.
- **Standardized Locale & Regional Context Resolver (`getLI`, `ResolvedLocaleInfo`, `LocaleWeekInfo`)**:
  - Introduced `getLI(localeTag?)` in `#library/common/runtime/international.library.js` providing an eager, memoized snapshot resolver for internationalization and regional formatting metadata (`weekInfo`, `firstDay`, `weekend`, `hourCycle`, `hourCycles`, `direction`, `numberingSystem`, `numberingSystems`, `timeZones`, and underlying `locale` instance).
  - Aligned with finalized TC39 Stage 4 `Intl.LocaleInfo` specification (`Intl.Locale.prototype.getWeekInfo()` and `getTimeZones()`), intentionally omitting deprecated `minimalDays`.
  - Implemented deterministic fallback cascades: defaults to `'en-US'` when locale is unspecified or invalid, and falls back to ISO 8601 mathematical calendar invariants (`firstDay: 1` [Monday], `weekend: [6, 7]` [Saturday/Sunday], `hourCycles: ['h23']`, `direction: 'ltr'`, `numberingSystems: ['latn']`, `timeZones: []`) when running in legacy runtimes or environments lacking `Intl.LocaleInfo`.
- **Memoized Locale Constructor & Tag Cleansing (`getLC`, `cleanLocaleTag`, `canonicalLocale`)**:
  - Added `getLC(localeTag?)` and `cleanLocaleTag(tag?)` in `#library/common/runtime/international.library.js` to memoize `new Intl.Locale(...)` instances across the monorepo.
  - Automatically cleanses raw locale strings by trimming whitespace, converting POSIX underscores (`en_US`) to BCP 47 hyphens (`en-US`), stripping POSIX encoding and modifier suffixes (`.UTF-8`, `@euro`), and delegating case canonicalization to `Intl.Locale`.
  - Safely catches syntax errors (e.g. malformed BCP 47 language tags) and returns `undefined` rather than throwing uncaught `RangeError` exceptions.
  - Re-implemented `canonicalLocale(locale)` to delegate to `getLC(locale)?.baseName`, delivering O(1) memoization and seamless POSIX cleansing while returning `undefined` for malformed locale tags instead of throwing `RangeError`.
- **Sub-Nanosecond Primitive Fast-Paths & Type Guards (`assertion.library`)**:
  - Added `isCallable(obj)` in `#library/common/primitives/assertion.library.js` providing a sub-nanosecond function type assertion (`typeof obj === 'function'`) that returns `true` for standard functions, arrow functions, async/generator functions, and constructors matching `typeof "function"`, avoiding slower prototype traversal.
  - Added `isLocale(obj): obj is Intl.Locale` type guard in `assertion.library.js` to safely verify and narrow `Intl.Locale` instances at compile time, eliminating loss of typing and dangerous `(Intl as any).Locale` casts across the codebase.
  - Overhauled core primitive type guards (`isString`, `isBoolean`, `isSymbol`, `isInteger`, `isArray`, `isNull`, `isUndefined`, `isPrimitive`, `isPropertyKey`) with direct sub-nanosecond engine primitives (`typeof`, `Array.isArray`, strict identity `===`), bypassing object-boxing and registry table traversal on hot paths (~10-50x speedup).
- **Type-Safe Capability Probing & Lazy Regional Fallbacks (`hasIntl`, `international.library`)**:
  - Typed `hasIntl(feature?: LooseUnion<keyof typeof Intl>)` to provide full IDE autocompletion for standard `Intl` static members while preserving the ability to probe arbitrary/emerging features without TypeScript compiler errors.
  - Eliminated eager fallback evaluation in `getLI`: regional fallbacks for `firstDay`, `weekend`, and `direction` are evaluated strictly on demand, ensuring zero overhead in modern environments with native `Intl.LocaleInfo` support.
- **Locale Cleansing Across Intl Formatters (`getDTF`, `getRTF`, `getLF`, `getPR`, `getNF`, `getDF`)**:
  - Integrated `cleanLocaleTag` directly into all internal memoized Intl formatter helpers in `#library/common/runtime/international.library.js`.
  - Automatically cleanses raw POSIX locale tags (e.g. `'en_US.UTF-8'` -> `'en-US'`) before instantiation, maximizing cache hit rates and preventing runtime `RangeError` exceptions.
  - Added `language?: string` to `ResolvedLocaleInfo` and `getLI` for comprehensive regional metadata symmetry with `baseName`.
- **Polymorphic LocaleInput & Unified `getXX` Options Signatures (`international.library`)**:
  - Exported `LocaleInput = string | Intl.Locale | undefined`, standardizing parameter acceptance across all international getters (`getLC`, `getLI`, `getDTF`, `getRTF`, `getLF`, `getPR`, `getNF`, `getDF`) and formatters (`canonicalLocale`, `formatNumber`, `formatCurrency`, `formatList`, `getRelativeTime`, `formatDuration`, `formatDayPeriod`, `formatUnit`, `probeMDY`).
  - Standardized `getRTF` and `getLF` to take native options objects (`options?: Intl.RelativeTimeFormatOptions`, `options?: Intl.ListFormatOptions`), establishing 100% signature symmetry across all memoized `get<Constructor>` helpers.
  - Enhanced `serialize()` in `function.library.ts` to serialize `Intl.Locale` via `toString()`, allowing callers to pass strings or `Intl.Locale` instances interchangeably while preserving Unicode extensions and sharing the exact same memoized cache entries.
  - Implemented CLDR 48 regional week fallbacks and runtime `Intl.DateTimeFormat` / `Intl.NumberFormat` metadata resolution when `Intl.LocaleInfo` proposal methods are absent in older execution environments.

### Security
- **Active Deserialization Guardrails & Trust Boundary Hardening (`serialize.library`)**:
  - Added comprehensive `@security` trust-boundary JSDoc warnings across `Registry`, `stringify()`, and `objectify()`, documenting Insecure Deserialization (CWE-502), prototype pollution, and type confusion risks for untrusted external inputs.
  - Hardened `traverse()` with `isSafeKey` property filtering, strictly blocking prototype pollution vectors (`__proto__`, `constructor`, `prototype`).
  - Added `maxDepth` nesting limit (default: 64) in `ObjectifyOptions` to protect against call-stack exhaustion crashes from maliciously nested structures.
  - Introduced `allowClasses?: boolean` (default: true) and `allowedClasses?: string[] | Set<string>` options to restrict or disable dynamic constructor execution via `Reflect.construct`.
  - Added `allowRegExp?: boolean` and `MAX_REGEXP_SOURCE_LENGTH` (512 chars) pattern threshold to mitigate ReDoS payloads.
- **Strict JWS Payload Type Validation (`signJWS`, `webtoken.library`)**:
  - Hardened `signJWS()` to enforce that inputs are non-primitive objects via `isPrimitive` assertion guard.
  - Validates that serialized payloads deserialize to a plain object via `isPlainObject(JSON.parse(serializedPayload))` prior to signing, preventing malformed JWS payloads (e.g. standalone Date objects, primitives, or raw arrays) while preserving support for custom class instances with valid `toJSON()` methods.

### Changed
- **Codebase-Wide Idiomatic Assertion Adoption**:
  - Refactored manual `typeof` and fragile object/array/null checks across `serialize.library`, `webtoken.library`, `cache.class`, `array.library`, `string.library`, `mapper.library`, and `storage.library` to use idiomatic `assertion.library` functions (`isPlainObject`, `isCallable`, `isString`, `isNumber`, `isPrimitive`, `isFunction`, `isSafeKey`, `isInteger`, `isNumeric`).

## [4.2.0] - 2026-09-09

### Added
- **Generic Bounded LRU & TTL Cache Engine (`BoundedCache`)**:
  - Implemented high-performance `BoundedCache<K, V>` in `#library/cache.class.js` supporting configurable capacity constraints (`maxSize`, default 1000) and time-to-live expiration (`ttl`, default 24 hours / `86,400,000 ms`).
  - Added per-entry TTL override support in `set(key, val, ttl?)` with precomputed absolute expiration deadlines (`expiresAt = Date.now() + ttl`).
  - Implemented `O(1)` fast-path expiration checks: eliminates clock reads (`Date.now()`) when keys have no entry-level expiration deadline recorded in `#expires`.
  - Added bulk clear (`clear()`), lazy eviction (`evictExpired()`), iteration (`keys()`, `values()`, `entries()`, `forEach()`, `[Symbol.iterator]()`), and size inspection (`size`).
- **Bounded In-Memory Server Storage (`storage.library`)**:
  - Replaced unbounded `Map` backing `nodeStorage` with `BoundedCache<string, string | undefined>(1000, Infinity)` via `#library/cache.class.js`.
  - Added `ServerStorageOptions` interface and updated `setStorage(key, value, options?)` overload to support optional custom `ttl`.
  - Added `clearStorage()` utility to purge in-memory storage entries across test environments and lifecycle boundaries while preserving tombstone deletion semantics (`undefined` value).
- **Geolocation Caching & Multi-Tenant Partitioning (`mapper.library`)**:
  - Wired `geoLookup()` to automatically cache resolved geographic coordinates in ambient storage with a 24-hour TTL (`86,400,000 ms`).
  - Added `{ refresh: true }` option to `geoLookup()` to bypass cached results and force fresh network resolution.
  - Added `stashGeo(coords, ttl?, keyOrOpts?)`, `clearStashedGeo(keyOrOpts?)`, and `getStashedGeo(keyOrOpts?)` helpers.
  - Implemented multi-tenant and IP cache key partitioning (`resolveCacheKey` scoping to `_magma_geo_:<key>` or `_magma_geo_:<ip>`), preventing tenants from trampling shared geolocation coordinates.

## [4.1.0] - 2026-09-06

### Added
- **Revocable & Ephemeral Proxy Engine (`proxy.library`)**:
  - **Native Revocation Engine**: Upgraded `factory` to support native `Proxy.revocable()` while preserving unwrapping (`sym.$Target`), method binding, and immutability invariants.
  - **`revocable(target, options?)`**: Exported utility returning `{ proxy, revoke }` for on-demand permanent handle deactivation (`TypeError` on post-revocation access).
  - **`ephemeral(target, fn, options?)`**: Scoped execution wrapper that passes a revocable proxy to synchronous or asynchronous callbacks and automatically revokes the proxy in `try...finally`, ensuring scoped proxy-handle revocation and preventing post-execution access through the revoked proxy handle.
- **High-Performance Primitive Fast-Path (`type.library`)**:
  - Added sub-nanosecond `typeof` fast-path for all 7 primitives (`null`, `undefined`, `string`, `number`, `boolean`, `bigint`, `symbol`) in `protoType()`, achieving ~100x speedup by bypassing object boxing and call-frame overhead.
  - Replaced non-idiomatic `switch (true)` with a jump-table `switch (type)` in `getType()` and removed redundant type branches.
  - Documented try-catch safety rationale guarding against throwing dynamic getters, revoked proxies, and cross-realm security errors.

## [4.0.3] - 2026-09-02

### Added & Security
- **Declarative Mutability (`@Mutable`) & Environment Detection (`isTestEnvironment`)**: Added `@Mutable(condition?)` member decorator in `#library/decorator.library.js` to support declarative method/property mutation exemptions on `@Immutable` / `@Securable` classes, alongside an AST-safe `isTestEnvironment()` detection helper in `#library/storage.library.js`.
- **Universal & Server Geolocation Mapping**: Introduced environment-agnostic `geoLookup()` and `resolveGeoCoordinates()` in `#library/common/runtime/mapper.library.js` and server-side `serverGeoLocation()` in `#library/server/mapper.library.js` for resolving browser hardware and IP-based geographic coordinates.

## [4.0.0] - 2026-08-27

### Changed & Fixed
- **Domain-Grouped Module Architecture (`src/common/*`)**: Re-organized internal modules into domain subdirectories (`primitives/`, `runtime/`, `scheduling/`, `temporal/`) for cleaner maintainability, predictable subpath imports (`#library/common/...`), and improved tree-shaking granularity.
- **Clean Compilation & Build Scripts**: Updated package build scripts to enforce `npm run clean && tsc -b`, ensuring `dist` artifacts and declaration files (`.d.ts`) are purged before re-compiling to prevent stale artifact accumulation.

## [3.11.1] - 2026-08-06

### Added
- **Coercion & Conditional Guards (`assertion.library`, `coercion.library`)**: Added `isText` guard for non-empty string checks, `when(val, guard, fallback?)` predicate-based conditional coalescer, and overloaded `asText(val, fallback?, deepClean?)` / `asNumber(val, fallback?)` coercers returning typed values or fallbacks.
- **JSON Utilities (`json.library`)**: Added standalone, zero-dependency `#library/json.library.js` module hosting `parseJSONC`, `stripJSONC`, `cleanify`, `isJSON`, `rawJSON`, and `isRawJSON`. Supports single/multi-line comments, trailing commas, revivers, and options objects (`{ reviver, fallback, safe }`).
- **ECMAScript 2024 `rawJSON` Support (`json.library`)**: Added `rawJSON` and `isRawJSON` helpers to create unquoted verbatim JSON structures with fallback for environments lacking native `JSON.rawJSON`.
- **Assertion Type Guards (`assertion.library`)**: Re-exported `isJSON` and `isRawJSON` for uniform type assertion symmetry.
- **Calendar & Time Math (`calendar.library`)**: Added standalone date/calendar constants and helpers (`ISO_WEEKDAY_NAMES`, `DAY_MAP`, `MONTH_MAP`, `getDaysInMonth`, `getUtcParts`, `DayKey`, `MonthKey`, `IsoWeekdayNames`) in `#library/calendar.library.js`.
- **Recurrence Engine (`recurrence.library`)**: Added standalone zero-dependency RFC 5545 recurrence rule utilities (`isRRuleString`, `isFiniteRRule`, `parseRRule`, `getNextRRuleEpoch`, `expandRRuleEpochs`, `ParsedRRule`) to `#library/recurrence.library.js`.
- **Bounded Request Streaming (`request.library`)**: Added `maxBytes` limit option to `fetchRequest` to protect against memory-exhaustion and unbounded payload DoS by validating `Content-Length` and stream-reading chunks up to the threshold, raising `HttpError(413)` on overflow.

### Changed
- **Hardened `isNumber` Assertion (`assertion.library`)**: Redefined `isNumber(obj)` to `Number.isFinite(obj)`, strictly rejecting `NaN`, `Infinity`, and `-Infinity`.
- **Extended `isEmpty` Verification (`assertion.library`)**: Enhanced `isEmpty` to inspect typed arrays / buffers (`ArrayBuffer.isView`) and invalid `Date` objects, while removing unsafe type casts.

### Removed
- **`isFiniteNumber` (`assertion.library`)**: Removed redundant export in favor of the hardened `isNumber`.

## [3.10.2] - 2026-07-25

### Fixed
- **Enumify Prototype Integrity**: Hardened the calling context check in the `enumify` constructor to explicitly verify `isFunction(this?.has)`, preventing invalid `Module` objects from corrupting the prototype chain during extension.

## [3.0.0] - 2026-06-07

### Added
- **Native Cryptography & Buffers (`cipher`, `webtoken`, `buffer`)**: Completely overhauled and consolidated the cryptographic primitives and buffer management into tree-shakeable functions (`cipher.library.js`, `webtoken.library.js`, and `buffer.library.js`). Replaced legacy bit-shifting polyfills with blazingly fast native implementations (`TextEncoder`, `TextDecoder`, and native Base64 runtime bindings). Established a strict unidirectional dependency graph (`serialize` ➡️ `buffer` ➡️ `cipher`) and removed redundant exports, providing a highly optimized, zero-dependency native JWS/JWT validation suite across the ecosystem.

## [2.11.0] - 2026-05-25

### Added
- **Intl Utilities**: Added `getNF` (`Intl.NumberFormat`) memoization, along with `formatNumber` and `formatUnit` helper methods to `#library/international.library.js` to natively support plural-aware duration string generation.

## [2.8.0] - 2026-04-30

### Changed
- **Release D: Immutability System Refined**: Continued improvements to the immutability system. The project evaluated mutation-throwing Proxies for all immutable objects, but reverted to using `Object.freeze` for stability and compatibility. See plan for architectural details.

### Migration
- All objects remain frozen with `Object.freeze`. No mutation-throwing Proxies are used for core objects. Identity checks (`===`) behave as before.

---

## [2.0.1] - 2026-04-03

### Changed
- **Memory-Efficient Logging (Pledge)**: Refactored the `Pledge` class to use a single `static #dbg` instance of `Logify`. This significantly reduces object creation overhead while maintaining per-instance configuration isolation via status-based overrides.
- **Consistent Diagnostics**: Standardized `Pledge.reject()` to route through the unified diagnostic system at the `debug` level, ensuring better visibility during development without polluting production logs.
- **Core Utility Renaming**: Renamed the `getProxy` utility to the more semantic `proxify` to better reflect its role in the soft-freeze and lazy-discovery patterns.

---

## [2.0.0] - 2026-03-30

### Added
- Initial monorepo-based release under the `@magmacomputing/library` scope.
- Migration of core utilities (Logify, Pledge, Coercion, etc.) into the shared workspace.
