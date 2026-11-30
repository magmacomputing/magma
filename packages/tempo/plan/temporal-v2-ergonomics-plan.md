# Implementation Plan: `tempo-kit` v5.1 — Temporal v2 Wishlist Ergonomics

> **Status**: Proposed (Targeted for `tempo-kit@5.1.0`)
> **Source Reference**: https://github.com/js-temporal/proposal-temporal-v2 ([README.md](https://github.com/js-temporal/proposal-temporal-v2/blob/main/README.md) · [Issues](https://github.com/js-temporal/proposal-temporal-v2/issues))
> **Target Packages**: `tempo-kit` (`packages/tempo/`) & `@magmacomputing/library` (`packages/library/`)
> **Estimated Effort**: **~8–12 hours (~1–1.5 engineering days)** total across two phases
> - **Phase 1 (~4–6 hours)**: `Interval.each()` / `splitBy()` (`#4`) + `Tempo` comparison predicates (`#6`)
> - **Phase 2 (~4–6 hours)**: `t.epoch.s` / `t.epoch.us` (`#40`, `#33`), `Duration` scaling (`#7`), month/year rounding (`#20`), and DST ambiguity/non-existence diagnostics (`#35`)
> **SemVer Classification**: **Minor (`tempo-kit` `5.0.x → 5.1.0`, `@magmacomputing/library` Minor)** — Strictly additive public methods and getters with zero breaking changes to existing APIs.

---

## 1. Already Solved by Tempo (Prior Art Audit)

Several high-interest items on the [`js-temporal/proposal-temporal-v2`](https://github.com/js-temporal/proposal-temporal-v2/issues) wishlist are already solved (and often exceeded) by `tempo-kit` and its plugin ecosystem:

| Wishlist Issue | Request | How Tempo Solves It Today |
| :--- | :--- | :--- |
| **`#2`** | Parsing a string with a custom format | `ParseModule` (`{token}` masks, `Tempo.fromFormats()`, layout registries, `Intl`-driven zero-table locale month/weekday parsing) + `@tempo-kit/plugin-dialects` (Moment, LDML/Luxon, POSIX `strftime`, Oracle `TO_CHAR`). |
| **`#3`** | Shorthand for current Unix epoch time in ms | `t.ts` / `t.epoch.ms` / `t.epoch.ns` (with `Tempo.now()`). |
| **`#5`** (31 comments) | Formatting a Temporal object into a user-supplied string format | `t.format('{mon} {dd}, {yyyy}')`, modifiers (`:ordinal`, `:roman`, `:compact`, `:zero`), pluggable Term tokens (`{#nengo.formatted}`, `{#hijri}`), and `@tempo-kit/plugin-dialects`. |
| **`#9`** | `PlainYearMonth.atEndOfMonth` | `t.set({ month: 'end' })`. |
| **`#11`** (5 comments) | First-class support for year-week-day dates | ISO `{yw}`, `{wy}`, `{dow}` tokens and `.wy` / `.dow` live getters. |
| **`#23`** | Min/Max constants for Temporal types | `LIMIT.minTempo` / `LIMIT.maxTempo`. |
| **`#28`** (8 comments) | Formatting & parsing RFC 7231 HTTP-dates | Built-in RFC 2822 / 5322 / 7231 parsing and formatting in `ParseModule` / `FormatModule`. |
| **`#30`** (5 comments) | Lunar calendars starting new days at sunset instead of midnight | Composable today by pairing `@tempo-kit/plugin-celestial` (exact sunset instant for lat/lng) with `@tempo-kit/plugin-cultural` (`HebrewTerm` / `HijriTerm`). *(Candidate for a recipe in `plugin-cultural/doc/use-cases-and-patterns.md`.)* |
| **`#34`** (4 comments) | `Intl.RelativeTimeFormat` ergonomics | `t.relative()` and reactive `@tempo-kit/plugin-signals` (`toRelativeSignal()`). |

---

## 2. Phase 1 (Core `v5.1.0` Focus)

### Workstream A: Lazy Stepped Iteration on `Interval` (`#4`)

- **Target File**: `packages/library/src/common/scheduling/interval.class.ts`
- **Proposed Public API**:
  ```typescript
  /**
   * Lazily yields points across this half-open [start, end) interval advancing by `step`.
   * Works with `Tempo` instances as well as `Temporal` types supporting `.add(step)`.
   */
  *each(step: Temporal.DurationLike | number): IterableIterator<T>;

  /**
   * Lazily splits this interval into contiguous half-open sub-intervals of size `step`.
   * The final chunk is clamped to `this.end` when `end` is bounded.
   */
  *splitBy(step: Temporal.DurationLike | number): IterableIterator<Interval<T>>;
  ```
- **Design & Edge-Case Rules**:
  1. **Unbounded Start / End Semantics**:
     - `this.start === null`: throw `RangeError('Cannot iterate an Interval with an unbounded start.')`.
     - `this.end === null`: yield an open-ended lazy stream starting at `this.start` (safe with `for ... of` + `break`).
  2. **Non-Positive Step Guard (Infinite-Loop Protection)**:
     - Verify `getNs(next) > this.#startNs` on step 1; throw `RangeError('Interval iteration step must be strictly positive.')` otherwise.
  3. **Avoiding Calendar Month-End Drift**:
     - Scale calendar steps from `this.start` by iteration index `n` (`start.add(scaleStep(step, n))`) so `Jan 31 → Feb 28 → Mar 31 → Apr 30` stays anchored to the start day rather than drifting to the 28th.
     - Advance numeric millisecond steps cleanly via `add({ milliseconds: step * n })`.
  4. **Type Compatibility (`Tempo` & `Temporal`)**:
     - Require `isFunction((start as any).add)`; throw a descriptive `TypeError` for non-addable endpoints.
     - `splitBy(step)` yields `new Interval(chunkStart, chunkEnd)` with `chunkEnd` clamped to `this.end` when bounded.

### Workstream B: Idiomatic Comparison Predicates on `Tempo` (`#6`)

- **Target File**: `packages/tempo/src/tempo.class.ts`
- **Proposed Public API** (full `unit?: CompareUnit | CompareOptions` parity with `t.equals()`):
  ```typescript
  t.isBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.isAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.isSameOrBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.isSameOrAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;

  t.isBetween(
  	start: DateTime | Options,
  	end: DateTime | Options,
  	unit?: CompareUnit | CompareOptions,
  	inclusivity?: '()' | '[)' | '(]' | '[]', // default: '[)'
  ): boolean;
  ```
- **Design & Edge-Case Rules**:
  1. **Invalid Instances Return `false`**: Consistent with `t.equals()`, introduce internal `Tempo.#safeCompare(one, two, unit): -1 | 0 | 1 | null` so invalid `this`, `other`, `start`, `end`, or `anchor` return `false` without throwing.
  2. **Zero-Allocation Hot Path**: When `unit` is omitted and both operands are valid `Tempo` instances, compare `epoch.ns` directly ($O(1)$).
  3. **`isBetween` Semantics**: Defaults to `'[)'` (matching `Interval.contains()`). If `start > end`, returns `false` rather than silently swapping.

---

## 3. Phase 2 (`v5.1.0` Follow-On Ergonomics)

### Workstream C: Epoch Seconds & Microseconds (`#40`, `#33`)
- **Target File**: `packages/tempo/src/tempo.class.ts`
- **API**:
  - Extend `t.epoch` with `.s` (`Math.trunc(t.epoch.ms / 1000)` — Unix epoch seconds for JWT/POSIX interop) and `.us` (`t.epoch.ns / 1000n` or `Math.trunc` — microseconds alongside existing `.ms` and `.ns`).
  - Optional static `Tempo.fromEpochSeconds(seconds, options?)` convenience factory.
- **Effort**: ~30–45 minutes.

### Workstream D: Duration Scaling (`#7`)
- **Target File**: `packages/tempo/src/module/module.duration.ts` (and `#library` duration helpers)
- **API**:
  - `duration.scale(factor: number)` (with `multiply(n)` / `divide(n)` aliases or helpers) — scales all non-zero duration fields by `factor`, balancing sub-day clock units cleanly while rejecting `NaN` / `Infinity` / division by `0`.
  - Document calendar-unit semantics explicitly (e.g., scaling `{ months: 1 }` by `1.5` vs. integer factors).
- **Effort**: ~1.5–2 hours.

### Workstream E: Month/Year Rounding (`#20`) & DST Wall-Time Diagnostics (`#35`)
- **Month/Year Rounding (`#20`)**:
  - `Temporal.ZonedDateTime.round()` stops at `'day'`. Extend Tempo's rounding/snapping support (core `round()` or `@tempo-kit/plugin-snap`) to support `'month'` and `'year'` nearest-boundary rounding (using exact month/year midpoint in nanoseconds).
- **DST Wall-Time Diagnostics (`#35`)**:
  - Add a lightweight helper (e.g., `Tempo.inspectWallTime(plainDateTime, timeZone)` or `t.dstState` / `#library` `temporal.library.ts` helper) returning `'unique' | 'ambiguous' | 'nonexistent'` (plus candidate offsets for ambiguous fall-back times and the gap shift for spring-forward times) by comparing `disambiguation: 'earlier'` vs. `'later'` vs. `'reject'`.
- **Effort**: ~2–3 hours.

---

## 4. Verification & Testing Plan

### Unit Tests
1. **`packages/library/test/interval.iterate.test.ts`** (Phase 1):
   - `each({ days: 1 })` across DST spring-forward / fall-back transitions.
   - `each({ months: 1 })` starting `Jan 31` (`Jan 31 → Feb 28 → Mar 31 → Apr 30`, zero drift).
   - `splitBy({ weeks: 1 })` contiguous `abuts()` chunks and final-chunk clamping.
   - Open-ended `end: null` lazy iteration with early `break`; error guards for `start: null`, zero/negative steps, and non-addable endpoints.
2. **`packages/tempo/test/compare.predicates.test.ts`** (Phase 1):
   - Instant precision (`epoch.ns`), mixed time zones, unit granularity (`'day'`, `'month'`, `'year'`, `'time'`, `{ unit, timeZone }`).
   - `isBetween` across `'()'`, `'[)'`, `'(]'`, `'[]'`, and `start > end` → `false`.
   - Invalid operands returning `false` without throwing.
3. **Phase 2 tests**:
   - `t.epoch.s`, `t.epoch.us`, and `Tempo.fromEpochSeconds()` (including negative pre-1970 timestamps).
   - Duration scaling (positive, negative, fractional clock units, divide-by-zero / `NaN` guards).
   - Month/year rounding midpoints (leap vs. common years, 28/30/31-day months) and DST `'unique' | 'ambiguous' | 'nonexistent'` diagnostics.

### Documentation & Build Validation
- Update `packages/tempo/doc/` guides for `Interval` iteration, comparison predicates, epoch helpers, and duration scaling.
- Run:
  - `npm run build --workspace=@magmacomputing/library`
  - `npm run build --workspace=tempo-kit`
  - `npm test --workspace=@magmacomputing/library`
  - `npm test --workspace=tempo-kit`
  - `npm run docs:build --workspace=tempo-kit`
