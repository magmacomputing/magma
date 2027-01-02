
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [5.4.0] - 2026-12-31

### Added
- **`Tempo.min()`, `Tempo.max()`, & `t.clamp()` (`tempo.class.ts`, `tempo.type.ts`)**: Added static `Tempo.min(...values)` and `Tempo.max(...values)` (returning `null` when empty, throwing `RangeError` on invalid inputs) alongside instance `t.clamp(min, max)` and `t.clamp(interval)` (inclusive `[min, max]`, auto-swapping reversed bounds, `null` for unbounded sides, zero `Interval` bloat on `tempo-kit/lite`).
- **`Interval.from()` & `interval.clamp(point)` (`tempo-lib`, `interval.class.ts`)**: Added `Interval.from(start, end)` (parity with `Tempo.from()` / `Temporal.*.from()`) and `interval.clamp(point)` (inclusive `[start, end]`, respecting open-ended `null` bounds).
- **Lazy `TermSpan.interval` Getter (`term.type.ts`, `term.util.ts`)**: Added a lazy, memoized `.interval` getter on `TermSpan` (`t.term.quarter.span.interval`), unlocking all `Interval` methods on every Term at zero cost until accessed.
- **`t.error` Structured Parse Diagnostics (`tempo.class.ts`, `tempo.type.ts`)**: Added frozen `t.error` (`{ reason, explanation, input, cause? }`, or `undefined` when `isValid` is `true`) with machine-readable `reason` classification (`'unparseable' | 'invalid-timezone' | 'invalid-calendar' | 'out-of-range'`).
- **`t.since()` Calendar Boundary Mode & Zero Sub-Second Formatting (`module.duration.ts`)**: Added `{ calendarUnit: 'day' | 'month' | 'year' }` option to `t.since()` comparing calendar boundaries for `'yesterday'` / `'last month'` / `'last year'` phrasing, and replaced raw `'000000000'` zero sub-second output with clean `0s` / relative phrasing.
- **`dur.relative(opts?)` on `Tempo.Duration` (`module.duration.ts`, `tempo.type.ts`)**: Added non-breaking `.relative({ locale?, style?, numeric? })` powered by `Intl.RelativeTimeFormat` as the `v5.4.0` migration bridge ahead of `v6.0.0` Temporal alignment for `t.since()`, along with a soft `@deprecated` JSDoc/doc notice on `t.since()`.
- **`{relDay}` & `{relTime}` Tokens + Preset Fallback (`module.format.ts`, `support.enum.ts`)**: Added built-in `{relDay}` (`"Today"`, `"Yesterday"`, `"Last Friday"`, or locale-aware date at `|delta| ≥ 7` days) and `{relTime}` (`"Today at 2:30 PM"`, or date-only at `|delta| ≥ 7` days) tokens with matching `enums.FORMAT` presets (`t.fmt.relDay`, `t.fmt.relTime`), `{ anchor }` support in `t.format()` options, and `registry.tokens` override support. Added a cycle-guarded preset fallback in `default:` so `FORMAT` presets (e.g. `{weekTime}`) expand inside larger templates while preserving explicit token precedence (e.g. `{time}`).
- **`t.is.*` `#<term>` & `'#<term>.<prop>'` Selectors (`support.predicate.ts`, `tempo.type.ts`)**: Extended `t.is.same()` to accept `#term` selectors (comparing resolved `span.start`/`span.end` instants, falling back to `key` when spanless) and single-property `#term.<prop>` selectors (e.g. `#quarter.key` for year-agnostic matching across all built-in and custom Terms). Extended `before()`, `after()`, `sameOrBefore()`, and `sameOrAfter()` to order whole `#term` spans (returning `false` for `#term.<prop>` to avoid alphabetical sorting traps).
- **Internal `support.compare.ts` Consolidation (`support.compare.ts`, `tempo.class.ts`)**: Extracted `isOptionsObject`, `compareTempo`, `safeCompareTempo`, `pickExtreme`, and `clampTempo` into `src/support/support.compare.ts` to declutter `tempo.class.ts` (~240 lines removed) with zero API changes.
- **Wire Format Parse Verification Tests (`wire.formats.test.ts`)**: Added unit tests verifying HTTP `GMT` and RFC 2822 colon-free `+1000` / `-0500` offsets parse cleanly with no parser changes required.

### Fixed
- **Unrecognized String Inputs Mark Instance Invalid (`engine.composer.ts`, `module.parse.ts`)**: Propagated `errored: true` when `compose()` fails to parse an unrecognized string (e.g. `new Tempo('broken', { catch: true })`), ensuring `t.isValid` is `false` and `t.error` is populated.

## [5.3.2] - 2026-12-21

### Fixed
- **Consistent PascalCase `*Term` Keys in `Tempo.versions` (`support.plugin.ts`)**: Capitalized the first character of `config.scope || config.key` before appending `Term` (e.g. `QuarterTerm`, `SeasonTerm`, `TimeOfDayTerm`, `DaylightTerm`), aligning with PascalCase `*Module` keys such as `ParseModule` and `FormatModule`.
- **Keep `tsbuildinfo` Out of Published `dist/` (`src/tsconfig.json`, `package.json`)**: Moved `tsBuildInfoFile` to `../.tsbuildinfo/src.tsbuildinfo` and updated `clean` to remove `.tsbuildinfo` alongside `dist`, preventing incremental TypeScript cache files from being shipped in npm tarballs.
- **Clean Built-In REPL Links & Sandbox Manifest CORS (`PluginRepl.vue`, `repl/index.html`, `firebase.json`)**: Omitted `#code=...` URL fragments when a snippet matches the built-in manifest (retaining `#code=...` for custom/edited snippets and the **Share** button) and added `Access-Control-Allow-Origin: *` for `/repl/*.js` so sandboxed REPL iframes can dynamically import manifests.

## [5.3.1] - 2026-12-19

### Added
- **Plain `Temporal` Formatting & Static `Tempo.format()` (`module.format.ts`, `tempo.class.ts`)**: Extended `format()` to coerce `Temporal.PlainYearMonth`, `Temporal.PlainMonthDay` (using leap reference year `1972` so `--02-29` formats cleanly), and `Temporal.PlainTime`, and exposed static `Tempo.format()` via `FormatModule` so `tempo-kit/lite` tree-shaking stays intact.

### Fixed
- **`defineRange()` Default Group Key (`term.util.ts`)**: When `defineRange(ranges)` is called with no grouping keys (`keys.length === 0`), ranges now group under `'default'` (`{ default: [...ranges] }`) instead of `''`.
- **`QuarterTerm` Standard Group Key (`term.quarter.ts`)**: Added `group: 'standard'` to `Q1`–`Q4` entries in `QuarterTerm` and passed `{ groupBy: ['group'], group: 'standard' }` in `resolve()`, aligning `QuarterTerm.groups` (`{ standard: [...] }`) with `TimelineTerm`.

## [5.3.0] - 2026-12-15

### Added
- **`Enum.create()` (`tempo-kit/library`, `enumerate.library.ts`)**: Added `Enum.create()` as the primary constructor on `Enum` (keeping `Enum.from()` as an `@internal` supported alias) and updated the Enumerators guide (`tempo.enumerators.md`, `tempo.library.md`, `glossary.json`).

### Changed
- **Tempo-Aligned Storage Namespaces (`tempo-kit/library`)**: Updated internal ephemeral storage keys and temp sandbox directory from `magma` prefixes (`_magma_geo_`, `_magma_browser_map_`, `magma_filestore`) to `_tempo_geo_`, `_tempo_browser_map_`, and `tempo_filestore`. Existing cached entries or temp files under the old names are not read after upgrading.

## [5.2.3] - 2026-12-15

### Fixed
- **Comma-Space Date Separator Parsing (`support.default.ts`)**: Allowed `(?:,\s*|{sep}?)` before `{yy}` in `datePattern` (`dmy`, `mdy`) and `Layout` (`Token.dmy`, `Token.mdy`) so comma-separated dates such as `"May 20, 2026"`, `"May 20, 2026 at 3pm"`, and `"20 May, 2026"` parse cleanly without introducing nested quantifiers.
- **REPL Importmap Cleanup (`repl/index.html`, `repl/showcase.html`)**: Reverted temporary `?bundle` and `?external=tempo-kit` `esm.sh` importmap parameters back to clean unbundled `esm.sh` specifiers.
- **Public Favicon (`public/favicon.ico`)**: Added a multi-size (`16x16`, `32x32`, `48x48`) favicon asset to resolve `/favicon.ico` 404s on `/demo/`, `/repl/`, and `/api/` pages.

## [5.2.2] - 2026-12-14

### Added
- **`CivicTerms` Export (`tempo.index.ts`)**: Exported `CivicTerms` (`[QuarterTerm, SeasonTerm, TimelineTerm]`) from `tempo-kit` for explicit `Tempo.use(CivicTerms)` opt-in usage alongside `TermModule`.

### Fixed
- **`TermsModule` Auto-Install Ordering (`tempo.index.ts`)**: `TermsModule.install()` now ensures `TermModule` is installed first (`if (!(getRuntime().modules['TermModule'] as any)?.registerTerm) TempoClass.use(TermModule)`), preventing unbundled `esm.sh` module evaluation from throwing `TermPlugin registration requires TermModule` when `TermsModule` auto-installs before `Tempo.use(core)`.

### Deprecated
- **`TermsModule` (`tempo.index.ts`)**: Marked `@deprecated` in favor of `CivicTerms` (alongside `TermModule`); scheduled for removal in `v6.0.0`.

## [5.2.1] - 2026-12-14

### Fixed
- **`esm.sh` Pre-Import Term Bootstrap Guard (`term.util.ts`)**: Guarded `registerTerm()` so calls without an explicit `state` (such as `defineTerm()` evaluating `QuarterTerm`, `SeasonTerm`, or `TimelineTerm` during unbundled `esm.sh` pre-imports) queue into `$pendingAutoInstalls` when `TermModule` is not yet installed, rather than emitting `sym.$Register` prematurely and throwing `TermPlugin registration requires TermModule`. Direct `Tempo.use(termPlugin)` calls without `TermModule` continue to throw as expected.
- **REPL & Showcase Theme Sync (`repl/index.html`, `repl/showcase.html`, `tempo.repl.md`)**: Separated theme initialization and cross-frame `BroadcastChannel` / `MutationObserver` sync from `<script type="module">` CDN imports, prioritized the parent VitePress `.dark` state when embedded, and updated `<iframe>` containers in `tempo.repl.md` to use VitePress theme CSS variables.

## [5.2.0] - 2026-12-11

### Added
- **`.with()` Mutation Alias (`tempo.class.ts`, `module.mutate.ts`, `engine.normalizer.ts`)**: Added `.with()` as a `@hidden` ergonomic alias for `.set()`, aligning with `Temporal.ZonedDateTime.prototype.with()` and existing `.plus()` / `.minus()` / `.sub()` aliases across `Tempo` instances and `AliasContext`.
- **`mer` / `meridiem` & Numeric-String Field Support in `.set()` / `.with()` (`module.mutate.ts`, `tempo.type.ts`)**: Added order-independent `mer` / `meridiem` (`am`, `pm`, `a`, `p`, `a.m.`, `p.m.`, case-insensitive) support to `.set()` and `.with()`, overriding 24-hour `hour` values (e.g., `{ hour: 15, mer: 'am' }` → `03:00`), and enabled `ifNumeric()` coercion for numeric string fields (e.g., `{ hour: '3', mer: 'pm' }` → `15:00`).
- **Ultra-Lean Opt-In Entry (`tempo-kit/lite`, `#tempo/lite`, `tempo-kit/interval`, `tempo-kit/geo`)**: Added `tempo-kit/lite` (`lite.index.ts`) with zero optional modules (and no `Interval`) pre-registered, plus the `tempo-kit/interval` and `tempo-kit/geo` subpath exports and `npm run repl:lite` (`bin/lite.ts`).
- **Standalone Sandbox Subpath (`tempo-kit/sandbox`)**: Exported `SandboxModule` on the `tempo-kit/sandbox` subpath so `tempo-kit/lite` and `tempo-kit/core` users can opt into `Tempo.extend()` explicitly.

### Changed
- **Immutable `Tempo.Duration` (`module.duration.ts`, `tempo.type.ts`)**: Duration objects returned by `Tempo.duration()`, `t.until()`, `.balance()`, `.scale()`, `.multiply()`, and `.divide()` are now frozen via `Object.freeze()`, with `Tempo.Duration` properties marked `readonly`. Callers that previously mutated fields (e.g., `dur.iso = ...` or `dur.unit = ...`) should treat `Tempo.Duration` as immutable.
- **Stored & Discovery Geolocation Hydration (`module.geo.ts`)**: `GeoModule.install()` now replays configuration when discovery options or stored `$Tempo` configuration supply geolocation coordinates before `GeoModule` registers, preserving `discovery` precedence over stored defaults.

### Deprecated
- **`tempo-kit/core` (`core.index.ts`)**: Marked `@deprecated` in favor of `tempo-kit/lite` with explicit `Tempo.use(...)` module registration; `tempo-kit/core` continues to pre-register `[SandboxModule, TermModule, ConfigModule, GeoModule]` throughout `v5.x`.

## [5.1.1] - 2026-12-05

### Added
- **Global Namespace (`window.TempoKit`)**: Switched the primary Rollup IIFE global `name` in browser bundles (`dist/tempo.bundle.js`, `dist/tempo.bundle.min.js`) to `TempoKit`, keeping `globalThis.Magma` as a backwards-compatibility alias until `v6.0.0` so existing v5 plugins continue to work.

### Fixed & Changed
- **Documentation & Terminology Cleanup**:
  - Updated `installation.md` CDN plugin major versions (`@tempo-kit/plugin-celestial@2`, `@tempo-kit/plugin-ticker@3`) and classic `<script>` guide to use `window.TempoKit`.
  - Aligned `core` terminology across user documentation (`installation.md`, `tempo.repl.md`, `tempo.cache.md`, `tempo.serializers.md`, `commercial.md`) to refer strictly to `tempo-kit/core`.
  - Updated `tempo.getters.md` (`zdt.era` / `zdt.eraYear`), removed legacy `.ww` / legacy-API callouts (`tempo.getters.md`, `tempo.debugging.md`, `architecture.md`, `tempo.library.md`), and tightened tentative `"currently"` phrasing across user docs.

## [5.1.0] - 2026-12-02

### Added
- **Lazy Stepped Iteration on `Interval` (`each`, `splitBy`)**: Inspired by [js-temporal/proposal-temporal-v2#4](https://github.com/js-temporal/proposal-temporal-v2/issues/4), added lazy `*each(step)` and `*splitBy(step)` generators to `Interval` (exported alongside `IntervalStep` and `IntervalDurationLike`) with cumulative calendar-step scaling to prevent month-end drift (`Jan 31 → Feb 28 → Mar 31`), open-ended (`end: null`) lazy streaming, final-chunk clamping, and guards for unbounded starts or non-positive steps.
- **Comparison Predicates Namespace (`t.is.*`) & `Tempo.enums.BOUNDS`**: Inspired by [js-temporal/proposal-temporal-v2#6](https://github.com/js-temporal/proposal-temporal-v2/issues/6), added the lazy-memoized, frozen `t.is` namespace on `Tempo` instances with relational comparisons (`before`, `after`, `same`, `sameOrBefore`, `sameOrAfter`), two-sided range checking (`between` accepting positional endpoints, `Interval`, or `{ start, end }` with `Tempo.enums.BOUNDS` modes `halfOpen: '[)'`, `inclusive: '[]'`, `exclusive: '()'`, `leftOpen: '(]'` and open-ended `null` bounds), 7 built-in calendar/state checks (`leapYear`, locale-aware `weekend`/`weekday`, `today`, `past`, `future`, `dst`), and extensible custom predicates via `config.registry.predicates` + augmentable `TempoPredicateRegistry`.
- **Duration Scaling (`scale`, `multiply`, `divide`)**: Inspired by [js-temporal/proposal-temporal-v2#7](https://github.com/js-temporal/proposal-temporal-v2/issues/7), added `.scale(factor, opts?)`, `.multiply(factor, opts?)`, and `.divide(divisor, opts?)` to `Tempo.Duration` objects (powered by shared `tempo-fns` `scaleDuration` / `divideDuration` via `#functions/duration/scaleDuration.js`) with sub-day clock balancing, fractional calendar cascades, `relativeTo` anchor inheritance for fractional months, and `NaN` / `Infinity` / divide-by-zero `RangeError` guards.
- **Opt-In `DstTerm` (`tempo-kit/terms` / `tempo-kit/terms/daylight`)**: Added zero-dependency opt-in `DstTerm` alongside `FiscalTerm` modeling contiguous DST / Standard Time regimes via native `zdt.getTimeZoneTransition()` — exposing `t.term.dst` (`'DST' | 'Standard'`), `t.term.daylight` (`{ key, isDst, offset, offsetSeconds, abbreviation, timeZone, keys, span }`), `OpenTermSpan` for fixed-offset zones, `{#dst}` / `{#daylight.abbreviation}` formatting, and `#dst.>` / `#dst.<` transition navigation.
- **`tempo-fns` Dual-Target Temporal v2 Companion Utilities (`tempo-fns@1.3.0`)**: Added `eachInterval` / `splitInterval` (`#4`), `BOUNDS` & `isBefore`/`isAfter`/`isSame`/`isSameOrBefore`/`isSameOrAfter`/`isBetween`/`isToday`/`isPast`/`isFuture` (`#6`), `scaleDuration`/`multiplyDuration`/`divideDuration` (`#7`), `startOfMonth`/`endOfMonth` (`#9`), `roundToMonth`/`roundToYear` (`#20`), `toEpochSeconds`/`fromEpochSeconds`/`toEpochMicroseconds`/`fromEpochMicroseconds` (`#33`/`#40`), and `inspectWallTime` (`#35`) to `tempo-fns`, plus calendar-aware `isLeapYear` support for non-Gregorian `Temporal` / `Tempo` instances.

### Fixed & Changed
- **Slick-Syntax Boundary Navigation (`engine.term.ts`)**: Separated exact half-open boundary tracking (`boundNs`) from backward range probes (`jump = start - 1ns`) and unified strict forward (`>`, `next`, `+`) and backward (`<`, `prev`, `last`, `-`) comparisons so chained `.set('#term.<1')`, multi-step `.set('#term.<2')` / `.set('#term.-2')`, and chained `.set('#term.+1')` advance cleanly across exact range boundaries without skipping alternate regimes or stalling.
- **Open-Ended Term Span Support (`engine.term.ts`, `term.util.ts`)**: Preserved `null` boundaries in `getTermRange`, added null-boundary guards across relative `add`/`subtract` and boundary mutations (`.start`/`.mid`/`.end`), and separated `.start`/`.mid`/`.end` shorthand suffixes from literal term keys so open-ended cultural/timeline spans (e.g. *Reiwa*, *Gen Beta*, *Pre-Greatest*) behave predictably without throwing `TypeError` or collapsing to `start - 1ns`.
- **Empty-Dialect Format & Parse Symmetry (`module.parse.ts`, `module.format.ts`)**: Aligned `dialect === ''` native-brace detection (`hasNativeFormatBraces(fmt, 'ldml')`) across `ParseModule` and `FormatModule` so quoted LDML literal braces and unquoted native `{token}` masks round-trip consistently when `dialect` is omitted.
- **Package Exports Cleanup (`package.json`)**: Removed stale `"./term/zodiac"` and `"./term/eastern"` subpath exports (these Terms live in `@tempo-kit/plugin-cultural`).
- **Benchmark Module Isolation (`module.benchmark.ts`)**: Added a per-mode warm-up pass and optional `gc()` boundary before timing each strategy in `BenchmarkModule.run` to prevent cross-mode GC skew.
- **Template & Docs Polish**: Updated `template/tempo.config.sample.ts` (`FinanceNamespace` → `FiscalTerm`), added the dedicated `repl-logo.svg` icon for the interactive REPL & Showcase, and organized static HTML demos under `public/demo/`.

### Deprecated
- **`Tempo.enums.LIMIT` (`maxTempo`, `minTempo`)**: Marked `@deprecated` in `support.enum.ts` (scheduled for removal in `v6.0.0`); use `null` for unbounded `Interval` / `TermSpan` boundaries or `±Infinity` for numeric comparisons.

## [5.0.0] - 2026-11-28

### Added & Architecture
- **TC39 Signals Core Reactive Engine Integration (`Signify`)**:
  - Re-exported `Signify` from `#tempo/library` and root module, bringing native zero-dependency, memory-safe reactive signals directly into the Tempo core runtime.
  - Exported `TempoFormatTokens` type for format mask token validation.
  - Re-exported `getISOWeekOfYear` from `#library/international.library.js`.
- **Dialect Mask Formatting Hardening (`module.format.ts`)**:
  - Refined dialect and mask parsing with regex anchoring (`RE_DIALECT_MASK`) to prevent false-positive dialect triggers on unescaped plain-text strings.
  - Added non-throwing fallback with informative error routing (`raise`) when an unbraced dialect format mask is supplied without `@magmacomputing/tempo-plugin-dialects`.
- **Custom Properties & Lazy-Memoized Getters (`defineProperties`, `defineProperty`)**:
  - Exported `defineProperties` and `defineProperty` plugin factories from `#tempo` and `#tempo/plugin/plugin.util.js`.
  - Enables registering custom instance getters and methods directly on `Tempo` or derived sandboxes (`Tempo.derive()`).
  - Getter functions are automatically evaluated lazily on first access and memoized per instance via an internal `WeakMap` or direct non-enumerable property definition.
  - Supports explicit descriptors with `memo: false` for volatile unmemoized getters, configurable `enumerable` flags for integration with format string token replacement (e.g. `t.format('{customProp}')`), and a `methods: { ... }` shorthand dictionary for attaching instance methods.
  - Hardened with an immutability guard that strictly disallows `set` accessors, throwing a `TempoError` to protect Tempo's immutable value-object invariants.
- **Ecosystem & Plugin Alignment**:
  - Synchronized monorepo package versions to `5.0.0`.
  - Widened peer dependencies across all official community plugins to `^4.0.0 || ^5.0.0` for smooth cross-version compatibility.
  - Added support and REPL showcases for companion `@magmacomputing/tempo-plugin-roman`.

### Removed & Deprecated (Breaking Changes)
- **Transitioned `Tempo.create()` to `Tempo.derive()`**:
  - Replaced the static sandbox factory method `Tempo.create(...)` with `Tempo.derive(...)` with a clean break (no legacy alias), aligning terminology with prototypal derivation conventions across the monorepo (`Enum.derive()`).
  - Supports all overloads: `Tempo.derive(options?)`, `Tempo.derive(fn)`, and `Tempo.derive(options, fn)` with automatic disposal of ephemeral scopes.
  - Maintains full TC39 `Disposable` protocol (`Symbol.dispose`) and block-scoped `using` support.
- **Removed Deprecated Top-Level Intl Getters**:
  - Fully removed deprecated legacy properties `t.firstDay`, `t.minimalDays`, and `t.weekend` from `Tempo` instances.
  - Callers must use structured internationalization accessors via `t.intl.info.firstDay`, `t.intl.info.minimalDays`, and `t.intl.info.weekend` (and `t.intl.locale` or canonical `t.locale`).
- **Standardized Composable Offset Tokens**:
  - Removed uncomposed `offsetcompact` and `{tz:offsetcompact}` modifiers.
  - Standardized on the composable `{tz:offset:compact}` token across formatters and lexers.
- **Reclaimed `.ww` Alias**:
  - Removed `.ww` as a legacy alias for ISO week of year (`.woy`), freeing it for calendar week of year in the v5 roadmap.

### Changed & Hardened
- **Core Getter & Model Modernization**:
  - Updated `t.sphere` return type to `Tempo.COMPASS | undefined`, encompassing all compass orientations (`'north'`, `'south'`, `'equator'`, `'east'`, `'west'`).
  - Updated `t.ts` to reflect dynamic evaluation via the configured `timeStamp` epoch unit (`t.epoch[config.timeStamp ?? 'ms']`).
  - Documented exact Gregorian and weekday registry lookup expressions for `.mon`, `.mmm`, `.wkd`, and `.www`.
  - Simplified timezone offset token extraction in `engine.lexer.ts`.

## [4.7.0] - 2026-10-16

### Added & Architecture
- **Specialized Tokens, Scope Modifiers & Generalized Zero-Indexing**:
  - Added `{jj}` (and semantic alias `{julian}`) for astronomical Julian Day count since 4713 BC (`2461331` for 2026-10-17, resolving Oracle `J`), with companion `t.jj` instance getter.
  - Added `{dim}` for total days in the month (`28`–`31`, resolving PHP `t`), with companion `t.dim` instance getter.
  - Added `{cen}` (and `{century}`) for 2-digit century representation (`00`–`99`, resolving POSIX `%C`).
  - Added `{wom}` for week of month (`1`–`5`, resolving Oracle `W` and Unicode LDML `W`), with `{ww:month}` / `{woy:month}` as semantic aliases.
  - Added `{woy:cal}` for week of year starting January 1st (`01`–`53`, resolving Oracle `WW`).
  - Added dimensional time-scope modifiers:
    - `{ss:day}`: Seconds past midnight (`0`–`86399`, resolving Oracle `SSSSS`).
    - `{mi:day}`: Minute of day (`0`–`1439`).
    - `{ms:day}`: Millisecond of day (`0`–`86399999`).
    - `{ns:day}`: Nanosecond of day (`0`–`86,399,999,999,999 ns`).
    - `{hh:week}`: Hour of week (`0`–`167`).
    - `{dd:year}`: Day of year (`1`–`366`, resolving mainframe "Julian" date codes).
  - Added generalized zero-indexing modifier (`:zero` canonical, `:0` shorthand):
    - `{doy:zero}` / `{doy:0}` (and `{dd:year:zero}` / `{dd:year:0}`): `000`–`365` (or `{doy:raw:0}`: `0`–`365`, resolving PHP `z`).
    - `{dow:zero}` / `{dow:0}`: `0`–`6` with Sunday = 0 (resolving POSIX `%w`, JS `Date.getDay()` parity).
    - `{mm:zero}` / `{mm:0}`: `00`–`11` (or `{mm:raw:0}`: `0`–`11`, resolving JS `Date.getMonth()` parity).
    - `{woy:zero}` / `{woy:0}`: `00`–`52`.
- **Numeric Tail-Slicing & Space-Padding Format Modifiers**:
  - Added negative-number tail slicing (`{token:-N}`) to format masks:
    - `{yyyy:-3}` (last 3 digits of calendar year, e.g. `'026'`)
    - `{yyyy:-1}` (last digit of calendar year, e.g. `'6'`)
    - `{yow:-3}` (last 3 digits of ISO week-numbering year)
    - `{yow:-2}` and semantic alias `{yow:short}` (2-digit ISO week-numbering year)
    - `{yow:-1}` (last digit of ISO week-numbering year)
    - Retains left-to-right precision slicing for fractional seconds (`{ff:N}`).
  - Added `:space` modifier support to numeric tokens (`padStart(width, ' ')`):
    - `{dd:space}` / `{dd:2:space}` → Space-padded day of month ` 1`–`31` (resolves Go `_2`, Strftime `%e`).
    - `{doy:space}` / `{doy:3:space}` → Space-padded day of year `  1`–`366` (resolves Go `__2`).
    - `{hh:space}` / `{hh:2:space}` → Space-padded 24-hour ` 0`–`23` (resolves Strftime `%k`).
    - `{h12:space}` / `{h12:2:space}` → Space-padded 12-hour ` 1`–`12` (resolves Strftime `%l`).
  - Updated `Match.formatBraces` in `support.default.ts` to support chained hyphenated modifiers (`:[\w-]+`).
- **Extended Timezone Offset Modifiers (`{tz:...}`)**:
  - Expanded `{tz:offset...}` with granular component modifiers:
    - `{tz:offset:hh}` / `{tz:offset:hour}` → Hour with sign (e.g. `+08`, `-05`, `+00`) (resolves Oracle `TZH`, Go `-07`).
    - `{tz:offset:mi}` (and alias `:min`) → Minutes without sign (e.g. `00`, `30`) (resolves Oracle `TZM`).
    - `{tz:offset:ss}` (and alias `:sec`) → Offset with seconds (`+08:00:00`, or compact `{tz:offset:compact:ss}` → `+080000`) (resolves Go `-07:00:00`, `-070000`).
    - `{tz:offset:z}` / `{tz:offset:compact:z}` → UTC `Z` indicator: emits `Z` for UTC (`+00:00`), else numeric offset (resolves Go `Z07:00`, `Z0700`, `Z07`, `Z07:00:00`, `Z070000`).
- **ISO Week-Numbering Getters & Tokens (`.woy` & `.yow`)**:
  - Added canonical `.woy` (ISO week number of year, 1–53) and `.yow` (4-digit ISO week-numbering year) getters to `Tempo` instances.
  - Native format token support for `{woy}` (zero-padded `01`–`53`), `{woy:raw}` (unpadded `1`–`53`), `{woy:ord}` (ordinal suffix `1st`–`53rd`), and `{yow}` (4-digit ISO week-numbering year).
  - Deprecated legacy `.ww` getter in favor of `.woy` (scheduled for removal in v5.0.0), while preserving `.wy` and `.yw` for backward compatibility.
- **Roman Numeral Date Formatting & Round-Trip Mask Parsing**:
  - Added `:roman` modifier support to format masks (`{yyyy:roman}`, `{yy:roman}`, `{mm:roman}`, `{dd:roman}`, `{hh:roman}`) converting date/time components into Roman numerals via `toRoman`.
  - Added symmetric `:roman` modifier support in format mask parsing (`module.parse.ts`), enabling seamless lossless round-trip date parsing (e.g. `str = t.format('{yy:roman}-{mm:roman}-{dd:roman}'); new Tempo(str, { format: '{yy:roman}-{mm:roman}-{dd:roman}' })`).
  - Added native Roman numeral lexer tokens and patterns:
    - `Token.Rm`: Roman month numbers (`I` through `XII`).
    - `Token.Ry`: Roman years (1–3999, e.g. `MMXXVI`, `MCMXCIV`).
    - `Token.dRy`: Day-RomanMonth-Year patterns (e.g. `14.X.2026`, `14-X-2026`).
    - `Token.Ryy`: Archival Roman year patterns, including `anno domini` and copyright notices (e.g. `MMXXVI`, `Copyright © MMXXVI`, `anno domini MCMXCIV`).
- **Engine Guard Pre-Filtering & Sequence Validation**:
  - Enhanced `engine.guard.ts` with Roman sequence validation: accepts uppercase Roman numerals and separator/digit-adjacent Roman numerals (e.g. `14.X.2026`, `MMXXVI`), while safely filtering common lowercase English prose words (`did`, `mix`, `civil`) to prevent false-positive date parsing.
- **Classical Roman Calendar Architecture**:
  - Added design specification in `packages/tempo/plan/tempo-plugin-roman.md` outlining the architecture for a dedicated `@magmacomputing/tempo-plugin-roman` plugin covering AUC (*ab urbe condita*) years, Kalends, Nones, and Ides mechanics.

## [4.6.0] - 2026-10-11

### Added & Architecture
- **Unified `Tempo.enums` Namespace & Extensible `ORDINAL` Enum**:
  - Added `Tempo.enums` static getter consolidating all live enumerators under a single namespace, while retaining legacy static getters (`ELEMENT`, `FORMAT`, `NUMBER`, `ORDINAL`, `TIMEZONE`, `MONTH_DAY`, `MODE`, `CACHE`, `LIMIT`) directly on `Tempo` marked as `@deprecated` for 100% backward compatibility.
  - Exported `ORDINAL` enum (`current: 0`, `first: 1` through `tenth: 10`, `last: -1`) from `@magmacomputing/tempo/enums`, accessible via `Tempo.enums.ORDINAL`.
  - Integrated written ordinal resolution into the lexer and parse engine (`resolveNth` and dynamic `Token.nth` regex patterns), enabling natural expressions like `"first Wednesday of October"` or `"last day of May"`.
  - Added `registry.ordinals` to `Tempo.init()`, constructor options, and cascading configurations, allowing custom word-to-offset mappings without polluting global enum state.
  - Aligned `[TermHook.ordinal]` and `SprintTerm` examples to leverage `Tempo.enums.ORDINAL` for written ordinal offset dispatch.
- **Dialect Literal Mask Handling (`hasNativeFormatBraces`)**:
  - Added `hasNativeFormatBraces` to strip dialect-specific escaped literals (`[...]` in Moment/Day.js, `'...'` in LDML/Luxon) before evaluating for native `{token}` masks, ensuring masks containing escaped braces correctly fall back to registered external dialect formatters and parsers.
- **Term Plugin Lifecycle Hooks Protocol (Phase 1)**:
  - Introduced the well-known symbol lifecycle protocol for domain term plugins, protecting hook names against property collisions and dual-package hazards via `Symbol.for('magmacomputing/tempo/term/...')`.
  - Exported `TermHook` (`parse`, `ordinal`, `step`, `diff`, `bound`, `format`), `TermHookSymbol`, `TermLifecycleHooks`, and `TermParseContext` from `@magmacomputing/tempo` and the Plugin SDK (`@magmacomputing/tempo/plugin/sdk`).
  - Implemented core engine dispatch slots across parsing, mutations, duration diffs, and formatting:
    - `[TermHook.parse]`: Triggered when parsing explicit `#term` expressions, enabling custom term date-resolution without regex monkey-patching.
    - `[TermHook.ordinal]`: Triggered on anchored ordinal natural-language patterns (e.g. `"3rd day of #term"`).
    - `[TermHook.step]`: Intercepts relative step arithmetic for dictionary mutations (`t.add({ '#term': n })`, `t.sub({ '#term': n })`).
    - `[TermHook.bound]`: Snaps boundaries for term ranges (`t.set({ '#term': 'start' | 'mid' | 'end' })`, `t.set({ start: '#term' })`, and shorthand `t.set('#term.mid')`).
    - `[TermHook.diff]`: Computes whole or fractional term difference spans in `t1.until(t2, '#term')` and `t1.since(t2, '#term')`.
    - `[TermHook.format]`: Dispatches custom term format tokens (e.g. `t.format('{#academic}')`, `t.format('{#academic:upper}')`).
  - Zero-overhead ISO fast-paths: Hooks are strictly guarded by `#` term sigils, introducing 0ns penalty on standard ISO date paths and maintaining 100% backward compatibility with existing term plugins.
- **Standard Terms Lifecycle Hooks & Shared SDK Utilities**:
  - Implemented `[TermHook.ordinal]`, `[TermHook.diff]`, and `[TermHook.format]` across standard range terms (`QuarterTerm`, `SeasonTerm`, `ZodiacTerm`, `TimelineTerm`, `EasternTerm`).
  - Added and exported shared SDK utilities: `resolveRangeOrdinal`, `resolveRangeDiff`, and `resolveRangeFormat` via `@magmacomputing/tempo/plugin/sdk`.
  - Supported natural ordinal queries with negative ordinals (e.g. `"-2nd day of #qtr.2"`, `"last day of #szn.summer"`), strict range boundary guarding `[range.start, range.end)`, cycle duration spans (`t1.until(t2, '#qtr')`, `t2.since(t1, '#szn')`), and sub-property token formatting (`{#qtr.label}`, `{#szn.symbol}`, `{#zdc.emoji}`, `{#sign.animal}`, `{#tod.hour}`) with automatic modifier support (`{#qtr.label:upper}`).
- **Regex Rationalisation & Performance**:
  - Centralized pattern escaping using `Match.escape` across `engine.term.ts`, `module.mutate.ts`, and `module.parse.ts`.
  - Hoisted composable regex constants (`RE_ORDINAL_SUFFIX`, `RE_TERM_ID`, `RE_SIGNED_LEADING_DIGITS`, `buildOrdinalTermPattern`) to module level.

## [4.5.1] - 2026-10-05

### Fixed & Hardened
- **Dynamic Plugin Registry & Extensibility Protection**:
  - Centralized `markExtensible` in `#library/symbol.library.js` to protect internal registries (`pluginsDb`, `pluginsDb.terms`, `pluginsDb.plugins`, and `runtime.extensions`) with `sym.$Extensible`, preventing recursive freezing utilities (`deepFreeze` / `proxify`) from locking runtime state.
  - Added copy-on-write fallbacks in `TempoRuntime` (`addPlugin`, `addTerm`, `addExtension`) to ensure dynamic `import()` and late-loaded plugins (such as in interactive REPL environments) register reliably without throwing `TypeError: Cannot add property, object is not extensible`.

## [4.5.0] - 2026-10-02

### Architecture & Internationalization
- **Refactored `t.intl` Sub-Namespace (`t.intl.info` & `t.intl.locale`)**:
  - Sub-namespaced `t.intl` (and `Tempo.intl`) into `{ info: ResolvedLocaleInfo, locale?: Intl.Locale }`.
  - Maintained backward-compatible fallback accessors directly on `t.intl` (e.g. `t.intl.firstDay`, `t.intl.weekend`, `t.intl.direction`, `t.intl.region`) marked as `@deprecated` for v4.x.
  - Renamed documentation `tempo.locale.md` → `tempo.intl.md` and added architectural design scope.
- **High-Performance `Tempo.intl` Utility Hub**:
  - Elevated `t.intl` and `Tempo.intl` into a zero-instance-overhead internationalization utility hub with pre-bound, memoized formatters: `relativeTime()`, `list()`, `number()`, `plural()`, and constructor getters `dtf()`, `rtf()`, `lf()`, `nf()`.

### Formatting & Modifiers
- **Enhanced `.format()` Token Modifiers & Translations**:
  - Formatting supports hierarchical translations for namespaced tokens (e.g. `{geo.sphere:locale}`), locale-aware translation functions, and combined time-zone offset styles (e.g. `{tz:offset:short}`, `{tz:short:offset}`).

## [4.4.4] - 2026-09-30

### Added & Exported
- **Reactive Stream Engine (`Reactive<T>`) via Library & Plugin SDK**:
  - Exported `Reactive<T>` and `Reactive.Subscription` through `@magmacomputing/tempo/library` and the Plugin SDK superbarrel (`@magmacomputing/tempo/plugin/sdk`), providing push/pull duality, `for await` async iteration, explicit resource management (`using sub = stream.on(...)`), and leak-proof garbage collection safety via `Finalizer`.
  - Added `stream.cast(value)` (and `stream.broadcast` alias) for $O(1)$ multicast fan-out across concurrent pull waiters and push listeners.
  - Added `stream.until(notifier)` with full notifier listener teardown.
- **Ergonomic Type Casting Helpers (`cast<T>()` & `Cast<T, Target>`)**:
  - Exported runtime `cast<T>(value)` coercer and `Cast<T, Target>` type-level constraint resolver from `@magmacomputing/tempo/library` and Plugin SDK to eliminate `as unknown as T` double-assertions.
- **Explicit Interval Types (`Tempo.Interval`, `Tempo.IntervalConstructor`)**:
  - Exported `Tempo.Interval` and `Tempo.IntervalConstructor` types in `tempo.type.ts`.
- **Documentation**:
  - Added user guide `tempo.reactive.md` in `doc/6-utility-library/` and updated `tempo.library.md` index.

## [4.4.3] - 2026-09-29

### Added
- **Public Weak Object Cache Facade (`Tempo.cache.weak`, `Tempo.weakCache`)**:
  - Extended `Tempo.cache` with a dedicated `.weak` sub-facade backed by `WeakCache`, enabling plugins, AST processors, and user code to memoize expensive domain objects without manual lifecycle or eviction management.
  - Added `Tempo.weakCache` static accessor alias pointing to `Tempo.cache.weak`.
  - Scoped `state.weakCache` per Tempo state/sandbox context during `init()`.
  - Added comprehensive unit tests in `packages/tempo/test/support/cache.test.ts`.

### Performance & Memory
- **Engine Regular Expression Caching (`PatternCompiler`, `module.parse`)**:
  - Upgraded `PatternCompiler.#globalCache`, `#snippetCache`, and `BRACED_CACHE` from unbounded `Map`s to `WeakCache<string, RegExp>`.
  - Dynamically compiled format masks and layout regular expressions are cached for rapid reuse during active parsing loops, while allowing V8 to automatically collect unreferenced regex bytecode after operations complete.
- **Fast Timezone & ISO Date Interning**:
  - Integrated `WeakCache` and permanent offset memoization into core date helpers, achieving ~120x faster DST evaluation and ~73x faster repeated ISO date parsing with ~99.9% heap reduction for duplicate date instances.

## [4.4.2] - 2026-09-27

### Fixed
- **Unicode Multi-Script Alias Collision Detection (`AliasEngine`)**:
  - Fixed an issue in `AliasEngine._getBaseWord()` where an ASCII-only regex stripped non-Latin characters, collapsing distinct non-Latin event keywords (e.g. Arabic, Japanese, Chinese, Cyrillic, Hebrew) into empty strings (`""`) and emitting false collision warnings to `stderr`.
  - Added Unicode NFC normalization and Unicode character property matching (`/[^\p{L}\p{M}\p{N}]/gu`) to preserve script letters, combining marks/diacritics, and numbers.
  - Implemented NFC-normalized equality comparison for alias re-registration checks to cleanly detect identical duplicates across composed and decomposed forms without false warnings.

## [4.4.1] - 2026-09-20

### Added
- **Core Braced Format Mask Parsing (`{format: '...'}`) & Wildcard Matching (`{*}`)**:
  - Added native braced format mask support across `new Tempo(input, { format })`, `Tempo.from(input, { format })`, and internal parser flows.
  - Added support for passing candidate format arrays (`format: ['{yyyy}-{mm}-{dd}', '{dd}/{mm}/{yyyy}']`) to automatically match the first valid candidate layout.
  - Added wildcard token `{*}` (and aliases `{_}`, `{skip}`) to format masks for skipping arbitrary substrings and unstructured prefix/suffix noise during parsing.
  - Implemented capture group deduplication to support repeated braced tokens (e.g. `{yyyy}...{yyyy}`) without RegExp naming collisions.
  - Added strict error boundaries and `{ overflow: 'reject' }` on date construction so failed format matches and invalid dates return `{ isValid: false }` rather than silently fallback or constrain.
  - Added actionable error guidance when unbraced dialect format masks (e.g. `yyyy-MM-dd` or `%Y-%m-%d`) are supplied without `@magmacomputing/tempo-plugin-dialects` installed.
- **Dynamic `Evaluable<T>` Format & Dialect Configuration**:
  - `format` and `dialect` configuration/call options support `Evaluable<T>` (`T | (() => T)`), enabling dynamic mask and dialect resolution via runtime thunks.

### Ecosystem
- **Dialects Plugin (`@magmacomputing/tempo-plugin-dialects` v1.0.0)**:
  - Official launch of the Dialects plugin providing Unicode LDML (`formatLdml`/`parseLdml`), POSIX `strftime` (`formatStrftime`/`parseStrftime`), and Moment.js compatibility (`formatWithDialect`/`parseWithDialect`).
  - Added `Tempo.fromFormat()` and `Tempo.dialects` namespace to the Tempo REPL and Showcase.

## [4.4.0] - 2026-09-18

### Added
- **Plugin Auto-Installation & Order-Independent Side-Effect Imports (`autoInstall`, `$pendingAutoInstalls`)**:
  - Introduced `autoInstall` helper in `@magmacomputing/tempo/plugin/sdk` providing order-independent, idempotent side-effect registration for official and community plugins via the standard `/install` subpath (`import '@magmacomputing/tempo-plugin-<name>/install'`).
  - Added global ambient `$pendingAutoInstalls` queue support in the runtime engine (`tempo.index.ts`, `core.index.ts`, and `support.init.ts`) to buffer plugin registrations even when a side-effect `/install` import evaluates before `{ Tempo }` is initialized by the bundler or runtime.
  - Implemented automatic drain and registration of pending installers as soon as Tempo initializes, preserving zero runtime overhead and complete tree-shakeability for base entrypoints.

## [4.3.0] - 2026-09-16

### Added
- **Colocated Plugin Options & Callable Plugin Factories (`TickerPlugin(opts)`, `[Plugin, opts]`)**:
  - `definePlugin` now returns a **`PluginFactory<T, Opts>`** — a callable hybrid that carries all plugin properties as a plain object _and_ can be invoked as a factory to attach colocated options. This eliminates the previous "action-at-a-distance" pattern where plugin options were wired via a disconnected `pluginOptions` dictionary using a magic string key.
  - **Pattern 1 — Factory Closure** (Vite / Rollup model): `TickerPlugin({ interval: 1000 })` — invoke the plugin as a factory directly inside the `plugins` array. Call-site options are stashed on the returned descriptor and injected into `install(Tempo, resolvedOptions)` at registration time.
  - **Pattern 2 — Tuple Syntax**: `[GeoPlugin, { timeout: 5000 }]` — pair any plugin (including third-party plugins not built with `definePlugin`) with its options in a 2-element tuple. The engine detects and unpacks `[Plugin, OptionsObject]` tuples before flattening nested arrays so options objects are never misinterpreted as nested plugin arrays.
  - **Bare Registration Unchanged**: `plugins: [CelestialPlugin]` continues to work identically — zero breaking changes.
  - **Options Precedence** (lowest → highest): `config.pluginOptions[name]` → trailing shared options → call-site colocated options. Resolved options are automatically synced back into `state.config.pluginOptions[name]` and passed directly to `plugin.install(Tempo, resolvedOptions)`.
  - **`Tempo.create` Sandbox Support**: `Tempo.create({ plugins: [...] })` now correctly installs colocated-options plugins using the same desugaring pipeline, enabling full Pattern 1 / Pattern 2 support in isolated test sandboxes.
  - **Exported Options Types**: `TickerPluginOptions`, `GeoPluginOptions`, and `AstroTermOptions` are now exported from their respective plugin packages, providing full IDE intellisense and type-checking inside `TickerPlugin({ ... })` factory calls.
- **`Intl.LocaleInfo` & Regional Calendar Context (`t.intl`, `Tempo.intl`, `localeInfo`)**:
  - Added `intl` accessor on `Tempo` instances (`t.intl`) and statically (`Tempo.intl`) exposing frozen, memoized regional metadata (`firstDay`, `weekend`, `region`, `script`, `hourCycle`, `direction`, `numberingSystem`, `timeZones`) via `getLI` from `@magmacomputing/library` with zero per-instance allocations.
  - Added opt-in `localeInfo: boolean` configuration flag (`Tempo.init({ localeInfo: true })` or per-instance options), activating culturally authentic calendar arithmetic while strictly preserving Tempo's ISO 8601 baseline by default.
  - **Adaptive Week Boundaries**: When `localeInfo: true` is active, `t.set({ week: 'start' })`, `t.set({ week: 'mid' })`, and `t.set({ week: 'end' })` adapt dynamically to the active locale's week boundary (e.g. Sunday in `en-US`, Monday in `en-GB`, Saturday in `ar-SA`).
  - **Dedicated ISO Invariant Escape Hatches**: Added `isoWeek` and `wy` mutation targets (`t.set({ isoWeek: 'start' })`, `t.set({ wy: 'start' })`, `t.set({ isoWeek: 'end' })`, etc.) guaranteeing strict ISO 8601 Monday-start snapping regardless of `localeInfo` settings.
  - **Numeric ISO Week Assignment (`set:isoweek`, `set:isoWeek`, `set:wy`)**: Added support for setting numeric ISO-week values (`t.set({ isoWeek: 25 })`, `t.set({ wy: 10 })`, `t.set({ isoweek: 5 })`), preserving day of week (`dow`), time, and ISO year of week (`yw`), while gracefully clamping to `maxWeeks` (52 or 53) within the ISO year.
  - **ISO Week-Numbering Year Mutation (`set:yw`, `set:isoYear`, `add:yw`, `subtract:yw`)**: Added full support for ISO week-numbering year assignment and arithmetic via `yw`, `isoYear`, and `isoyear`. Preserves ISO week-of-year (`wy`, clamped to `maxWeeks`), weekday (`dow`), calendar, timezone, and wall-clock time without crossing DST boundaries. Added ISO year boundary snapping (`t.set({ yw: 'start' })` / `t.set({ yw: 'mid' })` / `t.set({ yw: 'end' })`).
  - **Locale Day-of-Week & Intl Format Tokens**:
    - Added `{dow:locale}` modifier yielding the 1-based day of week relative to the locale's week start (`1` on Sunday for `en-US`), evaluated directly from `t.intl.firstDay`.
    - Added `{hh:locale}` adapting hour formatting to the region's `hourCycle` (12h in `h12` regions like `en-US`, 24h in `h23` regions like `fr-FR`), fully composable with `:raw` (`{hh:locale:raw}`).
    - Added `{time}` and `{time:locale}` compound time tokens, formatting complete regional time strings with localized meridiem in `h12` locales (`"03:30:45 pm"`).
    - Added localized numeral transliteration for numeric tokens via `:locale` (e.g., `{yyyy:locale}` producing `٢٠٢٦` in `ar-EG`), while preserving strict ASCII digits for base tokens without `:locale`.
    - Added Unicode BiDi isolation wrapping for RTL text tokens (`{mon:locale}`) to prevent bidirectional punctuation disruption.
    - Added `{intl.<prop>}` dynamic format tokens (`{intl.region}`, `{intl.script}`, `{intl.firstDay}`, `{intl.direction}`, `{intl.hourCycle}`) interpolating locale properties.
- **Native Temporal Gateway (`t.zdt`)**:
  - Added read-only `zdt` getter on `Tempo` (and in `AliasContext`) returning the underlying `Temporal.ZonedDateTime` instance.
  - Provides direct, zero-overhead access to native Temporal properties (`daysInMonth`, `inLeapYear`, `offset`, `hoursInDay`, `monthCode`, etc.) without method call ceremony or namespace pollution.
- **Day-of-Year Property & Token (`t.doy`, `{doy}`)**:
  - Added `doy` getter on `Tempo` backed directly by `this.toDateTime().dayOfYear` returning the 1-based day of year (`1..366`).
  - Added `{doy}` formatting token and lexer group support with width padding modifiers (e.g. `{doy:3}`).

### Changed
- **Unified Regional Locale Resolution in `#isMonthDay`**:
  - Refactored `Tempo.#isMonthDay` to use `getLI(rawLocale)` as the single source of truth for `baseName`, `language`, and cached `timeZones`.
  - Replaces repeated per-evaluation array allocations from `intl.getTimeZones?.()` with frozen, memoized array lookups from `ResolvedLocaleInfo`, while safely logging warnings for invalid locale tags.
- **Idiomatic Assertion Library Adoption (`isPlainObject`, `isDigit`, `isString`, `isSymbol`)**:
  - Adopted `isPlainObject` to replace fragile `.constructor === Object` checks in `Tempo.#isOptions`, `isZonedDateTimeLike`, and plugin configuration mergers across `support.init.ts` and `support.register.ts`.
  - Replaced manual `typeof` string and symbol checks with `isString` and `isSymbol` in `engine.layout.ts` and `tempo.class.ts`.
- **Functional Alias Geolocation Sphere Resolution**:
  - Updated `engine.normalizer.ts` (`getAliasContext`) to evaluate `state.config.geo?.sphere` before falling back to `state.config.sphere` and `Default.sphere`, aligning functional alias contexts with instance-level `this.sphere` resolution.
- **Unpadded Day Format Token Retention**:
  - Retained `{day}` in `TempoFormatTokens` as a first-class format token for string formatting unpadded calendar day numbers (`1..31`), preserving presentation DSL utility while de-scoping duplicate instance getters.

### Fixed
- **ISO 8601 Calendar Invariance in `getISOWeekOfYear`**:
  - Normalized date calculations through the `iso8601` calendar to guarantee consistent ISO week and year numbering across non-ISO calendars (such as the default `'gregory'` calendar).

### Deprecated
- **Redundant Instance Getters (Slated for Removal in v5.0.0)**:
  - `t.day`: Deprecated in favor of canonical 2-letter `t.dd` (or `t.zdt.day`).
  - `t.eraYear`: Deprecated in favor of canonical `t.eon` (or `t.zdt.eraYear`).
  - `t.ww`: Deprecated in favor of canonical `t.wy` (or `t.zdt.weekOfYear`).
- **Duplicate Format Tokens (Slated for Removal in v5.0.0)**:
  - `{ww}`: Deprecated in favor of canonical `{wy}` in `TempoFormatTokens`.
  - `{yyww}`: Deprecated in favor of canonical `{yywy}` in `TempoFormatTokens`.

## [4.2.0] - 2026-09-09

### Added
- **Dynamic Namespace & Spatial Layout Format Tokens (`{namespace.key}`)**:
  - Generalized token resolution in `t.format()` to dynamically interpolate any active plugin namespace (`t.finance`, `t.term`) or custom property container attached to the `Tempo` instance.
  - Dedicated spatial formatting: `{geo.city}`, `{geo.country}`, `{geo.sphere}`, `{geo.elevation}`, `{geo.timezone}`, and custom location metadata (e.g. `{geo.venue}`).
  - Full compatibility with format modifiers: e.g. `{geo.country:upper}`, `{geo.city:title}`, `{finance.taxYear}`.
  - Graceful fallback: Safely resolves missing properties in known contexts (like `geo`) to `''` (empty string) while leaving unhandled tokens intact.
  - Compile-time format validation: Updated `_ValidToken` in `tempo.type.ts` to accept `${string}.${string}`.
- **Universal Geographic Context in Parsing & Construction**:
  - Support for `options.geo` (`latitude`, `longitude`, `city`, `country`, `elevation`, `timezone`, etc.) in `new Tempo(input, options)` and `parse(input, options)`.
  - Enforces deterministic 3-decimal rounding and Earth boundary limits (-90° ≤ lat ≤ 90°, -180° ≤ lng ≤ 180°) on input coordinates.
  - Inferred hemisphere (`'north'`, `'south'`, `'equator'`) automatically derived and exposed on `t.sphere` and `t.geo.sphere`.
  - Canonical read-only getter `t.geo` returning frozen `GeoConfig`.
- **Equator Compass Alignment**:
  - Added `Equator: 'equator'` to `COMPASS` enum.
  - Updated `t.sphere` to return `'equator'` when coordinates fall within the ±0.001° equatorial band.

### Security
- **Configuration Resolution Decoupling (Socket.dev Anomaly Mitigation)**:
  - Strictly decoupled recursive `extends` loading from top-level project config resolution in `config.resolve.ts`.
  - Dedicated `resolveExtendsTarget()` function exclusively reads and parses static `.json` and `.jsonc` files via `fs.promises.readFile` and `parseJSONC`, completely eliminating dynamic module imports (`import()`) from the `extends` pipeline.
  - Added strict file extension allowlisting (`.json`, `.jsonc`, `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`) to top-level configuration file discovery.

## [4.1.1] - 2026-09-07

### Added
- **Mutation & Security Test Coverage**:
  - Added `mutate_aliases.test.ts` covering unit subtraction aliases (`subtract`, `sub`, `minus`).
  - Added boundary symmetry test coverage in `instance.set.test.ts`.
  - Added prototype pollution rejection and config inheritance test coverage in `config.remote.test.ts`.

### Changed
- **Standardized `pluginOptions` Configuration & Type Cleanup**:
  - The 'plugins' key as a JSON of plugin-configuration settings has been migrated to `pluginOptions` so as not to overload the `plugins` key (which registers Plugin instances / Terms / Modules / Namespaces), removing the deprecated `Record<string, any>` dictionary union from `BaseOptions.plugins` and `Config.plugins`.
  - Updated default configuration in `support.default.ts` to `pluginOptions: {}`.
- **Streamlined Mutation Engine (`module.mutate.ts`)**:
  - **Negative-Add Normalization**: Refactored standard unit subtractions (`subtract`, `sub`, `minus`) to invert numeric offsets (`-adjust`) and normalize operation type to `'add'`, eliminating 21 redundant `subtract:*` cases and ternaries from `switch (slug)` while preserving directional shift semantics for terms.
  - **Direct Term Evaluation**: Replaced intermediate string matching (`slug.endsWith(':term')`) with direct property identity evaluation (`single === 'term'`), allowing term mutations to resolve directly before slug interpolation and optimizing dispatch performance.
- **Documentation Alignment**:
  - Updated shorthand and mutation guides in `tempo.shorthand.md` and `migration-guide.md` to recommend modern Unit-Key syntax (`{ '#namespace': 'start' | 'mid' | 'end' }`).
  - Clarified architecture callouts in `tempo.config.md` regarding the clean separation between code registration (`plugins`) and configuration dictionaries (`pluginOptions`).

### Security
- **Prototype Pollution Defense in Configuration Merging**:
  - Hardened `resolveConfig` and `mergeConfigs` using centralized `isSafeKey` validation, strictly blocking `__proto__`, `constructor`, and `prototype` keys during recursive cascading inheritance of `pluginOptions`.
- **Configuration Resolution Boundaries**:
  - Restricted `extends` inheritance targets strictly to static `.json` and `.jsonc` data files, preventing dynamic JS/TS execution from extended files.
  - Validated `file://` URLs against remote hostnames and removed remote HTTP(S) config fetching vulnerabilities from `resolveConfig`.
- **Packaging Maintenance**:
  - Removed obsolete inline Socket security rules and file tracking from `package.json`.

## [4.1.0] - 2026-09-04

### Added
- **Remote & Cascading Configuration Resolution (`resolveConfig`)**:
  - **Remote URL Config Fetching**: Enhanced `resolveConfig()` and `Tempo.bootstrap()` to support fetching `tempo.config.jsonc` and `tempo.config.json` files over `http://` and `https://` URLs (including `http://localhost:...` or `http://127.0.0.1:...` for dev servers, local container setups, or central corporate config APIs), parsing payloads via `parseJSONC`.
  - **`file://` URL Support**: Added support for `file://` URLs in Node.js environments (automatically converted to absolute filesystem paths using `fileURLToPath` for direct `fs` reading).
  - **Cascading Configuration Inheritance (`"extends"`)**: Introduced recursive `"extends"` resolution in configuration payloads (accepting a string URL/path or an array of URLs/paths). Baseline parent configurations are fetched/loaded and merged with child local overrides (`{ ...parentConfig, ...childConfig }`).
  - **Security Boundaries & Loop Protection**: Protected remote HTTP requests using `fetchRequest` with a 3-second timeout and 128KB payload size cap to prevent initialization hangs or DoS attacks. Restricted remote loading to static JSON/JSONC data-only payloads (preventing dynamic JS/TS execution from URLs). Implemented loop protection to detect and safely bypass circular `"extends"` references.
- **Dedicated `pluginOptions` Configuration Slot**:
  - Introduced `pluginOptions?: Record<string, any>` in `BaseOptions`, `Discovery`, and `Config` for clean separation between executable plugin registration (`plugins`) and plugin runtime options (`pluginOptions`).
  - Added recursive namespace merging for `pluginOptions` across `extends` inheritance layers in `resolveConfig`.
  - Marked legacy dictionary passing under `plugins` as `@deprecated`.
- **Overloaded `Tempo.create()` & Deterministic Resource Disposal**:
  - **Explicit Resource Management**: `Tempo.create()` returns `SandboxTempo` subclasses that implement the TC39 `Disposable` protocol (`[Symbol.dispose]()`) and expose `isDisposed`. Disposing a sandbox clears its discovery slot from `globalThis` and purges its state from `ClassStates`.
  - **Scoped Callback Mode (`Tempo.create(fn)` / `Tempo.create(options, fn)`)**: Overloaded `Tempo.create()` to accept an execution callback, automatically disposing the temporary sandbox upon completion (handling both synchronous returns and async Promises in a `try...finally` block) with zero API namespace bloat.
  - **Native `using` Block Scoping**: Full support for TC39 explicit resource management: `{ using sb = Tempo.create({ ... }); ... }`.
### Changed
- **Architectural Separation of `extends` and `plugins`**:
  - **`extends`**: Strictly reserved for cascading configuration inheritance via URLs or file paths (`string | string[]`), mirroring modern ecosystem standards (`tsconfig.json`, ESLint).
  - **`plugins`**: Dedicated key for registering executable plugins, terms, and modules during `Tempo.init({ plugins: [PluginA, TermB] })` or `Tempo.create()`, alongside continuing support for plugin options dictionaries (`Record<string, any>`).
- **`Tempo.use()` & Deprecation of `Tempo.extend()`**:
  - Introduced `Tempo.use(...)` as the primary static method for registering plugins, terms, and module extensions at runtime.
  - Marked `Tempo.extend()` as `@deprecated Use Tempo.use(...) instead.` while retaining full backwards compatibility.

### Fixed
- **Sandbox `Symbol.dispose` Global State Leakage**: Fixed a critical bug where invoking `[Symbol.dispose]()` on a sandboxed `Tempo` class (e.g., via the TC39 `using` keyword or scoped callback mode) inherited `Tempo[Symbol.dispose]()` via the prototype chain and inadvertently executed `Tempo.init()`, resetting the global library configuration and wiping registered plugins. Sandboxed classes now implement an isolated `[Symbol.dispose]()` that strictly cleans up local sandbox state and discovery slots without mutating global defaults.

## [4.0.3] - 2026-09-02

### Added
- **Term Registry & Alias Normalization (`aliases`)**: Updated `defineTerm` SDK utility to automatically populate and consolidate a canonical `aliases` array on each `TermPlugin` (combining explicit `aliases` with the term's `scope` identifier). Refactored the static `Tempo.terms` getter and index delegator to return normalized registry objects with full `aliases` coverage and support dynamic term lookups by `key`, `scope`, or any entry in the consolidated `aliases` array.
- **Numeric Zero-Fill Padding Format Modifiers**: Added support for numeric zero-fill modifiers in `FormatModule` (e.g., `{day:2}`, `{ns:3}`, `{yy:4}`, `{#solar.index:3}`). Updated `formatBraces` matching patterns to support numeric modifier suffixes (`:N`), enabling automatic zero-padding of any numeric core, custom, or term token to a target digit width while preserving sign formatting for negative values (e.g., `-5` with `:3` → `"-05"`).
- **Latitude Hemisphere Inference**: Core `Tempo` now inspects `latitude` / `lat` options across global (`Tempo.init`), sandbox (`Tempo.create`), and instance (`new Tempo()`) contexts to automatically infer hemisphere orientation (`sphere: 'north' | 'south'`) when `sphere` is omitted (`latitude >= 0` → `'north'`, `latitude < 0` → `'south'`).

### Changed & Security
- **Declarative Hardening (`@Mutable`)**: Refactored `Tempo.init()` to use the declarative `@Mutable(isTestEnvironment)` decorator, replacing legacy hard-coded skip lists (`$ImmutableSkip`) and eliminating direct AST `process.env` inspection in core engine sources for enhanced supply chain security.

## [4.0.2] - 2026-08-30

### Added & Security
- **Security Policy (`SECURITY.md`)**: Added official vulnerability disclosure policy and security contact procedures (shipped in package tarball).
- **Package Funding Metadata**: Configured `"funding"` metadata in `package.json` pointing to GitHub Sponsors.
- **Socket Security Badge**: Integrated live Socket.dev supply chain security status badge into `README.md`.
- **Package `sideEffects` Optimization**: Refined `"sideEffects"` glob rules to accurately target `dist/lib/temporal/*.js` and remove obsolete source paths, improving bundler tree-shaking accuracy.

### Fixed
- **Strict Types Hardening**: Added explicit `| undefined` union types across `Internal.State`, `Internal.BaseOptions`, and `Options` interface properties to ensure zero-error compilation under TypeScript `exactOptionalPropertyTypes: true`.

## [4.0.1] - 2026-08-30

### Changed & Fixed
- **NPM Provenance & Security Hardening**: Configured `"publishConfig": { "provenance": true }` and created `.github/workflows/publish.yml` to enforce cryptographic build provenance statements on npm releases via GitHub Actions OIDC.
- **Package Tarball Optimization**: Refined package `"files"` list to strictly ship compiled runtime distribution assets (`dist/`), excluding raw documentation images, sample files, and uncompiled templates from package tarballs.
- **Build Output Alignment**: Updated Rollup build logging banner to dynamically reflect active package version during compilation (`📦 BUILDING TEMPO (v4.0.1)`).

## [4.0.0] - 2026-08-27

### Breaking Changes
- **100% Open-Source Community Core**: Completely removed commercial licensing, JWT validation, JWS verification, domain-locking, premium plugin gating, and public export path `#tempo/license` (`license.manager.ts`, `license.validator.ts`, `Tempo.license`, `validateLicenseState`, `LICENSE` enum, and `$updateScopeStatus`).
- **Commercial Package Decoupling**: Relocated all enterprise licensing hooks and commercial plugin management to the `@magmacomputing/tempo-pro` wrapper package.
- **Config Auto-Discovery Modernization**: Dropped `.cjs` configuration discovery support in favor of modern ES-preferred module extensions (`.mts`, `.ts`, `.mjs`, `.js`, `.jsonc`, `.json`).
- **`Tempo.ready()` Return Signature**: Simplified `Tempo.ready()` return value to a static `'none'` status for community core compatibility.

### Added
- **Synchronous JSON & JSONC Config Discovery (`resolveConfigSync`)**: Introduced zero-`await` static startup configuration discovery (`resolveConfigSync()`) utilizing `parseJSONC` for `.jsonc` / `.json` files. ESM/TypeScript extensions such as `.mts`, `.ts`, `.mjs`, and `.js` require the asynchronous `resolveConfig()` path. Automatically executed inside `Tempo`'s `static { ... }` initialization block at module load time.
- **Lazy Dynamic Context & Options Evaluation**: Upgraded `BaseOptions` and `Tempo` options (`timeZone`, `locale`, `calendar`, `sphere`) to support `Evaluable<T>` suppliers (`T | (() => T)`). This enables dynamic, per-request context evaluation (such as multi-tenant timezone or locale resolution) without rebuilding configuration state.
- **Evaluation Utilities Export (`@magmacomputing/tempo/library`)**: Re-exported `Evaluable`, `AsyncEvaluable`, `evaluate`, `evaluateAsync`, `evaluateConfig`, `evaluateConfigAsync`, and `dynamicProxy` from the `#library` surface for downstream plugins and custom extensions.
- **Deterministic Ordinal Offset Parsing Engine**: Added native support for ordinal weekday and ordinal date parsing expressions (e.g. `'3rd wednesday in oct'`, `'2nd Friday of next month'`, `'15th of next month'`, `'1st day of next year'`) in `engine.lexer.ts` via `parseOrdinalWeekday` and `parseOrdinalDate` with month/leap-year boundary and anchor protection.

### Changed & Fixed
- **API Standardization for Boundary & Mutation Payloads (`{Term: Value}`)**: Standardized mutation object signatures across `.set()`, `.add()`, and plugin payloads to follow the unified `{Term: Value}` pattern (e.g., `.set({ year: 'start' })`, `.set({ month: 'end' })`, `.set({ '#qtr': 1 })`). The legacy positional syntax (e.g., `.set({ start: 'year' })`) remains fully supported transparently for complete backwards compatibility.
- **Term Registry Simplification**: Simplified `Tempo.terms` getter to operate purely on open-source term plugins, removing legacy licensing metadata mapping and synthetic uninstalled scope claims.
- **Idempotent Plugin Registration (`attachStatics`)**: Upgraded `attachStatics` in `plugin.util.ts` to inspect property descriptors directly without executing getters or emitting false-positive `Static name collision` warnings on repeated `Tempo.extend(Plugin)` calls.
- **Workspace Package Export Fallbacks**: Added `"default": "./dist/index.js"` fallbacks across all plugin `package.json` files and added `/^@magmacomputing\/tempo-plugin-/` to VitePress `ssr.noExternal` to guarantee clean SSR builds in CI environments.
- **Clean Build Pipelines**: Hardened build scripts across `@magmacomputing/library` and `@magmacomputing/tempo` to execute `tsc -b --clean` prior to compilation, preventing stale type definition files (`.d.ts`) from propagating.
- **Documentation & LLM Corpus Alignment**: Corrected mutating method descriptions in `ai-integration.md` and `public/llms.txt` to strictly reference supported immutable methods (`.add()`, `.subtract()`, and `.set()`).

## [3.11.1] - 2026-08-10

### Added
- **Dedicated Config Subpath (`@magmacomputing/tempo/config`)**: Added a dedicated `./config` subpath export in `package.json` exposing `defineConfig` and `resolveConfig` from `config.index.ts` with full TypeScript definitions.
- **JSONC Configuration Discovery (`config.resolve`)**: Upgraded filesystem `tempo.config.*` discovery in `resolveConfig` to parse `.json` and `.jsonc` files using `parseJSONC`, natively supporting single-line comments, block comments, and trailing commas.
- **Provider Manifest Sync Tooling (`bin/sync-providers.mjs`)**: Added automated JSONC manifest stripping and synchronization scripts (`providers:sync`) and GitHub Actions workflow (`sync-providers.yml`) to keep `providers.v1.jsonc` and `providers.v1.json` in sync.
- **Timezone Abbreviation & Humanized Offset Parsing**: Upgraded `Token.tz` snippet compilation and Master Guard scanning to natively support 3–4 letter timezone abbreviations (e.g. `AEST`, `PST`, `EST`, `CET`, `JST`) alongside `GMT`/`UTC` offset prefixes (e.g. `'Aug 6, 16:16 GMT+10'`, `'August 6, 16:16 AEST'`). Dynamically compiles `Token.tz` from `DEFAULTS.TIMEZONE` and introduces `Match.offset` for clean structural offset matching with downstream `Temporal.ZonedDateTime` validation.
- **Cache Serialization (`toJSON`)**: Added native `toJSON()` serialization support to `BoundedCache` and the `Tempo.cache` facade object. Calling `Tempo.cache.toJSON()` or `JSON.stringify(Tempo.cache)` now cleanly converts active, non-expired in-memory cache entries into a plain key-value JavaScript object.
- **AI Context & IDE Integration (`llms.txt`)**: Published official standardized `llms.txt` and `llms-full.txt` context bundles at `https://tempo.magmacomputing.com.au` to provide full project context and enhance code-generation accuracy for IDE tools (Cursor, VS Code / GitHub Copilot, Antigravity) and web AI interfaces (ChatGPT, Claude, Gemini).
- **Automated Doc Harvester**: Created `bin/generate-llms-txt.mjs` monorepo build script integrated into `npm run docs:build` to harvest all 56 markdown documentation files into a unified `llms-full.txt` corpus.
- **AI Documentation Guide**: Added a dedicated `AI & IDE Integration` guide (`doc/1-getting-started/ai-integration.md`) featured directly in the primary VitePress navigation sidebar under Getting Started.

### Changed & Hardened
- **Config Module Symmetry**: Renamed internal config modules to `config.define.ts` and `config.resolve.ts` following Tempo file naming conventions.
- **Timezone Offset Normalization (`engine.lexer.ts`)**: Upgraded `parseZone` to normalize signed hour-and-minute offsets (e.g. `+5:30`, `-8:30`, `+05:30`, `+530`) to canonical ISO-8601 `±HH:MM` format before calling `toZonedDateTime`, enabling seamless parsing for half-hour and quarter-hour timezones.
- **Safe Timezone Configuration Mutation**: Hardened `parseZone` so that `config.timeZone` is updated only when `toZonedDateTime` completes successfully without throwing, preventing state mutation on invalid timezone identifiers.
- **Remote Provider Manifest Defaults (`providers.v1.json`)**: Updated the Groq provider default model from the retiring `llama-3.3-70b-versatile` to `openai/gpt-oss-120b`.
- **Hardened String-to-Temporal Composer (`engine.composer.ts`)**: Upgraded raw string fallback resolution to utilize a lookahead boundary regex (`/^(\d{4}-\d{2}-\d{2})\s+(?=\d{2}:\d{2})/`) and whitespace stripper (`/\s+(?=[Zz]|[+-]\d{2}|\[)/`). This automatically normalizes SQL/space-delimited timestamps (`2026-08-08 10:30`) to ISO 8601 (`2026-08-08T10:30`), collapses multiple whitespace runs, and strips spaces before UTC markers (`Z`), offsets (`+10:00`), and timezone brackets (`[Australia/Sydney]`), while ensuring timezone names containing internal spaces (e.g., `[America/Port of Spain]`) remain uncorrupted.
- **Master Guard Fast-Path Safety Valve (`module.parse.ts`)**: Added a zero-cost bypass for standard ISO date strings (`YYYY-MM-DD`), preventing false-negative token scanner rejections before reaching the layout resolution engine.

## [3.11.0] - 2026-07-31

### Added
- **Centralized Cache Engine (`Tempo.cache`)**: Introduced a unified `BoundedCache` singleton managing date resolution caching with LRU capacity eviction (`maxSize`), TTL expiration (`ttl`), and static immortal glossary isolation.
- **Glossary Seeding**: `Tempo.init({ cache: customMap })` appends pre-resolved terms as static immortal keys exempt from LRU and TTL eviction.
- **Cache Management Documentation**: Scaffolded the `tempo.cache.md` Core Concepts guide detailing cache topology, non-destructive appending, decision matrix (Glossary vs Aliases vs Layouts), opt-in vs automatic behavior, and AI plugin integration.

### Changed
- **Decoupled Plugin Cache Topology**: Cleaned up `parseAI` cache configuration by delegating capacity and TTL settings to `Tempo.init()`, establishing `Tempo.cache` as the single source of truth across the monorepo.
- **Hardened AI Plugin Architecture**: Hardened `parseAI` integration for `@magmacomputing/tempo-plugin-ai`, adding support for index-locked parallel batching, multi-stream provider execution strategies (`AiMode`), `softErrors` error boundaries, and proxy-wrapped `.ai` metadata attachment on frozen `Tempo` instances.

## [3.10.3] - 2026-07-29

### Performance
- **Zero-Overhead Instantiation**: Re-architected `Tempo` instance construction by introducing lazy evaluation for core private properties:
  - **Lazy Instant (`#now`)**: Deferred system clock acquisition (`Temporal.Instant.fromEpochNanoseconds`) so that `instant()` is only fetched when relative duration math or parsing fallbacks require it. Passing explicit date strings or objects skips system clock calls entirely.
  - **Lazy Delegators (`#fmt` & `#term`)**: Deferred creation of Proxy delegator objects until `.fmt` or `.term` properties are explicitly accessed.
  - **`Interval` Acceleration**: `Tempo.Interval` and boundary set operations (`overlaps`, `contains`, `intersection`, `union`) automatically benefit from the reduced instantiation overhead.

## [3.10.2] - 2026-07-25

### Added
- **Silent Config Flag**: Added `silent: false` to the default configuration and `CONFIG` enum. This allows upstream plugins (like `parseAI`) to attempt native parsing without triggering verbose console errors when a parse inevitably fails.

## [3.10.1] - 2026-07-20

### Changed
- **Internal Std Refactor**: Stabilized the `Tempo` core plugin architecture by migrating the built-in standard terms (`qtr`, `season`, `zodiac`, `timeline`) into a dedicated `.std` workspace. Modernized internal build pipelines and decoupled core library from plugin-specific source dependencies.

### Fixed
- **Library Array Grouping**: Expanded `byKey` and `byLkp` utility functions in the shared library to correctly support generic typings for required key arguments via new overload signatures.
- **Library String Padding**: Fixed a bug where `padString` inadvertently used a DEL character (`\u007F`) instead of the correct non-breaking space (`\u00A0`) for right-alignment.
- **Library JWT Security**: Hardened JSDoc warnings in `decodeJWT` to strictly advise developers that it performs unverified claims parsing and is unsuitable for authentication decisions.

## [3.10.0] - 2026-07-19

### Added
- **Format Token Modifiers**: Introduced new capabilities for chained formatting modifiers.
- **Custom Format Tokens**: Completed the Custom Format Tokens implementation, allowing developers to build custom zero-overhead logic evaluators (like native Intl bridges).

### Changed
- **Documentation Architecture**: Architectural deep-dives (Localized Parsing, Slick Mutations, Custom Tokens) have been extracted from the Cookbook into specialized Core Concepts guides (e.g. `tempo.parse.md`, `tempo.mutate.md`, `tempo.format.md`) to provide a punchier onboarding experience.
- **Documentation Alignment**: Cleaned up `tempo.config.md` to remove deprecated module references, perfectly aligning examples with the `tempo-workspace` ecosystem (`FinanceNamespace` and `CelestialPlugin`).
- **Getter Documentation**: Created `tempo.getters.md` as the definitive, educational conceptual guide for utilizing Tempo's zero-cost evaluation getters.

### Fixed
- **Format modifiers**: Implemented the `:space` modifier for the `{h12}` formatting token. This enables typographically correct spacing before automatically injected meridiems (e.g., `"10:30 a.m."`).

## [3.9.3] - 2026-07-18

### Added
- **Core Concepts Documentation**: Added a new `Mutation & Math` (`tempo.mutate.md`) guide to the Core Concepts section to explicitly document `.add()` and `.set()` immutability, chainability, and the design decision to omit a dedicated `.subtract()` method.

### Changed
- **Documentation Architecture**: Relocated `tempo.registry.md` and `tempo.layout.md` from Core Concepts to Extending Tempo to better reflect their advanced, extensibility-focused usage patterns.
- **README Updates**: Added `CelestialPlugin` initialization examples, an "Ultra Lightweight" architecture bullet, and restructured the ecosystem markdown table for cleaner VitePress rendering.

### Fixed
- **Format Leading Zeros**: Fixed a data-corruption bug in `Tempo.format()` where numeric-looking tokens (e.g., `{dd}`, `{mm}`) were implicitly cast to numbers, stripping their leading zeros. The `.format()` method now strictly adheres to a string-only return contract, ensuring zero-padded tokens retain their exact formatting. Removed `NumericPattern` and `BigIntPattern` complexity and simplified internal casting logic.
- **VitePress UI**: Fixed a CSS variable reference in the `CatalogList.vue` component, mapping the install badge background to `--vp-c-danger-1` instead of `--vp-c-brand`.

## [3.9.1] - 2026-07-17

### Added
- **Format Type Validation**: Implemented compile-time IDE validation for Tempo's `.format()` string templates using a recursive template literal type validator (`ValidateFormat`). Augmented this with an extensible `TempoFormatTokens` interface, allowing plugins to register custom tokens (like `{term.quarter}`) without core modifications or type errors.

### Changed
- **Documentation Navigation**: Restructured the VitePress navigation sidebar to include a dedicated **License Key Guide** section, prominently surfacing the guide for premium plugins.
- **Plugin Harvesting Pipeline**: Refactored the `harvest-plugins.mjs` build script to support modular multi-file plugin documentation. Implemented a robust `_` prefixing strategy (e.g., `.setup` -> `_setup`) and explicit directory collision detection to prevent silent overwrites in the flattened `9-plugins/` VitePress routing namespace.

### Fixed
- **CI Workspace Resolution**: Fixed a critical build failure in the GitHub Actions CI where isolated test runners (`plugins`, `functions`) failed with `Failed to resolve entry for package "@magmacomputing/tempo"`. The CI now explicitly builds the core packages (`npm run build:tempo`) prior to executing downstream workspace tests.
- **CI Security Hardening**: Upgraded `.github/workflows/ci.yml` by explicitly setting `persist-credentials: false` on all checkout steps and implementing strict top-level `permissions` blocks following the principle of least privilege.

## [3.9.0] - 2026-07-16

### Added
- **Era Parsing Engine**: Upgraded the `ParseModule` and Lexer to natively support parsing historical and future era dates with explicit markers (e.g. `200 BC`, `BC 200`, `2026 CE`). Supports both leading and trailing formats and flawlessly converts to the astronomical ISO 8601 year.
- **Era Formatting & Getters**: Added native support for the `{era}` and `{eraYear}` formatting tokens. Introduced `.era` and `.eraYear` getters on the core `Tempo` class for zero-cost access to historical date components.
- **Auto-Meridiem Spacing**: Implemented the `:space` modifier for the `{h12}` formatting token (e.g., `{h12:space:dots}`). This enables typographically correct spacing before automatically injected meridiems (e.g., `"10:30 a.m."`).

### Changed
- **Documentation Alignment**: Cleaned up `tempo.config.md` to remove deprecated module references, perfectly aligning examples with the `tempo-workspace` ecosystem (`FinanceNamespace` and `CelestialPlugin`).
- **Getter Documentation**: Created `tempo.getters.md` as the definitive, educational conceptual guide for utilizing Tempo's zero-cost evaluation getters.

### Fixed
- **Core Typings**: Resolved `any` leakage in `Tempo` core methods by injecting strict overloads for `until()` and `since()` directly into `tempo.class.ts`, ensuring full IDE type-inference flows through to `.format()`.
- **Documentation Badges**: Standardized the Shields.io badge layout across the monorepo to use `<p>` tags with `inline-block` styling, fixing horizontal alignment issues caused by VitePress CSS overrides and eliminating malformed HTML `<table>` hydration errors.
- **Vue Compiler Hydration**: Fixed a rogue unclosed `</p>` tag in the Ticker plugin documentation that was silently causing downstream Vue SFC parsing errors during VitePress compilation.
- **CLI Pipeline**: Validated the `magma-cli` build pipeline to correctly propagate non-zero exit codes during workspace orchestration operations, preventing silent failures.

## [3.8.0] - 2026-07-11

### Fixed
- **Plugin Argument Parsing**: Hardened `Tempo.extend` parsing logic to ensure single-argument discovery objects are not falsely popped as `options`.
- **Registry Merge Contracts**: Corrected documentation in `tempo.registry.md` to accurately define `registryUpdate()` as additive-only, clarifying that `Tempo.extend()` only shadows explicitly wrapped proxy dictionaries (like `formats`).

### Added
- **Interval Primitive**: Introduced `Interval` as a core primitive in the `@magmacomputing/tempo` package, accessible statically via `Tempo.Interval` or as a decoupled named export. Provides robust `overlaps`, `abuts`, `contains`, `union`, and `intersection` capabilities for native Temporal and Tempo objects.
- **Namespace Architecture (`defineNamespace`)**: Officially launched the new Namespace Plugin architecture. This provides a clean mechanism to attach grouped API surfaces (like `t.finance.*`) onto the core Tempo instance without polluting the global scope or the natural-language parsing engine.
- **Strict Plugin Discrimination**: Core registration utilities (`definePlugin`, `defineTerm`, `defineModule`, `defineNamespace`) now strictly inject a discriminator `type` key (`'plugin' | 'term' | 'module' | 'namespace'`). This ensures internal registries and debugging tools can accurately categorize plugins without relying on loose structural sniffing.
- **Finance Sandbox (`@magmacomputing/tempo-plugin-finance`)**: Introduced the community `finance` package as the official reference implementation for Namespace plugins, complete with best-practice dual-build (ESM/DTS) architectures using `tsup`.

### Changed
- **Build Pipeline Optimization**: Completely removed `esbuild` from the core transpilation pipeline in favor of a pure `tsc` + `Rollup` + `terser` architecture. This eliminates double-transpilation penalties, resulting in a cleaner, more efficient `dist/` build.
- **ESBuild Decorator Mitigations**: Uncovered a significant bug in `esbuild`'s handling of TS 7.0's new, spec-compliant `__esDecorate` down-leveling where transpiled class expressions drop decorator replacements. Maintained the `Object.freeze` constructor workarounds across the ecosystem to ensure full immutability compliance while tracking upstream bundler patches.
- **Documentation Architecture**: Completely overhauled the documentation repository to utilize a strictly-numbered directory structure (`1-getting-started`, `2-core-concepts`, etc.) that mirrors the VitePress UI 1:1, drastically reducing maintenance overhead and eliminating orphaned files.

## [3.7.1] - 2026-07-08

### Fixed
- **License Admin Isolation**: Restructured the commercial licensing JWT payload to isolate administrative privileges (like `tempo-adm`) into a dedicated root-level `role` claim. This prevents internal admin flags from polluting the `scopes` dictionary and erroneously surfacing as "uninstalled premium plugins" in the `Tempo.terms` registry UI.

## [3.7.0] - 2026-07-08

### Added
- **Runtime Versioning Registry**: Introduced a secure, static `Tempo.versions` registry. This provides zero-burden runtime observability of all loaded core modules and community plugins.
- **Automated Plugin Versioning**: Community plugins now automatically inject their version via a custom ESBuild virtual module pipeline, eliminating the need for magic strings. Internal bundled terms (like `QuarterTerm`) seamlessly inherit the core `TEMPO_VERSION`.

### Changed
- **Internal Privacy Modernization**: Refactored internal runtime registries (including `_termMap` and other internal configuration variables) to utilize strict ECMAScript private fields (`#`), ensuring complete architectural security against prototype tampering.

## [3.6.1] - 2026-07-06

### Fixed
- **Constructor Shorthand Resolution**: Fixed a critical `TypeError: invalid duration-like` regression introduced in 3.6.0. The `Tempo` constructor now correctly maps shorthand duration objects (e.g., `{ mi: 5 }`) to their fully-qualified `Temporal` plural equivalents (`{ minutes: 5 }`) before evaluating them against the underlying engine.

## [3.6.0] - 2026-07-05

### Added
- **Shorthand Mutation Keys**: Added native support for Tempo's shorthand format tokens (e.g., `mi`, `ss`, `yy`, `ww`) across both `.add()` and `.set()` mutations, streamlining developer experience and aligning TypeScript definitions with the underlying runtime engine.
- **Shorthand Duration Keys**: Expanded shorthand token support directly into the `DurationModule`. You can now seamlessly use shorthand keys for duration instantiation (`Tempo.duration({ mi: 5 })`), comparisons (`t.until(other, 'mi')`), and strict balancing (`t.until(other).balance({ largestUnit: 'mi' })`), bringing total API consistency across the core library.

### Changed
- **Enum Performance Optimization**: Upgraded internal dictionary traversals across the parsing engine to utilize native, memoized `.keys()` methods provided by the `enumify` registry, eliminating the overhead of standard `Object.keys()` iterations.

### Fixed
- **Prototype Bleed Vulnerability**: Replaced `in` operator checks with secure `.has()` methods across the core engine and duration parser, ensuring strict enum member validation and completely eliminating the risk of arbitrary property or method-based prototype leakage.

## [3.5.3] - 2026-07-05

### Added
- **Flexible Epoch Getters**: Added a static `Tempo.epoch` getter that perfectly mirrors the instance `.epoch` property, enabling direct retrieval of current Unix timestamps (e.g. `Tempo.epoch.ss`).
- **Static Now Modifiers**: Extended the static `Tempo.now(unit)` method to accept optional string units (`'ns'`, `'us'`, `'ms'`, `'ss'`), defaulting to nanosecond precision for strict backwards compatibility.

### Changed
- **DRY Refactoring**: Centralized instance and static `epoch` property calculations to a single internal static helper, ensuring absolute uniformity of mathematical transformations across the core library.

## [3.5.2] - 2026-07-04

### Added
- **Minified Global Bundles**: The build pipeline now natively produces highly optimized, minified IIFE bundles (`*.min.js`) for both Tempo Core and all Community Plugins, significantly reducing payload size for developers using CDN `<script>` tags.
- **Unified Global Namespace**: Re-architected the browser-global export strategy. Both the core library and all `<script>` tag plugins now elegantly attach to a single, collision-free `window.Magma` namespace (e.g., `window.Magma.Tempo` and `window.Magma.plugins.celestial`), dramatically improving developer experience and eliminating global variable pollution.
- **Timezone Formatting Modifiers**: The `{tz}` token now natively supports localized timezone name and offset formats via lowercase modifiers (e.g., `{tz:z}`, `{tz:zzzz}`). This allows developers to format timezones exactly as needed without relying on raw ID strings.

### Fixed
- **Module Augmentation Typings**: Hardened the "batteries-included" `tempo.index.ts` entry point by explicitly exporting core module types (e.g. `DurationModule`, `FormatModule`). This forces TypeScript to preserve their module augmentations in the compiled `.d.ts` bundle, guaranteeing that methods like `.until()` and `.since()` correctly appear in IDE autocomplete out-of-the-box.

## [3.5.1] - 2026-06-28

### Fixed
- **Term Registration Resilience**: Hardened `Tempo.extend` with structural deduplication to safely ignore redundant registrations of identical core terms. This prevents edge-case term collisions (e.g., `qtr`) in mixed module-loader environments like Vitest where Node ESM and Vite may evaluate plugins multiple times.

## [3.5.0] - 2026-06-28

### Added
- **Unified Plugin API Barrel**: Introduced `@magmacomputing/tempo/plugin-api` barrel export. This centralizes all plugin-authoring utilities (`defineModule`, `definePlugin`, `defineTerm`, etc.) and internal types into a single, highly discoverable endpoint. This architecture significantly cleans up application-level code and documentation by separating end-user imports from Plugin Developer imports.
- **Strict Peer Dependency Validation**: Tempo Plugins now enforce strict `peerDependencies` on the new `plugin-api` barrel export, ensuring robust resolution for complex environments (like Smart CDNs or Vite) while preventing duplicate instances of internal utility functions.

### Changed
- **Documentation Overhaul**: Updated the installation documentation and template sandboxes (`index.sample.html`) to natively utilize the new `plugin-api` barrel. Refined CDN strategies into two clear paths: "Smart CDNs" (for rapid prototyping) and "Static CDNs" (for production builds using manual import maps).
- **Temporal Native Support Roadmap**: Updated documentation to use evergreen wording for upcoming Node.js native unflagged `Temporal` support, removing explicit version claims (like Node.js 26) to future-proof the guides against shifting ECMAScript release timelines.

## [3.4.0] - 2026-06-26

### Added
- **Dynamic Format Tokens**: You can now define custom format evaluators in the global registry via `registry.tokens`. Custom tokens receive the native `Temporal.ZonedDateTime` instance and a `context` payload containing configuration and chained modifiers, allowing for completely custom parsing or seamless `Intl` delegation.
- **Compound Token Modifiers**: The compound date tokens (`{dmy}`, `{mdy}`, `{ymd}`) now support `:yy` modifiers (e.g., `{dmy:yy}`) to safely truncate their internal year components to 2 digits.

### Deprecated
- **Legacy 6-Digit Tokens**: The `*6` compound date tokens (e.g. `{dmy6}`, `{mdy6}`) have been effectively superseded by the `:yy` modifier and removed from public documentation. They will remain in the engine indefinitely to guarantee strict backwards compatibility.

## [3.3.2] - 2026-06-22

### Fixed
- **NPM Readme Metadata**: Fixed an issue where the `README.md` was missing from the `files` array in `package.json`, causing the `npmjs.com` registry page to show a blank README tab.

## [3.3.1] - 2026-06-22

### Added
- **Slick Object Mutation API**: The `.set()` mutation engine now supports a "Slick-style" API for relative date/time navigation using object properties. You can now pass snippet-based keys with directional string payloads (e.g., `{ wkd: '>Fri' }` or `{ mm: '>-2' }`) directly to `Tempo.set()`.
- **`ww` Token**: Added native `ww` (weeks) snippet token for relative week-based mutation math (e.g. `{ ww: '>1' }`).
- **Extended Shorthand Modifiers**: Expanded the Slick Regex parser to natively support double-negation synonyms (`>-2` is correctly interpreted as backwards two steps), equality/anchor logic (`>=`, `<=`, `=`), and `+` and `-` as aliases for `>` and `<` within semantic loops (like `wkd`).

### Changed
- **Strict Key Validation**: Hardened the `conform()` layer to throw helpful console errors when users accidentally pass directional strings to standard keys (e.g. `t.set({ month: '>5' })`), politely redirecting them to the correct Slick property (`{ mm: '>5' }`).

## [3.3.0] - 2026-06-21

### Added
- **Localization Modifier Registry**: Modifiers (e.g., "next", "last", "this") can now be localized via the `registry.modifiers` configuration. This allows defining custom words for temporal shifts (e.g., `'>': ['prochain']`) which seamlessly integrate with standard parsing and `#` shorthand syntaxes.

### Changed
- **Unified Registry Architecture**: Moved the top-level `modifiers` configuration key under the `registry` namespace (`registry: { modifiers }`) to maintain architectural consistency with formats and locales. Deep-merging ensures English default keywords remain active alongside custom localized additions.
- **Lexer Token Cleanups**: Stripped hardcoded English keywords out of all internal Match regular expressions (`Match.modifier`, `Match.shorthand`, `Match.slick`), standardizing the engine on the symbolic modifiers (`>`, `<`, `=`, `+`, `-`).

### Fixed
- **Pre-filter Guard Numeric Safety**: Refined the guard-bypass logic to trigger *only* when the input string actually contains a registered modifier keyword, restoring proper strictness and fixing numeric-safety validation gaps for nanosecond epoch inputs.
- **Lazy Evaluation Delegation**: Fixed a regression in format lazy-loading where built-in formats (like `{date}` or `{time}`) were temporarily eclipsed by empty registry instances.
- **Trailing Affix Collisions**: Added explicit safety checks and warnings when a date unit is passed both a leading modifier and a trailing affix (e.g., "next May ago").

## [3.2.3] - 2026-06-20
- **Centralized Configuration**: Introduced `tempo.config.ts` and `tempo.config.js` discovery.
- **Async Bootstrap**: Added `Tempo.bootstrap()` for safe, asynchronous ES Module configuration resolution without breaking the synchronous `Tempo.init()` API.
- **CLI Scaffolding**: Added an `npx @magmacomputing/tempo scaffold:all` CLI tool to easily bootstrap `tempo.config.ts` and HTML sandboxes into projects.

### Changed
- **Zero-Dependency Resolution**: Implemented custom filesystem traversal to ensure robust config discovery without adding external dependencies (e.g., `cosmiconfig`).

## [3.2.2] - 2026-06-18

### Added
- **New Format Tokens**: Added support for 6-digit compact date formatting tokens (`{dmy6}`, `{mdy6}`, `{ymd6}`) and short-year bounds (`{yywy}`, `{yyww}`).

### Changed
- **Intl Configuration**: Completely overhauled the `options.intl` resolution pipeline. Replaced brittle shallow-spread assignment with a robust, recursive `deepMerge` utility to prevent nested configuration clobbering (e.g. `dateTimeFormat` vs `relativeTimeFormat`).
- **ISO Week Renaming**: Renamed the `{ww}` token to `{wy}` to provide better semantic alignment with week-of-year calculations and resolve ambiguity with structural tokens.

### Fixed
- **Configuration Security**: Hardened recursive object manipulation utilities (`deepMerge` and `deepFreeze`) against Prototype Mutation and Prototype Freezing Denial of Service (DoS) vulnerabilities by strictly guarding against `__proto__`, `constructor`, and `prototype` keys during object traversals.

### Removed
- **Redundant Format Tokens**: Removed uppercase format tokens (`{MER}`, `{HH}`, `{DAY}`, `{WW}`, `{MM}`) from the engine to strictly enforce the token modifier pattern (e.g., `{mer:upper}`, `{h24}`, `{dd:ord}`). This eliminates ambiguity and ensures all output routes securely through the `Intl` localization engine.

## [3.2.1] - 2026-06-17

### Added
- **Ordinal Localization Fallback**: Implemented support for non-English `Intl.PluralRules` dictionaries. If an `ordinal` dictionary is provided in the global `locales` registry, Tempo natively evaluates the active plural category (e.g., `'one'`, `'other'`) and appends the correct localized suffix instead of defaulting to English.

### Changed
- **Documentation Restructuring**: Extensively reorganized the `tempo.cookbook.md` to group related functionality (e.g. merging `add()` math, grouping `.set()` boundaries, and isolating Timezones & Locales) for a more intuitive developer reading experience.
- **Clarified Configuration Topology**: Updated `tempo.config.md` to remove outdated top-level keys (`ignore`, `terms`) from the Discovery Contract and explicitly document the availability of the `intl.durationFormat` option.

### Fixed
- **REPL Idempotency Warnings**: Added explicit warnings in the cookbook regarding `Tempo.init()`'s strict idempotency. `Tempo.init()` is designed to abort silently on subsequent calls to protect global state; `Tempo.extend()` must be used to hot-load configuration in continuous REPL environments.
- **Sandbox Alias Collisions**: Hardened the `AliasEngine` collision detection to skip redundant alias registrations across the entire prototype chain, eliminating unnecessary console warnings during sandboxed `Tempo.init` invocations.

## [3.2.0] - 2026-06-16

### 🔒 Security & Licensing
- **Domain-Locked Licensing**: Stabilized the premium plugin licensing engine with a robust domain-locked validation mechanism in the `@core` validator.

### 📚 Documentation & Ecosystem
- **SSR Hydration Fixes**: Fixed `Temporal is not defined` crashes during VitePress SSR builds by enforcing global polyfill initialization in `.vitepress/config.ts`.
- **Navigation Enhancements**: Integrated the new Internationalization (`tempo.locale.md`) guides into the primary VitePress sidebar.
- **MathPlugin Removal**: Removed the heavy `math: true` Markdown plugin from the documentation pipeline and migrated all computational complexity notations (e.g., `O(1)`) to standard inline code to prevent Vue compiler crashes and reduce client bundle sizes.

### Added
- **Multi-lingual Parsing**: The `locale` configuration property now officially accepts an array of strings (`string | string[]`). This enables the `ParseModule` to intelligently extract terminology from multiple languages simultaneously, generating a single, high-performance, deduplicated RegExp engine capable of parsing dates from any of the specified locales interchangeably.
- **O(1) Locale Traceability**: Upgraded the internal dictionary architecture so that `monthMap` and `weekdayMap` store strict objects `{ value, locale }` instead of raw numeric indices. This allows the Normalizer to resolve the winning language of a matched token in pure `O(1)` time without any expensive Regex sub-capture scanning, automatically injecting the originating `locale` into the `t.Parse.result` debugging array!
- **Intl.DateTimeFormatOptions Passthrough**: The `.format()` method now officially supports passing a native `Intl.DateTimeFormatOptions` object. This provides a highly flexible, "humanized" wrapper around the rigid `Temporal` API for complex cultural formatting (e.g. Arabic, Japanese Reiwa).
- **Native Intl Delegation Support**: The formatting engine now explicitly attempts to use the high-performance, memoized `getDTF` instance to support V8's upcoming native `Temporal` support in `Intl.DateTimeFormat`.
- **BigInt Overload for Epoch Nanoseconds**: Implemented a `BigIntPattern` registry and resolution logic to guarantee that the `{nano}` token (epoch nanoseconds) correctly coerces to and returns a precision-preserving `BigInt` instead of a string, as it vastly exceeds `Number.MAX_SAFE_INTEGER`.

### Changed
- **Parser Map Safety**: To support multi-lingual lexing securely, the internal reverse-lookup `localeMap` has been architecturally split into distinct `monthMap` and `weekdayMap` dictionaries. This eliminates the risk of cross-locale abbreviation collisions (e.g., if "mai" is a month in one language but a weekday in another), guaranteeing completely safe parsing determinism.

### Fixed
- **Polyfill RangeError Bypassing**: Implemented a defensive stripping mechanism that intercepts and deletes `timeZone` and `calendar` constraints from the `options` object when falling back to the `ZonedDateTime.prototype.toLocaleString()` polyfill. Additionally, wrapped `withTimeZone` and `withCalendar` shifts in `try/catch` blocks to gracefully bypass invalid configurations and safely fall through to the native Intl fallback without crashing the formatter.
- **Strict Numeric Output Evaluation**: Fixed a bug where `{nano}` was bypassing the precision-preserving `ifNumeric` coercion due to an evaluation gap in the generic numeric-pattern detector.

## [3.1.1] - 2026-06-14

### Added
- **Tokens & Modifiers**: Added `{h12}` for 12-hour clock output with automatic meridiem injection, `{cal}` for calendar system resolution, and the `:raw` modifier for stripping leading zeros and suppressing auto-meridiem.
- **Dynamic Format Options**: The `.format()` method on `Tempo` instances now natively accepts an optional configuration object (e.g., `{ locale: 'fr-FR' }`) as its second argument, aligning its signature with native `Intl` overrides.

### Changed
- **Automatic Meridiem Injection**: Rewritten to derive modifiers directly from the matched `{h12}` or `{HH}` token, properly applying casing and placement.
- **Zero-Padded Documentation**: Refined format token documentation to explicitly refer to fixed-length representations as "Zero-padded" (e.g., "Zero-padded Month"), clarifying the exact behavior of the `:raw` modifier.
- **Strict ISO Vocabulary**: Updated documentation for `{dow}`, `{ww}`, and `{yw}` to explicitly designate them as ISO standards, removing ambiguity with native JavaScript `Date` offsets.

## [3.1.0] - 2026-06-13

### Added
- `registry: { formats, locales }` namespaces to `Tempo.init()` and `Tempo` instance configurations.
- `format: { localize }` namespace to options for toggling localizing formats.
- `Tempo.registry` static accessor for retrieving the active registry configurations.
- **Chained Formatting Modifiers**: Introduced a powerful format modifier engine (e.g. `{mon:locale:upper}`) allowing dynamic casing (`:upper`, `:lower`, `:title`), ordinal suffixes (`:ord`), and deep localization (`:locale`) directly within template strings.
- **Global LOCALE Registry**: Implemented a global `STATE.LOCALE` registry (`Tempo.init({ locale: 'fr-FR', registry: { locales: { ... } } })`) to provide centralized, context-aware translations.
- **Auto-Localization**: Added a `format: { localize: true }` global configuration flag that automatically applies the `:locale` modifier to all formatting tokens behind the scenes.
- **Internationalized Parsing**: Implemented robust localized parsing capabilities natively into Tempo. By opting in via `Tempo.init({ locale: 'fr-FR', parse: { localize: true } })`, Tempo automatically registers localized variants for months, weekdays, and relative terms (yesterday, today, tomorrow) based on your configured `locale`. This engine dynamically strips accents (so "février" and "fevrier" both match safely), ensuring resilient fuzzy-matching for user input out-of-the-box.

### Deprecated
- Top-level `formats` configuration key. Use `registry: { formats: ... }` instead.
- `Tempo.formats` static accessor. Use `Tempo.registry.formats` instead.

### Changed
- **Optimized Intl Instantiation**: Refactored `Intl.DateTimeFormat` and `Intl.RelativeTimeFormat` creation using memoized helpers (`getDTF`, `getRTF`) across the formatting engine, drastically reducing object instantiation overhead during rapid format evaluations.
- **Term Localization Precedence**: Upgraded the Term formatting resolution pipeline to support falling back across a strict precedence: Global Registry > Plugin Bundled Dictionary > term's existing label/value.
- **Plugin Localization Capabilities**: Refactored the `TimeOfDay` plugin (and underlying range resolution logic) to natively bundle and evaluate custom `locale` objects across languages without requiring external overrides in order to demonstrate the new `parse: { localize: true }` capability.

## [3.0.2] - 2026-06-12

### Security
- **Sandbox Isolation (Premium)**: Fixed a validation leakage where premium plugins inside Sandboxes (`Tempo.create()`) inadvertently validated against the global execution environment. Plugin wrappers now dynamically intercept their `this` context via the prototype chain to guarantee strict License Key isolation per Sandbox instance.
- **Per-Scope Expirations (Premium)**: Hardened the commercial validation engine to fully support "One Master Key" architectures. The engine now rapidly evaluates Unix `exp` boundaries at the individual scope level, supplementing the top-level JWT validation.

## [3.0.1] - 2026-06-11

### Changed
- **Node Engine Constraint**: Clarified the Node.js requirement in `package.json` to `>=20.0.0`. While Tempo supports native `Temporal` in Node 22+, due to known instabilities in Node 22.0.x native Temporal, using Node 20+ with a polyfill like `@js-temporal/polyfill` is highly recommended.
- **Browser Compatibility Checks**: Established a fully automated headless browser test suite (`@vitest/browser`) using WebdriverIO to guarantee that Granular ESM bundles resolve dynamically imported relative paths natively. Browser compatibility is now enforced as a `prepublishOnly` lifecycle gate.

### Fixed
- **Term Scope Isolation**: Fixed a bug where the `Tempo.terms` getter would inappropriately sweep all licensed scopes (including modules and extensions like `ticker`) into the Terms array. `Tempo.terms` now strictly returns only the registered, queryable Term plugins, while preserving raw scopes in `Tempo.license.scopes`.
- **Background Validation Leaks**: Resolved asynchronous test leakage in the licensing test suites by ensuring all background cryptographic verification pledges are explicitly awaited during test teardown.
- **TimelineTerm Naming Collision**: Renamed the `TimelineTerm` shorthand key (`per`) and scope (`period`) to `tod` and `timeOfDay` respectively to definitively resolve semantic collisions with the native layout Period alias engine (`{per}`).
- **Registry Type Completeness**: Added `start` and `end` boundary types (as `Tempo` instances) to the `TempoTermRegistry` augmentations for all core terms (`quarter`, `season`, `zodiac`, `timeOfDay`), correctly reflecting the dynamic boundaries injected by the resolver.
- **Zodiac Typings**: Tightened the `yinYang` property typing in the `ZodiacTerm` payload from `string` to a literal union `'Yin' | 'Yang'`.

### Security
- **Immutability Hardening**: Locked down Term plugin registration (`defineTerm`) using native `deepFreeze()` and Term boundary ranges (`defineRange`) using the `secure()` Proxy. This guarantees that internal boundaries and metadata cannot be inadvertently mutated by rogue extensions or user code.

### Standardization
- **Semantic Casing Standardization**: Standardized Term ranges (e.g. `TimelineTerm`, `SeasonTerm`, `QuarterTerm`) to explicitly use CapInit (TitleCase) for their presentational `key` identifiers (e.g., `'Midnight'`, `'Morning'`) while explicitly retaining lowercase representations for internal `scope` and `group` variables.

## [3.0.0] - 2026-06-07

### Changed (Breaking)
- **Ticker Extraction**: The `TickerModule` has been extracted from the core Tempo library into a standalone, licensed premium plugin (`@magmacomputing/tempo-plugin-ticker`). It is no longer bundled with the open-source distribution.
- **ISO Getter Precision**: The `.iso` property getter has been upgraded from native `Date.toISOString()` to Temporal's `Instant.toString()`. This provides full ISO 8601 nanosecond precision and omits fractional seconds when they evaluate to exactly zero.
- **Deprecated Boolean Debug Flag**: The `debug` configuration property no longer accepts `boolean` values (`true`/`false`). It has been strictly typed to accept numeric verbosity levels (matching the `LOG` enum) or lowercase string labels (e.g., `'trace'`, `'info'`).
- **Internationalization Naming**: The legacy `intl.relativeTime` configuration object has been removed to align with ECMAScript standards. Please migrate to `intl.relativeTimeFormat`.
- **Legacy Discovery Keys**: Dropped support for the legacy `term` and `plugin` initialization options in favor of strict schema adherence (use `terms` and `plugins` instead for consistency).

### Changed (Architecture)
- **Configuration Parsing Unification**: Refactored the core configuration pipeline by routing `Tempo.init()`, `Tempo.extend()`, and `Tempo.create()` through a unified `[$setDiscovery]` parser. This removes 50 lines of duplicate parsing logic and significantly improves architectural consistency.
- **Feature-Complete Sandboxes**: Sandboxes instantiated via `Tempo.create()` now process their full `options.discovery` payload through the unified parser. This enables sandboxes to safely inherit and isolate localized plugins, custom formats, timeZones, and ignore rules, rather than just `monthDay` inheritance.

### Added
- **Developer Benchmarks**: Introduced the `BenchmarkModule`, a decoupled utility for stress-testing and benchmarking Tempo parsing speeds and memory overhead against custom production datasets in any environment (Node.js or Browser).
- **Compact Date Tokens**: Added `{dmy}`, `{mdy}`, and `{ymd}` to the `FormatModule` for generating 8-digit compact date strings (e.g. `24102026`).
- **Ordinal Format Tokens**: Added uppercase `{DAY}`, `{WW}`, and `{MM}` to the `FormatModule` which generate the ordinal string representation (e.g. `24th`, `1st`, `2nd`).
- **Compact Time Rename**: Renamed the `{hhmiss}` token to `{hms}` in the `FormatModule` for consistency with other token styles.
- **Native Cryptographic Primitives**: Added lightweight, tree-shakeable `cipher` and `webToken` modules to `@magmacomputing/tempo/library` to support native Web Crypto JWS validation across the ecosystem, enabling the removal of bulky third-party dependencies (like `jose`) in down-stream plugins.
### Migration
- If you used `Tempo.ticker()`, you must now install `@magmacomputing/tempo-plugin-ticker` and register it. A migration stub is currently left in place that will throw a runtime error with directions to the Tempo Registry to obtain your free license key.

## [2.11.2] - 2026-05-27

### Changed
- **Module Resolution Stability**: Removed `"development"` conditions from the `packages/tempo/package.json` `imports` map. This prevents downstream test runners (like Vitest) from attempting to resolve internal `#tempo` imports to `.ts` source files when importing the published NPM package, resolving `ERR_MODULE_NOT_FOUND` and `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` errors. Consumers now gracefully fall back to compiled `.js` files in `dist/`.

## [2.11.1] - 2026-05-26

### Added
- **ISO 8601 Convenience Getter**: Added the `.iso` getter to `Tempo` instances to provide a fast, familiar, and UTC-safe mechanism for retrieving the standard ISO 8601 string representation (analogous to `Date.toISOString()`).
- **Type Utilities Export**: Exported `KeyOf`, `ValueOf`, `OwnOf`, and `EntryOf` type utilities in `library.index.ts` to provide cleaner TypeScript typing for downstream consumers utilizing `enumify`.

### Fixed
- **Build Pipeline Path Resolution**: Fixed a critical path-resolution bug in the `resolve-types.ts` script where `library.index.d.ts` was incorrectly identified as being inside the `lib/` directory. This ensures proper `.d.ts` generation and restores JSDoc/typings for downstream consumers.
- **Documentation Domains**: Updated all premium extension documentation (`tempo.license.md`) and internal plugins to use the centralized `registry.magmacomputing.com.au` domain for license verification and the UI portal.

## [2.11.0] - 2026-05-25

### Added
- **Duration Mathematics**: Introduced the `.balance()` method to `Tempo.Duration` objects to allow intelligent mathematical roll-up of duration units (e.g., converting 365 days into 1 year), with support for both strict calendar math and nominal overrides (`{ nominal: true }`).
- **Duration Formatting**: Introduced the `.format()` method to `Tempo.Duration` objects. This uses a shared, memoized `#library` implementation of `Intl.NumberFormat` to generate highly localized, plural-aware duration strings with excellent performance and robust cross-environment execution (no `navigator` dependencies).
- **Cascading Configuration**: Added `numberFormat` to the `IntlOptions` interface, allowing developers to set global formatting defaults (like `unitDisplay: 'short'`) via `Tempo.init()` that seamlessly cascade down to all `.format()` calls.

### Fixed
- **Parsing**: Resolved an engine edge-case where combining relative weekday modifiers with string-based period aliases (e.g., `<3 Wed afternoon`) would cause the parser to prematurely abort the relative offset, instead applying the period to the current system date.

## [2.10.1] - 2026-05-22

### Added
- **Build Pipeline Visuals**: Upgraded the `rollup.config.js` build output with high-visibility, color-coded ANSI banners to clearly distinguish between `PREMIUM` and `COMMUNITY` build targets.

### Changed
- **Discovery Architecture**: Deprecated and purged the legacy `__TEMPO_DISCOVERY__` global discovery approach in favor of a strict `TEMPO_LICENSE_KEY` and Symbol-based registry pipeline.
- **Security Hardening**: Redacted the raw JWT key from the public `Tempo.license` snapshot to prevent accidental exposure of credentials in debug logs.

### Fixed
- **License Snapshot Resilience**: Implemented a safety guard in `Tempo.license` to normalize `raw.scopes` before iteration, eliminating potential runtime exceptions when scopes are absent.
- **Cross-Platform Build Stability**: Updated the `resolve-types.ts` build script to utilize Node's native `fileURLToPath` for deterministic `__dirname` resolution across all operating systems.
- **Local Dev Extensibility**: Allowed `LIC_SRC_DIR` to be overridden via environment variables in the type resolution script, supporting customized development workflows while maintaining strict production fallbacks.

## [2.10.0] - 2026-05-11

### Added
- **Licensing Architecture**: Implemented a standalone "No-Op" licensing engine (`support.license.ts`) in the public core. This ensures the repository is 100% buildable and testable by the community without private dependencies.
- **Automatic Premium Injection**: Optimized the build pipeline (Rollup/Vitest) to automatically detect and inject the proprietary licensing engine from a side-by-side repository during official builds.
- **Portable Encoding**: Migrated `base64Encode` to the shared library for universal, environment-agnostic token handling.

### Changed
- **Hardened Licensing Resolution**: Updated the term resolution pipeline with a dual-identity race-condition guard (JTI + Key) and a late-binding resolution guard to securely handle `Pending` to `Revoked` state transitions.
- **Decoupled CI Resolution**: Eliminated the need for private registries or stubs in GitHub Actions by utilizing the internal No-Op engine for standard test runs.
- **Term Collision Enforcement**: Term plugin registration now throws a fatal error on naming collisions (key/scope) to prevent silent configuration failures.

## [2.9.3] - 2026-05-11

### Added
- **Generalized Fractional Resolution**: Numeric inputs (`Number`, `BigInt`) now support fractional components across all units (`ss`, `ms`, `us`, `ns`) with nanosecond precision. The resolution engine now utilizes absolute BigInt math to ensure deterministic results regardless of sign.
- **Hardened AliasContext Interface**: Introduced a strongly-typed, chainable context (`this`) for functional aliases, providing API parity with the `Tempo` class. This includes full support for `yy`, `mm`, `dd`, `hh`, `mi`, `ss`, `tz`, `cal`, and `config` properties.
- **ISOString Branded Type**: Added a branded `ISOString` type for clearer representation of `ZonedDateTime` ISO-8601 strings, improving type safety across the library's internal and public APIs.
- **Shorter Epoch Support**: Numeric strings with 9-10 digits are now correctly classified as Epoch timestamps when a non-default unit (e.g., `'ss'`) is configured. This enables parsing of second-based timestamps like `946684800` without requiring manual padding.

### Changed
- **Dependency Refresh**: Updated Temporal Polyfill to 0.2.1, ensuring a more stable and secure development environment.
- **Unit Preference Enforcement**: Consolidated numeric resolution logic in `engine.composer.ts` to strictly enforce configured `unit` preferences ('ss', 'ms', 'us', 'ns') for both `Number` and `BigInt` types.
- **Lexer Prefix Reliability**: Optimized and hardened the `prefix()` helper in `engine.lexer.ts` to provide faster, type-safe string transformations for weekday and month formatting.

### Fixed
- **State Mutation Safety**: Refactored the internal parsing engine to eliminate side-effect mutations on the global configuration state during resolution. This ensures that `parse()` results are deterministic and do not leak transient metadata into subsequent calls.
- **Priority-Based Configuration**: Hardened the configuration resolution in `engine.composer.ts` to strictly prioritize explicit caller overrides (e.g., `timeZone`, `calendar`) over metadata derived from input objects, ensuring that methods like `.toDateTime(zdt, { timeZone: 'UTC' })` always honor the provided override.
- **Registry Initialization Resilience**: Updated the `onRegistryReset` hook in `tempo.class.ts` to automatically re-hydrate computed snippets (e.g., `tomorrow`, `noon`) after a registry reset. This resolves matching failures in testing environments where registries are cleared between runs.
- **withState Wrapper Hardening**: Fixed an unwrapping bug in the `withState` utility that caused standalone `parse()` calls to return internal `TypeValue` wrappers instead of raw `ZonedDateTime` results when passed an explicit state object.
- **Numeric Validation Ordering**: Reordered the resolution logic in `engine.composer.ts` to ensure `NaN` and non-finite numbers are caught before type conversion, preventing native `RangeError` crashes.
- **Parser Epoch Short-circuit**: Refined the epoch detection in `module.parse.ts` to correctly identify all fractional numbers as timestamps, bypassing the layout engine and preventing "Unknown Term" resolution errors.
- **Functional Alias Property Parity**: Added missing `year`, `month`, and `day` aliases to the `AliasContext` (mapped to `yy`, `mm`, `dd`) to ensure compatibility with standard `Tempo` getters.
- **Timestamp Configuration Persistence**: Fixed configuration propagation by ensuring `timeStamp` is explicitly handled within `extendState` in `support.init.ts` for consistent state persistence across Tempo instances.
- **Epoch Parsing Precedence**: Implemented a short-circuit in `parseLayout` to prioritize epoch interpretation for large numeric inputs, preventing their misidentification as layout patterns.
- **Normalizer Memory Management**: Resolved state leakage in `engine.normalizer.ts` by ensuring alias keys are correctly cleaned up in the `resolvingKeys` set via `try/finally` blocks.
- **ZonedDateTime Mutation Order**: Fixed `ZonedDateTime` mutation ordering in `module.parse.ts` to ensure time zone and calendar application precedes wall-clock property updates, preventing incorrect wall-clock values during zone shifts.
- **Type Safety Hardening**: Eliminated DOM interface collisions in `tempo.type.ts` by correcting `PluginContainer` inheritance, improving type safety and preventing namespace pollution.
- **Documentation Build Stability**: Stabilized the documentation build environment by resolving peer dependency resolution errors between VitePress and `markdown-it-mathjax3`.

## [2.9.2] - 2026-05-08

### Added
- **Resilient ID Extraction**: Unified `timeZoneId` and `calendarId` extraction into a single spec-resilient helper `getTemporalIds`. This ensures 100% compatibility across both spec-final and Node.js V8 harmony environments by resolving nested property drift (`timeZone.id` vs `timeZoneId`).
- **Identity-Based Layout Resolution**: Hardened `resolveLayoutClassificationOrder` to support identity-based symbol lookups. This ensures that tokens without descriptions or aliases (such as raw symbols) can be correctly prioritized in preferred layout ordering.
- **Named Capture for Separators**: Updated the default `{sep}` snippet to use a named capture group `(?<sep>...)`, improving the inspectability of generated regex patterns.

### Changed
- **Non-Recursive Bootstrap**: Hardened the `toNow()` lifecycle and `today` alias to safely access local configuration without triggering circular parsing dependencies.
- **Modular Decompression**: Removed the redundant `parse.layout.ts` re-export module and consolidated all layout resolution logic into `engine.layout.ts`. Updated internal Specifiers and test-aliases to point to the new canonical home.
- **Node.js Harmony Support**: Updated documentation to highlight native `Temporal` support in Node.js 20+ via the `--harmony-temporal` flag, reducing the need for external polyfills in modern server-side environments.

### Fixed
- **MasterGuard Validation**: Improved the `MasterGuard` scanner to correctly identify and reject whitespace-only strings by implementing explicit match tracking.
- **Symbol Mapping Safety**: Fixed a potential `TypeError` in `AliasEngine` when mapping Symbols without descriptions by hardening the `wordsList` creation logic.
- **Utility Security Hardening**: Refactored the `create<T>` and `setPatterns` utilities with robust prototype-shadowing guards. These improvements prevent `TypeError` crashes when interacting with null-prototype objects and guarantee `PatternCompiler` state isolation across concurrent Tempo instances.
- **PatternCompiler Isolation**: Refactored `Tempo.regexp()` to guarantee `PatternCompiler` isolation per-state, preventing unintended cache leakage across inherited registries.
- **UI Accessibility**: Updated documentation button styles to use theme variables, ensuring WCAG 2.1 contrast compliance (4.5:1) for all brand elements.
- **RegExp Preview Accuracy**: Corrected the documentation example for `Tempo.regexp()` to accurately reflect the anchored outer capture group and unique named snippet expansions (`sep`, `sep_1`) produced by the engine.

## [2.9.1] - 2026-05-07

### Fixed
- **Support Utility Consolidation**: Completed the rename and migration of internal support utilities to the `@packages/tempo/src/support/` directory.
- **Pattern Compiler isolated test state**: Fixed state-leakage in `pattern_compiler_optimization.test.ts` by implementing `TempoRuntime.createScoped()` and `init({}, false)` within `beforeEach` hooks.

## [2.9.0] - 2026-05-06

### Added
- **Centralized Alias Architecture**: Finalized the migration to a unified `AliasEngine`. All event and period aliases are now managed through a centralized registry, providing a single source of truth across global and local contexts.
- **Rich Alias Results**: Alias resolution now returns a structured `AliasResult` object containing exhaustive metadata, including the source (global/local), type (Event/Period), and specific resolution flags.
- **Hardened Clock Snapping**: Standardized the resolution path for clock-like aliases (e.g. `8:00`). The engine now ensures absolute sub-second precision clearing (milliseconds, microseconds, and nanoseconds) when snapping to a time-string alias.
- **Optimized Lifecycle Monitoring**: Implemented a version counter in the `AliasEngine`. Mutation operations now trigger a version increment, allowing `Tempo` instances to efficiently detect registry changes and rebuild internal regex patterns without expensive deep-cloning.

### Changed
- **Parser Context Consolidation**: Extracted the "host" facade construction from the main parsing loop into a dedicated `getResolutionContext` helper, improving maintainability and reducing Parser complexity.
- **Decoupled Term Registration**: Refactored `Tempo.extend` and term-based alias registration to bypass legacy raw registries, while maintaining backward compatibility via a mirrored metadata view.

### Fixed
- **Documentation Server Stability**: Resolved VitePress 404 errors by correcting the `srcDir` configuration and implemented `srcExclude` to prevent build failures from dead links in non-documentation folders.


## [2.8.0] - 2026-04-30

### Changed
- **Release D: Immutability System Refined**: Continued improvements to the immutability system. The project evaluated mutation-throwing Proxies for all immutable objects, but reverted to using `Object.freeze` for stability and compatibility. See plan for architectural details.

### Migration
- All objects remain frozen with `Object.freeze`. No mutation-throwing Proxies are used for core objects. Identity checks (`===`) behave as before.

### Added
- **Parse Planner Configuration**: Introduced `planner.layoutOrder` for parsing precedence and `planner.preFilter` as a replacement for the legacy `parsePrefilter` option.

### Fixed
- **MonthDay Auto-Detection**: Boolean shortcuts and manual overrides for the `monthDay` option are properly tracked and respected over heuristics.
- **Sandbox Factory Stability**: Resolved an issue where sandbox-specific period alias collisions were ignored. Added collision warnings.
- **Symbol Discovery Isolation**: Fixed the options resolution flow so global custom formats from discovery symbols merge correctly without getting wiped.

---

## [2.7.0] - 2026-04-27

### Added
- **Grouped Configuration Options**: Consolidated `monthDay` and `relativeTime` options into nested objects.
- **Internal layout detection**: Added `isMonthDay` detection for improved regional layout resolution.
- **CI Benchmarks**: Added performance benchmarking suite to CI.

### Fixed
- **Event Overrides**: Fixed `$setEvents` logic to correctly handle custom event overrides.
- **TimeZone Fallbacks**: Improved and cleaned up the IANA TimeZone fallback list.
- **Intl.Locale Debugging**: Enhanced diagnostic logging for locale resolution.

## [2.6.0] - 2026-04-25

### Added
- **Standardized UTC Offsets**: Added `normalizeUtcOffset` utility for transforming informal UTC-offset strings.
- **Custom Layout Order**: Added `layoutOrder` option to customize parsing element precedence.

### Changed
- **Season Scope Simplification (Breaking)**: Removed Chinese-specific object from `term.season` scope.
- **Refined TimeZone Normalization**: Improved UTC offset handling during initialization.

### Fixed
- **Layout Pattern Resolution**: Fixed ordering to respect intended sequence.

## [2.5.0] - 2026-04-24

### Added
- **Layout Order Resolver Module**: Extracted layout-ordering decision logic from the Tempo class into a dedicated `engine.layout` module (`src/engine/engine.layout.ts`). This module provides deterministic functions for resolving parse layout order based on locale preference and maintains existing pair-swap semantics.
- **Layout Controller Framework**: Implemented a minimal controller-map infrastructure (`LayoutController` type, `createLayoutController`, `resolveLayoutClassificationOrder`) to enable future input-class pre-filtering and custom layout ordering without structural refactors. The framework currently has a single default classification that mirrors existing behavior.
- **Debug Layout Order Visibility**: Added optional debug output in `Tempo.#swapLayout` to emit the resolved layout order for diagnostics (when `debug: 5`).

### Changed
- **Internal Layout Resolution**: Refactored `Tempo.#swapLayout` to delegate ordering to the external resolver, improving separation of concerns and testability.
- **Alias Precedence**: User-defined `event` and `period` aliases now take precedence over built-in aliases when both patterns match.

### Notes
- **API Impact**: No public API changes; layout-ordering behavior is byte-for-byte equivalent to prior releases.
- **Performance**: Layout resolution is still `O(n)` where `n` is the number of layout entries; controller infrastructure is optimized for future per-input classification without per-call overhead.
- **Guidance**: If needed, rename custom aliases to avoid overlap or remove the conflicting custom alias.

## [2.4.0] - (Skipped)

_Version 2.4.0 was not released; the project merged new functionality from 2.4.0 into 2.5.0._

## [2.3.0] - 2026-04-22

### Added
- **Standalone Parse Support**: Enhanced the `ParseModule` to support standalone parsing of textual dates (including names like "Jan") without requiring a bound host class instance.
- **Backtracking Security**: Implemented suspicious quantifier detection (`Match.backtrack`) in the snippet registry to prevent catastrophic backtracking and malicious regex patterns.
- **Automatic Sphere Sync**: The engine now automatically recalculates the `config.sphere` (hemisphere) state whenever the `timeZone` is updated in the configuration.

### Changed
- **Heading Hierarchy**: Restructured the documentation and README headers to use a sequential H2-based hierarchy for improved accessibility and document flow.

### Fixed
- **Infinite Loop Protection**: Added safety-valve logic to the term resolution engine to prevent infinite loops when traversing large date ranges.
- **Parse Error Resilience**: Hardened the resolution engine to explicitly detect and log `undefined` results from the parser, ensuring `isValid` correctly reflects the parse state and preventing silent UTC fallbacks.
- **Standalone Resilience**: Added optional chaining to all host class references in the term resolver to prevent `TypeError` in standalone contexts.
- **Type-Safe Configuration**: Updated the `Options` type to strictly isolate parse-time-only properties from runtime state.

## [2.2.6] - 2026-04-20

### Added
- **Isomorphic Export Support**: Enhanced the `dist/tempo.bundle.esm.js` to provide both a default export and a named `{ Tempo }` export, ensuring the exact same import syntax works seamlessly across Node.js and browser environments.

### Fixed
- **JSBI Resolution**: Explicitly added `jsbi` to all documentation import maps to resolve bare-specifier errors in `@js-temporal/polyfill` when running in strict browser environments.
- **Documentation Formatting**: Corrected orphaned script blocks and added missing headers to the `Tempo.md` guide for better readability.

## [2.2.5] - 2026-04-20

### Added
- **Cross-Bundle Singleton Stability**: Implemented a symbol-based brand check for `TempoRuntime` to ensure reliable singleton resolution even when multiple versions of the library are loaded.

### Changed
- **Consolidated Internal Storage**: Merged redundant internal term/plugin arrays into a unified, validated `pluginsDb` within `TempoRuntime`.
- **Refined Year Semantics**: Normalized the `year` component in term templates to intelligently distinguish between relative offsets and absolute historical years.

### Fixed
- **Term Resolution Accuracy**: Fixed a sorting bug in the yearly-cycle resolution engine.
- **Documentation Integrity**: Updated architecture and README guides with provided functional, complete importmap examples for browser environments.
- **HTML Standards Compliance**: Wrapped library demonstration and test pages in proper HTML5 skeletons.

## [2.2.4] - 2026-04-19

### Fixed
- **Ticker Redefinition**: Added safety guards to `TickerModule.install` to prevent `TypeError: Cannot redefine property: ticker` when extending an already-initialized or `@Immutable` class.
- **Granular ESM Resolution**: Bundled `tslib` into granular ESM distribution files to resolve browser-side "Failed to resolve module specifier" errors.
- **Documentation Build**: Resolved dead links in `Tempo.md` to ensure successful VitePress production builds.
- **Verification Dashboard**: Synchronized the browser verification dashboard with current build artifacts.

## [2.2.3] - 2026-04-19

### Added
- **Dual-Bundle Strategy**: Modernized the Rollup configuration to produce both a "batteries-included" ESM bundle (`tempo.bundle.esm.js`) and a classic IIFE bundle (`tempo.bundle.js`).
- **Global Export Map**: Added `./bundle` (ESM) and `./global` (IIFE) export mappings to `package.json` for better consumer clarity.
- **Modular Parse Engine**: Successfully decoupled internal parsing logic into `ParseModule`, enabling standalone parsing support and reducing core class complexity.
- **Carousel Accessibility**: Added ARIA roles, labels, and keyboard controls (Arrow keys) to the documentation carousel to improve accessibility.

### Changed
- **Parsing Priority**: Reordered `ParseEngine.result` validation to ensure `isTempo` instances are converted to `Temporal.ZonedDateTime` before primitive-type validation occurs.
- **Registry Error Hints**: Improved module-resolution error messages to suggest cleaner import specifiers (e.g., `#tempo/parse` instead of `#tempo/parsemodule`).
- **HMR Resilience**: Hardened the development-mode registry workaround to prevent "read only property" errors during hot reloads.

### Fixed
- **Version Synchronization**: Unified versions across the monorepo root, `tempo`, and `library` packages.
- **Test Infrastructure**: Updated `vitest.workspace.ts` to use the renamed `temporal-polyfill.ts` setup file.
- **Resource Management**: Fixed interval leaks in the documentation clock during unmounting and visibility changes.
- **Initialization Stability**: Added a sentinel guard and optimized `initPromise` handling to prevent redundant error logging and failed awaits during page visibility transitions.
- **Mutation Engine Hardening**: Corrected preserves `state.options` and the `mutateDepth` recursion guard across all instance creation paths in `MutateModule`.
- **Fluent Chaining Fallbacks**: Hardened `until()` and `since()` calls with explicit host-instance fallbacks to preserve fluent chaining when modules are missing in "catch" mode.

## [2.2.2] - 2026-04-18

### Fixed
- **Plugin Infrastructure Preservation**: Refactored the Rollup configuration to treat all library files as public entry points. This prevents critical utilities (like `definePlugin`) from being tree-shaken during the build process, ensuring that modular plugins can register correctly.
- **API Surface Hardening**: Explicitly exported all registration and utility helpers (`defineModule`, `defineTerm`, etc.) from the main entry point to guarantee their availability for third-party extensions.
- **Documentation Build Stability**: Updated the documentation configuration to utilize pre-compiled `dist/` assets. This resolves runtime `SyntaxError` issues in the browser caused by the presence of modern TC39 decorators in the raw TypeScript source files.
- **Decorator Transpilation**: Refactored utility functions to ensure standard function declarations are used where appropriate, improving the reliability of the transpilation phase.

## [2.1.2] - 2026-04-14

### Added
- **Slick Shorthand Engine**: Finalized and stabilized the high-performance term-shorthand syntax (`#namespace.modifier`). Advanced temporal navigation (e.g. `#qtr.>2q1`) is now fully supported across `.set()`, `.add()`, `.until()`, and `.since()`.
- **Inclusive Range Shifters**: Introduced `>=` and `<=` modifiers to the "Slick" engine. These shifters are strictly inclusive, allowing the current term to be matched if it contains the cursor, providing a deterministic "current or next" resolution pattern.
- **Advanced Terminology Docs**: Published a comprehensive documentation suite (`doc/tempo.advanced_term.html`) detailing lexer constraints, modifier priority, and bifurcated resolution logic for high-performance term cycles.

### Changed
- **Boundary Performance**: Optimized the term resolution loop to utilize `BigInt` nanosecond comparisons for all shifter logic (`>`, `<`, `next`, `prev`), ensuring deterministic behavior across complex fiscal and calendar boundaries.
- **Fail-Fast Constructor**: Hardened the constructor guard to explicitly `throw` an `Error` when term-based mutation keys (`#`) are detected. This replaces the previous silent "invalid instance" return, ensuring developers catch improper syntax immediately.
- **Config Merge Priority**: Refactored `Tempo.#setConfig` to read from persistent storage *before* applying provided options, ensuring that stored values are not unintentionally overwritten by transient defaults.
- **Centralized Patterns**: Integrated the numeric string detection regex into the central `Match` registry in `tempo.default.ts`, removing hardcoded duplicates from the mutation module.

### Fixed
- **Infinite Loop Resolution**: Resolved a critical regression where shorthand modifiers were leaking into range-keys, triggering infinite recursion during term mutation.
- **Hemisphere Inference**: Fixed an initialization bug in `Tempo.init()` where the `sphere` configuration could be incorrectly overwritten or ignored during system-timezone evaluation.
- **Shorthand Lexer Safety**: Hardened the lexer to strictly enforce Range-Key constraints (no reserved characters or leading digits), eliminating collisions between direction modifiers and repeat counts.
- **Zone-Shift Visibility**: Fixed a bug in `.set()` where relative term resolution was ignoring `timeZone` or `calendar` overrides passed in the same mutation object. The engine now shifts context *before* resolving terms.
- **Numeric String Mutations**: Corrected a logic error that misidentified numeric-looking strings (e.g. `"2"`) as term keywords; these are now correctly handled as numeric offsets.
- **Documentation Integrity**: Consolidated fragmented shorthand guides, fixed conflicting CDN links in import-map examples, and corrected the description of `Tempo.init()` to accurately reflect prototype persistence.

## [2.1.1] - 2026-04-12

### Added
- **Constructor Protection**: Implemented a strict guard against passing term-based mutation objects (`#`) directly to the `Tempo` constructor. The engine now explicitly rejects these inputs and directs users to the appropriate `.set()` or `.add()` methods for instance transformation.
- **Unified Term Errors**: Centralized term-resolution error logic into a shared static helper, ensuring consistent "Helpful Hint" messaging for missing plugins across the constructor, mutation engine, and parser.

### Changed
- **Modular Hardening**: Hardened the core engine to strictly enforce `ZonedDateTime` types for all internal states. This prevents "Ghost Date" leaks and silent fallbacks to "Today" when input resolution fails in Core mode.
- **Singular Path Refactor**: Standardized all internal and external paths, directories, and documentation to use the singular `plugin` and `term` form (e.g., `#tempo/plugin`, `@magmacomputing/tempo/term`).
- **Auto-Lazy Precision**: Refined the "Zero-Cost" auto-lazy trigger to only fire for String inputs, ensuring that malformed Objects fail-fast during construction rather than deferring failures.
- **Bulk Extension DX**: Rebuilt `Tempo.extend()` with intelligent rest-parameter support and restored high-level type overloads for improved IDE autocompletion and type-safety.

### Fixed
- **Build Stability**: Resolved type errors in the test suite (specifically `tempo_guard.test.ts`) that were triggering failures during project-referenced builds (`tsc -b`).
- **Sync Normalization**: Fixed a regression where early-resolving inputs (like ISO strings) were bypassing final timezone and calendar normalization.

---

## [2.1.0] - 2026-04-11

### Added
- **TimeZone Offset Support**: Formally verified and documented support for `+HH:MM` and `-HH:MM` ISO-8601 fixed-offset strings in the `timeZone` configuration.
- **Browser Reference Map**: Included a comprehensive [importmap.json](./importmap.json) in the package root to provide a standard mapping for bare module specifiers in browser environments.

### Changed
- **Modular Import Refactor**: Cleaned up the public API by removing the required `plugin/` component from sub-path imports. Plugins are now accessible directly via `@magmacomputing/tempo/ticker`, `@magmacomputing/tempo/duration`, etc.
- **Configuration Mode**: Refactored the `lazy: boolean` option into a more semantic `mode: 'auto' | 'strict' | 'defer'` setting, offering better control over the Zero-Cost Constructor hydration strategy.
- **Export Alignment**: Synchronized `package.json` `exports` with the recommended import-map and documentation snippets to ensure 1:1 parity between Node.js and Browser environments.

### Fixed
- **Documentation Clarity**: Updated all markdown guides (Ticker, Terms, Layout, etc.) to use verified import patterns and corrected various outdated configuration references.

---

## [2.0.1] - 2026-04-03

### Added
- **Ticker Stability Guard**: Implemented a 10,000-iteration safety break in `resolveTermShift` to prevent infinite loops when resolving malformed or non-advancing custom terms.
- **Unified Diagnostics (`Logify`)**: Integrated the `Logify` utility into core internal classes for standardized `debug`, `catch`, and `silent` mode support.

### Changed
- **High-Precision Ticker**: Migrated `TickerPlugin` from `Date.now()` to `instant().epochMilliseconds`, ensuring consistent use of high-precision timing without legacy `Date` object dependencies.
- **Test Performance**: Standardized the test suite on `vitest --pool=forks` to ensure deterministic execution of asynchronous ticker and generator tests.

### Fixed
- **Ticker Async Stability**: Resolved hangs in async generators (`for await...of`) by implementing a `Pledge`-based waiter resolution mechanism that guarantees immediate termination upon `stop()`, `return()`, or `throw()`.
- **Ticker Pulse Synchronization**: Corrected pulse counts for both listeners and generators ($N$ pulses for `limit: N`); ensured `limit: 0` is strictly honored as zero pulses.
- **Ticker Cold-Start**: Fixed an issue where tickers created without an initial callback would remain idle even after listeners were attached; extracted `#bootstrap()` to ensure the scheduler starts correctly on the first listener registration.
- **Parsing Engine Optimization**: Refactored `Tempo.#setPatterns` to optimize pattern generation and avoid redundant global guard rebuilds, significantly improving performance for local/one-off parser instances.
- **Local Layout Stability**: Fixed a bug where custom layout literals in local instances were being destroyed during state synchronization.
- **Registry Protection**: Hardened `registryUpdate` to safely handle non-proxied or missing targets, preventing potential crashes during late-import plugin registration.
- **Term Plugin Resolution**: Corrected package export mappings for term-based plugins in `package.json`, resolving module resolution errors in development and test environments.
- **Numeric Word Parsing**: Fixed regressions in numeric word resolution (e.g., "eleven days hence") by ensuring registry synchronization during late-import scenarios.

---

## [2.0.0] - 2026-03-30

### Added
- **Zero-Cost Constructor**: Optimized the instantiation path to `O(1)` by deferring all parsing and property registration until the first property access.
- **Generic Lazy Delegator**: Introduced `getLazyDelegator` in `proxy.library.ts` to standardize on-demand property discovery for `fmt` and `term` objects.
- **Improved Immutability**: Enhanced `@Immutable` and `secure()` protections that safely handle lazy evaluation on frozen instances via a defensive prototype-shadowing fallback.
- **Registry Security**: Refactored global registries (FORMAT, NUMBER, TIMEZONE) to use `registryUpdate` with core protection, preventing accidental overrides of built-in tokens.
- **Anchor-Aware Parsing**: Added native support for anchoring relative date strings (e.g., "next Friday") to a specific reference date via the `anchor` option.
- **Timezone Safety**: Implemented graceful fallback to `UTC` (with a warning) for invalid IANA TimeZone IDs when `catch: true` is enabled.

### Changed
- **Internal State Management**: Migrated from a static `#pending` accumulator to an instance-local `#matches` buffer, guaranteeing thread-safety for concurrent `Tempo` instances.
- **Temporal Integration**: Unified the `Temporal` polyfill location to `#library/temporal.polyfill.js`.
- **Typing Refactor**: Relocated `Internal` and `Tempo` namespaces to the top of `tempo.class.ts` for improved IDE type visibility and lint performance.

### Fixed
- Resolved 299/299 regressions in the core and plugin test suites.
- Fixed `TypeError: [object Object] is not extensible` during lazy discovery on secured instances.
- Fixed relative calculation drift where "one Wednesday ago" used the system clock instead of the provided anchor.
- Fixed a race condition in `TickerPlugin` that caused double-clicks on initialization.
