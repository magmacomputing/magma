# Format Utilities

This directory contains a lightweight, zero-dependency formatter for native `Temporal` values, `Tempo` instances, `Date` objects, ISO strings, and epoch timestamps.

## Exported Functions

### `format`

Formats a `Temporal` value (or compatible date input) using `{token:modifier}` placeholders without depending on `tempo-kit`.

```typescript
function format(
  input: FormatInput,
  template: string,
  options?: FormatOptions,
): string;
```

**Options (`FormatOptions`):**
- `locale?: string` — BCP 47 locale tag used for localized month, weekday, time zone, and ordinal formatting. Defaults to the instance's locale (when a `Tempo` is passed) or the environment locale.
- `timeZone?: string` — IANA time zone used when coercing `Instant`, `Date`, epoch timestamps, or offset-less timestamps. Plain `Temporal` values (`PlainDate`, `PlainDateTime`, `PlainYearMonth`, `PlainMonthDay`, `PlainTime`) retain their calendar fields without timezone shifting.

**Supported Tokens (Native `Temporal` Getters):**
- **Date:** `year`, `month`, `monthCode`, `day`, `dayOfWeek`, `dayOfYear`, `weekOfYear`, `daysInMonth`, `daysInYear`, `era`, `eraYear`, `calendarId`
- **Time:** `hour`, `minute`, `second`, `millisecond`, `microsecond`, `nanosecond`
- **Zone:** `offset`, `timeZoneId`

Unknown tokens or getters missing on a partial type (e.g., `{year:4}` on a `PlainTime`) are left intact verbatim, including their modifiers.

**Supported Modifiers:**
- **Zero-padding width:** `:2`, `:3`, `:4` (e.g., `{month:2}`, `{millisecond:3}`)
- **Case:** `:upper`, `:lower`, `:title`
- **Localized width (`Intl.DateTimeFormat`):** `:short`, `:long`, `:narrow` (for `month`, `dayOfWeek`, and `timeZoneId`; `narrow` maps to `short` for `timeZoneName`)
- **Ordinal (`:ord`):** `en*` locales only (`st`, `nd`, `rd`, `th`). Non-English locales return the plain number.

**Examples:**

```typescript
import { format } from 'tempo-fns';
// or tree-shaken subpath:
// import { format } from 'tempo-fns/format';

format(Temporal.PlainDate.from('1957-05-20'), '{year}-{month:2}-{day:2}');
// => '1957-05-20'

format(Temporal.PlainDate.from('1957-05-20'), '{month:long} {day:ord}, {year}', { locale: 'en-US' });
// => 'May 20th, 1957'

format(Temporal.PlainMonthDay.from('02-29'), '{month:2}-{day:2} ({month:long})', { locale: 'en-US' });
// => '02-29 (February)'

format(Temporal.Instant.from('2026-06-21T02:00:00Z'), '{year}-{month:2}-{day:2} {hour:2}:{minute:2}', {
  timeZone: 'Australia/Sydney',
});
// => '2026-06-21 12:00'
```

::: tip When to use `tempo-kit/format`
For `#term` hooks, custom registered layouts, the no-mask proxy API (`Tempo.format(pd).yearMonthDay`), or fuller multi-locale modifiers (such as `:genitive`), use `tempo-kit/format`.
:::
