# Changelog

All notable changes to the `@tempo-kit/plugin-cultural` project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.1] - 2026-12-05

### Changed
- **Documentation Links**: Updated README documentation links to `https://tempo-kit.web.app`.

## [1.1.0] - 2026-12-02

### Added
- **`NengoTerm` (`@tempo-kit/plugin-cultural/nengo`)**: Japanese Imperial Era (Nengō / Wareki) term (`#nengo`, `#era`, `#wareki`) powered by `Temporal`'s `'japanese'` calendar with kanji, ASCII codes (`M`/`T`/`S`/`H`/`R`), `元年` year-1 formatting, engine-aligned Meiji start boundaries, closed historical spans, and open-ended `OpenTermSpan` (`end: null`) for *Reiwa* (and `start: null` for pre-Meiji dates).
- **`HijriTerm` & `createHijriTerm` (`@tempo-kit/plugin-cultural/hijri`)**: Islamic Hijri calendar term (`#hijri`, `#islamic`, `#islamicMonth`) powered by `Temporal` (`'islamic-umalqura'`, `'islamic-civil'`, `'islamic-tbla'`) with Arabic month names, sacred-month flags, per-instance `pluginOptions.hijri.calendar` overrides, and lazy month spans.
- **`HebrewTerm` (`@tempo-kit/plugin-cultural/hebrew`)**: Hebrew lunisolar calendar term (`#hebrew`, `#hebrewMonth`) powered by `Temporal`'s `'hebrew'` calendar with Hebrew script, automatic Metonic leap-year `Adar I` (`M05L`) / `Adar II` (`M06`) resolution, and lazy month spans.
- **`JieqiTerm` (`@tempo-kit/plugin-cultural/jieqi`)**: East Asian 24 Solar Terms (`#jieqi`, `#sekki`, `#solarTerm`, alias `SekkiTerm`, frozen `JIEQI_KEYS`) with a self-contained Meeus Ch. 25 solar longitude solver, lazy transition spans, and regional `cn`/`jp`/`kr`/`vn` variants.
- **`LiturgicalTerm` (`@tempo-kit/plugin-cultural/liturgical`)**: Western Christian Liturgical Year season term (`#liturgy`, `#ecclesiastical`, `#liturgical`, alias `EcclesiasticalTerm`, frozen `LITURGICAL_KEYS`) using the Anonymous Gregorian Computus for Easter, Advent Sunday, day-specific Triduum colors (`white`/`red`), and 3-year Sunday lectionary cycle (`A`/`B`/`C`).
- **`QuarterDaysTerm` & `createQuarterDaysTerm` (`@tempo-kit/plugin-cultural/quarter-days`)**: Traditional English, Scottish, and Celtic Quarter / Cross-Quarter Days (`#qday`, `#crossQuarter`, `#quarterDay`, alias `CrossQuarterTerm`) modeled as contiguous periods with full forward/backward shift support across year boundaries.
- **`GenerationTerm` & `createGenerationTerm` (`@tempo-kit/plugin-cultural/generation`)**: Demographic generation cohorts (`#gen`, `#generation`, frozen `GENERATION_KEYS`) defaulting to Pew Research cohorts (`Greatest` through open-ended `Gen Beta` using `OpenTermSpan`) with custom range overrides and explicit gap/post-range handling.
- **`createCalendarTerm` (`@tempo-kit/plugin-cultural/calendar`)**: Generic factory for any `Temporal`-supported calendar (`'persian'`, `'indian'`, `'ethiopic'`, `'coptic'`, `'buddhist'`, `'chinese'`, `'dangi'`, etc.) with `Intl` localized month names and zero hardcoded lookup tables.
- **Opt-In Global Calendar Terms**: Added 6 tree-shakeable `Temporal`-native subpath Terms (exported individually and from the root barrel while keeping `CulturalPlugin` lean):
  - `PersianTerm` (`@tempo-kit/plugin-cultural/persian`, aliases `JalaliTerm`, `ShamsiTerm`)
  - `IndianTerm` (`@tempo-kit/plugin-cultural/indian`, alias `SakaTerm`)
  - `EthiopianTerm` (`@tempo-kit/plugin-cultural/ethiopian`, alias `EthiopicTerm`) & `CopticTerm` (`@tempo-kit/plugin-cultural/coptic`) with 13th-month `isEpagomenal` support
  - `BuddhistTerm` (`@tempo-kit/plugin-cultural/buddhist`, alias `ThaiTerm`)
  - `ChineseLunarTerm` & `createChineseLunarTerm` (`@tempo-kit/plugin-cultural/chinese-lunar`, alias `NongliTerm`) supporting `'chinese'` and Korean `'dangi'` lunisolar months, intercalary leap months (`M01L`–`M12L`), and 60-year `ganzhi` stems & branches
- **`createEasternTerm({ boundary: 'lunisolar' | 'gregorian' })`**: Added exact Chinese New Year lunisolar boundary mode for `EasternTerm` while preserving `'gregorian'` as the backwards-compatible default.
- **`OpenTermSpan` Type**: Exported symmetric open-ended span interface (`start: Tempo | null`, `end: Tempo | null`) mirroring `Tempo.Interval`.
- **Bundle & Subpaths**: Registered the 9 core Terms in `CulturalPlugin` and `CulturalTerms`, plus granular tree-shakeable subpaths `./nengo`, `./hijri`, `./hebrew`, `./jieqi`, `./liturgical`, `./quarter-days`, `./generation`, `./calendar`, `./persian`, `./indian`, `./ethiopian`, `./coptic`, `./buddhist`, and `./chinese-lunar`.

### Changed
- **Peer Dependency Floor**: Updated `peerDependencies.tempo-kit` to `^5.1.0` to guarantee core open-ended `OpenTermSpan` boundary and relative-mutation guards.

## [1.0.0] - 2026-11-28

### Added
- Initial standalone release of `@tempo-kit/plugin-cultural` (extracted from `@tempo-kit/builtin-terms` with `tempo-kit@^5.0.0` peer dependency).
- **`ZodiacTerm` (`#zdc`, `#zodiac`, `#sunSign`, `#starSign`)**: Western Tropical Zodiac signs with emojis, traits, symbols, shorthand navigation, ordinals, and format tokens.
- **`EasternTerm` (`#sign`, `#shengxiao`, `#lunarSign`, `#eastern`)**: East Asian Sexagenary Lunar Zodiac cycle with elements, Yin/Yang polarity, and regional variants (`cn`, `jp`, `kr`, `vn`).
- **Tree-Shakeable Entrypoints**: Pure root entrypoint (`.`), granular term subpaths (`./zodiac`, `./eastern`), and side-effecting auto-registration entrypoint (`./install`).
