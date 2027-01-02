# Implementation Plan: Aligning `t.until()` & `t.since()` with TC39 `Temporal` (`v6.0.0`)

> **Status:** Draft / Design  
> **Target Release:** `v6.0.0` (SemVer breaking change for `t.since()`)  
> **Related File:** [module.duration.ts](../src/module/module.duration.ts)  
> **Decision Record:** [v6.x.md](../doc/8-project-and-support/releases/v6.x.md), [future_horizons.md](./future_horizons.md)

---

## 1. Current Divergence vs. `Temporal`

| Aspect | Native `Temporal.ZonedDateTime` | Current `tempo-kit` (`v5.x`) | Gap |
| --- | --- | --- | --- |
| **`a.until(b)` (no unit)** | Returns `Temporal.Duration` (`b - a`) | Returns `Tempo.Duration` (EDO) | Aligned |
| **`a.until(b, unit)`** | Returns `Temporal.Duration` (balanced to `unit`) | Returns `number` (`dur.total({ relativeTo, unit })`) | Acceptable ergonomic shortcut |
| **`a.since(b)` (no unit)** | Returns `Temporal.Duration` (`a - b`) | Returns `string` (ISO `'PT...'` via `dur.toString()`, or zero `'0s'`) | **Major divergence** |
| **`a.since(b, unit)`** | Returns `Temporal.Duration` (balanced to `unit`) | Returns `string` (`Intl.RelativeTimeFormat`, e.g. `'2 days ago'`) | **Major divergence** |
| **`since()` direction/sign** | Computes `selfZdt.since(offsetZdt)` (`self - other`) | Calls `selfZdt.until(offsetZdt)` (`other - self`) for **both** `until` and `since` (`module.duration.ts:232`) | **Sign inversion** |
| **Calendar boundary phrasing** | Not built-in | `t.since(other, { calendarUnit: 'day' \| 'month' \| 'year' })` → `'yesterday'` / `'last month'` / `'last year'` | Needs new home |

### Subtle Temporal Note
In `Temporal`, `a.since(b)` is equivalent to `a.until(b).negated()` (and `b.until(a)`) for fixed-length units with default `roundingMode: 'trunc'`, **except**:
1. **Calendar units (`months`, `years`)** across month-end dates or DST transitions (stepping forward vs. backward isn't always strictly symmetric).
2. **Directional rounding modes** (`ceil`, `floor`), where negation flips the rounding direction.

Therefore, in `v6.0.0`, `t.since()` should call native **`selfZdt.since(offsetZdt.withCalendar(selfCal), ...)`** rather than simply negating `selfZdt.until(...)`.

---

## 2. Target `v6.0.0` API Contract

```ts
// Both mirror Temporal direction & return shape:
t.until(other?)                // → Tempo.Duration  (other - t)
t.until(unit, opts?)           // → number          (total in `unit`)
t.until(other, unit)           // → number          (total in `unit`)

t.since(other?)                // → Tempo.Duration  (t - other)
t.since(unit, opts?)           // → number          (total in `unit`)
t.since(other, unit)           // → number          (total in `unit`)
```

- `t.until(other)` and `t.since(other)` both return a chainable `Tempo.Duration` object (`.iso`, `.balance()`, `.format()`, `.scale()`, `.divide()`, numeric fields, etc.).
- With a unit argument, both return a `number` (matching existing `t.until()`).
- Term diff hook (`TermHook.diff`): currently returns ``since ? `${diffRes} ${unit}` : diffRes`` (`module.duration.ts:222`). In `v6.0.0`, return raw numeric `diffRes` for **both** `until` and `since`.

---

## 3. Preserving Previous String-Based `.since()` Functionality

The previous `t.since()` returned two kinds of strings:
1. **Elapsed ISO string** (`'PT2H30M'`) — already available on `Tempo.Duration` via **`.iso`** (or `toString()`).
2. **Localized relative-time prose** (`'2 days ago'`, `'in 3 hours'`, `'yesterday'`, `'last month'`, `'last year'`), honoring `rtfStyle`, `rtfNumeric`, `intl.relativeTimeFormat`, and `{ calendarUnit }`.

### Candidate Homes for Relative-Time Phrasing

| Option | Example Usage | Pros | Cons |
| --- | --- | --- | --- |
| **A. `Duration.prototype.relative(opts?)`** *(Recommended)* | `t.since(other).relative()`<br>`t.until(other).relative({ style: 'long', numeric: 'auto' })`<br>`t.since(other, { calendarUnit: 'day' })` → moved to `t.relative()` or `dur.relative()` | Chainable on **both** `t.until()` and `t.since()`; keeps `t.since()` 100% pure; zero new top-level `Tempo` method | `Duration` alone doesn't know calendar boundary dates (`{ calendarUnit }`) without `relativeTo` + target |
| **B. `Duration.prototype.format()` overload / style** | `t.since(other).format('relative')` or `.format({ style: 'relative' })` | Reuses existing `.format()` surface on `Tempo.Duration`; matches user's earlier instinct (*"chained .format() \| .balance()"*) | Overloads `Intl.DurationFormat` styles (`long`/`short`/`narrow`/`digital`) with `Intl.RelativeTimeFormat` options |
| **C. Dedicated `t.relative(other?, opts?)` / `t.human(other?, opts?)`** | `t.relative(other, { calendarUnit: 'day' })`<br>`t.relative(other, 'days')` | Has both `this` and `other` endpoints directly, so `{ calendarUnit: 'day' \| 'month' \| 'year' }` works cleanly with zero extra state | Adds 1 top-level method on `Tempo` |
| **D. Delegate strictly to existing APIs** | `t.format('{relDay}', { anchor })`, `t.format('{relTime}', { anchor })`, `tempo-fns` `formatRelative()` / `formatDistanceToNow()` / `formatCalendar()` | Zero new API surface on `Tempo` or `Duration` | Drops built-in `rtf` instance-level ergonomics in `tempo-kit` for arbitrary `rtfStyle`/`rtfNumeric`/custom `rtf` callbacks |

### Decided Approach: Option A (`dur.relative(opts?)`)
- **Elapsed relative phrasing on any `Tempo.Duration` (both `until` and `since`):** Add **`.relative(opts?)`** on `Tempo.Duration`, using `Intl.RelativeTimeFormat` and the `relativeTo` / `locale` / `rtf*` context already passed to `toDuration()`.
  - Zero new top-level method on `Tempo`.
  - Composes cleanly with `.balance()`, `.scale()`, `.multiply()`, and `.divide()`.
  - Keeps `.format()` purely `Intl.DurationFormat` and `.relative()` purely `Intl.RelativeTimeFormat` (clean ECMA-402 separation).
  - Sign follows `Intl.RelativeTimeFormat` strictly (`-2` → `"2 days ago"`, `+2` → `"in 2 days"`).
- **Calendar-boundary labels (`yesterday`, `last month`, `last year`):** Handled by `t.fmt.relDay` / `t.fmt.relTime` (`{ anchor }`) in `tempo-kit` and `formatRelative()` / `formatCalendar()` in `tempo-fns` — not bolted onto `Tempo.Duration`.
- **Zero sub-second durations:** Handled inside `.relative()` (never returning raw `'000000000'`).

---

## 4. Phased Rollout

### Phase 1 — Additive Prep in `v5.4.0` (Non-Breaking)
- [x] Pick Option A: **`dur.relative(opts?)`** (keeping `.format()` purely `Intl.DurationFormat` and adding zero top-level methods on `Tempo`).
- [x] Ship `dur.relative(opts?)` additively in `v5.4.0` so users can migrate before `v6.0.0`.
- [x] Audit all internal/plugin/test call sites of `t.since()` across `magma/packages/` (all `src/` hits are native `Temporal` `.since()`; only tests call `t.since()`).
- [x] Add soft deprecation notice to `t.since()` docs (`tempo.duration.md`) and JSDoc pointing to `dur.relative()` (and `{relDay}` / `{relTime}` / `tempo-fns` `formatRelative()` for `{ calendarUnit }`).

### Phase 2 — `v6.0.0` Breaking Alignment
- [ ] Switch `duration(this, 'since', ...)` in [module.duration.ts](../src/module/module.duration.ts) to call native `selfZdt.since(offsetZdt.withCalendar(selfCal), ...)`.
- [ ] Return `Tempo.Duration` when `unit` is omitted and `number` when `unit` is supplied (mirroring `t.until()`).
- [ ] Update `TermHook.diff` return branch (`module.duration.ts:222`) to return numeric `diffRes` for both `until` and `since`.
- [ ] Update `declare module '../tempo.class.js'` TypeScript overloads for `since()` to match `until()`.
- [ ] Remove legacy `rtfStyle` / `rtfNumeric` / `rtfFormat` plumbing from `t.since()` (moving it to the chosen replacement if kept).

### Phase 3 — Tests, Docs & Migration Guide
- [ ] Update `instance.since.test.ts`, `instance.since.rtf.test.ts`, and `instance.error.test.ts`.
- [ ] Add tests verifying `a.since(b)` sign vs `a.until(b)` and calendar-unit asymmetry across month-end / DST.
- [ ] Update `tempo.duration.md`, `releases/v6.x.md`, and `packages/tempo/CHANGELOG.md` with clear before/after migration snippets.

---

## 5. Open Design Decisions

1. **Where should relative-time prose live?**
   - `dur.relative(opts?)` vs `dur.format('relative', opts?)` vs `t.relative(other?, opts?)` vs existing APIs only (`{relDay}` / `{relTime}` / `tempo-fns`).
2. **Keep `{ calendarUnit: 'day' | 'month' | 'year' }` in core `tempo-kit`?**
   - Requires both endpoints (`this` and `other`), so it fits naturally on `t.relative()` or `tempo-fns` `formatRelative()`, less cleanly on a standalone `Tempo.Duration`.
3. **Keep `t.until(other, unit)` returning `number`?**
   - Yes (ergonomic shortcut already established in `tempo-kit`), vs. strictly returning `Tempo.Duration` balanced to `unit` like native `Temporal`.
4. **Ship the replacement helper in `v5.x` first?**
   - Recommended so `v6.0.0` consumers have a clean migration bridge.
