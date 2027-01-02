# Interval

In the realm of time mathematics, an **Interval** is a continuous segment of time bounded by two fixed points (a start and an end). While a `Duration` represents an *amount* of time (e.g., "5 hours"), an `Interval` is firmly anchored to the timeline (e.g., "9:00 AM to 2:00 PM").

[ECMAScript Temporal](https://tc39.es/proposal-temporal/docs/) (Temporal v1) has no native `Interval` type. Tempo bridges this gap by providing a mathematically pure, highly optimized `Interval` primitive out of the box.

## Instantiating an Interval

You can access the `Interval` class either statically through the `Tempo` namespace (for developer convenience) or as a decoupled named export (for strict tree-shaking).

### 1. The Ergonomic Approach (Attached to Tempo)
The easiest way to use `Interval` is directly from the `Tempo` class. When instantiated this way, `Tempo.Interval` automatically intercepts its arguments and parses them through the `Tempo` constructor. This means you can pass standard strings, Temporal objects, or `Date` objects directly without wrapping them yourself!

```typescript
import { Tempo } from 'tempo-kit';

const meeting = new Tempo.Interval(
  '2026-07-15T14:00:00Z',
  '2026-07-15T15:00:00Z'
);
```

### 2. The Purist Approach (Tree-Shakeable Export)
If you are strictly using native `Temporal` polyfill objects and want to avoid bundling the entire `Tempo` class, you can import `Interval` directly. The pure `Interval` class has stricter requirements: it relies on simple duck-typing and requires the arguments to be pre-instantiated objects that expose an `epochNanoseconds` or `epoch.ns` property.

```typescript
import { Interval } from 'tempo-kit';
import { Temporal } from '@js-temporal/polyfill';

const meeting = new Interval(
  Temporal.Instant.from('2026-07-15T14:00:00Z'),
  Temporal.Instant.from('2026-07-15T15:00:00Z')
);
```
*Note: Because `Interval` uses duck-typing to read `epochNanoseconds`, it natively supports all Temporal point-in-time types (`Instant`, `ZonedDateTime`, etc.) and `Tempo` instances right out of the box.*

You can also construct an interval without `new` using `Interval.from(start, end)` (matching `Tempo.from()` and `Temporal.*.from()`):

```typescript
const meeting = Interval.from(
  Temporal.Instant.from('2026-07-15T14:00:00Z'),
  Temporal.Instant.from('2026-07-15T15:00:00Z')
);
```

Every `TermSpan` (such as `t.term.quarter.span` or `t.term.season.span`) also exposes a **lazy, memoized `.interval` getter** so you can call `contains()`, `overlaps()`, `each()`, `splitBy()`, and `clamp()` directly on any Term range with zero cost until accessed.

### `clamp(point)`
Clamps a point inclusively to `[start, end]`, respecting open-ended `null` bounds (`start === null` or `end === null`):

```typescript
const window = Interval.from(
  new Tempo('2026-03-01T00:00:00Z'),
  new Tempo('2026-03-31T23:59:59Z')
);
window.clamp(new Tempo('2026-04-10T00:00:00Z')); // → 2026-03-31T23:59:59Z
```

### Open-Ended Boundaries
Both `Tempo.Interval` and the pure `Interval` class fully support open-ended time spans! Just pass `null` for the `start` or `end` parameter.

```typescript
const fromNowOn = new Tempo.Interval(Tempo.now(), null);
const untilThen = new Interval(null, Temporal.Instant.from('2026-07-15T14:00:00Z'));
```

## Properties

Every `Interval` provides four read-only properties to access its boundaries.

### `start` & `end`
These properties return the exact original objects that were used to create the interval (e.g., the `Tempo` instances or `Temporal.ZonedDateTime` objects). If the boundary is open-ended, they return `null`. Use these when you need to format the date, extract calendar components (like month or year), or apply timezone logic.

### `startNs` & `endNs`
These properties return the raw `bigint` epoch nanoseconds of the boundaries (`bigint | number`). If a boundary is open-ended (`null`), `startNs` returns `-Infinity` and `endNs` returns `Infinity` — JavaScript's relational operators (`<`, `<=`, `>`, `>=`) compare `bigint` and `±Infinity` natively without throwing.

> [!TIP]
> **Performance:** When writing custom logic, sorting algorithms, or mathematical overlap checks, always use `startNs` and `endNs`! Comparing raw `BigInt` nanoseconds is thousands of times faster than comparing or mutating Temporal objects.

## Set Operations

The `Interval` class provides powerful, lightning-fast methods for evaluating time ranges.

### `overlaps()`
Checks if two intervals share any common timeline segment. Perfect for finding meeting scheduling conflicts.

```typescript
const bookedSlot = new Tempo.Interval(
  new Tempo('2026-07-15T14:30:00Z'), 
  new Tempo('2026-07-15T16:00:00Z')
);

if (meeting.overlaps(bookedSlot)) {
  throw new Error('This time slot is already taken!');
}
```

### `contains()`
Checks if a specific point in time falls within the boundaries of the interval (inclusive of `start`, exclusive of `end`). Useful for business-hours or promotional-period evaluations.

```typescript
const businessHours = new Tempo.Interval(
  new Tempo('09:00'), 
  new Tempo('17:00')
);

if (businessHours.contains(Tempo.now())) {
  console.log("We are open!");
}
```

### `abuts()`
Checks if one interval ends *exactly* when another begins. 

```typescript
const shift1 = new Tempo.Interval(new Tempo('09:00'), new Tempo('13:00'));
const shift2 = new Tempo.Interval(new Tempo('13:00'), new Tempo('17:00'));

shift1.abuts(shift2); // true
```

### `intersection()`
Returns a new `Interval` representing the shared, overlapping time between two intervals. Returns `null` if they do not overlap. Useful for finding mutual availability.

```typescript
const aliceFreeTime = new Tempo.Interval(new Tempo('09:00'), new Tempo('12:00'));
const bobFreeTime = new Tempo.Interval(new Tempo('11:00'), new Tempo('14:00'));

const mutualFreeTime = aliceFreeTime.intersection(bobFreeTime);
// Interval: 11:00 to 12:00
```

### `union()`
Returns a new `Interval` that spans the entire duration of two overlapping or abutting intervals. Returns `null` if there is a gap between them.

```typescript
const shift1 = new Tempo.Interval(new Tempo('09:00'), new Tempo('13:00'));
const shift2 = new Tempo.Interval(new Tempo('13:00'), new Tempo('17:00'));

const fullDay = shift1.union(shift2);
// Interval: 09:00 to 17:00
```

### `engulfs()`
Returns `true` if this interval completely encloses `other` under half-open `[start, end)` semantics (respecting open-ended `null` bounds).

```typescript
const workday = Tempo.Interval.from('2026-07-15T09:00:00Z', '2026-07-15T17:00:00Z');
const lunch   = Tempo.Interval.from('2026-07-15T12:00:00Z', '2026-07-15T13:00:00Z');

workday.engulfs(lunch);   // true
lunch.engulfs(workday);   // false
```

### `gap()`
Returns the empty half-open `Interval` strictly between two disjoint, non-abutting intervals (order-independent), or `null` if they overlap or abut.

```typescript
const morning   = Tempo.Interval.from('2026-07-15T09:00:00Z', '2026-07-15T12:00:00Z');
const afternoon = Tempo.Interval.from('2026-07-15T13:00:00Z', '2026-07-15T17:00:00Z');

const breakSlot = morning.gap(afternoon);
// Interval: 12:00 to 13:00
```

### `difference()`
Subtracts `other` from this interval under half-open `[start, end)` semantics, returning `0`, `1`, or `2` remaining intervals (empty array when engulfed, `[this]` when disjoint).

```typescript
const workday = Tempo.Interval.from('2026-07-15T09:00:00Z', '2026-07-15T17:00:00Z');
const lunch   = Tempo.Interval.from('2026-07-15T12:00:00Z', '2026-07-15T13:00:00Z');

const bookable = workday.difference(lunch);
// [Interval(09:00, 12:00), Interval(13:00, 17:00)]
```

### `each(step)`
Lazily yields points across the half-open `[start, end)` interval advancing by `step` (a positive duration object, `Temporal.Duration`, or millisecond count). Calendar steps scale cumulatively from `start` so month-end dates never drift (`Jan 31 → Feb 28 → Mar 31 → Apr 30`), and DST transitions preserve wall-clock time.

```typescript
const q1 = new Tempo.Interval(
  new Tempo('2026-01-31T00:00:00Z'),
  new Tempo('2026-05-01T00:00:00Z')
);

const monthEnds = [...q1.each({ months: 1 })].map(t => t.format('{yyyy}-{mm}-{dd}'));
// ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']

// Open-ended intervals (end: null) stream lazily until you break:
const fromToday = new Tempo.Interval(new Tempo('2026-04-01T09:00:00Z'), null);
for (const day of fromToday.each({ days: 1 })) {
  console.log(day.format('{yyyy}-{mm}-{dd}'));
  if (day.dd === 3) break; // stops after 2026-04-01, 2026-04-02, 2026-04-03
}
```

> [!NOTE]
> `each()` and `splitBy()` throw a `RangeError` if `start` is `null` (unbounded start) or if `step` is zero or negative, and a `TypeError` if the endpoint type does not implement `.add()`.

### `splitBy(step)`
Lazily splits the interval into contiguous, abutting half-open `Interval` chunks of size `step`. When `end` is bounded, the final chunk is clamped to `this.end`.

```typescript
const sprint = new Tempo.Interval(
  new Tempo('2026-04-01T00:00:00Z'),
  new Tempo('2026-04-18T00:00:00Z')
);

const weeks = [...sprint.splitBy({ weeks: 1 })];
// [2026-04-01..2026-04-08, 2026-04-08..2026-04-15, 2026-04-15..2026-04-18]
weeks[0].abuts(weeks[1]); // true
```
