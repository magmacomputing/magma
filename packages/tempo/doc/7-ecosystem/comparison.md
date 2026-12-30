# Comparing Date-Time Libraries

If you are choosing a date library today, you are likely looking at **Day.js**, **Luxon**, or **date-fns**. They are well-established, widely trusted tools built during the legacy `Date` era.

**Tempo** takes a different starting point: it is built natively on the **Temporal API**, offering a higher-level application layer with trade-offs tailored to Temporal-first projects.

---

## At a Glance

| Feature | Tempo | Raw Temporal API | Day.js / Moment | Luxon | date-fns |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Foundation** | **Native Temporal** | Native Temporal | Legacy `Date` | Legacy `Intl` + `Date` | Legacy `Date` |
| **Precision** | **Nanoseconds** | Nanoseconds | Milliseconds | Milliseconds | Milliseconds |
| **Parsing** | **Human-Centric** | Strict ISO Only | Strict / Plugin | Strict | Modular / Strict |
| **Formatting** | **Smart Tokens & Getters** | Verbose `Intl` Only | Token-Based (Moment style) | Token-Based (Unicode) | Token-Based (Unicode helper) |
| **Business Logic** | **Terms System** | Manual Math | Manual Math | Manual Math | Manual Math |
| **Time Zones** | **First-Class** | First-Class | Plugin-based | Built-in | Separate Lib |
| **Future-Proof** | **100% (Native)** | 100% (Native) | Maintenance Mode | Planned Sunset | Transitioning |

---

## Key Differences

### 1. The "Terms" Engine (Business Intelligence)
Most libraries stop at "adding 2 days." Tempo introduces the **Terms** system, allowing you to encode domain-specific logic (Fiscal Quarters, Meteorological Seasons, Academic terms, Zodiac Signs) directly into the Tempo `term` object. 
> *Other approaches:* Typically handled with custom utility functions imported across the codebase.

### 2. Human-Centric Parsing
Day.js and Luxon are intentionally strict — if your input string doesn't match the expected format, parsing fails. Tempo’s **Snippet & Layout** engine is designed to be forgiving, extensible, and human-centric, handling relative dates like `"next Friday"` or `"Christmas"` out of the box.
> *Other approaches:* Usually paired with an external parser like `Chrono` or custom regex handling.

### 3. Nanosecond Precision
Native `Date` (and therefore libraries built on it) is limited to milliseconds. For high-frequency trading, scientific data, or distributed systems, Tempo inherits **nanosecond precision** directly from the Temporal API.
> *Other approaches:* Capped at millisecond (1/1000th of a second) precision.

### 4. Zero "Leaky Abstractions"
Working with a legacy library often means working around quirks of the 1995 `Date` object (such as 0-indexed months). Tempo builds directly on `Temporal`, which was designed from the ground up to be mathematically sound and predictable.

### 5. Intelligent Formatting & Shorthands
While native Temporal is highly precise, formatting dates for a UI relies entirely on the native `Intl` API, which requires constructing option objects or using verbose `.toLocaleString()` calls for straightforward patterns.

Tempo offers a **Smart Token Engine** (using `{yyyy}-{mm}-{dd}` placeholders) alongside built-in format getters like `.fmt.date`, `.fmt.time`, or `.fmt.dateTime`. Internal formatters are memoized automatically under the hood to avoid repeated allocation.
> *Other approaches:* Raw Temporal requires verbose `Intl` configurations; `Date`-based libraries rely on plugins or separate helper imports.

---

## The Temporal Transition Strategy

As JavaScript transitions natively to the Temporal API, existing libraries are taking different paths:

- **Luxon:** The creators have stated they [plan to sunset Luxon](https://github.com/moment/luxon/discussions/970) as Temporal adoption grows, eventually becoming "a distant memory."
- **Day.js:** Architecturally bound to the legacy `Date` object to [maintain its <2kB size](https://github.com/iamkun/dayjs) and Moment.js compatibility, making it a strong fit for lightweight legacy codebases.
- **date-fns:** Evolving a companion utility model around native Temporal objects (evidenced by [`date-fns/interim`](https://github.com/date-fns/interim)), while continuing to support legacy `Date`.

For teams adopting native `Temporal` directly, **Tempo** offers a dedicated wrapper designed *specifically* for the Temporal era from day one.

---

## Which should you choose?

- **Choose Day.js if:** You have a legacy codebase and need a tiny <2KB patch for simple tasks, and are comfortable using a library in maintenance mode.
- **Choose Luxon if:** You need a stable bridge for environments that don't yet support Temporal, but keep in mind it is actively planning for sunset.
- **Choose date-fns if:** You have an existing codebase heavily invested in date-fns pipelines and want to leverage their transitional bridge as you migrate.
- **Choose [tempo-fns](https://tempo-kit.web.app/functions/) if:** You prefer pure, tree-shakeable functional utilities designed natively for Temporal objects (and Tempo terms) without the overhead of a class-based wrapper.
- **Choose Tempo if:** You want a premium, Temporal-first architecture that provides **fluent chaining**, **high precision**, **human-centric parsing**, and the ability to model **complex business-date logic** directly into your application.

[**Ready to start? See the Quick Start Guide →**](../../README.md#⚡-quick-start)
