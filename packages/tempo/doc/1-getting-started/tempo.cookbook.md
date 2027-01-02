# Tempo Cookbook

A collection of recipes for solving common date and time challenges using Tempo.

## Table of Contents
1. [The Basics](#the-basics)
2. [Parsing Challenges](#parsing-challenges)
3. [Manipulation and Calculations](#manipulation-and-calculations)
4. [Timezones and Locales](#timezones-and-locales)
5. [Business Logic and Terms](#business-logic-and-terms)
6. [Formatting and Localization](#formatting-and-localization)
7. [Interoperability](#interoperability)

---

## The Basics

### How do I get the current date and time?
Use the static `Tempo.now()` factory method to capture the current system date and time:
```typescript
const now = Tempo.now();
console.log(now.toString()); // e.g. "2026-07-31T14:42:11+10:00[Australia/Sydney]"
```

### Get "Now" in UTC or a specific time zone
Pass an options object directly to `Tempo.now()`:
```typescript
const utcNow = Tempo.now({ timeZone: 'UTC' });
const tokyoNow = Tempo.now({ timeZone: 'Asia/Tokyo' });
```

### How do I format a date for my UI?
Use the placeholder syntax in the `.format()` method.
```typescript
const t = new Tempo('2024-12-25');
t.format('{dd} {mon} {yyyy}');  // "25 December 2024"
t.format('{h12}:{mi}');         // "12:00am"
```

### How do I check if a date is valid?
```typescript
const t = new Tempo('invalid-date');
if (t.isValid) {
  // ...
}
```

### Global Configuration
You can initialize global defaults that apply to all future `Tempo` instances.
```typescript
Tempo.init({
  timeZone: 'UTC',
  locale: 'en-GB',
  silent: true
});
```
👉 **Learn More:** [Configuration Guide](../2-core-concepts/tempo.config.md)

---

## Parsing Challenges

### Parsing "Ambiguous" Digits (US vs UK)
Tempo intelligently resolves ambiguous dates like `04012026` based on your timezone.
```typescript
const us = new Tempo('04012026', { timeZone: 'America/New_York' });
console.log(us.format('{mon} {dd}')); // "April 01"
```
👉 **Learn More:** [Ambiguity Resolution Guide](../2-core-concepts/tempo.parse.md)

### Handling Relative Strings
Tempo natively understands human-readable offsets.
```typescript
new Tempo('yesterday');
new Tempo('next Friday');
new Tempo('2 weeks ago');
new Tempo('tomorrow afternoon');
```

👉 **Learn More:** You can seamlessly localize relative phrases (e.g. `next` to `prochain`) by reading the [Internationalized Parsing Guide](../2-core-concepts/tempo.parse.md#internationalized-parsing-locales).

### Parsing Unix Timestamps
Tempo handles both milliseconds (Number) and nanoseconds (BigInt).
```typescript
new Tempo(1716163200000);         // Milliseconds
new Tempo(1716163200000000000n);  // Nanoseconds
```

---

## Manipulation and Calculations

### Add or Subtract Time
Tempo instances are immutable; `add()` returns a new instance.
```typescript
const deadline = new Tempo().add({ days: 7, hours: 2 });
const past = new Tempo().add({ months: -1 });

// You can also step by semantic Terms using the `#` prefix!
const t1 = new Tempo('2024-05-15'); // Middle of Q2
const t2 = t1.add({ '#quarter': 1 }); // Middle of Q3: "2024-08-14" (approx)
```

### Jumping to Boundaries (`start`, `mid`, `end`)
The `.set()` method allows you to jump to the boundaries of native units (like months or years) or semantic Terms (using the `#` prefix). You can specify whether to land on the inclusive start, inclusive end, or the exact center.
```typescript
// Native Units
const monthStart = new Tempo().set({ month: 'start' });

// Semantic Terms (Lands on 30-Sep 23:59:59.999... Inclusive End)
const qtrEnd = new Tempo('2024-07-15').set({ '#quarter': 'end' });

// Lands on the arithmetic nanosecond midpoint of the period
const qtrMid = new Tempo().set({ '#quarter': 'mid' });
```

### Slick Object Mutations
You can navigate relative to your current date by using Slick Shorthand operators directly inside `.set()`. Use the snippet shorthand keys (`yy`, `mm`, `ww`, `dd`, `wkd`, etc.) and provide a string payload containing a directional modifier:

```typescript
const t = new Tempo('2024-05-20'); // Monday
t.set({ mm: '>2' });               // July 20th
t.set({ wkd: '>Fri' });            // May 24th
```

👉 **Learn More:** See the [Mutation & Math Guide](../2-core-concepts/tempo.mutate.md) for `.add()`, `.set()`, boundary keywords, and [Slick Object Mutations](../2-core-concepts/tempo.mutate.md#slick-object-mutations).

### How long until a deadline? (`until`)
```typescript
const t = new Tempo();
const daysLeft = t.until('2025-01-01', 'days');
console.log(`${daysLeft} days remaining`);
```

### Relative Time (`since`)
Generate human-readable relative time strings instantly.
```typescript
const t = new Tempo('yesterday');
console.log(t.since()); // "1d ago"
```

👉 **Learn More:** See the [Duration Logic Guide](../2-core-concepts/tempo.duration.md) for `until()`, `since()`, rounding options, and human-readable formatting.

### Comparing & Checking Equality (`compare`, `equals`)
Compare instants across timezones or test unit-level equality:
```typescript
const nyc    = new Tempo('2026-05-10T18:00:00', { timeZone: 'America/New_York' }); // 22:00 UTC
const london = new Tempo('2026-05-10T23:00:00', { timeZone: 'Europe/London' });    // 22:00 UTC
const tokyo  = new Tempo('2026-05-11T09:00:00', { timeZone: 'Asia/Tokyo' });       // 00:00 UTC

Tempo.compare(nyc, london);       // 0  (same instant)
Tempo.compare(nyc, tokyo, 'day'); // 0  (both May 10 in America/New_York)
Tempo.equals(nyc, london);        // true
nyc.equals(tokyo, 'day');         // true
```

### Sorting an array of Tempos
`Tempo.compare` compares exact instants across mixed timezones and calendars automatically:
```typescript
const dates = [
  new Tempo('2026-05-11T09:00:00', { timeZone: 'Asia/Tokyo' }),
  new Tempo('2026-05-10T18:00:00', { timeZone: 'America/New_York' }),
  new Tempo('2026-05-10T23:00:00', { timeZone: 'Europe/London' }),
];

dates.sort(Tempo.compare);
```
For unit-granularity sorting (e.g. `{ unit: 'day', timeZone: 'UTC', calendar: 'iso8601' }`), pass an explicit reference frame or `anchor` so comparisons stay deterministic.

👉 **Learn More:** See [Comparisons & Predicates](../2-core-concepts/tempo.compare.md#tempo-compare) for supported units, `CompareOptions`, and timezone projection rules.

---

## Timezones and Locales

### Convert Time to Another Zone
```typescript
const nyc = new Tempo('2024-05-20 10:00', { timeZone: 'America/New_York' });
const london = nyc.set({ timeZone: 'Europe/London' });

console.log(nyc.format('{hh}:{mi}'));    // "10:00"
console.log(london.format('{hh}:{mi}')); // "15:00"
```

### Dynamic / Multi-Tenant Context (Functional Options)
Context options (`timeZone`, `locale`, `calendar`, `sphere`) accept supplier functions (`() => string`). Tempo resolves suppliers at instantiation time to construct an immutable, frozen instance:

```typescript
import { AsyncLocalStorage } from 'node:async_hooks';

const requestContext = new AsyncLocalStorage<{ timeZone: string; locale: string }>();

// Configure dynamic suppliers that evaluate against current request context
const t = new Tempo('now', {
  timeZone: () => requestContext.getStore()?.timeZone || 'UTC',
  locale: () => requestContext.getStore()?.locale || 'en-US'
});
```

👉 **Learn More:** See the [Configuration Guide](../2-core-concepts/tempo.config.md#_4-1-dynamic-functional-context-evaluation) for details on functional options and immutability guarantees.

---

## Business Logic and Terms

### Is it the weekend?
`t.is.weekend()` and `t.is.weekday()` are automatically locale-aware (e.g. Friday–Saturday in `ar-SA`):
```typescript
const us = new Tempo('2026-12-04', { locale: 'en-US' }); // Friday
us.is.weekend(); // false
us.is.weekday(); // true

const sa = new Tempo('2026-12-04', { locale: 'ar-SA' }); // Friday
sa.is.weekend(); // true
sa.is.weekday(); // false
```

👉 **Learn More:** See the [Comparisons & Predicates Guide](../2-core-concepts/tempo.compare.md#calendar-state-checks) for all built-in `t.is.*` predicates and raw ISO weekday access.

### What Calendar Quarter are we in?
Using the `qtr` Term plugin (`term.qtr` is a convenient alias for the full `term.quarter` property).
```typescript
const t = new Tempo();
console.log(`Current Quarter: ${t.term.qtr}`); // "Q1", "Q2", etc.
```

### Hemispheric Seasons
Tempo Terms are hemisphere-aware.
```typescript
const sydney = new Tempo('2024-07-01', { sphere: 'south' });
console.log(sydney.term.szn); // "Winter"

const london = new Tempo('2024-07-01', { sphere: 'north' });
console.log(london.term.szn); // "Summer"

// or even via the timeZone setting
console.log(new Tempo({ timeZone: 'America/New_York' }).term.szn); // "Summer"
console.log(new Tempo({ timeZone: 'Australia/Sydney' }).term.szn); // "Winter"
```

👉 **Learn More:** See the [Terms Guide](../3-extending-tempo/tempo.term.md) for built-in Terms, hemisphere rules, and creating custom business cycles.

---

## Formatting and Localization

### Semantic Formatting
Use specific Term tokens like `{#quarter}` or `{#season}` to automatically embed a Term's label (or key) into a format string.
```typescript
const t = new Tempo();
console.log(t.format('We are currently in the {#quarter}')); // "We are currently in the First Quarter"
```

### Format Modifiers & Localization
Format strings support chained colon-modifiers (e.g., `:upper`, `:locale`, `:ord`) to dynamically change the presentation casing or delegate to the native `Intl` API. You can stack them to get the exact presentation required!

Without a localization or width modifier (`:locale`, `:long`, `:short`, `:narrow`), tokens use Tempo's built-in English names for speed—even when a non-English `locale` is set on the instance.

```typescript
const t = new Tempo('2024-05-15 15:30', { locale: 'fr-FR' });

t.format('{mon:upper}');             // "MAY" (English Default -> UpperCase)
t.format('{mon:long}');              // "mai" (Native French Intl output via styling bridge)
t.format('{mon:long:upper} {dd}');   // "MAI 15" (Native French Intl output)
```

👉 **Learn More:**
- [Smart Formatting Guide](../2-core-concepts/tempo.format.md) — modifiers, reusable `registry.formats` presets, and custom format tokens
- [Internationalization & Locale](../4-advanced-reference/tempo.intl.md) — locale resolution and `Intl` bridging
- [Smart Parsing Guide](../2-core-concepts/tempo.parse.md) — parsing rules and localized layouts

---

### Ticker Plugin
The Ticker engine is a community plugin for precisely driving business logic (like recurring billing or reporting cycles) on specific date boundaries.

```typescript
// Drive internal reporting precisely when a new quarter begins
await using quarterly = Tempo.ticker({ '#quarter': 1 });

for await (const t of quarterly) {
  generateReport(t.term.qtr);
}
```

👉 **Learn More:** See the [Ticker Plugin Documentation](../9-plugins/ticker.index.md) for detailed configuration, term-driven intervals, and `await using` syntax requirements.

---

### Format & Parse Dialects Plugin (Moment, Luxon, SQL, POSIX, PHP)
If you are migrating layouts from Moment.js, Luxon, date-fns, POSIX `strftime`, PHP, or SQL, use the [`@tempo-kit/plugin-dialects`](../9-plugins/dialects.index.md) community plugin.

```typescript
import '@tempo-kit/plugin-dialects/install';

const t = new Tempo('2026-10-24T15:30:00');
t.toFormat('yyyy-MM-dd HH:mm:ss');       // "2026-10-24 15:30:00" (Luxon)
t.dialects.sql('YYYY-MM-DD HH24:MI:SS'); // Oracle / PostgreSQL TO_CHAR
```

👉 **Learn More:** See the [Dialects Plugin Documentation](../9-plugins/dialects.index.md) for full token specifications, parsing shims, and cross-ecosystem translation.

---

## Interoperability

### Converting to / from Native `Date`
```typescript
const date = new Tempo().toDate();
const tempo = new Tempo(new Date());
```

### Converting to `Temporal` Objects
```typescript
const zdt = new Tempo().toDateTime();    // Temporal.ZonedDateTime
const instant = new Tempo().toInstant(); // Temporal.Instant
const pdt = new Tempo().toPlainDate();   // Temporal.PlainDate
```

---

## Everyday Recipes (`v5.4.0`)

### Clamping Dates to a Window or Fiscal Quarter
```typescript
// Keep user input inside a [min, max] range (reversed bounds auto-swap; null = open-ended)
const start = new Tempo('2026-01-01T00:00:00Z');
const end   = new Tempo('2026-12-31T23:59:59Z');
const safe  = userDate.clamp(start, end);

// Pick earliest / latest across mixed inputs
const first = Tempo.min(a, b, '2026-03-01T00:00:00Z');
const last  = Tempo.max(a, b, '2026-09-01T00:00:00Z');

// Clamp directly against a Term's lazy .interval getter (inclusive [start, end]: dates after Q2 clamp to span.end, 2026-07-01T00:00:00Z)
const inQuarter = new Tempo('2026-06-15').term.quarter.span.interval.clamp(userDate);
```

### Calendar-Day Relative Phrasing (`"yesterday"` / `"tomorrow"`)
```typescript
const today = new Tempo('2026-06-15T01:00:00Z');
today.since('2026-06-14T23:00:00Z', { calendarUnit: 'day' });   // → 'yesterday'
today.since('2026-06-16T02:00:00Z', { calendarUnit: 'day' });   // → 'tomorrow'
new Tempo('2026-02-01T00:00:00Z').since('2026-01-31T23:00:00Z', { calendarUnit: 'month' }); // → 'last month'
```

### Wire Formats (SQL, HTTP, RFC 2822)
Tempo parses HTTP `GMT` and RFC 2822 colon-free offsets (`+1000`, `-0500`) out of the box:
```typescript
const fromHttp = new Tempo('Wed, 21 Oct 2015 07:28:00 GMT');
const fromRfc  = new Tempo('Wed, 21 Oct 2015 17:28:00 +1000');

// Output:
const sql  = fromHttp.format('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}'); // → '2015-10-21 07:28:00'
const http = new Date(fromHttp.epoch.ms).toUTCString();           // → 'Wed, 21 Oct 2015 07:28:00 GMT'
```

### Inspecting Parse Errors Safely
```typescript
const parsed = new Tempo(rawInput, { catch: true });
if (!parsed.isValid) {
  console.warn(parsed.error?.reason, parsed.error?.explanation, parsed.error?.input);
}
```

### Cross-Timezone Meeting Planner & World Clock
Project a meeting across timezones and generate lazy hourly slots without creating upfront arrays:

```typescript
import { Tempo, Interval } from 'tempo-kit';

const sydney = new Tempo('2027-01-15T09:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
const london = sydney.set({ timeZone: 'Europe/London' });
const ny     = sydney.set({ timeZone: 'America/New_York' });

sydney.format('{www} {dd} {mmm} {hh}:{mi} ({tz})'); // → 'Fri 15 Jan 09:00 (Australia/Sydney)'
london.format('{www} {dd} {mmm} {hh}:{mi} ({tz})'); // → 'Thu 14 Jan 22:00 (Europe/London)'
ny.format('{www} {dd} {mmm} {hh}:{mi} ({tz})');     // → 'Thu 14 Jan 17:00 (America/New_York)'

// Generate lazy hourly slots inside a half-open [start, end) window
const end = new Tempo('2027-01-15T12:00:00', { timeZone: 'Australia/Sydney' });
for (const slot of Interval.from(sydney, end)
      .each({ hours: 1 })) { console.log(slot.format('{hh}:{mi}')); }
// → '09:00', '10:00', '11:00'
```

