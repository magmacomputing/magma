# Changelog

All notable changes to the `@tempo-kit/plugin-cultural` project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-01

### Added
- **`NengoTerm` (`@tempo-kit/plugin-cultural/nengo`)**: Japanese Imperial Era (Nengō / Wareki) term (`#nengo`, `#era`, `#wareki`) powered by `Temporal`'s `'japanese'` calendar with kanji, ASCII codes (`M`/`T`/`S`/`H`/`R`), `元年` year-1 formatting, closed historical spans, and open-ended `OpenTermSpan` (`end: null`) for *Reiwa* (and `start: null` for pre-Meiji dates).
- **`HijriTerm` & `createHijriTerm` (`@tempo-kit/plugin-cultural/hijri`)**: Islamic Hijri calendar term (`#hijri`, `#islamic`, `#islamicMonth`) powered by `Temporal` (`'islamic-umalqura'`, `'islamic-civil'`, `'islamic-tbla'`) with Arabic month names, sacred-month flags, per-instance `pluginOptions.hijri.calendar` overrides, and exact month spans.
- **`HebrewTerm` (`@tempo-kit/plugin-cultural/hebrew`)**: Hebrew lunisolar calendar term (`#hebrew`, `#hebrewMonth`) powered by `Temporal`'s `'hebrew'` calendar with Hebrew script, automatic Metonic leap-year `Adar I` (`M05L`) / `Adar II` (`M06`) resolution, and exact month spans.
- **`OpenTermSpan` Type**: Exported symmetric open-ended span interface (`start: Tempo | null`, `end: Tempo | null`) mirroring `Tempo.Interval`.
- **Bundle & Subpaths**: Added `NengoTerm`, `HijriTerm`, and `HebrewTerm` to `CulturalPlugin` and `CulturalTerms`, plus granular tree-shakeable subpaths `./nengo`, `./hijri`, and `./hebrew`.

## [1.0.0] - 2026-11-28

### Added
- Initial standalone release of `@tempo-kit/plugin-cultural` (extracted from `@tempo-kit/builtin-terms` with `tempo-kit@^5.0.0` peer dependency).
- **`ZodiacTerm` (`#zdc`, `#zodiac`, `#sunSign`, `#starSign`)**: Western Tropical Zodiac signs with emojis, traits, symbols, shorthand navigation, ordinals, and format tokens.
- **`EasternTerm` (`#sign`, `#shengxiao`, `#lunarSign`, `#eastern`)**: East Asian Sexagenary Lunar Zodiac cycle with elements, Yin/Yang polarity, and regional variants (`cn`, `jp`, `kr`, `vn`).
- **Tree-Shakeable Entrypoints**: Pure root entrypoint (`.`), granular term subpaths (`./zodiac`, `./eastern`), and side-effecting auto-registration entrypoint (`./install`).
