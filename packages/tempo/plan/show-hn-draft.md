# Show HN Draft (`tempo-kit`)

> **Target window:** Tuesday–Thursday morning US Eastern (~11:00 PM–2:00 AM AEDT / early morning AEDT for US afternoon)  
> **Submit URL:** `https://news.ycombinator.com/submit`

---

## 1. Title (78 chars)

```text
Show HN: Tempo-kit – An immutable date-time toolkit built natively on Temporal
```

## 2. URL

```text
https://tempo-kit.web.app/
```

## 3. Maker Comment *(post immediately after submitting)*

```text
Hi HN — I built tempo-kit (and its standalone functional companion tempo-fns) to add everyday application ergonomics on top of the ECMAScript Temporal API.

Temporal fixes Date's core traps (zero-indexed months, accidental mutation, DST bugs), but by design it's a low-level spec: Temporal.ZonedDateTime.from() only parses strict ISO/RFC 9557 strings, custom deterministic formatting requires assembling Intl.DateTimeFormat.formatToParts(), and Temporal v1 doesn't ship an Interval type or duration scaling yet.

Tempo wraps Temporal.ZonedDateTime behind an Object.freeze()'d, lazy O(1) proxy and adds:
- Regional & natural-language parsing (`new Tempo('14/08/2026 09:30')`, `new Tempo('next Friday at 5pm')`)
- Readable bracketed formatting (`dt.format('{www}, {dd} {mmm} {yyyy} {hh}:{mi}')`)
- Lazy-memoized predicates (`dt.is.weekend()`, `dt.is.dst()`, `dt.is.between(...)`)
- Drift-free `Interval.each({ months: 1 })` (avoiding Jan 31 -> Feb 28 -> Mar 28) and `duration.scale()` / `.divide()`

Honest trade-offs: the all-in-one CDN bundle is ~310 KB minified (~100 KB gzipped) because it ships the lexer, parser, Interval, formatting, and CivicTerms. If bundle size is tight, `tempo-kit/core` (~51 KB gzipped) lets you opt into modules, or `tempo-fns` gives you pure tree-shakeable functions directly on raw `Temporal.*` objects. Also, environments without native Temporal still need `@js-temporal/polyfill`.

You can try it with zero install in the browser REPL: https://tempo-kit.web.app/repl/
Source: https://github.com/magmacomputing/magma

I'd genuinely appreciate candid feedback—especially on the `{yyyy}` token syntax, TypeScript ergonomics, or anything that feels surprising coming from date-fns/Luxon/Temporal.
```
