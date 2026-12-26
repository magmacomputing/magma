![Tempo Plugin](/img/plugin-logo.svg)

# @tempo-kit/plugin-cultural

<p align="center">
  <a href="https://www.npmjs.com/package/@tempo-kit/plugin-cultural"><img src="https://img.shields.io/npm/v/@tempo-kit/plugin-cultural?style=flat-square" alt="npm version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/tempo-kit"><img src="https://img.shields.io/npm/dependency-version/@tempo-kit/plugin-cultural/peer/tempo-kit?style=flat-square" alt="npm peer dependency version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/@tempo-kit/plugin-cultural"><img src="https://img.shields.io/npm/l/@tempo-kit/plugin-cultural?style=flat-square" alt="License" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Ready-blue?logo=typescript&style=flat-square" alt="TypeScript Ready" style="display: inline-block; margin: 0 4px;"></a>
</p>

The **Cultural Plugin** provides traditional, historical, and lunisolar calendar Terms for [Tempo](https://github.com/magmacomputing/magma/tree/main/packages/tempo) — combining Western & East Asian zodiacs with `Temporal`-native Japanese Imperial Eras, Islamic Hijri, and Hebrew calendars.

---

## Key Features

- **`ZodiacTerm`** (`#zdc`, `#zodiac`, `#sunSign`, `#starSign`) — Western Tropical Zodiac signs with symbols, emojis, traits, shorthand navigation, ordinals, and formatting.
- **`EasternTerm`** (`#sign`, `#shengxiao`, `#lunarSign`, `#eastern`) — East Asian Sexagenary Zodiac cycle with 5 elements, Yin/Yang polarity, and regional variants (`cn`, `jp`, `kr`, `vn`).
- **`NengoTerm`** (`#nengo`, `#era`, `#wareki`) — Japanese Imperial Eras (*Meiji*, *Taishō*, *Shōwa*, *Heisei*, *Reiwa*) powered by `Temporal`'s `'japanese'` calendar with kanji, ASCII codes (`R8`), `元年` formatting, and open-ended `OpenTermSpan` (`end: null`) for the active *Reiwa* era.
- **`HijriTerm`** (`#hijri`, `#islamic`, `#islamicMonth`) — Islamic Hijri months powered by `Temporal` (`'islamic-umalqura'`, `'islamic-civil'`, `'islamic-tbla'`) with Arabic script, sacred-month flags, and exact month spans.
- **`HebrewTerm`** (`#hebrew`, `#hebrewMonth`) — Hebrew lunisolar months powered by `Temporal`'s `'hebrew'` calendar with Hebrew script, automatic Metonic leap-year `Adar I` / `Adar II` resolution, and exact month spans.
- **`JieqiTerm`** (`#jieqi`, `#sekki`, `#solarTerm`) — East Asian 24 Solar Terms computed via a self-contained Meeus solar longitude solver with `cn` / `jp` / `kr` / `vn` variants.
- **`LiturgicalTerm`** (`#liturgy`, `#ecclesiastical`, `#liturgical`) — Western Christian Liturgical seasons via Gregorian Computus with liturgical colors and 3-year Sunday lectionary cycle (`A` / `B` / `C`).
- **`QuarterDaysTerm`** (`#qday`, `#crossQuarter`, `#quarterDay`) — Contiguous English, Scottish, and Celtic quarter/cross-quarter day periods.
- **`GenerationTerm`** (`#gen`, `#generation`) — Pew Research demographic cohorts (or custom ranges) with open-ended `OpenTermSpan` for the active cohort.
- **`createCalendarTerm`** (`@tempo-kit/plugin-cultural/calendar`) — Generic zero-table factory unlocking any `Temporal` calendar on demand without crowding `t.term.*`.
- **Opt-In Global Calendar Terms** (subpath imports, keeping `CulturalPlugin` lean):
  - **`PersianTerm`** (`@tempo-kit/plugin-cultural/persian`, `#persian`, `#jalali`, `#shamsi`) — Solar Hijri calendar with Persian script and seasonal alignment.
  - **`IndianTerm`** (`@tempo-kit/plugin-cultural/indian`, `#indian`, `#saka`) — Indian National (Saka) civil calendar with Devanagari script.
  - **`EthiopianTerm` & `CopticTerm`** (`.../ethiopian`, `.../coptic`) — 13-month calendars with Ge'ez / Coptic script and epagomenal month flags.
  - **`BuddhistTerm`** (`@tempo-kit/plugin-cultural/buddhist`, `#buddhist`, `#thai`) — Thai Solar Buddhist Era (`year + 543`) with Thai month names and abbreviations.
  - **`ChineseLunarTerm`** (`@tempo-kit/plugin-cultural/chinese-lunar`, `#nongli`, `#chineseMonth`, `#chineseLunar`) — Chinese (`'chinese'`) and Korean (`'dangi'`) lunisolar months with intercalary leap months (`M01L`–`M12L`) and 60-year Sexagenary `ganzhi` stems & branches.
- **Granular Tree-Shakeable Subpaths**: Import the full `CulturalPlugin` bundle or individual terms via `@tempo-kit/plugin-cultural/{zodiac,eastern,nengo,hijri,hebrew,jieqi,liturgical,quarter-days,generation,calendar,persian,indian,ethiopian,coptic,buddhist,chinese-lunar}`.

> [!NOTE]
> `EasternTerm` defaults to **Gregorian year boundaries** (`{yyyy}-01-01` → next year's `01-01`). For exact Chinese New Year transitions, register `createEasternTerm({ boundary: 'lunisolar' })`.

---

## Installation

```bash
npm install tempo-kit @tempo-kit/plugin-cultural
```

---

## Quickstart

<PluginRepl plugin="cultural" />

```typescript
import { Tempo } from 'tempo-kit';
import { CulturalPlugin } from '@tempo-kit/plugin-cultural';

Tempo.use(CulturalPlugin);

const t = new Tempo('2026-04-05T12:00:00Z');
console.log(t.term.zdc);                 // 'Aries'
console.log(t.term.zodiac.emoji);        // '♈'
console.log(t.term.sign);                // 'Horse'
console.log(t.term.shengxiao.element);   // 'Fire'
console.log(t.term.era.formatted);       // '令和8年'
console.log(t.term.hijri);               // 'Shawwal'
console.log(t.term.hebrew);              // 'Nisan'
```

### Granular Term Imports

```typescript
import { Tempo } from 'tempo-kit/lite';
import { TermModule } from 'tempo-kit/module/term';
import { NengoTerm } from '@tempo-kit/plugin-cultural/nengo';
import { HijriTerm, createHijriTerm } from '@tempo-kit/plugin-cultural/hijri';
import { HebrewTerm } from '@tempo-kit/plugin-cultural/hebrew';

Tempo.use([TermModule, NengoTerm, HijriTerm, HebrewTerm]);

// Or configure an alternate Islamic calendar variant:
// Tempo.use(createHijriTerm({ calendar: 'islamic-civil' }));
```

### Side-Effect Auto-Registration

```typescript
import '@tempo-kit/plugin-cultural/install';
```

### Open-Ended Spans (`OpenTermSpan`)

Active or unbounded eras (such as *Reiwa* in `NengoTerm`) use `null` for unbounded endpoints, mirroring `Tempo.Interval`:

- **Open end (`end: null`)**: `total`, `remaining`, and `progress` are `null`, while `start` and `elapsed` remain live.
- **Open start (`start: null`)**: `total`, `elapsed`, and `progress` are `null`, while `end` and `remaining` remain live.
- **Closed historical eras**: Return a full closed `TermSpan`.

---

## Topic Guides

Explore detailed guides on each calendar system and production integration patterns:

- **[Western & Eastern Zodiac Terms](./zodiac-and-eastern.md)**: `ZodiacTerm` signs & navigation, `EasternTerm` 60-year sexagenary cycle, regional variants (`cn`/`jp`/`kr`/`vn`), and Gregorian year boundaries.
- **[Temporal-Native Calendars (Nengō, Hijri & Hebrew)](./temporal-calendars.md)**: Japanese Imperial Eras (`NengoTerm` & `OpenTermSpan`), Islamic Hijri variants (`HijriTerm`), and Hebrew Metonic leap-year months (`HebrewTerm`).
- **[Astronomical, Liturgical & Traditional Cycles](./cycles-and-traditions.md)**: 24 Solar Terms (`JieqiTerm`), Western Liturgical seasons (`LiturgicalTerm`), English/Scottish/Celtic Quarter Days (`QuarterDaysTerm`), and demographic cohorts (`GenerationTerm`).
- **[Use Cases & Production Patterns](./use-cases-and-patterns.md)**: Regional zodiac localization, Wareki document stamping, Ramadan campaign tracking, Hebrew leap-year scheduling, and seasonal/liturgical cycle recipes.

---

## License

This is a **Community** plugin. It is completely free and open-source for personal and commercial use under the MIT license.
