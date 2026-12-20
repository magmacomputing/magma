# Implementation Plan: Standalone `format()` in `tempo-fns`

> **Status:** Draft / Evaluation for `tempo-fns@2.0.0`  
> **Scope:** `packages/functions/src/format/` (plus subpath export `tempo-fns/format`)

---

## 1. Goal

Add a lean, tree-shakeable, zero-`tempo-kit`-dependency `format(input, template, options?)` function to `tempo-fns` that formats native `Temporal` values (and `TempoLike` instances) using Tempo-style `{token:modifier}` braces.

```ts
import { format } from 'tempo-fns';

format(Temporal.PlainDate.from('1957-05-20'), '{year}-{month:2}-{day:2}');
// => '1957-05-20'

format(Temporal.PlainDate.from('1957-05-20'), '{month:long} {day:ord}, {year}', { locale: 'en-US' });
// => 'May 20th, 1957'
```

### Non-Goals (Belongs in `tempo-kit/format`)
- `#term` hooks and custom registered layouts/formats
- No-mask proxy API (`Tempo.format(pd).yearMonthDay`)
- Heavy niche modifiers (`:genitive`, `:gen`, `:roman`, `:dots`, etc.)
- `plugin-dialects` integration (see §2)

---

## 2. Architecture Questions

### Should it hook into `@tempo-kit/plugin-dialects`?
**No.**
- `tempo-fns` must remain strictly standalone and zero-dependency; hooking into `plugin-dialects` would invert the dependency direction (`tempo-fns` → `tempo-kit` plugin).
- `@tempo-kit/plugin-dialects` already owns dialect mask translation (LDML/Oracle/strftime → Tempo). Consumers who need dialect tokens should use `Tempo.dialects.format(...)` instead.

### Should it accept a `Tempo` instance as the first argument?
**Yes — via `TempoLike`, with zero `tempo-kit` import.**
- Reuse the existing `unwrapTemporal()` / `isTempo()` helpers in `packages/functions/src/support/`.
- When a `TempoLike` instance is passed, unwrap its underlying `Temporal.ZonedDateTime` (via `input.zdt ?? input.toDateTime()`) and optionally default `locale` from `input.config?.locale` if `options?.locale` is not supplied.
- Also support `Temporal.ZonedDateTime`, `Temporal.PlainDateTime`, `Temporal.PlainDate`, `Temporal.PlainTime`, `Temporal.PlainYearMonth`, `Temporal.PlainMonthDay`, and `Temporal.Instant` (plus optional `Date` / ISO string via `coerceZonedDateTime` if desired — see §5).

### Should it accept Tempo-style tokens?
**Yes — a focused core set alongside Temporal's native getter names.**
- Do **not** use object spread (`{ ...temporal }`): `Temporal` properties are **prototype getters**, not own enumerable properties, so spreading yields `{}`.
- Use an explicit, safe allowlist token map that reads getters directly from the input without coercing everything to `ZonedDateTime`:
  - **Native Temporal getters:** `year`, `month`, `monthCode`, `day`, `dayOfWeek`, `dayOfYear`, `weekOfYear`, `daysInMonth`, `daysInYear`, `hour`, `minute`, `second`, `millisecond`, `microsecond`, `nanosecond`, `offset`, `timeZoneId`, `calendarId`, `era`, `eraYear`.
  - **Common Tempo shorthand aliases (optional small map):** `yyyy`, `yy`, `mm`, `dd`, `hh`, `mi`, `ss`, `mon` / `mmm`, `wkd` / `www`, `tz`.
  - Unknown tokens (or getters missing on a partial type like `PlainTime` asking for `{year}`) leave the literal `{token}` intact.

---

## 3. Initial Modifier Set (Lean v1)

Keep modifiers small, predictable, and zero-table:
- **Zero-padding / width:** `:2`, `:3`, `:4` (or `:pad` / `:0` if needed)
- **Case:** `:upper`, `:lower`, `:title`
- **Localized width (via cached `Intl.DateTimeFormat`):** `:short`, `:long`, `:narrow` (for month/weekday/timezone names)
- **Ordinal:** `:ord` (using `Intl.PluralRules` for locale-aware English/fallback suffixes)

---

## 4. Reuse Inside `packages/functions/src/support/`

- `getLocale()` (`packages/functions/src/support/intl.ts`) — resolve locale option or environment default
- Cached `Intl.DateTimeFormat` helper in `intl.ts` — avoid instantiating DTF per token
- `isTempo()`, `isTemporal()`, `unwrapTemporal()` (`packages/functions/src/support/assert.ts`, `temporal.ts`)

No imports from `tempo-kit` or `tempo-lib`.

---

## 5. Open Decisions Before Implementation

1. **Token surface:** Support **both** Temporal getter names (`{year}-{month}-{day}`) and Tempo short aliases (`{yyyy}-{mm}-{dd}`), or strictly native getter names only?
2. **Input coercion:** Accept only `Temporal` + `TempoLike`, or also `Date` / ISO strings via `DateInput`?
3. **Ordinal (`:ord`):** Keep English-only suffix table (`st`/`nd`/`rd`/`th`) for minimum bundle size, or use `Intl.PluralRules`?
4. **Release target:** Ship inside `tempo-fns@2.0.0` (while `2.0.0` is still unpublished) or defer to `2.1.0` so `2.0.0` stays a pure `ESNext.Temporal` types release?

---

## 6. Proposed Files & Tests

- `packages/functions/src/format/format.ts` — core `format()` implementation
- `packages/functions/src/format/index.ts` — barrel export
- `packages/functions/src/index.ts` — re-export `format` (and `FormatOptions`)
- `packages/functions/package.json` — add `"./format"` subpath export
- `packages/functions/test/format/format.test.ts` — cover all 7 `Temporal` types, `TempoLike`, missing getters on partial types, modifiers, locale formatting, and unknown token passthrough
