# Changelog

All notable changes to `@tempo-kit/plugin-holidays` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.1] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation and REPL sandbox links to `https://tempo-kit.web.app`.

## [2.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-holidays` to `@tempo-kit/plugin-holidays`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [2.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-holidays` to `@tempo-kit/plugin-holidays`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.

## [1.0.3] - 2026-10-29

### Changed & Performance
- **Civil Calendar Integer Arithmetic**:
  - Replaced JavaScript `Date` object allocations in `computus.ts` with pure integer calendar math (`civilToDays`, `isoWeekdayFromDays`, `epochMsFromParts`, `partsFromEpochMs`, and `getDaysInMonth`) imported from `@magmacomputing/tempo/library`.
  - Optimized `offsetDate` using direct millisecond offset calculation (`86_400_000` ms/day) and `partsFromEpochMs` decomposition.
  - Accelerated `getNthWeekdayOfMonth` and `getIsoDayOfWeek` with zero-allocation day-of-week indexing directly from civil days.

## [1.0.2] - 2026-10-02

### Changed
- **Intl Namespace Integration**: Updated country code and regional weekend resolution cascade to target the structured `tempo.intl.info.region` and `tempo.intl.info.weekend` properties.

## [1.0.1] - 2026-09-29

### Changed & Performance
- **WeakCache Memoization**:
  - Memoized `getEasterSunday(year)` calculation results in `computus.ts` using `WeakCache<number, EasterResult>`.
  - Computed holiday dates and Computus results are now auto-reclaimed upon garbage collection, preventing unbounded memory retention when computing holidays across large date ranges or multiple country jurisdictions.

## [1.0.0] - 2026-09-26

### Added
- Initial bootstrap release of `@tempo-kit/plugin-holidays`.
- Zero-latency synchronous offline holiday calendars for major economies (US, AU, GB, CA, DE, FR, JP, NZ).
- Astronomical Easter Computus calculations supporting floating Christian holidays (Good Friday, Easter Monday, Ascension, Pentecost/Whit Sunday, Whit Monday).
- Weekend observation rules (Saturday → Friday / Sunday → Monday, Australian & UK substitute days, Japan Furikae Kyūjitsu, NZ Mondayisation).
- Integration with `t.geo.country` and `t.locale` country code cascades.
- Pure tree-shakeable functional API (`isPublicHoliday`, `isBusinessDay`, `getHolidayName`, `getYearHolidays`, `addBusinessDays`, `businessDaysBetween`).
- Fluent OOP instance methods (`t.isHoliday()`, `t.isBusinessDay()`, `t.nextBusinessDay()`, `t.prevBusinessDay()`, `t.addBusinessDays()`, `t.holidays`).
