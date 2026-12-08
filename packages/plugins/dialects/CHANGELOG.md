# Changelog

All notable changes to `@tempo-kit/plugin-dialects` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] - 2026-12-08

### Added
- **Unbraced Simple-Mask `'tempo'` Dialect (`DIALECT.Tempo`)**: Added `DIALECT.Tempo` (`'tempo'`), `formatTempo`, `parseTempo`, `translateTempoToLdml`, `TEMPO_TOKENS`, `TEMPO_TO_LDML_MAP`, and `t.dialects.tempo(mask)` for writing simple unbraced Tempo masks (e.g., `'yyyy-mm-dd'`, `'dd/mm/yyyy hh:mi:ss'`) in `.format()`, `.fromFormat()`, `.fromFormats()`, `.explain()`, `.export()`, and `.convert()` when avoiding full `{token:modifier}` braced syntax.
- **Global Dialect Fallback in Shims**: `Tempo.fromFormat()` and `t.toFormat()` now respect `Tempo.config.dialect` (e.g., `Tempo.init({ dialect: 'tempo' })`) when no per-call `dialect` option is provided.

## [2.0.2] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation and REPL sandbox links to `https://tempo-kit.web.app`.

## [2.0.1] - 2026-12-02

### Fixed
- **Silent Candidate Probing in `fromFormats`**: Silenced speculative candidate parsing in `Tempo.fromFormats()` and `Tempo.dialects.fromFormats()` so rejected earlier masks no longer log spurious `[Tempo] ParseModule error` stack traces to the console when a subsequent candidate succeeds, while preserving the caller's `silent` option on the returned `Tempo` instance and on total parse failures.
- **Deduplicated Multi-Candidate Parser**: Consolidated `Tempo.fromFormats()` and `Tempo.dialects.fromFormats()` onto a shared internal `parseFromFormats` helper.

### Changed
- **Peer Dependency Floor**: Updated `peerDependencies.tempo-kit` to `^5.1.0` to require core's empty-dialect (`dialect: ''`) format/parse symmetry guard.

### Documentation
- Updated `design-philosophy-and-omissions.md` to document Tempo's orthogonal `:genitive` modifier (`{mon:genitive}`, `{wkd:genitive}`) for inflected language month and weekday names.

## [2.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-dialects` to `@tempo-kit/plugin-dialects`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [1.1.2] - 2026-11-08

### Changed
- **Calendar Week Token Alignment (`{ww}`, `{ww:raw}`)**:
  - Updated Oracle `WW` and `FMWW` explain and export mappings (`explain.ts`, `export.ts`) to target Tempo v5's canonical `{ww}` and `{ww:raw}` calendar week tokens.
  - Preserved `woy:cal`, `woy:cal:raw`, `ww:cal`, `ww:cal:raw`, `woy:jan1`, and `woy:jan1:raw` in `V4_EXPORT_ALIASES` for backward-compatible dialect export.
  - Removed deprecated `{yw}` and `{wy}` (`wy:raw`, `wy:ord`) ISO-week aliases from `export.ts` to match the Tempo v5 core formatter.
- **Tempo v5.0.0 Guard & Peer Dependency Alignment**:
  - Migrated internal nullish checks in `convert.ts` and `export.ts` to `!isNullish(...)`.
  - Expanded `@magmacomputing/tempo` peer and dev dependencies to support `^4.7.0 || ^5.0.0`.

## [1.1.1] - 2026-10-29

### Changed
- **Standardized Composable Offset Tokens (`{tz:offset:compact}`, `{offset:compact}`)**:
  - Updated all dialect compilers (Go, MySQL, Oracle, PHP, Unicode LDML, .NET, spreadsheet, POSIX `strftime`), `explain()`, and `exportDialect()` to output standardized composable `{tz:offset:compact}` and `{offset:compact}` tokens, eliminating obsolete uncomposed `offsetcompact` modifiers.
- **Explain Engine Parity (`explain.ts`)**:
  - Updated explain dictionaries for Go, PHP, LDML, Oracle, and strftime to map compact timezone offset specifiers (e.g. PHP `O`, Go `-0700`, `Z0700`, `-070000`, `Z070000`, and RFC 2822 `r`) directly to `{tz:offset:compact}`, `{tz:offset:compact:utc}`, and `{tz:offset:compact:ss}`.
- **Export Engine Backward Compatibility & Aliases (`export.ts`)**:
  - Added canonical export mappings for `{tz:offset:compact}`, `{tz:offset:compact:ss}`, `{tz:offset:compact:utc}`, and `{tz:offset:compact:z}`.
  - Added alias normalization in `V4_EXPORT_ALIASES` to ensure existing masks using legacy `{tz:offsetcompact}`, `{tz:offset:basic}`, `{tz:offsetcompact:ss}`, `{tz:offsetcompact:utc}`, and related permutations continue to export seamlessly.
- **Modular Plugin SDK Imports (`src/index.ts`)**:
  - Decoupled internal `#library` imports (`isNull`), standardizing strictly on modular guards (`isFunction`, `isObject`) from `@magmacomputing/tempo/plugin/sdk`.

## [1.1.0] - 2026-10-21

### Added
- **Direct Dialect-to-Dialect Conversion (`convertDialect`)**:
  - Added `convertDialect(mask, { from, to })`, `convertDialect(mask, from, to)`, and `convertDialect(mask, to)` with automatic source dialect detection.
  - Mounted onto instance (`t.dialects.convert`) and static namespace (`Tempo.dialects.convert`).
  - Returns structured `ConvertResult` tracking source, target, converted pattern, and any unmappable tokens.
- **Unified Options Object Signatures**:
  - Added `{ dialect }` and `{ from, to }` options overloads to `explain(mask, options)`, `exportDialect(pattern, options)`, and `convertDialect(mask, options)`.
  - Exported `ConvertOptions`, `ExplainOptions`, and `ExportOptions` interfaces.
- **Automatic Dialect Inference in Parsing**:
  - `Tempo.fromFormat()`, `Tempo.fromFormats()`, and `Tempo.dialects.fromFormats()` automatically infer the dialect using `detectDialect(mask)` when omitted.
  - Exported `detectDialect` helper from the package entry point.
- **Extended Token Transpilation & Dialect Gap Closures (Phases 2, 3, 4 & 5)**:
  - Added Moment.js translation parity (`DDDD`/`DDD` for day of year, `WW`/`W` for ISO week, and `GGGG`/`gggg`/`GG`/`gg` for ISO week-numbering year, eliminating the LDML era collision).
  - Added Unicode LDML quarter formatting and parsing support (`Q`, `QQ`, `QQQ`, `QQQQ`), cleanly defaulting parsed quarters to the start month of the quarter.
  - Added export parity for 0-indexed weekday (`{dow:0}` / `{dow:zero}` mapping to PHP `w` and Moment `d`).
  - Full explain, export, and cross-dialect conversion for Phase 4 specialized tokens:
    - Oracle `J` ↔ `{jj}` (astronomic Julian day).
    - Oracle `SSSSS` / `FMSSSSS` ↔ `{ss:day:5}` / `{ss:day:raw}` (seconds past midnight).
    - Oracle `WW` / `FMWW` ↔ `{woy:cal}` / `{woy:cal:raw}` (calendar week starting Jan 1).
    - Oracle `W` / `FMW` & Unicode LDML `W` ↔ `{wom}` (week of month).
    - PHP `t` ↔ `{dim}` (days in month).
    - PHP `z` ↔ `{dd:year:raw:0}` (0-indexed day of year).
    - POSIX `%C` ↔ `{cen}` (century).
    - POSIX `%w` ↔ `{dow:0}` (0-indexed weekday with Sunday as 0).
  - Full reverse export mappings for numeric tail slicing (`{yow:short}`, `{yow:-2}`, `{yow:-3}`, `{yyyy:-3}`, `{yyyy:-1}`) and space padding (`{dd:space}`, `{doy:space}`, `{hh:space}`, `{h12:space}`).
  - Full explain and export mappings for granular timezone offsets: `{tz:offset:hh}` (Oracle `TZH`, Go `-07`), `{tz:offset:mi}` (Oracle `TZM`), `{tz:offset:ss}` / `{tz:offsetcompact:ss}` (Go `-07:00:00`, `-070000`), and UTC `Z` indicators `{tz:offset:z}` / `{tz:offsetcompact:z}` (Go `Z07:00`, `Z0700`, `Z07`, `Z07:00:00`, `Z070000`).
- **Oracle / SQL TO_CHAR Format Dialect**:
  - Full support for Oracle, PostgreSQL, Snowflake, and AWS Redshift date/time format models (`TO_CHAR`, `TO_DATE`, `TO_TIMESTAMP`).
  - Added `DIALECT.Oracle = 'oracle'` to `DIALECT` enum.
  - Added ecosystem aliases in `DIALECT_ALIAS`: `'sql'`, `'postgres'`, `'postgresql'`, `'snowflake'`, `'redshift'`, `'to_char'`, and `'tochar'`.
  - Added dedicated instance helpers `t.dialects.oracle(mask)` and `t.dialects.sql(mask)`.
  - Added `formatOracle` and `parseOracle` compiler engines with high-performance closure compilation and `WeakCache` memoization.
  - Comprehensive token support:
    - **Year**: `YYYY`, `RRRR` (with 2-digit pivot), `YYY`, `YY`, `RR`, `Y`, `IYYY` (ISO week-numbering year), `IYY`, `IY`, `I`.
    - **Month**: `MM` (zero-padded), `MONTH` / `Month` / `month` (case-preserving full names), `MON` / `Mon` / `mon` (case-preserving abbreviations), and `RM` / `rm` (Roman numerals).
    - **Day**: `DD`, `DDD` (day of year), `DAY` / `Day` / `day`, `DY` / `Dy` / `dy`, `D` (day of week), `J` (Julian day).
    - **Time**: `HH24` (24-hour), `HH12` / `HH` (12-hour), `MI` (minutes), `SS` (seconds), `SSSSS` (seconds past midnight).
    - **Subseconds**: `FF` and `FF1`-`FF9` (nanosecond-precision fractional seconds).
    - **Meridiem**: `AM` / `PM`, `am` / `pm`, `A.M.` / `P.M.`, `a.m.` / `p.m.`.
    - **Week & Quarter**: `IW` (ISO week), `WW` (week of year), `W` (week of month), `Q` (quarter).
    - **Timezone**: `TZH:TZM`, `TZH`, `TZM`, `TZR`, `TZD`, `OF`.
    - **Modifiers & Literals**: `FM` (Fill Mode unpadded suppression), `FX` (format exact), and `"..."` double-quoted literal text preservation.
  - Enhanced `explain(mask, dialect)` with Oracle format translation to native Tempo `{token}` masks.

## [1.0.3] - 2026-10-03

### Changed
- **Tempo 4.5.0 Compatibility**:
  - Updated peer and development dependencies to require `@magmacomputing/tempo` `^4.5.0`.
  - Refactored month parsing in `ldml.compiler.ts` and `strftime.compiler.ts` to utilize the safe `enums.MONTH.get()` registry API without unsafe type assertions.

## [1.0.2] - 2026-09-29

### Changed & Performance
- **WeakCache Memoization**:
  - Upgraded `FORMAT_CACHE` and `PARSE_REGEX_CACHE` in `ldml.compiler.ts` to `WeakCache<string, FormatterFn>` and `WeakCache<string, RegExp>`.
  - Upgraded `STRFTIME_FORMAT_CACHE` and `STRFTIME_PARSE_CACHE` in `strftime.compiler.ts` to `WeakCache`.
  - Dynamically compiled format builder functions and parser regular expressions are now auto-pruned upon garbage collection, eliminating memory leaks when formatting or parsing ad-hoc and custom format strings.

## [1.0.0] - 2026-09-20

### Added
- Initial GA release of `@tempo-kit/plugin-dialects`.
- Support for **Unicode LDML / UTS #35** format masks (`yyyy-MM-dd HH:mm:ss.SSS`, `dd LLL yyyy`, etc.).
- Support for **POSIX `strftime`** format specifiers (`%Y-%m-%d %H:%M:%S`, `%B %d, %Y`, etc.).
- Support for **Moment.js / Day.js** format patterns (`YYYY-MM-DD`).
- Added `t.dialects` namespace providing `t.dialects.ldml()`, `t.dialects.strftime()`, and `t.dialects.format()`.
- Added `Tempo.dialects` static tools (`Tempo.dialects.parse()`, `Tempo.dialects.fromFormats()`).
- Added drop-in migration shims `t.toFormat()` and `Tempo.fromFormat()`.
- Zero-boilerplate auto-installation via `@tempo-kit/plugin-dialects/install`.
