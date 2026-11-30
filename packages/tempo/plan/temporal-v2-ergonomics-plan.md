# Implementation Plan: Idiomatic Comparison Predicates & Stepped `Interval` Iteration

> **Status**: Proposed (Future Point Release)
> **Source Reference**: https://github.com/js-temporal/proposal-temporal-v2 ([README.md](https://github.com/js-temporal/proposal-temporal-v2/blob/main/README.md) · [Issues](https://github.com/js-temporal/proposal-temporal-v2/issues))
> **Target Packages**: `tempo-kit` (`packages/tempo/`) & `@magmacomputing/library` (`packages/library/`)
> **Estimated Effort**: **~4–6 hours (~0.5–0.75 engineering days)**
> - **Comparison Predicates (`Tempo`)**: ~1.5–2 hours (implementation, overloads, unit tests)
> - **Stepped Range Iteration (`Interval`)**: ~2–3 hours (lazy generators, month-end drift & guard handling, unit tests)
> - **Docs & Verification**: ~1 hour (`tempo.interval.md`, comparison docs, `llms.txt` regeneration)
> **SemVer Classification**: **Minor (`tempo-kit` `5.0.x → 5.1.0`, `@magmacomputing/library` Minor)** — Strictly additive public methods (`isBefore`, `isAfter`, `isSameOrBefore`, `isSameOrAfter`, `isBetween` on `Tempo`; `each` and `splitBy` on `Interval`) with zero breaking changes to existing APIs.

---

## 1. Motivation & Scope

Reviewing the TC39 community wishlist in [`js-temporal/proposal-temporal-v2`](https://github.com/js-temporal/proposal-temporal-v2) highlights four frequently requested Temporal ergonomic gaps:

1. **User-supplied format parsing** — Already solved and exceeded by `ParseModule`, `Tempo.fromFormats()`, layout registries, `Intl` locale parsing, and `@tempo-kit/plugin-dialects`. *(Out of scope — no work needed.)*
2. **User-supplied format serialization** — Already solved and exceeded by `FormatModule`, modifiers, pluggable Terms, and `@tempo-kit/plugin-dialects`. *(Out of scope — no work needed.)*
3. **Idiomatic relational comparison methods** (`isBefore`, `isAfter`, `isSameOrBefore`, `isSameOrAfter`, `isBetween`) — **Valid gap.** Tempo already surpasses Temporal with unit-granular `Tempo.compare(a, b, unit?)` and `t.equals(other, unit?)`, but lacks fluent instance predicates.
4. **Stepped iteration over an `Interval`** (`each`, `splitBy`) — **Valid gap.** `Interval` already provides immutable half-open `[start, end)` set algebra (`contains`, `overlaps`, `abuts`, `intersection`, `union`), but lacks lazy range iteration.

---

## 2. Workstream A: Idiomatic Comparison Predicates on `Tempo`

### Target File
- `packages/tempo/src/tempo.class.ts`

### Proposed Public API
All five instance methods delegate directly to `Tempo.#compareWithFrame` / `Tempo.compare` and support the exact same `unit?: CompareUnit | CompareOptions` granularity as `t.equals()` (`'day'`, `'month'`, `'year'`, `'time'`, `{ unit, timeZone, calendar, anchor }`):

```typescript
// Relational predicates (also support single-arg shorthand comparing against `now`, mirroring t.equals(unit))
t.isBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
t.isAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
t.isSameOrBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;
t.isSameOrAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions): boolean;

// Range containment predicate (defaults to half-open '[)' matching Interval, configurable via inclusivity)
t.isBetween(
	start: DateTime | Options,
	end: DateTime | Options,
	unit?: CompareUnit | CompareOptions,
	inclusivity?: '()' | '[)' | '(]' | '[]', // default: '[)'
): boolean;
```

### Design & Edge-Case Rules
1. **Invalid Instances Return `false` (Consistent with `t.equals()`)**:
   - Unlike `Tempo.compare()` (which throws `RangeError` for invalid date-times to prevent corrupting `Array.prototype.sort()`), boolean predicates should return `false` when `this`, `other`, `start`, `end`, or `anchor` is invalid.
   - Internal helper `Tempo.#safeCompare(one, two, unit)` returns `-1 | 0 | 1 | null` (`null` on invalid inputs) so all five predicates remain one-liners without duplicating `try/catch` logic.
2. **Zero-Allocation Hot Path**:
   - When `unit` is omitted and both operands are valid `Tempo` instances, compare `this.epoch.ns` and `other.epoch.ns` directly (BigInt comparison, $O(1)$).
3. **`isBetween` Boundary Handling**:
   - Defaults to `'[)'` (inclusive start, exclusive end) to match `Interval.contains()` and Tempo's half-open span convention.
   - If `start > end`, returns `false` (non-empty range semantics) rather than silently swapping, keeping `a.isBetween(b, c)` unambiguous.

---

## 3. Workstream B: Lazy Stepped Iteration on `Interval`

### Target File
- `packages/library/src/common/scheduling/interval.class.ts`

### Proposed Public API
Add two lazy generator methods to `Interval<T>`:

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

### Design & Edge-Case Rules
1. **Unbounded Start / End Semantics**:
   - If `this.start === null`: throw `RangeError('Cannot iterate an Interval with an unbounded start.')` (there is no starting point to step from).
   - If `this.end === null`: `each(step)` and `splitBy(step)` yield an **open-ended lazy stream** starting at `this.start` — safe for `for (const d of openInterval.each({ days: 1 })) { if (...) break; }`.
2. **Non-Positive Step Guard (Infinite-Loop Protection)**:
   - On the first step (`next = advance(start, 1)`), verify `getNs(next) > this.#startNs`. If `getNs(next) <= this.#startNs`, throw `RangeError('Interval iteration step must be strictly positive.')`.
3. **Avoiding Calendar Month-End Drift**:
   - Naive `cursor = cursor.add({ months: 1 })` drifts: `Jan 31 → Feb 28 → Mar 28 → Apr 28`.
   - When `step` is a duration object with calendar units (`years`, `months`, `weeks`, `days`), scale the step from `this.start` by iteration index `n` (`start.add(scaleStep(step, n))`) so `Jan 31 → Feb 28 → Mar 31 → Apr 30` stays anchored to the original start day.
   - When `step` is a numeric millisecond count (or pure clock duration), advance cleanly via `add({ milliseconds: step * n })` (or `Temporal.Duration`).
4. **Type Compatibility (`Tempo` & `Temporal`)**:
   - Require `isFunction((start as any).add)`; if the endpoint type lacks `.add()` (e.g., raw epoch numbers or `Date`), throw a descriptive `TypeError`.
   - `splitBy(step)` yields `new Interval(chunkStart, chunkEnd)` where `chunkEnd` is clamped to `this.end` when `this.end !== null && getNs(next) > this.#endNs`.

---

## 4. Verification & Testing Plan

### Unit Tests
1. **`packages/tempo/test/compare.predicates.test.ts`**:
   - Instant precision: `isBefore`, `isAfter`, `isSameOrBefore`, `isSameOrAfter` across equal, earlier, and later `Tempo` instances (including sub-millisecond `epoch.ns` differences and mixed time zones).
   - Unit granularity: `'day'`, `'month'`, `'year'`, `'time'`, and `{ unit: 'day', timeZone: 'Australia/Sydney' }`.
   - `isBetween`: all four inclusivity modes (`'()'`, `'[)'`, `'(]'`, `'[]'`), default `'[)'`, and `start > end` returning `false`.
   - Invalid operands: invalid `this`, invalid `other`, and invalid `anchor` all return `false` without throwing.
2. **`packages/library/test/interval.iterate.test.ts`**:
   - `each({ days: 1 })` across DST spring-forward / fall-back transitions (verifying wall-clock preservation via `Tempo.add`).
   - `each({ months: 1 })` starting on `Jan 31` (verifying `Jan 31 → Feb 28 → Mar 31 → Apr 30` with no drift).
   - `splitBy({ weeks: 1 })` verifying contiguous `abuts()` chunks and final-chunk clamping to `interval.end`.
   - Open-ended `end: null` lazy iteration with early `break`.
   - Error guards: `start: null`, zero duration `{ days: 0 }`, negative duration `{ days: -1 }`, and non-addable endpoints.

### Documentation & Build Validation
- Update `packages/tempo/doc/` comparison and interval guides with verified runnable snippets.
- Run:
  - `npm run build --workspace=@magmacomputing/library`
  - `npm run build --workspace=tempo-kit`
  - `npm test --workspace=@magmacomputing/library`
  - `npm test --workspace=tempo-kit`
  - `npm run docs:build --workspace=tempo-kit`
