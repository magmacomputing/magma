# Native `Temporal` vs. `Tempo`: Filling the Everyday Application Layer

ECMAScript `Temporal` is the biggest upgrade JavaScript date-time handling has ever received. It permanently fixes `Date`'s worst traps: zero-indexed months, accidental in-place mutation, ambiguous string parsing, and DST-blind math.

Because `Temporal` is intentionally a low-level specification, however, it leaves everyday application ergonomics to userland. As soon as you build real features—parsing regional or natural-language user input, formatting exact strings, checking business/calendar predicates, or stepping through billing intervals without month-end drift—you end up writing the same glue code over and over.

Rather than adding yet another wrapper around legacy `Date`, [**`tempo-kit`**](https://tempo-kit.web.app/) gives `Temporal` a cohesive, batteries-included application layer:
- **Immutable & `Temporal`-native**: Every `Tempo` instance is `Object.freeze()`d and backed by `Temporal.ZonedDateTime`.
- **Lazy $O(1)$ proxy**: Expensive `Intl`, locale, and domain-term lookups are deferred until accessed and memoized per instance.
- **Scales up or down**: Use the full batteries-included toolkit, opt-in modules via `tempo-kit/core`, or [**`tempo-fns`**](https://tempo-kit.web.app/functions/) for pure, tree-shakeable functions directly on `Temporal.*` objects.

Here is what five common tasks look like in native `Temporal` versus `Tempo`.

---

## 1. Parsing Non-ISO Input & Natural Language

By design, `Temporal.ZonedDateTime.from()` only accepts strict ISO 8601 / RFC 9557 strings. Regional formats like `'14/08/2026 09:30'` or relative phrases like `'next Friday at 5pm'` require manual regex parsing and field extraction before `Temporal` can construct an instance.

**Native `Temporal`:**
```typescript
// Strict ISO works, but regional input must be parsed manually:
const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec('14/08/2026 09:30');
if (!m) throw new Error('Invalid date');

const [, day, month, year, hour, minute] = m.map(Number);
const timeZone = Temporal.Now.timeZoneId();
const zdt = Temporal.ZonedDateTime.from({ year, month, day, hour, minute, timeZone });
```

**With `Tempo`:**
```typescript
import { Tempo } from 'tempo-kit';

// Defaults to the environment's timezone and locale
const dt = new Tempo('14/08/2026 09:30');
const meeting = new Tempo('next Friday at 5pm');
```

Custom layouts (`Tempo.init({ registry: { layouts: { ... } } })`) and dialect adapters (`@tempo-kit/plugin-dialects` for Moment / Luxon / POSIX masks) follow the same pattern without replacing `Temporal` underneath.

---

## 2. Custom Format Strings

`Temporal` delegates localized formatting to `Intl.DateTimeFormat`. For locale-aware UI text (`toLocaleString`), `Intl` is great—but when you need an exact deterministic layout like `YYYY-MM-DD HH:mm` or `Fri, 14 Aug 2026 09:30`, native `Temporal` requires assembling `.formatToParts()`.

**Native `Temporal` + `Intl`:**
```typescript
const { year, month, day, hour, minute } = Object.fromEntries(
  new Intl.DateTimeFormat('en-AU', {
    timeZone: zdt.timeZoneId,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .formatToParts(zdt.epochMilliseconds)
    .map(p => [p.type, p.value]),
);

const formatted = `${year}-${month}-${day} ${hour}:${minute}`;
// → '2026-08-14 09:30'
```

**With `Tempo`:**
```typescript
dt.format('{yyyy}-{mm}-{dd} {hh}:{mi}');
// → '2026-08-14 09:30'

dt.format('{www}, {dd} {mmm} {yyyy} {hh}:{mi}');
// → 'Fri, 14 Aug 2026 09:30'
```

Multi-letter bracketed tokens avoid single-letter collisions (`M` vs `m`, `D` vs `d`), and live getters use matching short names (`.yy`, `.mm`, `.dd`, `.hh`, `.mi`, `.ss`, `.iso`, `.zdt`).

---

## 3. Monthly Iteration Without Month-End Drift

Temporal v1 does not include a built-in `Interval` type (that is tracked for `proposal-temporal-v2`). Writing a billing loop naively as `cursor = cursor.add({ months: 1 })` drifts from `Jan 31` → `Feb 28` → `Mar 28`, so native `Temporal` requires stepping cumulatively from the anchor.

**Native `Temporal`:**
```typescript
const start = Temporal.PlainDate.from('2026-01-31');
const end = Temporal.PlainDate.from('2026-04-30');
const ticks: string[] = [];

for (let i = 0; ; i++) {
  const next = start.add({ months: i });
  if (Temporal.PlainDate.compare(next, end) >= 0) break;
  ticks.push(next.toString());
}
// → ['2026-01-31', '2026-02-28', '2026-03-31']
```

**With `Tempo`:**
```typescript
import { Tempo, Interval } from 'tempo-kit';

const billing = new Interval(
  new Tempo('2026-01-31T00:00:00Z'),
  new Tempo('2026-04-30T00:00:00Z'),
);

const ticks = [...billing.each({ months: 1 })].map(d => d.format('{yyyy}-{mm}-{dd}'));
// → ['2026-01-31', '2026-02-28', '2026-03-31']
```

`Interval` also supports `.splitBy(step)` for sub-interval chunks and lazy open-ended (`end: null`) streams.

---

## 4. Readable Predicates (`t.is.*`)

Checks like *"is this a weekend in the user's locale?"*, *"is DST active?"*, or *"does this fall in a half-open `[)` window?"* are common in business logic.

```typescript
dt.is.weekend(); // → false (uses [6, 7] for en-AU, [5, 6] for ar-SA)
dt.is.dst();     // → false (August is winter in Sydney)
dt.is.between('2026-08-01', '2026-09-01'); // → true (half-open [) by default)
```

`t.is` is lazy-memoized (zero allocation unless accessed), and custom predicates can be registered via `config.registry.predicates` inside an isolated `Tempo.extend()` sandbox.

---

## 5. Boundary Mutations & Duration Scaling

Native `Temporal` already has clean object arithmetic (`zdt.add({ days: 3 })`, `zdt.with({ hour: 9 })`), but it stops at `startOfDay()`—jumping to the end of a quarter or scaling a duration requires manual math. `Tempo` adds boundary shifters, string shifts, and `.scale()` / `.divide()` on durations:

```typescript
const qtrEnd = dt.set('#qtr.end');
qtrEnd.format('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}'); // → '2026-09-30 23:59:59'

dt.add('2 weeks').format('{yyyy}-{mm}-{dd}');     // → '2026-08-28'

const dur = dt.until('2026-08-21T15:30:00');      // 7 days
dur.scale(2).days;                                // → 14
```

---

## Extensible When You Need More

When your app grows beyond everyday dates into business days/holidays, cron scheduling, fiscal quarters, or astronomical and cultural calendars, opt-in modules and plugins attach directly via `Tempo.use()` without adding weight to the core bundle:

```typescript
import { Tempo } from 'tempo-kit';
import { FiscalTerm } from 'tempo-kit/terms';

Tempo.use(FiscalTerm);

const fy = new Tempo('2026-08-14', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
fy.term.fiscal.key;                      // → 'FQ1'
fy.format('{#fiscal} FY{#fiscal.year}'); // → 'First Fiscal Quarter FY2027'
```

## Honest Trade-Offs

- **Bundle footprint**: `tempo-kit` is *not* a 2 KB minimal `Date` wrapper. Its all-in-one CDN bundle (`tempo.bundle.esm.min.js`) weighs **~310 KB minified (~100 KB gzipped)**—comparable to shipping `moment-with-locales` + `moment-timezone`—because it includes the parser, natural-language lexer, `Interval`, formatting, `CivicTerms`, and utilities. When browser bundle size is tight, use `tempo-kit/core` with opt-in modules or tree-shakeable **`tempo-fns`** (~41.5 KB gzipped for the entire un-tree-shaken global bundle, and much smaller per function).
- **Token grammar**: Bracketed tokens like `{yyyy}-{mm}-{dd}` take a few minutes to pick up if you're used to `YYYY-MM-DD`, though `@tempo-kit/plugin-dialects` is available if you want drop-in Moment/LDML/POSIX masks.

> **Runtime Note:** Modern engines (Node 26+, Deno 2.7+, Chrome 144+, Firefox 139+) ship `Temporal` natively; environments without native `Temporal` still need `@js-temporal/polyfill` whether you use `Tempo` or native `Temporal` directly.

---

### Try It Yourself

- **No-install browser REPL:** [tempo-kit.web.app/repl/](https://tempo-kit.web.app/repl/)
- **Documentation & Cookbooks:** [tempo-kit.web.app](https://tempo-kit.web.app/)
- **Standalone Functions (`tempo-fns`):** [tempo-kit.web.app/functions/](https://tempo-kit.web.app/functions/)
- **GitHub:** [github.com/magmacomputing/magma](https://github.com/magmacomputing/magma)
