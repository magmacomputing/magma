# Day.js Parity Implementation Plan

> **Date:** 2026-12-31  
> **Status:** Planning / Decision-Ready (no code changes yet)  
> **Source audit:** `user/plan/feature-parity-gap-audit.md`  
> **Already closed in `v5.4.0`:** `Tempo.min()`, `Tempo.max()`, `t.clamp()`, `t.since({ calendarUnit })`, and `tempo-fns` `formatRelative()` / `formatDistanceToNow()`.

---

## Summary Matrix

| # | Feature | Target Package | Target Location | Effort | Bundle Impact | Recommendation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Calendar strings (`t.calendar()` / `formatCalendar()`) | `tempo-kit` & `tempo-fns` | `module.format.ts`, `functions/src/format/` | **Small–Med** | Small (~0.6–1.0 KB) | **Pursue** (the one genuine remaining Day.js UX gap) |
| 2 | `fromNow()` / `toNow()` / `from(other)` aliases | Docs only | Migration guide (`t.since()` + `formatDistanceToNow()`) | **Tiny** | 0 KB | **Won't do (doc mapping only)** |
| 3 | Zero-setup `YYYY-MM-DD` tokens | Docs only | Intentional `{yyyy}` + `@tempo-kit/plugin-dialects` | **None** | 0 KB | **Keep as-is** |
| 4 | Unmatchable moats (~2 KB size, SO corpus, LLM ubiquity) | *N/A* | Not a feature target | *N/A* | *N/A* | **N/A** |

---

## 1. Calendar Strings (`t.calendar()` / `formatCalendar()`)

### Why It Matters
Outputs human-friendly combined day + clock strings in one call — heavily used in chat apps, activity feeds, notifications, and email UIs:
- Same day → `"Today at 2:30 PM"`
- `-1` day → `"Yesterday at 9:00 AM"`
- `+1` day → `"Tomorrow at 4:15 PM"`
- Within ±6 days → `"Last Friday at 2:30 PM"` / `"Friday at 2:30 PM"`
- Otherwise → `"06/15/2026"` (localized date via `Intl.DateTimeFormat`)

### Scope & Placement
- **`tempo-kit`**: Method on **`FormatModule`** (`t.calendar(base?, options?)`), reusing Tempo's existing `t.format()` and `Intl.RelativeTimeFormat` (`getRelativeTime` with `numeric: 'auto'`) for `"today"` / `"yesterday"` / `"tomorrow"` (localized automatically — **zero static locale tables!**).
- **`tempo-fns`**: Standalone pure **`formatCalendar(date, baseDate?, options?)`** in `packages/functions/src/format/`.

### Modules / Packages Affected
- `packages/tempo/src/module/module.format.ts` — add `calendar(base?, options?)` instance method.
- `packages/tempo/src/tempo.type.ts` — add `CalendarFormatOptions` (`timeFormat?`, `sameElse?`, `locale?`, `labels?` overrides).
- `packages/functions/src/format/` — add `calendar.ts` (`formatCalendar`) and re-export from `index.ts` and `packages/functions/src/index.ts`.
- Tests: `packages/tempo/test/instance/instance.format.test.ts` (or new `instance.calendar.test.ts`) + `packages/functions/test/format/calendar.test.ts`.
- Docs: `packages/tempo/doc/2-core-concepts/tempo.format.md` + `tempo.cookbook.md`.

### Open Design Decisions
- Keep default time string locale-aware via `Intl.DateTimeFormat` (e.g. `2:30 PM` in `en-US`, `14:30` in `en-GB`), with optional override via `{ timeFormat: '{hh}:{mi}' }`.
- Confirm whether `t.calendar()` should accept a custom `formats` map like Day.js (`sameDay`, `nextDay`, `lastDay`, `nextWeek`, `lastWeek`, `sameElse`) or stay simpler.
- Note: Day.js uses `en` fallback strings; Tempo should stay **`Intl`-native** so non-English locales work out of the box with zero bundle bloat.

---

## 2. `fromNow()` / `toNow()` / `from(other)` Aliases *(Recommend: Won't Do)*

- **`tempo-kit`** already covers this via `t.since()` (including `{ calendarUnit: 'day' | 'month' | 'year' }`, `rtfStyle`, `rtfNumeric`).
- **`tempo-fns`** already ships `formatDistanceToNow()` and `formatRelative()`.
- Adding `fromNow()` / `toNow()` / `from()` would duplicate `t.since()` and create confusion alongside existing `Tempo.from()`.
- **Action (if agreed):** Add a compact 4-row Day.js → Tempo mapping table to `dialects.migration-and-compatibility.md`.

---

## 3. Zero-Setup `YYYY-MM-DD` Tokens *(Recommend: Keep As-Is)*

- `{yyyy}-{mm}-{dd}` avoids case-collision bugs (`YYYY` vs `yyyy`, `MM` vs `mm`) and keeps core clean.
- `@tempo-kit/plugin-dialects` already supports Moment/Day.js/LDML masks out of the box when needed.

---

## Suggested Execution Order (If Approved)

1. **Batch A (Only code PR):** `t.calendar()` in `FormatModule` + `tempo-fns` `formatCalendar()`.
2. **Batch B (Docs):** Add Day.js → Tempo quick mapping table to `dialects.migration-and-compatibility.md` (alongside the existing Luxon table).
