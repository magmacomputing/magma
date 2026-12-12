<table style="border: none; border-collapse: collapse;">
  <tbody>
    <tr style="border: none; background: transparent;">
      <td width="100" valign="middle" style="border: none;">
        <img src="https://tempo-kit.web.app/tempo-logo.svg" width="90" height="90" alt="Tempo Logo">
      </td>
      <td valign="middle" style="border: none;">
        <h1 style="border-bottom: none; margin: 0 0 0.5rem 0; color: #3498db;">Tempo</h1>
        <p style="font-weight: 600; font-size: 1.1rem; color: #2c3e50; margin: 0;">The Professional Date-Time Library for the Temporal API</p>
      </td>
    </tr>
  </tbody>
</table>


**Tempo** is a premium, high-performance wrapper for the ECMAScript `Temporal` API. Designed for professionals, it combines **immutable** state-management with a **fluent**, natural-language engine. It is the modern, type-safe successor to legacy libraries like Moment.js and Luxon.

> **Our Mission: Humanizing Temporal.** Bringing developer intuition, cultural awareness, and expressive natural-language ergonomics to JavaScript dates—anchored in a rock-solid [ISO 8601](https://www.iso.org/iso-8601-date-and-time-format.html) baseline. [Read our vision & architecture →](https://tempo-kit.web.app/doc/7-ecosystem/vision.html)

> **Package Note:** `tempo-kit` is the v5+ package for Tempo (formerly `@magmacomputing/tempo` in v4).


<p align="center">
  <a href="https://www.npmjs.com/package/tempo-kit"><img src="https://img.shields.io/npm/v/tempo-kit" alt="npm version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://socket.dev/npm/package/tempo-kit"><img src="https://img.shields.io/badge/Socket-Security-brightgreen?logo=socketdotdev&logoColor=white" alt="Socket Security" style="display: inline-block; margin: 0 4px;"></a> <a href="https://tc39.es/proposal-temporal/"><img src="https://img.shields.io/badge/Temporal-Stage%204-green" alt="Temporal" style="display: inline-block; margin: 0 4px;"></a> <a href="https://tempo-kit.web.app/"><img src="https://img.shields.io/badge/Docs-VitePress-brightgreen?logo=vitepress" alt="Documentation" style="display: inline-block; margin: 0 4px;"></a> <a href="https://tempo-kit.web.app/doc/1-getting-started/tempo.repl.html"><img src="https://img.shields.io/badge/Live-Interactive%20REPL-38bdf8?logo=javascript" alt="Live Interactive REPL" style="display: inline-block; margin: 0 4px;"></a>
</p>


---

## ⚡ Quick Start
```javascript
import { Tempo } from 'tempo-kit';
import { CelestialPlugin } from '@tempo-kit/plugin-celestial';

// 🔌 Instantly Extensible (with deterministic defaults)
Tempo.init({
  plugins: [CelestialPlugin],
  timeZone: 'America/New_York'
});

// 🎯 Natural Language Parsing (Deterministic anchor)
const event = new Tempo('next Friday 3pm', { anchor: '2026-10-15' });

// 🔄 Fluent Mutations (Immutable)
const reminder = event.add({ hours: 2 }).set({ minute: 0 });

// ⏳ Comparative Durations
const diff = event.until('2026-12-25');
console.log(diff.iso); // P2M2D

// 📝 Beautiful Formatting
console.log(event.format('{mon} {dd:ord}, {yyyy}')); // October 23rd, 2026

// 🌌 Domain Logic (via Plugin)
console.log(event.term.astronomy.season); // 'Autumn'
```

---

## 📦 Installation

```bash
npm install tempo-kit       # npm
yarn add tempo-kit          # yarn
pnpm add tempo-kit          # pnpm
bun add tempo-kit           # bun
deno add npm:tempo-kit      # deno
```

> **Runtime Support**: Requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` (Recommended: **Node 24 LTS** or **Node >= 26.10.0** with full native `Temporal` support).

<details>
<summary><b>🌐 Browser & Native Environments</b></summary>

For standard usage natively in the browser, use the pre-optimized **Global ESM Bundle**. It includes the entire core engine in a single file:

```html
<script type="importmap">
{
  "imports": {
    "@js-temporal/polyfill": "https://cdn.jsdelivr.net/npm/@js-temporal/polyfill@0.5.1/dist/index.esm.js",
    "tempo-kit": "https://cdn.jsdelivr.net/npm/tempo-kit@5/dist/tempo.bundle.esm.js"
  }
}
</script>

<script type="module">
  import '@js-temporal/polyfill';
  import { Tempo } from 'tempo-kit';

  const t = new Tempo('next Friday');
</script>
```

> **Advanced Usage (Tempo Plugins & CDNs)**
> If you need to use **Tempo Plugins** natively in the browser, require granular module resolution, or want to use on-the-fly bundling CDNs (like `esm.sh`), please see our comprehensive [**Installation Guide**](https://tempo-kit.web.app/doc/1-getting-started/installation.html) for detailed import map configurations.

</details>

---

## ⏳ Why Tempo?

While the native Temporal API gives you perfect primitives (`ZonedDateTime`, `PlainDate`), it doesn't give you business logic. Tempo bridges that gap.

| Feature | Native `Temporal` API | The `Tempo` Ecosystem |
| :--- | :--- | :--- |
| **Primitives** | Perfect (`Instant`, `ZonedDateTime`) | Powered by Native Primitives ✨ |
| **Timezones** | IANA String Support | Advanced fallback & auto-syncing |
| **Domain Logic** | ❌ Build it yourself | ✅ Plugins (`astro`, `sync`) |
| **Natural Language**| ❌ Manual parsing | ✅ "next Friday 3pm" |
| **Formatting** | ❌ Verbose `Intl` option bags | ✅ Token masks & modifiers (`{mon} {dd:ord}`, `{#qtr}`) |

### The Missing Domain Layer

*   **🗣️ [Natural Language & Smart Parsing](https://tempo-kit.web.app/doc/2-core-concepts/tempo.parse)**: Parse natural language phrases (e.g. "next Friday 3pm", "two days ago") with zero-cost lazy evaluation and functional aliases.
*   **🎨 [Expressive Formatting](https://tempo-kit.web.app/doc/2-core-concepts/tempo.format)**: Bracketed layout masks (`{wkd}, {mon} {dd:ord}`) with modifiers (`:ord` with configurable localized ordinal dictionaries, `:roman`, `:compact`) and semantic Term tokens (`{#quarter}`)—without `Intl.DateTimeFormat` boilerplate.
*   **🌍 [Zero-Bundle Localization](https://tempo-kit.web.app/doc/4-advanced-reference/tempo.intl)**: Multi-language date parsing and formatting powered natively by ECMAScript `Intl`—no heavy static locale dictionaries required.
*   **🧩 [Extensible & AI-Ready](https://tempo-kit.web.app/doc/3-extending-tempo/ecosystem)**: Modular plugin ecosystem for astronomical cycles (`celestial`), fiscal quarters (`FiscalTerm`), schedulers (`ticker`), and LLM-powered parsing (`ai`).
*   **🏗️ [Future-Proof & Ultra-Lightweight](https://tempo-kit.web.app/doc/5-architecture-and-internals/architecture)**: Built natively on the ECMAScript `Temporal` foundation with zero external dependencies and full tree-shaking support.

<details>
<summary><b>🚀 Beyond Basic Dates: Hard Problems Solved by Plugins</b></summary>

Raw `Date` math—and ad-hoc helpers—routinely break on DST boundaries, regional holidays, and block alignment. Tempo's official plugins handle them declaratively:

**1. Block Snapping (`@tempo-kit/plugin-snap`)** — align timestamps to 15-minute or 1-hour scheduling grids:

```typescript
import { Tempo } from 'tempo-kit';
import { SnapPlugin } from '@tempo-kit/plugin-snap';

Tempo.init({ extends: [SnapPlugin] });
const snapped = new Tempo('2026-06-01T14:08:00Z').snap(); // 14:15
```

**2. Bank Holidays & Business Days (`@tempo-kit/plugin-holidays`)** — skip regional holidays & weekends automatically:

```typescript
import '@tempo-kit/plugin-holidays/install';
import { Tempo } from 'tempo-kit';

const holiday = new Tempo('2026-01-26', { geo: { country: 'AU' } });
const nextWorkDay = holiday.holidays.nextBusinessDay(); // 2026-01-27
const slaDeadline = holiday.holidays.addBusinessDays(5);
```

**3. Continuous Temporal Loops (`@tempo-kit/plugin-ticker`)** — drift-free, Temporal-backed execution loops:

```typescript
import { Tempo } from 'tempo-kit';
import { TickerPlugin } from '@tempo-kit/plugin-ticker';

Tempo.init({ extends: [TickerPlugin] });
const ticker = Tempo.ticker({ seconds: 1 }, (t) => {
  console.log('Tick:', t.format('isoTime'));
});
```

👉 Explore all plugins (including `ai`, `batch`, `celestial`, `cultural`, `geo`, and `sync`) in the **[Plugin Ecosystem Catalog](https://tempo-kit.web.app/doc/3-extending-tempo/ecosystem)**.

</details>

---

## 📚 Documentation

For a deeper dive into the API, architecture, and advanced features:

*   **[Official Documentation Website](https://tempo-kit.web.app/)** — Tutorials, interactive demos, and "Getting Started" guides.
*   **[Full API Reference Guide](https://tempo-kit.web.app/api/index.html)** — Detailed technical documentation for every class and method.

---

## 🧰 The Tempo Ecosystem

Tempo is the core library, but the ecosystem extends further:

| Package | Description | Docs |
| :--- | :--- | :---: |
| **[`tempo-kit`](https://www.npmjs.com/package/tempo-kit)** | Core library — parsing, formatting, natural-language engine | <a href="https://tempo-kit.web.app/" title="Documentation"><img src="https://tempo-kit.web.app/book-icon.svg" width="18" height="18" style="vertical-align: middle;" alt="Documentation" /></a> |
| **[`tempo-fns`](https://www.npmjs.com/package/tempo-fns)** | Pure functional utilities built on native Temporal & Tempo — tree-shakeable helpers | <a href="https://tempo-kit.web.app/functions/" title="Documentation"><img src="https://tempo-kit.web.app/book-icon.svg" width="18" height="18" style="vertical-align: middle;" alt="Documentation" /></a> |
| **[`@tempo-kit/plugin-*`](https://tempo-kit.web.app/doc/3-extending-tempo/ecosystem)** | Official & community plugins — AI, Ticker, Astro, Finance, Sync, Snap, and more | <a href="https://tempo-kit.web.app/doc/3-extending-tempo/ecosystem" title="Plugin Ecosystem Catalog"><img src="https://tempo-kit.web.app/book-icon.svg" width="18" height="18" style="vertical-align: middle;" alt="Plugin Ecosystem Catalog" /></a> |


---

## 💬 Contact & Support

1. **Bug Reports & Features**: Please open an [Issue](https://github.com/magmacomputing/magma/issues).
2. **Questions & Ideas**: Start a thread in [Discussions](https://github.com/magmacomputing/magma/discussions).
3. **Direct Contact**: You can reach us at `hello@magmacomputing.com.au`.

---

## 🗳️ Feedback & Reactions

[🚀 Premium!](https://github.com/magmacomputing/magma/issues/new?title=Feedback:%20🚀%20Premium!) &nbsp; | &nbsp;
[⭐ Loving it!](https://github.com/magmacomputing/magma/issues/new?title=Feedback:%20⭐%20Loving%20it!) &nbsp; | &nbsp;
[💡 Needs work](https://github.com/magmacomputing/magma/issues/new?title=Feedback:%20💡%20Needs%20work) &nbsp; | &nbsp;
[🐞 Found a bug](https://github.com/magmacomputing/magma/issues/new?title=Feedback:%20🐞%20Found%20a%20bug)

---

## ⚖️ License

Distributed under the MIT License. See `LICENSE` for more information.
