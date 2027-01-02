---
outline: deep
---

# Duration Logic

Tempo provides a powerful `DurationModule` for calculating, balancing, and formatting the elapsed time between two dates.

Because Tempo wraps the modern `Temporal` API, durations are highly accurate, seamlessly handling leap years, daylight saving time boundaries, and variable month lengths.

## Calculating Durations

Tempo offers two primary methods for calculating time differences: `.until()` and `.since()`. While they may appear to be directional inverses of each other, they serve distinct architectural purposes and produce **different output types**:

- **`.until()`** is built for **numeric and mathematical calculations**, returning primitive `Number` metrics (e.g. `420` minutes) or a `Duration` object.
- **`.since()`** is built for **human-readable relative time formatting**, returning localized `String` outputs (e.g. `"36y ago"` or `"yesterday"` via `Intl.RelativeTimeFormat`).

::: tip Coming from Moment.js or Day.js?
If you are looking for `.diff()`, you won't find it in Tempo—and for good reason!

In legacy libraries, `a.diff(b)` performed `a - b`, frequently causing off-by-sign confusion (e.g., `today.diff(christmas)` returning a negative number). 

When architecting the modern ECMAScript **`Temporal` API**, the TC39 committee deliberately rejected `.diff()` in favor of directional, self-explanatory methods. Tempo follows this modern standard:
- **Use `.until()`** for forward-looking math and durations (*"How long until Christmas?"* → `today.until(christmas, 'days')` is intuitively positive).
- **Use `.since()`** for elapsed time and human-readable relative strings (*"How long since my birthday?"* → `today.since(birthday, 'years')` → `"36y ago"`).
:::

### `.until()`
Calculates the time remaining from the Tempo instance *until* a future date. The target can be a **`Tempo` instance**, a **`Temporal` object**, a **JS `Date`**, an **ISO string**, or a **natural-language string expression**.

```javascript
import { Tempo } from 'tempo-kit';

const now = new Tempo('2026-05-10T08:00:00');
const targetDate = new Tempo('2026-12-25'); // Tempo instance

// 1. Target as a Tempo / Temporal instance (returns a Duration EDO)
const duration = now.until(targetDate);

// 2. Target as a Tempo instance with a specific unit (returns a primitive Number)
now.until(targetDate, 'days');               // → 229    (using Tempo instance)
now.until(targetDate, 'weeks');              // → ~32.71 (using Tempo instance)

// 3. Target as a natural-language string expression or ISO string
now.until('2026-12-25', 'days');             // → 229    (ISO date string)
now.until('christmas', 'days');              // → 229    (natural-language string expression)
now.until('afternoon', 'minutes');           // → 420    (natural-language string expression)

// 4. Target as a chained Tempo mutation
now.until(now.add({ days: 2 }), 'hours');    // → 48     (or 47/49 if crossing a DST transition)
```

::: tip Date-only targets inherit the current time
When a target resolves to a **date without a time component** (e.g. `'christmas'`, `'tomorrow'`, `'next friday'`), Tempo copies the current time-of-day from the anchor into the target. This means:

- `now.until('christmas', 'days')`	→ **whole number** — the time components cancel out exactly.
- `now.until('christmas', 'hours')`	→ **whole number** — same reason.
- `now.until('christmas', 'weeks')`	→ **fractional** — 229 days does not divide evenly into weeks.

This matches natural-language intuition: *"How many days until Christmas?"* expects `229`, not `229.43`. Targets with an **explicit time** (e.g. `'afternoon'`, `'9am'`) produce fractional values if the target time differs from the anchor's current time-of-day.
:::

### `.since()`
Calculates the time elapsed *since* a past date. By default, it returns a human-readable localized string (powered by `Intl.RelativeTimeFormat`).

```javascript
const anchor = new Tempo('2026-05-10', { locale: 'en-US' });
const birthday = new Tempo('1990-05-10');

// 1. Returns localized relative string based on the given unit
// Note: Tempo uses a compact ('narrow') Intl style by default
anchor.since(birthday, 'years');  // → "36y ago" (deterministic)
anchor.since(birthday, 'days');   // → "13,149d ago" (deterministic)

// 2. Pass a custom formatter for natural language output (e.g. "yesterday")
const yesterday = anchor.add({ days: -1 });
const autoFormat = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });
anchor.since(yesterday, { unit: 'days', intl: { relativeTimeFormat: autoFormat.format.bind(autoFormat) } }); // → "yesterday"

// 3. Returns an ISO 8601 Duration String if no unit is provided
anchor.since(birthday);     // → "-P36Y..."
```

## The Duration Object (EDO)

When you call `until()` (or `Tempo.duration()`), Tempo returns an Extended Data Object (EDO) representing the exact duration.

```javascript
const dur = Tempo.duration('P1Y2M15D');
console.log(dur.years);   // 1
console.log(dur.months);  // 2
console.log(dur.days);    // 15
```

## Intelligent Balancing

::: warning Return Types
If you call `.until()` **without** a unit, it returns a `Tempo.Duration` object, onto which you can chain `.balance()` and `.format()` (see below). 
If you provide a unit (like `'days'`), it returns a primitive JavaScript `Number`. Calling `.balance()` on a Number will throw an error.
:::

Sometimes you have a raw number of days (e.g. `365 days`) and you want to mathematically "balance" it into larger units (like `1 year`). Tempo provides the `.balance()` method directly on the Duration object.

::: tip When to use .balance()
Because Tempo injects `{ largestUnit: 'years' }` by default, `.until()` is usually perfectly balanced out of the box. However, you will still need to chain `.balance()` in three specific scenarios:
1. **Raw Durations:** When you manually construct an unbalanced duration (e.g., `Tempo.duration({ days: 365 })`).
2. **Cross-Timezone Math:** If you run `.until()` between two *different* timezones, Tempo restricts the result to `hours` to prevent calendar ambiguity. Chaining `.balance()` forces the rollup into Years/Months.
3. **Nominal Math:** When you want to force commercial math (`{ nominal: true }`) instead of strict calendar math.
:::

### Strict Calendar Math
By default, `.balance()` uses a `relativeTo` anchor to perform perfect calendar math.

```javascript
// A manually created duration is unbalanced by default: { days: 365 }
const rawDuration = Tempo.duration({ days: 365 });

// Balance it using an anchor: safely converts it to { years: 1 } (or 11mo 30d if a leap year!)
const balanced = rawDuration.balance({ relativeTo: '2026-01-01' });
```

### Nominal (Commercial) Math
If you are building SaaS pricing tables or catalog displays, strict calendar math can be frustrating (you don't want a 365-day license to display as "11 months and 30 days" during a leap year). 

You can pass `{ nominal: true }` to mathematically force `365 days = 1 year`, `30 days = 1 month`, and `7 days = 1 week` regardless of the calendar.

```javascript
const commercialDur = Tempo.duration({ days: 365 }).balance({ nominal: true });
console.log(commercialDur.years); // 1
console.log(commercialDur.days);  // 0
```

### Balancing Downwards (Un-balancing)
You can also force a duration to roll *downwards* into smaller units by specifying a `largestUnit`. This is incredibly useful for UI countdown timers (e.g., displaying "48 Hours" instead of "2 Days") or per-diem billing calculations where you need to know exactly how many days are in a specific year.

```javascript
const yearlyLicense = Tempo.duration({ years: 1 });

// Un-balance the year down into exact days (365 or 366 depending on the anchor)
const exactDays = yearlyLicense.balance({ 
  largestUnit: 'days', 
  relativeTo: '2024-01-01' 
});

console.log(exactDays.days); // 366 (2024 is a leap year!)
```

## Formatting Absolute Durations

Once you have a balanced duration, you can instantly render it as a highly localized, plural-aware string using the `.format()` method.

`.format()` natively uses `Intl.DurationFormat` (or a robust multi-unit polyfill) to render all non-zero units perfectly into the user's language.

```javascript
// Perfect for detailed countdowns or SaaS dashboards!
const formatted = Tempo.duration({ days: 395, hours: 4 })
  // 'nominal: true' uses 365d/yr and 30d/mo math, so no relativeTo anchor is needed
  .balance({ nominal: true })
  .format();

console.log(formatted); // "1 year, 1 month, and 4 hours" (or localized equivalent)
```

### Global Configuration
You can also define default formatting options globally by adding `durationFormat` into your `Tempo.init` configuration.

```javascript
Tempo.init({
  intl: {
    durationFormat: { style: 'short' } // e.g. "1 yr, 1 mth, 4 hr" instead of long-form
  }
});

// Now, all format calls will automatically use 'short' display
const shortDur = Tempo.duration('P1Y1M').format(); // "1 yr, 1 mth"
```

---

## Scaling Durations (`.scale`, `.multiply`, `.divide`) {#scaling-durations}

Every `Tempo.Duration` object exposes `.scale(factor, opts?)`, `.multiply(factor, opts?)`, and `.divide(divisor, opts?)` for multiplying or dividing durations while preserving calendar semantics and balancing clock units:

```typescript
const sprint = Tempo.duration({ hours: 1, minutes: 30 });

sprint.scale(2).iso;      // → 'PT3H'
sprint.multiply(1.5).iso; // → 'PT2H15M'
sprint.divide(3).iso;     // → 'PT30M'
sprint.scale(-1).iso;     // → '-PT1H30M'
sprint.scale(0).iso;      // → 'PT0S'
```

### Calendar Unit Rules
- **Clock units (`hours`..`nanoseconds`)** scale exactly and balance upward to `hours` (e.g. `45m × 2 → 1h 30m`).
- **Integer calendar scaling** preserves exact units (`{ months: 1 } × 3 → P3M`, `{ months: 3 } ÷ 3 → P1M`).
- **Fractional cascades**: Fractional `years` cascade to `months` (`× 12`), fractional `weeks` to `days` (`× 7`), and fractional `days` to `hours` (`× 24`).
- **Fractional `months`**: Because months vary between 28–31 days, scaling `months` to a fractional value requires a `relativeTo` anchor (automatically inherited when the duration came from `t1.until(t2)`), or throws a `RangeError`:

```typescript
const t1 = new Tempo('2026-01-01T00:00:00Z');
const t2 = new Tempo('2026-02-01T00:00:00Z');
const oneMonth = t1.until(t2).balance({ largestUnit: 'month' });

// Inherits `relativeTo` from `t1.until(t2)` automatically:
oneMonth.scale(1.5).iso; // → 'P1M15DT12H' (31-day January × 1.5 = 46.5 days)
```

> [!TIP]
> Using native `Temporal.Duration` directly without `Tempo`? The exact same engine is exported standalone from `tempo-fns` as `scaleDuration`, `multiplyDuration`, and `divideDuration`.

---

## Formatting Relative Durations (`.relative()`)

Every `Tempo.Duration` exposes `.relative(opts?)`, powered by native `Intl.RelativeTimeFormat`. It formats the duration's largest non-zero unit using standard `Intl.RelativeTimeFormat` sign conventions (negative = past, positive = future), and handles zero sub-second durations cleanly:

```typescript
const now = new Tempo('2026-06-15T12:00:00Z', { locale: 'en-US' });

now.until('2026-06-17T12:00:00Z').relative(); // → 'in 2d'
now.until('2026-06-13T12:00:00Z').relative({ style: 'long' }); // → '2 days ago'
Tempo.duration('-PT3H').relative({ style: 'long', locale: 'en-US' }); // → '3 hours ago'
Tempo.duration('PT0S').relative({ style: 'long', numeric: 'auto', locale: 'en-US' }); // → 'now'

// Chains cleanly after .balance() / .scale()
Tempo.duration({ hours: 48 }).balance({ relativeTo: '2026-06-15' }).relative({ style: 'short' }); // → 'in 2 days'
```

---

## Relative Time & Calendar-Day Phrasing (`t.since()`)

::: warning Deprecation Notice (`v6.0.0`)
In **`v6.0.0`**, `t.since()` will align with native `Temporal` — returning a **`Tempo.Duration`** (no unit) or **`number`** (with a unit), mirroring `t.until()`. Use `dur.relative()` for elapsed relative prose, and `{relDay}` / `{relTime}` (with `{ anchor }`) or `tempo-fns` `formatRelative()` / `formatCalendar()` for `{ calendarUnit }` phrasing.
:::

`t.since()` formats relative differences using native `Intl.RelativeTimeFormat`. By default it uses compact elapsed output (`style: 'narrow'`, `numeric: 'always'`), which you can customize via `intl.relativeTimeFormat` (or `rtfStyle` / `rtfNumeric`):

```typescript
const now = new Tempo('2026-06-15T12:00:00Z');
now.since('2026-06-15T10:00:00Z', 'hours'); // → '2h ago'
now.since('2026-06-15T10:00:00Z', { unit: 'hours', intl: { relativeTimeFormat: { style: 'long' } } }); // → '2 hours ago'
now.since(now); // → 'PT0S' (no unit returns ISO 8601 duration)
now.since(now, 'milliseconds'); // → 'in 0 secs' (clean zero sub-second fallback)
```

Pass `{ calendarUnit: 'day' | 'month' | 'year' }` to compare **calendar boundaries** instead of elapsed duration (DST-safe: a 23- or 25-hour day is still exactly 1 calendar day) — ideal when 11 PM yesterday vs. 1 AM today should read as **`"yesterday"`** rather than **`"2 hours ago"`**, or Jan 31 vs. Feb 1 as **`"last month"`**. Pass `intl: { relativeTimeFormat: { style: 'long', numeric: 'auto' } }` to override the default `'narrow'`/`'always'` config:

```typescript
const rtfOpts = { intl: { relativeTimeFormat: { style: 'long' as const, numeric: 'auto' as const } } };

new Tempo('2026-06-15T01:00:00Z').since('2026-06-14T23:00:00Z', { calendarUnit: 'day', ...rtfOpts });
// → 'yesterday'

new Tempo('2026-02-01T00:00:00Z').since('2026-01-31T23:00:00Z', { calendarUnit: 'month', ...rtfOpts });
// → 'last month'

new Tempo('2027-01-01T00:00:00Z').since('2026-12-31T23:00:00Z', { calendarUnit: 'year', ...rtfOpts });
// → 'last year'
```

> [!TIP]
> Need pure standalone relative formatting without `tempo-kit`? `tempo-fns` exports `formatRelative()` and `formatDistanceToNow()`.
