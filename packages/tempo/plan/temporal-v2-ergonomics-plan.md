# Implementation Plan: `tempo-kit` v5.1 — Temporal v2 Wishlist Ergonomics

> **Status**: In Progress (Targeted for `tempo-kit@5.1.0` & `tempo-fns@1.3.0`)
> **Source Reference**: https://github.com/js-temporal/proposal-temporal-v2 ([README.md](https://github.com/js-temporal/proposal-temporal-v2/blob/main/README.md) · [Issues](https://github.com/js-temporal/proposal-temporal-v2/issues))
> **Target Packages**: `tempo-kit` (`packages/tempo/`), `tempo-fns` (`packages/functions/`), & `@magmacomputing/library` (`packages/library/`)
> **Architectural Principle — Dual-Target Pattern**: Wherever possible and practical, deliver Temporal v2 wishlist ergonomics across **both** `tempo-kit` (fluent class API, `t.is.*`, `Interval`, Terms) **and** `tempo-fns` (zero-dependency, tree-shakeable standalone functions accepting native `Temporal.*`, `Tempo`, `Date`, and ISO strings). This ensures native-`Temporal` developers get zero-lock-in v2 utilities today while `tempo-kit` users get the full fluent platform.
> **Estimated Effort**: **~8–12 hours (~1–1.5 engineering days)** total across two phases
> - **Phase 1 (~4–6 hours)**: `Interval.each()` / `splitBy()` (`#4` — **Completed**) + `Tempo` `t.is.*` comparison namespace & `Tempo.enums.BOUNDS` (`#6` — **Completed**)
> - **Phase 2 (~4–6 hours)**: `Duration` scaling (`#7`), month/year rounding (`#20`), DST ambiguity/non-existence diagnostics (`#35`), and opt-in `DstTerm` / `OffsetTerm` *(note: `#33` & `#40` already satisfied natively by `t.epoch.{ss,ms,us,ns}` & `{ timeStamp: 'ss' | 'us' }`)*
> **SemVer Classification**: **Minor (`tempo-kit` `5.0.x → 5.1.0`, `@magmacomputing/library` Minor)** — Strictly additive public methods and getters with zero breaking changes to existing APIs.

---

## 1. Already Solved by Tempo (Prior Art Audit)

Several high-interest items on the [`js-temporal/proposal-temporal-v2`](https://github.com/js-temporal/proposal-temporal-v2/issues) wishlist are already solved (and often exceeded) by `tempo-kit` and its plugin ecosystem:

| Wishlist Issue | Request | How Tempo Solves It Today |
| :--- | :--- | :--- |
| **`#2`** | Parsing a string with a custom format | `ParseModule` (`{token}` masks, `Tempo.fromFormats()`, layout registries, `Intl`-driven zero-table locale month/weekday parsing) + `@tempo-kit/plugin-dialects` (Moment, LDML/Luxon, POSIX `strftime`, Oracle `TO_CHAR`). |
| **`#3`** | Shorthand for current Unix epoch time in ms | `t.ts` / `t.epoch.ms` / `t.epoch.ns` (with `Tempo.now()`). |
| **`#33` & `#40`** | Unix epoch seconds & microseconds (`epochSeconds`, `epochMicroseconds`) | Already natively supported in consistent two-letter Tempo style via `t.epoch.{ss,ms,us,ns}`, `Tempo.epoch.{ss,ms,us,ns}`, and `Tempo.from(val, { timeStamp: 'ss' \| 'us' })`. |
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

### Workstream B: `t.is.*` Comparison Namespace & `Tempo.enums.BOUNDS` (`#6`)

- **Target Files**: `packages/tempo/src/tempo.class.ts`, `packages/tempo/src/support/support.enum.ts`, `packages/tempo/src/tempo.type.ts`
- **Proposed Public API** (instance-only lazy-memoized namespace; `unit` defaults to `undefined` for exact nanosecond instant precision, matching `Tempo.compare()` and `t.equals()`):
  ```typescript
  // Enum in Tempo.enums.BOUNDS (UPPER_CASE enum, camelCase member keys)
  BOUNDS: {
  	halfOpen: '[)',   // default: start <= t < end
  	inclusive: '[]',  // start <= t <= end
  	exclusive: '()',  // start < t < end
  	leftOpen: '(]',   // start < t <= end
  }

  export type Bounds = ValueOf<typeof BOUNDS>; // '[)' | '[]' | '()' | '(]'
  export interface BetweenOptions extends CompareOptions {
  	bounds?: Bounds; // default: '[)' (Tempo.enums.BOUNDS.halfOpen)
  }

  // Lazy-memoized frozen namespace on Tempo instances (`#is ??= Object.freeze(...)`)
  // 1. Relational comparisons (`other` compared strictly; omitting `other` compares against `now`)
  t.is.before(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.is.after(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.is.same(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.is.sameOrBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
  t.is.sameOrAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;

  // 2. Two-sided range check: accepts (start, end, unitOrOpts?) OR (intervalOrSpan, unitOrOpts?)
  t.is.between(
  	start: DateTime | Options,
  	end: DateTime | Options,
  	unitOrOptions?: CompareUnit | BetweenOptions,
  ): boolean;
  t.is.between(
  	range: Interval<any> | { start: DateTime | null; end: DateTime | null },
  	unitOrOptions?: CompareUnit | BetweenOptions,
  ): boolean;

  // 3. Built-in calendar & state predicates (zero cost when `t.is` is unused)
  t.is.leapYear(): boolean;   // calendar-aware (`zdt.inLeapYear`)
  t.is.weekend(): boolean;    // locale-aware via `getLI()` `weekInfo.weekend` (defaults to [6, 7])
  t.is.weekday(): boolean;    // `!t.is.weekend()`
  t.is.today(): boolean;      // evaluated dynamically against `now` at `'day'` granularity
  t.is.past(): boolean;       // evaluated dynamically against `now` (`epoch.ns < now.ns`)
  t.is.future(): boolean;     // evaluated dynamically against `now` (`epoch.ns > now.ns`)
  t.is.dst(): boolean;        // whether `t` is currently observing Daylight Saving Time in its zone

  // 4. Extensible user & plugin predicates via `config.registry.predicates`
  Tempo.init({
  	registry: {
  		predicates: {
  			payday: (t: Tempo) => t.dd === 15 || t.dd === 30,
  			withinDays: (t: Tempo, other: Tempo, maxDays: number) =>
  				Math.abs(t.until(other).total('days')) <= maxDays,
  		},
  	},
  });
  // TypeScript augmentation (mirrors `TempoTermRegistry`):
  export interface TempoPredicateRegistry {}
  ```
- **Design & Edge-Case Rules**:
  1. **No Static `Tempo.is.*`**: `Tempo.compare(a, b, unit?)` and `Tempo.equals(a, b, unit?)` already serve static comparisons and `Array.prototype.sort()`; keeping `is` instance-only eliminates parameter-order ambiguity and avoids crowding `Tempo`'s static surface.
  2. **Invalid Instances Return `false`**: Consistent with `t.equals()`, internal `Tempo.#safeCompare(one, two, unit): -1 | 0 | 1 | null` returns `null` on invalid `this`, `other`, `start`, `end`, or `anchor`, so all `t.is.*` predicates (including built-in state checks and custom predicates) return `false` without throwing.
  3. **Zero-Allocation Hot Path & Immutability**: `t.is` is lazily memoized per instance (`#is ??= Object.freeze(...)`) with zero cost when unused; when `unit` is omitted and both operands are valid `Tempo` instances, compare `epoch.ns` directly ($O(1)$).
  4. **`between` Semantics**: Defaults to exact instant precision (`unit: undefined`) and `bounds: '[)'` (`Tempo.enums.BOUNDS.halfOpen`), matching `Interval.contains()`. Supports open-ended `Interval` / `OpenTermSpan` endpoints (`start: null` → unbounded lower bound, `end: null` → unbounded upper bound); for bounded `(start, end)` where `start > end`, returns `false`.
  5. **Custom Predicate Safety & Sandbox Isolation**: `config.registry.predicates` entries are bound onto `t.is` at lazy construction time, coerced to `boolean` (`Boolean(fn(this, ...args))`), guarded with `isSafeKey(name)`, prevented from overwriting any built-in `t.is.*` method, and isolated per sandbox via `Tempo.extend({ registry: { predicates } })`.

---

## 3. Phase 2 (`v5.1.0` Follow-On Ergonomics)

### ~~Workstream C: Epoch Seconds & Microseconds (`#40`, `#33`)~~ *(Already Satisfied)*
- Already covered natively in Tempo's two-letter convention via `t.epoch.{ss,ms,us,ns}`, `Tempo.epoch.{ss,ms,us,ns}`, and `Tempo.from(seconds, { timeStamp: 'ss' })` / `{ timeStamp: 'us' }`. No additional work required.

### Workstream D: Duration Scaling (`#7`)
- **Target File**: `packages/tempo/src/module/module.duration.ts` (and `#library` duration helpers)
- **API**:
  - `duration.scale(factor: number)` (with `multiply(n)` / `divide(n)` aliases or helpers) — scales all non-zero duration fields by `factor`, balancing sub-day clock units cleanly while rejecting `NaN` / `Infinity` / division by `0`.
  - Document calendar-unit semantics explicitly (e.g., scaling `{ months: 1 }` by `1.5` vs. integer factors).
- **Effort**: ~1.5–2 hours.

### Workstream E: Month/Year Rounding (`#20`), DST Wall-Time Diagnostics (`#35`) & Opt-In `DstTerm` / `OffsetTerm`
- **Month/Year Rounding (`#20`)**:
  - `Temporal.ZonedDateTime.round()` stops at `'day'`. Extend Tempo's rounding/snapping support (core `round()` or `@tempo-kit/plugin-snap`) to support `'month'` and `'year'` nearest-boundary rounding (using exact month/year midpoint in nanoseconds).
- **DST Wall-Time Diagnostics (`#35`)**:
  - Add a lightweight helper (e.g., `Tempo.inspectWallTime(plainDateTime, timeZone)` or `t.dstState` / `#library` `temporal.library.ts` helper) returning `'unique' | 'ambiguous' | 'nonexistent'` (plus candidate offsets for ambiguous fall-back times and the gap shift for spring-forward times) by comparing `disambiguation: 'earlier'` vs. `'later'` vs. `'reject'`.
- **Opt-In `DstTerm` (or `OffsetTerm` / `TZoneTerm`) in `tempo-kit/terms` (`packages/plugins/.terms/`)**:
  - Zero-dependency opt-in Term (alongside `FiscalTerm`) modeling contiguous DST / UTC offset regimes via native `zdt.getTimeZoneTransition('previous' | 'next')`.
  - Exposes `key` (`'DST'` | `'Standard'`), `offset` (e.g. `'+11:00'`), `abbreviation` (e.g. `'AEDT'` / `'AEST'`), `isDst`, and a lazy `span` (`TermSpan` for DST-observing zones; `OpenTermSpan` with `null` endpoints for fixed-offset zones like `UTC` or `Asia/Tokyo`), unlocking `t.term.dst.span.remaining` (*"days until clocks change"*) and `t.set('#dst.>')` transition navigation.
- **Effort**: ~3–4 hours.

### Workstream F: `tempo-fns` Dual-Target Companion (`tempo-fns@1.3.0`)
Zero-dependency, tree-shakeable standalone functions in `packages/functions/` accepting native `Temporal.*`, `Tempo`, `Date`, and ISO strings directly (no runtime dependency on `tempo-kit` or `tempo-lib`):

| Wishlist Issue | `tempo-kit` Surface | `tempo-fns` Companion Module & Exports | Status |
| :--- | :--- | :--- | :--- |
| **`#4`** Stepped Iteration | `Interval.each()` / `splitBy()` | `scheduling/interval.ts`: `eachInterval`, `splitInterval` (yields points / `{ start, end }` chunks, zero month-end drift, open-ended `end: null`) | **Completed** |
| **`#6`** Comparison Predicates | `t.is.*` & `Tempo.enums.BOUNDS` | `compare/predicates.ts`: `BOUNDS`, `isBefore`, `isAfter`, `isSame`, `isSameOrBefore`, `isSameOrAfter`, `isBetween`, `isToday`, `isPast`, `isFuture` *(complementing existing `isLeapYear`, `isWeekend`, `isWeekday`, `isDST`)* | **Completed** |
| **`#7`** Duration Scaling | `duration.scale()` | `duration/scaleDuration.ts`: `scaleDuration`, `multiplyDuration`, `divideDuration` *(alongside existing `normaliseFractionalDurations`; shared by `tempo-kit` via `#functions`)* | **Completed** |
| **`#20`** Month/Year Rounding | *(in `tempo-fns` only)* | `calendar/round.ts`: `roundToMonth`, `roundToYear` | **Completed** |
| **`#35`** DST Wall-Time Diagnostics | *(in `tempo-fns` only)* + opt-in `DstTerm` (`tempo-kit/terms/dst`) | `timezone/inspectWallTime.ts`: `inspectWallTime` *(alongside existing `getDSTTransitions`, `isDST`)* | **Completed** |
| **`#9`** End/Start of Month | `t.set({ month: 'end' })` | `calendar/`: `startOfMonth`, `endOfMonth` *(accepting `PlainYearMonth`, `PlainDate`, `ZonedDateTime`, `Tempo`)* | Phase 2 (Optional) |
| **`#28`** RFC 7231 HTTP-Dates | `ParseModule` / `FormatModule` | `format/` or `http/`: `formatHttpDate`, `parseHttpDate` | Phase 2 (Optional) |
| **`#34`** Relative Time Formatting | `t.relative()` | `intl/`: `formatRelativeTime` *(thin `Intl.RelativeTimeFormat` wrapper)* | Phase 2 (Optional) |
| **`#33`/`#40`** Epoch Seconds/Micros | `t.epoch.{ss,us}` | `support/` or `epoch/`: `toEpochSeconds`, `fromEpochSeconds`, `toEpochMicroseconds` | Phase 2 (Optional) |

---

## 4. Verification & Testing Plan

### Unit Tests
1. **`packages/library/test/interval.iterate.test.ts`** (Phase 1):
   - `each({ days: 1 })` across DST spring-forward / fall-back transitions.
   - `each({ months: 1 })` starting `Jan 31` (`Jan 31 → Feb 28 → Mar 31 → Apr 30`, zero drift).
   - `splitBy({ weeks: 1 })` contiguous `abuts()` chunks and final-chunk clamping.
   - Open-ended `end: null` lazy iteration with early `break`; error guards for `start: null`, zero/negative steps, and non-addable endpoints.
2. **`packages/tempo/test/compare.predicates.test.ts`** (Phase 1):
   - Instant precision (`epoch.ns`), mixed time zones, unit granularity (`'day'`, `'month'`, `'year'`, `'time'`, `{ unit, timeZone }`) across `t.is.{before, after, same, sameOrBefore, sameOrAfter}`.
   - `t.is.between`: all 4 `Tempo.enums.BOUNDS` modes (`halfOpen` `'[)'`, `inclusive` `'[]'`, `exclusive` `'()'`, `leftOpen` `'(]'`), `{ unit, bounds }` options bag, `Interval` & open-ended `{ start, end }` span overloads, and `start > end` → `false`.
   - Built-in state checks: `leapYear()` (2024 vs 2026), `weekend()` / `weekday()` (including Fri–Sat locale like `ar-SA`), `today()`, `past()`, `future()`, and `dst()` (summer vs winter in `Australia/Sydney` / `America/New_York`, and `false` in `UTC`).
   - Extensible `config.registry.predicates`: 0-arg & parameterized custom predicates, sandbox isolation via `Tempo.extend()`, built-in overwrite protection, and unsafe-key rejection.
   - Invalid operands returning `false` without throwing, plus lazy memoization identity (`t.is === t.is`, `Object.isFrozen(t.is)`).
3. **Phase 2 tests**:
   - Duration scaling (positive, negative, fractional clock units, divide-by-zero / `NaN` guards).
   - Month/year rounding midpoints (leap vs. common years, 28/30/31-day months) and DST `'unique' | 'ambiguous' | 'nonexistent'` diagnostics.

### Documentation & Build Validation
- **New Core Concepts Guide (`packages/tempo/doc/2-core-concepts/tempo.compare.md`)**: Dedicated flagship page (*Comparisons & Predicates (`t.is`)*) wired into the VitePress sidebar alongside `Interval` and `Mutate`, structured cleanly around:
  1. `Tempo.compare(a, b, unit?)` (sorting arrays via `[t1, t2, t3].sort(Tempo.compare)` and unit-granular ordering).
  2. `Tempo.equals()` & `t.equals(other, unit?)` (instant & unit-granular value equality).
  3. The `t.is.*` namespace: relational comparisons (`before`, `after`, `same`, `sameOrBefore`, `sameOrAfter`), `between()` with `Tempo.enums.BOUNDS` and `Interval` / `{ start, end }` overloads, the 7 built-in calendar/state checks (`leapYear`, `weekend`, `weekday`, `today`, `past`, `future`, `dst`), and extensible `config.registry.predicates` + `TempoPredicateRegistry`.
- **Cross-link in `packages/tempo/doc/3-extending-tempo/tempo.registry.md`**: Document `registry.predicates` alongside `layouts`, `formats`, `tokens`, and `modifiers`, linking to `tempo.compare.md`.
- Update `packages/tempo/doc/2-core-concepts/tempo.interval.md` *(completed for `each()` / `splitBy()`)* and `v5.x.md` / `CHANGELOG.md` with verified runnable snippets.
- Run:
  - `npm run build --workspace=@magmacomputing/library`
  - `npm run build --workspace=tempo-kit`
  - `npm test --workspace=@magmacomputing/library`
  - `npm test --workspace=tempo-kit`
  - `npm run docs:build --workspace=tempo-kit`
