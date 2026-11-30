<div class="plugin-eyebrow">
  <a href="./index.html">← @tempo-kit/plugin-cultural</a>
</div>

<br>

# Temporal-Native Calendars (Nengō, Hijri & Hebrew)

`@tempo-kit/plugin-cultural` wraps `Temporal`'s built-in non-ISO calendar engines (`'japanese'`, `'islamic-umalqura'`, `'islamic-civil'`, `'islamic-tbla'`, and `'hebrew'`) in ergonomic Tempo Terms with script names, metadata, format tokens, and exact calendar spans.

---

## Japanese Imperial Eras (`NengoTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/nengo`
- **Keys & Aliases**: `t.term.nengo`, `t.term.wareki` (shorthand key) · `t.term.era` (full `NengoScope`)
- **Calendar Engine**: `t.toDateTime().withCalendar('japanese')`
- **Static Discovery**: `NENGO_KEYS` (`['Meiji', 'Taisho', 'Showa', 'Heisei', 'Reiwa']`)

```typescript
import { Tempo } from 'tempo-kit';
import { NengoTerm } from '@tempo-kit/plugin-cultural/nengo';

Tempo.use(NengoTerm);

const t = new Tempo('2026-05-15T12:00:00', { timeZone: 'Asia/Tokyo' });
console.log(t.term.nengo);          // 'Reiwa'
console.log(t.term.era.kanji);      // '令和'
console.log(t.term.era.code);       // 'R'
console.log(t.term.era.eraYear);    // 8
console.log(t.term.era.formatted);  // '令和8年'
console.log(t.format('{#nengo.formatted} ({#nengo.code}{#nengo.eraYear})')); // '令和8年 (R8)'
```

Year 1 of any era formats automatically with `元年` (e.g. `2019-05-01` → `'令和元年'`).

### Open-Ended Spans (`OpenTermSpan`)

Mirroring `Tempo.Interval`'s `null`-endpoint convention, `NengoScope.span` uses `OpenTermSpan`:

- **Active era (*Reiwa*, `2019-05-01`–present)**: `end`, `total`, `remaining`, and `progress` are `null`; `start` and `elapsed` remain live.
- **Historical eras (*Meiji* `1873-01-01` through *Heisei* `2019-04-30`)**: Full closed `TermSpan` with live `total`, `elapsed`, `remaining`, and `progress`.
- **Pre-Meiji dates (before `1873-01-01` in CLDR/ICU)**: `key` resolves to `'Pre-Meiji'` with `start: null`, `total: null`, `elapsed: null`, `progress: null`, and live `end` (`1873-01-01`) + `remaining`.

---

## Islamic Hijri Calendar (`HijriTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/hijri`
- **Keys & Aliases**: `t.term.hijri`, `t.term.islamicMonth` (shorthand key) · `t.term.islamic` (full `HijriScope`)
- **Calendar Engine**: `'islamic-umalqura'` (default), `'islamic-civil'`, or `'islamic-tbla'`
- **Static Discovery**: `HIJRI_MONTH_KEYS` (`'Muharram'` → `'Dhu al-Hijjah'`)

```typescript
import { Tempo } from 'tempo-kit';
import { HijriTerm, createHijriTerm } from '@tempo-kit/plugin-cultural/hijri';

Tempo.use(HijriTerm);

const t = new Tempo('2026-03-01T12:00:00Z');
console.log(t.term.hijri);                  // 'Ramadan'
console.log(t.term.islamic.year);           // 1447
console.log(t.term.islamic.day);            // 12
console.log(t.term.islamic.arabic);         // 'رمضان'
console.log(t.term.islamic.isSacred);       // false
console.log(t.term.islamic.span.start.format('{yyyy}-{mm}-{dd}')); // '2026-02-18'
console.log(t.term.islamic.span.end.format('{yyyy}-{mm}-{dd}'));   // '2026-03-20'

// Per-instance calendar override:
const tbla = new Tempo('2026-03-01T12:00:00Z', {
  pluginOptions: { hijri: { calendar: 'islamic-tbla' } },
});
console.log(tbla.term.islamic.day);         // 13

// Or configure a custom default globally:
// Tempo.use(createHijriTerm({ calendar: 'islamic-civil' }));
```

`isSacred` is `true` during the four sacred Islamic months: *Muharram*, *Rajab*, *Dhu al-Qi'dah*, and *Dhu al-Hijjah*.

---

## Hebrew Lunisolar Calendar (`HebrewTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/hebrew`
- **Keys & Aliases**: `t.term.hebrew` (shorthand key) · `t.term.hebrewMonth` (full `HebrewScope`)
- **Calendar Engine**: `t.toDateTime().withCalendar('hebrew')`
- **Static Discovery**: `HEBREW_MONTH_KEYS` (`'Tishrei'` → `'Elul'`, including `'Adar'`, `'Adar I'`, `'Adar II'`)

In the 19-year Metonic cycle, leap years contain 13 months where `M05L` resolves to `'Adar I'` (`אדר א׳`) and `M06` resolves to `'Adar II'` (`אדר ב׳`). Common years resolve `M06` to `'Adar'` (`אדר`).

```typescript
import { Tempo } from 'tempo-kit';
import { HebrewTerm } from '@tempo-kit/plugin-cultural/hebrew';

Tempo.use(HebrewTerm);

// Leap year 5784: Adar I (M05L) & Adar II (M06)
const adar1 = new Tempo('2024-02-15T12:00:00Z');
console.log(adar1.term.hebrew, adar1.term.hebrewMonth.monthCode, adar1.term.hebrewMonth.hebrew);
// 'Adar I' 'M05L' 'אדר א׳'

// Common year 5785: regular Adar (M06)
const adar = new Tempo('2025-03-05T12:00:00Z');
console.log(adar.term.hebrew, adar.term.hebrewMonth.isLeapYear);
// 'Adar' false
```

---

## Opt-In Global Calendar Subpaths

To keep the default `CulturalPlugin` bundle and `t.term.*` namespace lean, the following `Temporal`-native calendar Terms are shipped as opt-in subpath exports (also re-exported from `@tempo-kit/plugin-cultural`):

| Term | Subpath | Keys / Scope | Highlights |
| :--- | :--- | :--- | :--- |
| **`PersianTerm`** (`JalaliTerm`, `ShamsiTerm`) | `@tempo-kit/plugin-cultural/persian` | `persian`, `jalali`, `shamsi` · `persianMonth` | Solar Hijri (Nowruz vernal equinox new year), Persian script (`فروردین`–`اسفند`), `season` (`Spring`–`Winter`). |
| **`IndianTerm`** (`SakaTerm`) | `@tempo-kit/plugin-cultural/indian` | `indian`, `saka` · `indianMonth` | Indian National (Saka) civil calendar, Devanagari script (`चैत्र`–`फाल्गुन`), Saka era year. |
| **`EthiopianTerm`** (`EthiopicTerm`) | `@tempo-kit/plugin-cultural/ethiopian` | `ethiopian`, `ethiopic` · `ethiopianMonth` | 13-month Ge'ez calendar (12 × 30 days + 5/6-day *Pagume*), Amharic script, `isEpagomenal`. |
| **`CopticTerm`** | `@tempo-kit/plugin-cultural/coptic` | `coptic` · `copticMonth` | 13-month Alexandrian calendar (12 × 30 days + *Pi Kogi Enavot*), Coptic script, `isEpagomenal`. |
| **`BuddhistTerm`** (`ThaiTerm`) | `@tempo-kit/plugin-cultural/buddhist` | `buddhist`, `thai` · `buddhistMonth` | Thai Solar Buddhist Era (`year + 543`), Thai month names (`เมษายน`) and abbreviations (`เม.ย.`). |
| **`ChineseLunarTerm`** (`NongliTerm`, `createChineseLunarTerm`) | `@tempo-kit/plugin-cultural/chinese-lunar` | `nongli`, `chineseMonth` · `chineseLunar` | `'chinese'` or Korean `'dangi'` lunisolar months, intercalary leap months (`M01L`–`M12L`, `isLeapMonth`), Chinese month labels (`正月`, `闰六月`), and 60-year `ganzhi` stems & branches (`Bing-Wu` / `丙午`). |

```typescript
import { Tempo } from 'tempo-kit';
import { PersianTerm } from '@tempo-kit/plugin-cultural/persian';
import { EthiopianTerm } from '@tempo-kit/plugin-cultural/ethiopian';
import { ChineseLunarTerm } from '@tempo-kit/plugin-cultural/chinese-lunar';

Tempo.use([PersianTerm, EthiopianTerm, ChineseLunarTerm]);

const t = new Tempo('2026-04-05T12:00:00Z');
console.log(t.term.persian, t.term.persianMonth.persian, t.term.persianMonth.year);
// 'Farvardin' 'فروردین' 1405

const pagume = new Tempo('2026-09-08T12:00:00Z');
console.log(pagume.term.ethiopian, pagume.term.ethiopianMonth.isEpagomenal);
// 'Pagume' true

const leap = new Tempo('2025-07-30T12:00:00Z');
console.log(leap.term.nongli, leap.term.chineseLunar.zh, leap.term.chineseLunar.ganzhiChar);
// 'Leap Month 6' '闰六月' '乙巳'
```

---

## Any Other `Temporal` Calendar (`createCalendarTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/calendar`
- **Supported Calendars**: Any `Temporal` calendar identifier (`'persian'`, `'indian'`, `'ethiopic'`, `'coptic'`, `'buddhist'`, `'chinese'`, `'dangi'`, `'roc'`, etc.)
- **Zero Hardcoded Tables**: Month names resolve dynamically via runtime `Intl` using the instance's locale (or the configured `locale` fallback), and `span` is lazily computed on first access.

```typescript
import { Tempo } from 'tempo-kit';
import { createCalendarTerm } from '@tempo-kit/plugin-cultural/calendar';

const PersianTerm = createCalendarTerm({
  calendar: 'persian',
  key: 'persian',
  scope: 'jalali',
  locale: 'en-US',
});

Tempo.use(PersianTerm);

const t = new Tempo('2026-04-05T12:00:00Z');
console.log((t.term as any).persian);     // 'Farvardin'
console.log((t.term as any).jalali.year); // 1405
```
