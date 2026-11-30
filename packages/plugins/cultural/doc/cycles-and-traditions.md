<div class="plugin-eyebrow">
  <a href="./index.html">← @tempo-kit/plugin-cultural</a>
</div>

<br>

# Astronomical, Liturgical & Traditional Cycles

Wave 2 of `@tempo-kit/plugin-cultural` adds four standalone, zero-dependency Terms for traditional solar, ecclesiastical, seasonal rent-day, and demographic cycles.

---

## East Asian 24 Solar Terms (`JieqiTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/jieqi`
- **Keys & Aliases**: `t.term.jieqi`, `t.term.sekki` (shorthand key) · `t.term.solarTerm` (full `JieqiScope`)
- **Static Discovery**: `JIEQI_KEYS` (frozen 24-entry array from `'Chunfen'` `0°` through `'Jingzhe'` `345°`)
- **Calculation**: Self-contained Meeus Ch. 25 apparent ecliptic solar longitude solver (`15°` steps, `~0.01°` / ~10-minute transit accuracy) with zero coupling to `@tempo-kit/plugin-celestial`.

```typescript
import { Tempo } from 'tempo-kit';
import { JieqiTerm } from '@tempo-kit/plugin-cultural/jieqi';

Tempo.use(JieqiTerm);

const t = new Tempo('2026-04-06T00:00:00Z');
console.log(t.term.jieqi);                        // 'Qingming'
console.log(t.term.solarTerm.longitude);          // 15
console.log(t.term.solarTerm.english);            // 'Clear and Bright'
console.log(t.term.solarTerm.variants.cn.name);   // '清明'
console.log(t.term.solarTerm.variants.jp.romanized); // 'Seimei'
console.log(t.term.solarTerm.variants.vn.name);   // 'Thanh minh'
```

---

## Western Christian Liturgical Year (`LiturgicalTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/liturgical`
- **Keys & Aliases**: `t.term.liturgy`, `t.term.ecclesiastical` (shorthand key) · `t.term.liturgical` (full `LiturgicalScope`)
- **Static Discovery**: `LITURGICAL_KEYS` (`Advent`, `Christmastide`, `Epiphany`, `Ordinary Time`, `Lent`, `Triduum`, `Eastertide`, `Pentecost`)
- **Calculation**: Anonymous Gregorian Computus for Easter Sunday, Advent Sunday (4th Sunday before Dec 25), traditional liturgical color (`'purple' | 'white' | 'green' | 'red'`), and 3-year Sunday lectionary cycle (`'A' | 'B' | 'C'`, rolling over on Advent Sunday).

```typescript
import { Tempo } from 'tempo-kit';
import { LiturgicalTerm } from '@tempo-kit/plugin-cultural/liturgical';

Tempo.use(LiturgicalTerm);

const easter = new Tempo('2026-04-05T12:00:00Z');
console.log(easter.term.liturgy);                     // 'Eastertide'
console.log(easter.term.liturgical.color);            // 'white'
console.log(easter.term.liturgical.liturgicalYear);   // 'A'
console.log(easter.format('{#liturgy} (Year {#liturgy.liturgicalYear})')); // 'Eastertide (Year A)'
```

---

## Traditional Quarter & Cross-Quarter Days (`QuarterDaysTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/quarter-days`
- **Keys & Aliases**: `t.term.qday`, `t.term.crossQuarter` (shorthand key) · `t.term.quarterDay` (full `QuarterDayScope`)
- **Traditions**:
  - `'english'` *(default)*: *Lady Day* (`Mar 25`), *Midsummer* (`Jun 24`), *Michaelmas* (`Sep 29`), *Christmas* (`Dec 25`)
  - `'scottish'`: *Candlemas* (`Feb 2`), *Whitsunday* (`May 15`), *Lammas* (`Aug 1`), *Martinmas* (`Nov 11`)
  - `'celtic'`: *Imbolc* (`Feb 1`), *Beltane* (`May 1`), *Lughnasadh* (`Aug 1`), *Samhain* (`Nov 1`)

Models **contiguous periods** between quarter days so `.span.remaining` and `.span.progress` report exact time until the next quarter/rent day.

```typescript
import { Tempo } from 'tempo-kit';
import { QuarterDaysTerm, createQuarterDaysTerm } from '@tempo-kit/plugin-cultural/quarter-days';

Tempo.use(QuarterDaysTerm);

const t = new Tempo('2026-07-01T12:00:00Z');
console.log(t.term.qday);                        // 'Midsummer'
console.log(t.term.quarterDay.dateLabel);        // 'Jun 24'

// Per-instance tradition override:
const celtic = new Tempo('2026-05-10T12:00:00Z', {
  pluginOptions: { quarterDays: { tradition: 'celtic' } },
});
console.log(celtic.term.qday);                   // 'Beltane'

// Or configure a custom default globally:
// Tempo.use(createQuarterDaysTerm({ tradition: 'scottish' }));
```

---

## Demographic Generations (`GenerationTerm`)

- **Subpath**: `@tempo-kit/plugin-cultural/generation`
- **Keys & Aliases**: `t.term.gen` (shorthand key) · `t.term.generation` (full `GenerationScope`)
- **Static Discovery**: `GENERATION_KEYS` (`Greatest`, `Silent`, `Baby Boomer`, `Gen X`, `Millennial`, `Gen Z`, `Gen Alpha`, `Gen Beta`)
- **Open-Ended Spans**: Historical cohorts return a closed `TermSpan`; the latest open-ended cohort (`Gen Beta`, `2025–null`) returns an `OpenTermSpan` with `end: null`, `total: null`, `remaining: null`, `progress: null`, and live `start` / `elapsed`.

```typescript
import { Tempo } from 'tempo-kit';
import { GenerationTerm, createGenerationTerm } from '@tempo-kit/plugin-cultural/generation';

Tempo.use(GenerationTerm);

console.log(new Tempo('1990-06-01T00:00:00Z').term.gen); // 'Millennial'
const beta = new Tempo('2026-06-01T00:00:00Z').term.generation;
console.log(beta.key, beta.endYear, beta.span.end);      // 'Gen Beta' null null
```
