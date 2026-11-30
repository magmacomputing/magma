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
