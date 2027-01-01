# JS-Joda Parity Implementation Plan

> **Date:** 2027-01-02  
> **Status:** Planning / Decision-Ready (no code changes yet)  
> **Source audit:** `user/plan/specialist-library-gap-audit.md`  
> **Already closed natively by `Temporal`:** Separate strict types (`PlainDate`, `PlainTime`, `Instant`, `Duration`, `ZonedDateTime`).

---

## Summary Matrix

| # | Feature | Target Package | Target Location | Effort | Bundle Impact | Recommendation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `Interval.engulfs()` & `Interval.gap()` (optional `difference()`) | `tempo-lib` | `packages/library/src/common/scheduling/interval.class.ts` | **Tiny** | Minimal (~0.3 KB) | **Pursue** — natural complements to `overlaps()`, `abuts()`, `intersection()`, `union()` |
| 2 | Temporal adjusters (`lastBusinessDayOfMonth`, `nthWeekdayOfMonth`, `nextOrSameWeekday`) | `tempo-fns` | `packages/functions/src/business/` & `calendar/` | **Small** | Minimal (~0.5 KB, tree-shakeable) | **Pursue** — pure, high payroll/billing/scheduling value (0 KB if unused) |
| 3 | Strict separate types (`LocalDate`, `Period`, etc.) | Native `Temporal` | Already built in | *Done* | 0 KB | **Already solved natively** |

---

## 1. Interval Algebra: `engulfs()` & `gap()` (and optional `difference()`)

### Why It Matters
`Interval` (`packages/library/src/common/scheduling/interval.class.ts`) already ships:
- `Interval.from()`, `clamp()`, `overlaps()`, `abuts()`, `intersection()`, `union()`, `each()`, `splitBy()`.

The two classic ThreeTen-Extra / JS-Joda helpers missing are:
- **`engulfs(other)`**: `boolean` — returns `true` when `this` fully encloses `other` (half-open `[start, end)` semantics, respecting open-ended `null` bounds).
  - Example: `quarter.engulfs(month)` → `true`
- **`gap(other)`**: `Interval | null` — returns the empty half-open interval strictly between two disjoint, non-abutting intervals, or `null` if they overlap or abut.
  - Example: `morningSlot.gap(afternoonSlot)` → `[12:00, 13:00)` (lunch break / free slot)
- **`difference(other)`** *(optional discussion)*: returns `Interval[]` (0, 1, or 2 pieces after subtracting `other` from `this`). Useful for blackout windows, though slightly more edge cases around `null` unbounded endpoints.

### Modules / Packages Affected
- `packages/library/src/common/scheduling/interval.class.ts` — add `engulfs()`, `gap()`, (and `difference()` if approved).
- Tests: `packages/library/test/` (interval unit tests covering bounded, open-ended `null`, abutting, overlapping, and identical intervals).
- Docs: `packages/tempo/doc/2-core-concepts/tempo.interval.md` + `packages/library/CHANGELOG.md`.

---

## 2. Temporal Adjusters in `tempo-fns`

### Why It Matters
`tempo-fns/business` already has `isBusinessDay`, `nextBusinessDay`, `prevBusinessDay`, `addBusinessDays`, `businessDaysBetween`, and `calendar` has `startOfMonth` / `endOfMonth`. Adding 3 pure adjuster functions closes the most common JS-Joda `TemporalAdjusters` payroll/billing/scheduling rules:

- **`lastBusinessDayOfMonth(date, options?)`** (`business/businessDays.ts`)
  - Steps back from `endOfMonth(date)` until `isBusinessDay()` matches (respecting weekends & optional holiday lists).
  - Classic payroll / invoice-due-date rule.
- **`firstBusinessDayOfMonth(date, options?)`** *(optional companion)*
  - Steps forward from `startOfMonth(date)` until `isBusinessDay()` matches.
- **`nthWeekdayOfMonth(yearOrDate, monthOrOpts, ...)`** (`calendar/`)
  - e.g. *3rd Friday of month* (options expiry), *4th Thursday of November* (US Thanksgiving), *last Monday of month* (`n = -1`).
- **`nextOrSameWeekday(date, weekday)`** (`calendar/`)
  - Returns `date` if it already matches `weekday` (ISO `1..7`), otherwise advances to the next matching weekday.

*(Per the established package bar, these live in `tempo-fns` — pure, tree-shakeable, 0 KB if unused — without expanding `tempo-kit`'s core class surface.)*

### Modules / Packages Affected
- `packages/functions/src/business/businessDays.ts` + `index.ts` — `lastBusinessDayOfMonth` (and optional `firstBusinessDayOfMonth`).
- `packages/functions/src/calendar/adjusters.ts` (new) + `index.ts` — `nthWeekdayOfMonth`, `nextOrSameWeekday`.
- `packages/functions/src/index.ts` — re-export.
- Tests: `packages/functions/test/business/` + `packages/functions/test/calendar/`.
- Docs: `packages/functions/CHANGELOG.md`.

---

## Suggested Execution Order (If Approved)

1. **Batch A (Tiny):** `Interval.engulfs()` & `Interval.gap()` (plus `difference()` if approved) in `tempo-lib`.
2. **Batch B (Small):** `lastBusinessDayOfMonth` / `firstBusinessDayOfMonth` + `nthWeekdayOfMonth` / `nextOrSameWeekday` in `tempo-fns`.
