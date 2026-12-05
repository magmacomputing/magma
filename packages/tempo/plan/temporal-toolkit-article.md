# The Temporal Toolkit You Didn't Know You Needed

> **Draft Scaffold** · Target outlets: DEV.to / Hacker News / Reddit (`r/javascript`, `r/typescript`)
> **Tone:** Relaxed, developer-to-developer, code-first, honest about trade-offs (no hype fluff).

---

## 1. The Hook: `Temporal` Fixed `Date`, Now What?

- Most JS devs know `Date` was broken (0-indexed months, accidental mutability, timezone pain) and `Temporal` is the real fix.
- **The catch:** `Temporal` is intentionally a low-level spec. Out of the box, you still have to build your own formatting masks, custom date parsing, readable comparisons, stepped date-range iteration without month-end drift, and domain calendars (fiscal quarters, DST transitions, business days).
- You *don't* want another Moment.js wrapper around `Date`. You want a toolkit built **natively on `Temporal`** from day one.
- Enter **`tempo-kit`** (the fluent, immutable engine) and **`tempo-fns`** (the zero-dependency functional companion for raw `Temporal.*` types).

---

## 2. What Makes Tempo Feel Different (6 Concrete Wins)

### Win 1: Immutable, `Temporal`-Native, & Readable
- Every `Tempo` instance is `Object.freeze()`d and backed by `Temporal.ZonedDateTime`.
- Readable token formatting without memorizing single-letter Moment/LDML collisions:

```typescript
import { Tempo } from 'tempo-kit';

const launch = new Tempo('2026-12-04T09:00:00', {
  timeZone: 'Australia/Sydney',
  locale: 'en-AU',
});

launch.format('{wkd}, {dd} {mmm} {yyyy}'); // → 'Friday, 04 Dec 2026'
```

### Win 2: Predicates That Read Like English (`t.is.*`) *(New in v5.1)*
- Lazy-memoized, zero-overhead when unused, and locale/calendar-aware:

```typescript
launch.is.weekend(); // → false (automatically uses [5, 6] for ar-SA, [6, 7] for en-AU)
launch.is.dst();     // → true (Sydney summer)
launch.is.between('2026-12-01', '2027-01-01'); // → true (half-open [) by default)
```

- Plus extensible `registry.predicates` so your app can define domain checks like `t.is.payday()` cleanly inside an isolated `Tempo.extend()` sandbox.

### Win 3: Stepped Iteration Without Month-End Drift (`Interval`)
- The classic billing-cycle bug: `Jan 31 + 1 month = Feb 28`, then `Feb 28 + 1 month = Mar 28` (oops, you lost the 31st).
- `Interval.each()` scales cumulatively from `start` so `Jan 31 → Feb 28 → Mar 31` stays anchored:

```typescript
import { Tempo, Interval } from 'tempo-kit';

const billing = new Interval(
  new Tempo('2026-01-31T00:00:00Z'),
  new Tempo('2026-04-30T00:00:00Z'),
);

[...billing.each({ months: 1 })].map(d => d.format('{yyyy}-{mm}-{dd}'));
// → ['2026-01-31', '2026-02-28', '2026-03-31']
```

### Win 4: Registry + Plugins (Keep Core Lean, Extend Everything)
- **Registry (`Tempo.init({ registry })`)**: Declaratively add custom parse layouts, format masks, localized number/weekday words, and custom `t.is.*` predicates without monkey-patching globals.
- **Modular Subpaths & Plugins**:
  - Need minimal bundle size? Use `tempo-kit/core`.
  - Need DST transition windows ("days until clocks change")? Opt in to `DstTerm` (`tempo-kit/terms/daylight`):

```typescript
import { Tempo } from 'tempo-kit';
import { DstTerm } from 'tempo-kit/terms/daylight';

Tempo.use(DstTerm);

const now = new Tempo('2026-12-04T09:00:00', { timeZone: 'Australia/Sydney' });
now.term.dst;                                   // → 'DST'
now.term.daylight.offset;                       // → '+11:00'
now.term.daylight.span.end.format('{yyyy}-{mm}-{dd}'); // → '2027-04-04' (next clock change)
```

- Need public holidays, astronomical sun/moon/tides, or cultural calendars? Drop in `@tempo-kit/plugin-*` only where needed.

### Win 5: Keep Your Existing Format Masks (`@tempo-kit/plugin-dialects`)
- The #1 reason devs bounce off a new DateTime library is *"I don't want to learn another format-token syntax or rewrite 200 existing masks."*
- `@tempo-kit/plugin-dialects` lets you keep your existing **Moment/Day.js, Unicode LDML/Luxon, POSIX `strftime`, Go, PHP, .NET, MySQL, or Oracle** masks—or translate them to native Tempo tokens on the fly:

```typescript
import { Tempo } from 'tempo-kit';
import { DialectsPlugin } from '@tempo-kit/plugin-dialects';

Tempo.init({ dialect: 'moment', plugins: [DialectsPlugin] });

const t = new Tempo('2026-12-04T09:00:00Z');
t.format('YYYY-MM-DD');                         // → '2026-12-04' (default 'moment')
t.format('%Y-%m-%d', { dialect: 'strftime' });  // → '2026-12-04' (per-call override)

Tempo.dialects.explain('MMM Do, YYYY', { dialect: 'moment' }).pattern;
// → '{mmm} {dd:ord}, {yyyy}'
```

### Win 6: Neuro-Symbolic Natural Language Parsing (`@tempo-kit/plugin-ai`)
- *Great developer hook for HN/DEV:* **LLMs are great at cultural rules and terrible at calendar math.**
- If you ask an LLM for *"the Friday before Melbourne Cup next year"*, it knows Melbourne Cup is the 1st Tuesday of November — and then frequently hallucinates the weekday of Nov 1st and subtracts the wrong number of days.
- `@tempo-kit/plugin-ai` splits the job: the LLM emits a semantic **`plan`** (*1st Tuesday of Nov 2027 → step back to Friday*), and **Tempo computes the exact `Temporal` date** (`Fri, 2027-10-29`).

---

## 3. Don't Want a Class Wrapper? Use `tempo-fns`

- Acknowledge the elephant in the room: *some devs just want pure, tree-shakeable functions over native `Temporal.*` objects* (like `date-fns`, but for `Temporal`).
- **`tempo-fns` (`v1.3.0`)** has **zero runtime dependency on `tempo-kit`** and accepts `Temporal.*`, `Date`, ISO strings, or `Tempo` directly:

```typescript
import { eachInterval, startOfMonth, endOfMonth } from 'tempo-fns';

startOfMonth('2024-02').toString(); // → '2024-02-01'
endOfMonth('2024-02').toString();   // → '2024-02-29'

[...eachInterval(
  Temporal.PlainDate.from('2026-01-31'),
  Temporal.PlainDate.from('2026-04-30'),
  { months: 1 },
)].map(d => d.toString());
// → ['2026-01-31', '2026-02-28', '2026-03-31']
```

---

## 4. Honest Trade-Offs (Before You Adopt)
- **Not a 2 KB toy**: If all you ever need is `date.toISOString().slice(0, 10)`, you don't need `tempo-kit` (reach for `tempo-fns` or raw `Temporal`).
- **`Temporal` polyfill weight**: Until `Temporal` ships natively in every target browser/runtime you support, you'll include `@js-temporal/polyfill` (though Tempo detects native `globalThis.Temporal` automatically when present).
- **Short getters convention**: Tempo uses two-letter getters (`.yy`, `.mm`, `.dd`, `.hh`, `.mi`, `.ss`) instead of `.year`/`.month` — takes 5 minutes to get used to, then saves a ton of typing.

---

## 5. Call to Action & Links
- **Try it live in the browser (no install):** [Online REPL](https://tempo-kit.web.app/repl/)
- **Docs & Cookbooks:** [tempo-kit.web.app](https://tempo-kit.web.app/)
- **Install:** `npm install tempo-kit` · `npm install tempo-fns`
- **Feedback & Bugs:** Drop a comment below, start a thread in [GitHub Discussions](https://github.com/magmacomputing/magma/discussions), or file a bug/feature request on [GitHub Issues](https://github.com/magmacomputing/magma/issues).

---

## Notes for Next Iteration
- [ ] Pick target outlet first (HN *"Show HN"* prefers shorter, punchier prose + live REPL link; DEV.to / Hashnode works well with this full walkthrough + benchmarks/examples).
- [ ] Decide whether to include a short *"Show HN"* intro paragraph about *why* you built it over `Temporal`.
- [ ] Optionally add a tiny before/after snippet for `Tempo.extend()` sandbox isolation (e.g. multi-tenant fiscal years or custom 4-day workweek `weekend` predicate).

Ran check article drafts for URLs and version
Analyzed temporal-toolkit-article.draft.md:L1-40
Analyzed temporal-toolkit-article.md:L1-40


### Next Steps to Publish & Share

1. **Publish the canonical article on DEV.to (or Hashnode)**:
   - Post the full prose article with tags `#javascript`, `#typescript`, `#temporal`, and `#webdev`. Having one canonical article URL makes sharing on other forums much cleaner.
2. **Share tailored posts on developer forums** (avoiding identical copy-pastes):
   - **`r/typescript` & `r/javascript`**: Short text post explaining the gap between low-level `Temporal` and day-to-day app needs (formatting, `Interval.each`, `t.is.*` predicates), linking to the DEV.to article and `tempo-kit.web.app/repl/`.
   - **Hacker News (`Show HN`)**: Factual title like `Show HN: Tempo-kit – An immutable date-time toolkit built natively on Temporal`, pointing to `https://tempo-kit.web.app/` with a concise maker comment on architectural choices.
   - **EchoJS / Bluesky / X**: Brief post with one 4-line code snippet (`t.is.*` or `Interval.each`) and the article link.
