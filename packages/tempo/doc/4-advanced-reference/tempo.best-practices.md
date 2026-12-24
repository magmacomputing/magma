# Best Practices & Patterns

Opinionated guidance for keeping **Tempo** fast, deterministic, and easy to maintain in production applications. For full API signatures and option details, follow the linked guides in each section.

---

## Bundle & Runtime Efficiency

### Use `tempo-kit/lite` for Tree-Shaken Builds
The default `tempo-kit` entrypoint registers all standard modules and civic terms upfront. When bundle size matters (edge workers, browser widgets, or libraries wrapping Tempo), import from `tempo-kit/lite` and opt in only to the modules you actually need:

```typescript
import { Tempo } from 'tempo-kit/lite';
import { FormatModule } from 'tempo-kit/format';

Tempo.use(FormatModule);

const label = new Tempo('2026-05-15').format('{dd} {mon} {yyyy}');
```

👉 **Learn More:** [Modules & Modularity](../3-extending-tempo/tempo.modularity.md)

### Keep Hot Formatting Paths Off `Intl`
Without a localization or width modifier (`:locale`, `:long`, `:short`, `:narrow`), Tempo resolves month and weekday names from its built-in English tables with zero `Intl.DateTimeFormat` overhead. Reserve localization modifiers for user-facing display strings, and keep machine-readable logs, filenames, and cache keys on unlocalized tokens:

```typescript
// Fast built-in table (ideal for logs, keys, ISO-like output)
t.format('{yyyy}-{mm}-{dd}_{hh}-{mi}-{ss}');

// Opt into Intl only for localized UI output
t.format('{wkd:long}, {dd} {mon:long} {yyyy}');
```

For repeated localized patterns, register them once under `registry.formats` in `Tempo.init()`.

👉 **Learn More:** [Smart Formatting Guide](../2-core-concepts/tempo.format.md)

### Seed Glossaries for Repeated Static Terms
If your application repeatedly parses fixed domain milestones (fiscal starts, board reviews, release cutoffs), seed them into `Tempo.cache` as a static `Map` for $O(1)$ lookup without invoking the regex parser.

```typescript
Tempo.init({
  cache: new Map([
    ['fy26-start', '2026-07-01T00:00:00Z'],
    ['fy26-end', '2027-06-30T23:59:59Z'],
  ]),
});
```

👉 **Learn More:** [Cache Management](./tempo.cache.md)

---

## Determinism & Timezone Hygiene

### Anchor Relative Dates in Tests and Batch Jobs
Unanchored expressions like `'yesterday'`, `'next Friday'`, or `t.until(...)` shift with the system clock. Always pass an explicit anchor (or fixed `Tempo` instance) in tests, reports, and backfill scripts so results are reproducible.

### Use a Fixed Frame for Unit-Granularity Sorting
`dates.sort(Tempo.compare)` compares exact instants and is safe across mixed timezones and calendars. When sorting by a coarser unit (`'day'`, `'month'`, etc.), pass an explicit `{ timeZone, calendar }` so the comparator stays symmetric regardless of initial array order:

```typescript
dates.sort((a, b) =>
  Tempo.compare(a, b, { unit: 'day', timeZone: 'UTC', calendar: 'iso8601' }),
);
```

*(Using `anchor: dates[0]` works when the first item defines your reference zone, though reordering the input array can change which element acts as the anchor.)*

👉 **Learn More:** [Comparisons & Predicates](../2-core-concepts/tempo.compare.md)

### Prefer Dedicated ISO Week Tokens for Invariant Boundaries
When `localeInfo: true` is enabled, `{ week: 'start' }` adapts to the active locale (e.g. Sunday in `en-US`, Saturday in `ar-EG`). Use `isoWeek` or `woy` whenever business logic requires strict Monday–Sunday ISO 8601 weeks regardless of user locale:

```typescript
t.set({ isoWeek: 'start' }); // Always Monday 00:00:00
```

👉 **Learn More:** [Mutation & Math](../2-core-concepts/tempo.mutate.md)

---

## Production Patterns

### Multi-Tenant Context via Functional Options
Supply functions for `timeZone`, `locale`, `calendar`, or `sphere` when context lives in request-scoped storage (such as Node's `AsyncLocalStorage`). Tempo evaluates each supplier at instantiation time and freezes the resulting instance:

```typescript
import { AsyncLocalStorage } from 'node:async_hooks';

const ctx = new AsyncLocalStorage<{ timeZone: string; locale: string }>();

const t = new Tempo('now', {
  timeZone: () => ctx.getStore()?.timeZone ?? 'UTC',
  locale: () => ctx.getStore()?.locale ?? 'en-US',
});
```

👉 **Learn More:** [Configuration Guide](../2-core-concepts/tempo.config.md)

### Isolate Tenant Configurations with `Tempo.extend()`
Avoid mutating global `Tempo.init()` defaults per request in multi-tenant servers or libraries. Create an isolated sandbox subclass via `Tempo.extend()` instead.

*(Note: `Tempo.cache` glossary entries merge into the parent's shared cache, so `Tempo.extend()` alone does not isolate tenant-specific glossary keys.)*

👉 **Learn More:** [Sandbox Factory](./sandbox-factory.md)

### Convert at I/O Boundaries
Keep `Tempo` instances inside domain logic and convert to native `Temporal` types or ISO strings at database, HTTP, and JSON boundaries instead of passing legacy `Date` objects through your codebase:

```typescript
const payload = {
  occurredAt: t.toInstant().toString(),     // Exact UTC instant for storage / APIs
  billingDate: t.toPlainDate().toString(),  // Calendar date without timezone drift
};
```

👉 **Learn More:** [Core Getters](../2-core-concepts/tempo.getters.md)

### Choose the Right Validation Mode
- **`mode: 'strict'`** — fail fast at API boundaries and ingestion pipelines where invalid input should raise immediately.
- **`mode: 'auto'`** *(default)* — balances validation with lazy evaluation for general application code.
- **`catch: true`** — use sparingly when you explicitly want to inspect `t.isValid` instead of handling exceptions (errors are logged in catch mode unless `silent: true` is also set).

👉 **Learn More:** [Debugging](./tempo.debugging.md)

### Clean Up Long-Lived Timers with `await using`
When driving recurring schedules or reports with `@tempo-kit/plugin-ticker`, prefer explicit resource management (`await using`) so intervals and listeners dispose automatically when scope exits:

```typescript
import { Tempo } from 'tempo-kit';
import { TickerPlugin } from '@tempo-kit/plugin-ticker';

Tempo.use(TickerPlugin);

await using polling = Tempo.ticker({ minutes: 15 });

for await (const t of polling) {
  syncSnapshot(t.iso);
}
```

*(Note: intervals longer than the 32-bit `setTimeout` limit of ~24.8 days can be capped by the runtime timer.)*

👉 **Learn More:** [Ticker Plugin Documentation](../9-plugins/ticker.index.md)
