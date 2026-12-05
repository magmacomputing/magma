# Community Plugin Publishing Template

This template outlines the standard operating procedure for preparing and publishing a Community plugin in the Tempo ecosystem.

## 1. `package.json` Configuration

Ensure the plugin's `package.json` contains the correct community configuration:

- **Version**: Set to `"1.0.0"` for the initial plugin release. For local bootstrap publishing to establish npm registry presence prior to configuring GitHub Actions Trusted Publisher, maintainers may temporarily adjust `package.json` to `"1.0.0-rc.0"`, publish locally with `npm publish --access public --tag next` (so `latest` stays untouched), and revert that file with `git checkout -- package.json` (from the plugin directory) before executing the official `v1.0.0` provenance release in CI.
- **License**: Must strictly be `"MIT"`.
- **Type**: Set `"type": "module"`.
- **Files**: Include the published files array (omit `"src"` as `"dist"` contains all compiled JavaScript bundles and TypeScript `.d.ts` type definitions):
  ```json
  "files": [
    "dist",
    "README.md",
    "CHANGELOG.md",
    "LICENSE"
  ]
  ```
  > [!NOTE]
  > **Do not include `"src"` in `"files"`**. The build step (`tsdown -c ../tsdown.shared.ts && tsc`) generates all production artifacts, source maps, and declaration types into `dist/`. Publishing `"src"` adds unnecessary weight to the npm package tarball without providing runtime or typing benefits.
- **Dependencies (`peerDependencies` vs `devDependencies`)**:
  - `peerDependencies`: Always declare `tempo-kit` as a peer dependency (e.g. `"^5.0.0"`). This informs package managers that the host application provides the core Tempo runtime, guaranteeing a single shared singleton instance across the application.
  - `devDependencies`: **Must** include `tempo-kit` under `devDependencies` (e.g. `"^5.0.0"` matching the peer dependency version). This ensures that local TypeScript compilation (`tsc`) and bundling resolve all Tempo core types and ambient declarations during monorepo builds. Do **not** declare or import `@magmacomputing/library` directly in either `src/` or `test/` modules; access shared library helpers and types via `tempo-kit/library` or `tempo-kit/plugin/sdk` (mixing `@magmacomputing/library` with `tempo-kit/library` causes `TS2717` declaration conflicts during `tsc --noEmit`).
  - `dependencies`: Community plugins should keep production `dependencies` as lean as possible (or empty) to minimize supply-chain surface area.
- **PublishConfig**: Configure public npm publishing:
  ```json
  "publishConfig": {
    "registry": "https://registry.npmjs.org/",
    "access": "public"
  }
  ```
- **Repository**: Required for npm provenance and source linking. Must include the exact sub-directory path:
  ```json
  "repository": {
    "type": "git",
    "url": "git+https://github.com/magmacomputing/magma.git",
    "directory": "packages/plugins/[name]"
  }
  ```
- **Exports & Subpaths**: Define exports with types, main entrypoint, and the standardized **`/install`** side-effect entrypoint:
  ```json
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./install": {
      "types": "./dist/install.d.ts",
      "import": "./dist/install.js"
    }
  }
  ```
- **SideEffects**: Mark only the `/install` subpath as side-effecting so root imports remain 100% tree-shakeable:
  ```json
  "sideEffects": [
    "./dist/install.js"
  ]
  ```
- **Scripts**: 
  - Standard 2-entry build (`src/index.ts` + `src/install.ts`): `"build": "tsdown -c ../tsdown.shared.ts && tsc"` (no local `tsdown.config.ts` needed).
  - Custom multi-entry / option build: `"build": "tsdown && tsc"` with a local `tsdown.config.ts`.
  - Include the prepublish safeguard: `"prepublishOnly": "tempo-cli prepublish"`.
  - Include the correct test script: `"test": "vitest run -c ../vitest.shared.ts"`.
- **Keywords**: Ensure relevant keywords are present (`tempo`, `tempo-plugin`, `magmacomputing`, `temporal`, `plugin`, etc.).

## 2. Standard `/install` Subpath (`src/install.ts`)

Every Tempo plugin must provide a dedicated `src/install.ts` entrypoint. This enables zero-boilerplate side-effect imports (`import '@tempo-kit/plugin-[name]/install'`) in scripts, REPLs, and rapid applications while keeping root imports 100% pure and tree-shakeable:

```typescript
import { autoInstall } from 'tempo-kit/plugin/sdk';
import { MyPlugin } from './index.js';

// Auto-register plugin onto Tempo upon side-effect import
autoInstall(MyPlugin);

export * from './index.js';
export { MyPlugin, default } from './index.js';
```

## 3. Build Configuration (`tsdown.shared.ts` & `tsconfig.json`)

Standard plugins with only `src/index.ts` and `src/install.ts` require **no local `tsdown.config.ts`** — point directly to the shared workspace config via `"build": "tsdown -c ../tsdown.shared.ts && tsc"`.

If your plugin exposes additional subpath entrypoints or custom build options (e.g., `formats: ['esm']` for Node-only plugins, or `alwaysBundle`), add a small `tsdown.config.ts` calling `createPluginConfig`:

```typescript
import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

export default defineConfig(createPluginConfig([
	'src/index.ts',
	'src/install.ts',
	'src/extra-subpath.ts',
]));
```

> [!CAUTION]
> **Never emit CommonJS (`'cjs'`)** in your `tsdown.config.ts`. `createPluginConfig` is specifically tailored to generate strict ES Modules (`.js`) and Browser IIFE bundles (`.global.min.js`). Only pass `formats: ['esm']` for Node-only plugins that do not ship a browser IIFE bundle.

And a root `tsconfig.json` that outputs type declarations:

```json
{
  "extends": "../tsconfig.shared.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "emitDeclarationOnly": true,
    "types": ["node"],
    "ignoreDeprecations": "6.0"
  },
  "include": [
    "src"
  ]
}
```

### Type Declaration (`.d.ts`) Strategies

1. **Standard Pattern (Recommended for Most Plugins)**:
   - Keep `dts` omitted (or `false`).
   - Set `"build": "tsdown -c ../tsdown.shared.ts && tsc"` (or `"tsdown && tsc"` with a local `tsdown.config.ts`).
   - `tsdown` compiles and bundles the JavaScript artifacts (`ESM` + `IIFE`), and `tsc` emits declaration files directly into `dist/` based on `tsconfig.json`. This is fast, robust, and used across almost all Tempo community plugins.

2. **Bundled DTS Pattern (`dts: true`)**:
   - Only needed when a plugin bundles private internal monorepo types (e.g., `@tempo-kit/plugin-geo`): set `dts: true` in `createPluginConfig({ ..., dts: true })`.
   - When using `dts: true`, set your build script to `"build": "tsdown && tsc --noEmit"` so `tsc` performs type validation without overwriting `tsdown`'s bundled declaration output.
   - **Immutability / Proxy Typing Note**: When returning payloads wrapped with `secure()`, preserve `secure()`'s deep-readonly public result type rather than casting back to a mutable type. Model return structures with explicit `readonly` modifiers (e.g., `readonly events: readonly TempoExtractedEvent[]` where nested fields such as `TempoExtractedEvent.label` remain `readonly`) and model `Tempo` instances directly so nested fields remain deeply immutable and type-safe.

## 4. Test Configuration (`test/tsconfig.json`)

To ensure your tests are properly type-checked in isolation, create a `test/tsconfig.json` file that extends the root test configuration:

```json
{
	"extends": "../../tsconfig.test.json",
	"include": [
		"**/*.ts"
	]
}
```

> [!IMPORTANT]
> **Do not import test primitives from `'vitest'` in test scripts.**
> In the Tempo workspace and plugin ecosystem, Vitest runs with `globals: true` (configured in `vitest.shared.ts` / `vitest.config.ts`). Standard testing utilities (`describe`, `it`, `test`, `expect`, `beforeEach`, `afterEach`, `beforeAll`, `afterAll`, `vi`) are globally injected into the test runtime environment. Do not write `import { describe, it, expect } from 'vitest';`.

> [!TIP]
> **Automatic Monorepo Vitest Resolution**:
> All `@tempo-kit/plugin-*` packages are dynamically resolved from source (`packages/plugins/<name>/src/index.ts`) via global wildcard aliases in `vitest.shared.ts` and `vitest.config.mts`. You do **not** need to manually edit any Vitest configuration files when creating a new plugin.

## 5. Documentation Architecture (`README.md` & `doc/`)

Community plugins follow a structured, modular documentation model designed to provide quick developer onboarding while offering comprehensive architectural depth for mission-critical deployments.

### Multi-Page Documentation Model

Plugin documentation in `doc/` is organized into three distinct tiers:

1. **Primary Landing / Index Page (`doc/index.md` & `README.md`)**:
   Every plugin has a canonical entrypoint providing:
   - **Hero Branding**: Logo (`![Tempo Plugin](/plugin-logo.svg)` on docs, constrained to 90px max-width; full raw GitHub URL on README) and centered badge row.
   - **Introduction & Value Proposition**: Clear explanation of what problem the plugin solves, its architectural benefits, and why it exists.
   - **Installation & Quickstart**: Canonical package install command (`npm install @tempo-kit/plugin-[name]`) and minimal copyable initialization snippet.
   - **Interactive Live REPL**: Embedded `<PluginRepl plugin="[name]" />` component (docs) or sandbox callout link (README) allowing users to execute code directly in the browser sandbox.
   - **Comprehensive API Surface Catalog**: Structured reference table outlining all exported methods, terms, namespaces, input types, and return types, cross-linking to relevant concept guides.
   - **Guides & Deep-Dives Directory**: Clear navigation links to all accompanying concept pages and the use-cases guide.
   - **Community Notice & Licensing**: Free and open-source under MIT.

2. **Sub-Topic "Concept" Deep-Dive Pages (`doc/[concept].md`)**:
   Depending on the complexity and scope of the topic, plugins provide one or more focused sub-topic pages that explore domain mechanics, architectural trade-offs, and critical operational caveats:
   - **Domain Theory & Core Mechanics**: Foundational algorithms and mechanics (e.g. astronomical coordinate frames, solar zenith angles, geodetic datums, NTP clock skew filtering & Marzullo intersections).
   - **Architecture & Operational Caveats**: Realities of running in production—event loop blocking, drift accumulation, unref/dispose lifecycles (`using`), timezone ambiguities, concurrency, caching tiers, or upstream rate limits.
   - *Reference Implementations*:
     - **Ticker Plugin**: [`intervals-and-scheduling.md`](../ticker/doc/intervals-and-scheduling.md) (interval precision, jitter, drift), [`resource-management.md`](../ticker/doc/resource-management.md) (explicit disposal via `using`, `unref()`), and [`reactive-clocks-and-events.md`](../ticker/doc/reactive-clocks-and-events.md) (event emitters, async generators).
     - **NTP Plugin**: [`algorithms-and-precision.md`](../ntp/doc/algorithms-and-precision.md) (packet filters, dispersion) and [`ticker-integration.md`](../ntp/doc/ticker-integration.md) (drift synchronization).
     - **Celestial Plugin**: [`astro.md`](../celestial/doc/astro.md), [`solar.md`](../celestial/doc/solar.md), [`lunar.md`](../celestial/doc/lunar.md), and [`tidal.md`](../celestial/doc/tidal.md).
     - **Geo Plugin**: [`provider-gateway.md`](../geo/doc/provider-gateway.md), [`cultural-sync.md`](../geo/doc/cultural-sync.md), and [`storage-and-caching.md`](../geo/doc/storage-and-caching.md).
     - **Spatial Plugin**: [`transit-and-navigation.md`](../spatial/doc/transit-and-navigation.md), [`geofencing.md`](../spatial/doc/geofencing.md), and [`solar-offset.md`](../spatial/doc/solar-offset.md).
     - **Holidays Plugin**: [`business-days.md`](../holidays/doc/business-days.md) and [`regional-calendars.md`](../holidays/doc/regional-calendars.md).
     - **AI Plugin**: [`modes.md`](../ai/doc/modes.md), [`security.md`](../ai/doc/security.md), [`grounding.md`](../ai/doc/grounding.md), [`rate-limits.md`](../ai/doc/rate-limits.md), and [`architecture.md`](../ai/doc/architecture.md).

3. **Use-Cases & Production Patterns Sub-Topic Page (`doc/use-cases-and-patterns.md`)**:
   Every multi-page plugin must include a dedicated `use-cases-and-patterns.md` guide. While API references and concept pages document *how* functions work, this page 'sells the benefits' and demonstrates *why* the plugin is valuable:
   - **Imagined Real-World Scenarios**: Present concrete business or engineering dilemmas where the plugin solves a non-trivial challenge (e.g. T+2 financial settlement rolling across Easter bank holidays, anti-cheat countdown synchronizers, port tidal flood clearance, multi-tenant partitioned geocoding, multi-model LLM consensus).
   - **End-to-End Architectural Patterns**: Show complete integration recipes with backend queues, database models, microservice lifecycles, streaming APIs, or worker threads.
   - **Focus on Business Value**: Frame each pattern around the problem statement, architectural diagram/flow, and validated implementation snippet rather than dry syntax repetition.

### Sub-Page Presentation & Styling Rules

To maintain visual hierarchy and clean reading UX across VitePress:

1. **Eyebrow Breadcrumb Navigation**:
   Sub-pages omit the large plugin hero logo and lead directly with an **eyebrow breadcrumb** pointing back to `./index.html`:
   ```markdown
   <div class="plugin-eyebrow">
     <a href="./index.html">← @tempo-kit/plugin-[name]</a>
   </div>

   <br>

   # [Sub-Page Title]
   ```
2. **Omit Redundant Badges & Hero Logo**:
   The 90px hero logo (`/plugin-logo.svg`) and badge rows belong strictly on the primary `doc/index.md` landing page. Do **not** duplicate them on sub-pages; keep sub-pages focused purely on technical concepts and patterns.
3. **Internal Sibling Navigation**:
   Cross-link between sibling guides within the plugin using relative links (e.g. `[Deep Dive](./deep-dive.md)` or `[Use Cases](./use-cases-and-patterns.md)`). The monorepo harvester automatically translates these into flat VitePress topic routes (`[pluginId].[file].md`).

### Sidebar & Harvester Integration (`doc/index.md` & Optional `doc/_meta.json`)

`packages/tempo/bin/harvest-plugins.mjs` is plugin-agnostic and derives each plugin's VitePress sidebar and bottom **Next Page / Previous Page** chain directly from the plugin's own `doc/` folder (which is excluded from npm tarballs):

1. **Zero-Config Default (Standard Plugins)**:
   - **Page Order**: Automatically derived from the relative `./*.md` links under `## Topic Guides` in `doc/index.md` (with `'index'` always first and any unlinked files appended alphabetically). Keeping `## Topic Guides` in logical reading order—concluding with `./use-cases-and-patterns.md`—automatically keeps VitePress's sidebar and **Next Page** links in lockstep with zero extra configuration.
   - **Page Titles**: Extracted from each file's first `# Heading`.
   - **Group Name**: Defaults to `${Capitalize(pluginId)} Plugin` (e.g. `Dialects Plugin`).
2. **Optional `doc/_meta.json` Override**:
   Only add a `packages/plugins/[name]/doc/_meta.json` when a plugin needs custom overrides (e.g. acronym capitalization like `"AI Plugin"` / `"NTP Plugin"`, shorter sidebar titles, or a multi-tier hierarchy where `doc/index.md` does not link every sub-page). All fields are optional:
   ```json
   {
     "groupName": "NTP Plugin",
     "order": ["index", "concept-1", "concept-2", "use-cases-and-patterns"],
     "titles": {
       "concept-1": "Short Sidebar Title"
     }
   }
   ```
   **Precedence**: `doc/_meta.json` (`order` / `titles` / `groupName`) → `doc/index.md` `## Topic Guides` link order & `# H1` headings → alphabetical fallback.
3. Re-run `node packages/tempo/bin/harvest-plugins.mjs` (or `npm run docs:build --workspace=tempo-kit`) after adding or reordering docs to regenerate `packages/tempo/.vitepress/theme/data/plugins-sidebar.json`.

### Standard `doc/index.md` Section Skeleton

Every plugin's `doc/index.md` must present a **consistent face** so readers moving between plugins find the same sections in the same order. The canonical reference implementation is [`holidays/doc/index.md`](../holidays/doc/index.md). Use these H2 headings, in this order, separated by `---` horizontal rules:

| # | Element | Heading | Required | Notes |
| :-: | :--- | :--- | :-: | :--- |
| 1 | Logo | *(none)* `![Tempo Plugin](/plugin-logo.svg)` | Yes | First line of the file. |
| 2 | Title | `# @tempo-kit/plugin-[name]` | Yes | Single H1 per page. |
| 3 | Badges | *(none)* centered `<p align="center">` row | Yes | 4 badges (see below). |
| 4 | Overview | *(none)* 1–2 sentence paragraph | Yes | Opens with what the plugin provides, linking to Tempo. Optional second paragraph or `::: warning` notice for critical caveats (e.g. security). |
| 5 | Key Features | `## Key Features` | Yes | Bulleted list of **bold-lead** features, one line each. |
| 6 | Installation | `## Installation` | Yes | `bash` block with `npm install @tempo-kit/plugin-[name]`. |
| 7 | Quickstart | `## Quickstart` | Yes | `<PluginRepl plugin="[name]" />` **immediately** under the heading, then a runnable, validated TypeScript block. |
| 8 | Reference *(optional)* | `## API Reference` / `## Configuration Options` | No | Plugin-specific tables or API catalog. Place **after** Quickstart and **before** Topic Guides. |
| 9 | Topic Guides | `## Topic Guides` | Yes | Bulleted links: `[Title](./file.md) - one-line description`. Always include `use-cases-and-patterns.md`. |
| 10 | License | `## License` | Yes | Final section. Standard community wording (see below). |

````markdown
![Tempo Plugin](/plugin-logo.svg)

# @tempo-kit/plugin-[name]

<p align="center"> ...4 badges... </p>

The **[Name] Plugin** provides ... for [Tempo](https://github.com/magmacomputing/magma/tree/main/packages/tempo).

---

## Key Features

- **Feature One**: What it does and why it matters.
- **Feature Two**: ...

---

## Installation

```bash
npm install @tempo-kit/plugin-[name]
```

---

## Quickstart

<PluginRepl plugin="[name]" />

```typescript
import '@tempo-kit/plugin-[name]/install';
import { Tempo } from 'tempo-kit';

// minimal, validated example with expected output in comments
```

---

## Topic Guides

- [Concept Guide](./concept.md) - One-line summary.
- [Production Use Cases & Architectural Patterns](./use-cases-and-patterns.md) - One-line summary.

---

## License

This is a **Community** plugin. It is completely free and open-source for personal and commercial use under the MIT license.
````

> [!IMPORTANT]
> **Conventions that keep plugins familiar:**
> - **Heading names are fixed**: use `## Key Features`, `## Installation`, `## Quickstart`, `## Topic Guides`, `## License`. Do **not** invent variants such as `## Documentation Guide`, `## Guides`, `## Installation & Quickstart`, `## Architecture & Registration`, `## Interactive REPL`, or `## Licensing`.
> - **Installation and Quickstart are separate sections.** Never merge them into one heading.
> - **`<PluginRepl />` lives in `## Quickstart` only**, directly beneath the heading.
> - **Quickstart is the first code the reader sees.** Auto-install (`/install`) or `Tempo.use(...)` registration, plus a short working example, belong there. Secondary patterns (auto-install variants, config tables, API catalogs) follow in their own sections or are delegated to Topic Guides.
> - **Reference material goes after Quickstart**, never between Installation and Quickstart.
> - **Deviation is allowed only where the plugin genuinely differs** (e.g. an extra `::: warning` security notice for `ai`, or a plugin-specific `## Configuration Options` table). Add sections; do not rename or reorder the standard ones.

### Primary Landing Page Structure Details (`README.md` & `doc/index.md`)

- **Logo**: `![Tempo Plugin](https://raw.githubusercontent.com/magmacomputing/magma/main/packages/tempo/public/plugin-logo.svg)` (for README) or `![Tempo Plugin](/plugin-logo.svg)` (for docs, styled with max-width: 90px).
- **Header**: `# @tempo-kit/plugin-[name]`
- **Badges**: Standard visual indicators placed immediately below the Header. Badges must be aligned horizontally in a **single centered row** using `<p align="center">` with `style="display: inline-block; margin: 0 4px;"`:
  - **`README.md` (5 Badges)**: NPM Version, Peer Dependency, License, TypeScript Ready, and Docs VitePress:
    ```html
    <p align="center">
      <a href="https://www.npmjs.com/package/@tempo-kit/plugin-[name]"><img src="https://img.shields.io/npm/v/@tempo-kit/plugin-[name]?style=flat-square" alt="npm version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/tempo-kit"><img src="https://img.shields.io/npm/dependency-version/@tempo-kit/plugin-[name]/peer/tempo-kit?style=flat-square" alt="npm peer dependency version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/@tempo-kit/plugin-[name]"><img src="https://img.shields.io/npm/l/@tempo-kit/plugin-[name]?style=flat-square" alt="License" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Ready-blue?logo=typescript&style=flat-square" alt="TypeScript Ready" style="display: inline-block; margin: 0 4px;"></a> <a href="https://tempo-kit.web.app/doc/9-plugins/[name].index.html"><img src="https://img.shields.io/badge/Docs-VitePress-brightgreen?logo=vitepress&style=flat-square" alt="Documentation" style="display: inline-block; margin: 0 4px;"></a>
    </p>
    ```
  - **`doc/index.md` (4 Badges)**: NPM Version, Peer Dependency, License, and TypeScript Ready:
    ```html
    <p align="center">
      <a href="https://www.npmjs.com/package/@tempo-kit/plugin-[name]"><img src="https://img.shields.io/npm/v/@tempo-kit/plugin-[name]?style=flat-square" alt="npm version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/tempo-kit"><img src="https://img.shields.io/npm/dependency-version/@tempo-kit/plugin-[name]/peer/tempo-kit?style=flat-square" alt="npm peer dependency version" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.npmjs.com/package/@tempo-kit/plugin-[name]"><img src="https://img.shields.io/npm/l/@tempo-kit/plugin-[name]?style=flat-square" alt="License" style="display: inline-block; margin: 0 4px;"></a> <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Ready-blue?logo=typescript&style=flat-square" alt="TypeScript Ready" style="display: inline-block; margin: 0 4px;"></a>
    </p>
    ```
- **Description**: A short, concise summary.
- **Installation**: Code block with `npm install @tempo-kit/plugin-[name]`. Do not use hard-coded peer-dependency text warnings.
- **Quickstart & Live Interactive REPL Placement Strategy**:
  - **In `doc/index.md` (VitePress Documentation)**: 
    - Standardize under the **`## Quickstart`** heading.
    - Insert the `<PluginRepl plugin="[name]" />` component directly below the `## Quickstart` heading, immediately preceding the first runnable TypeScript quickstart code block.
    - The `<PluginRepl />` component renders an interactive "Run Live Interactive Demo" toolbar directly over the quickstart code block that seamlessly mounts the in-browser sandbox on demand.
    > [!IMPORTANT]
    > **Never create a detached or separate `## Interactive REPL` heading.**
    > The quickstart section itself serves as the interactive sandbox experience. Creating a standalone `## Interactive REPL` heading causes confusing duplicate example blocks and breaks consistency with monorepo plugin standards (`holidays`, `celestial`, `geo`, `spatial`, `dialects`, `ai`, `ticker`).
  - **In `README.md` (GitHub & npm)**: 
    - Custom Vue components like `<PluginRepl />` cannot render in standard GitHub/npm markdown.
    - Place the standardized interactive sandbox callout link immediately beneath the primary quickstart code block under `## 🚀 Quick Start`:
      `> ⚡ **[Try this live in the interactive Tempo Sandbox ↗](https://tempo-kit.web.app/repl/index.html?plugin=[name])**`
- **Documentation Link** (README only): Link to full docs at `https://tempo-kit.web.app/doc/9-plugins/[name].index.html`.
- **Licensing**: Must state: "This is a **Community** plugin. It is completely free and open-source for personal and commercial use under the MIT license."

### Code Snippet Validation & Zero-Hallucination Policy

When writing user documentation (`README.md`, `doc/index.md`, concept pages, or `use-cases-and-patterns.md`):
> [!IMPORTANT]
> **Mandatory Code Snippet Validation (Zero-Hallucination Policy)**: Never invent or guess API signatures, method chains, or return values. Every single code snippet and expected output comment must be executed and confirmed against live code in Node.js or automated Vitest tests before committing.
- **Never guess or hallucinate API signatures**: Concur with Tempo's actual methods and types (e.g. standard duration records like `t.add({ day: 1 })`, never invented chained string mutations like `.mutate.add('1 day')`). Always cross-reference the plugin's `src/index.ts` and `src/types.ts`.
- **Verify exact numbers & calendar outputs**: Run code examples in Node.js against the compiled plugin/Tempo builds or write automated Vitest tests to confirm that printed dates, day counts, and returned values are 100% mathematically and chronologically accurate.
- **Verify statutory vs. industry rules**: Confirm whether a calendar rule represents a national statutory holiday or an exchange-specific closure before documenting it as a built-in behavior.

### Date & Time Token Dialect

When referring to date or time formats in documentation prose, code comments, or table descriptions, **avoid LDML / Moment.js-style uppercase tokens** (e.g. `YYYY-MM-DD`, `DD/MM/YYYY`, `HH:MM`) unless the surrounding context explicitly references the **dialects plugin** (which bridges those token conventions). Outside of that context, these tokens belong to third-party libraries (Moment.js, Day.js, LDML) and will confuse readers about which library's format syntax applies.

Use one of the following alternatives instead:

| ❌ Avoid (outside dialects context) | ✅ Prefer |
| :--- | :--- |
| `YYYY-MM-DD` | `year-month-day` (ISO 8601) or Tempo's `{yyyy}-{mm}-{dd}` token |
| `DD/MM/YYYY` | `day/month/year` |
| `HH:MM` or `HH:MM:SS` | `hour:minute` or `hour:minute:second` |
| `MM/DD/YYYY` | `month/day/year` |

> [!NOTE]
> Tempo's own format tokens use **lowercase letters inside curly braces** (e.g. `{yyyy}`, `{mm}`, `{dd}`, `{hh}`, `{mi}`, `{ss}`). When showing a concrete format string in code examples, always use Tempo's token syntax. In prose or comments that describe a *concept* (e.g. "the value must be an ISO 8601 date"), prefer plain English words over any token shorthand. LDML / Moment-style tokens are appropriate in the **dialects plugin** documentation, where explaining cross-library format compatibility is the explicit purpose.

---

### Standard Icons & UI Actions

To maintain complete visual and design consistency across READMEs, documentation pages, and `ecosystem.md`:

- **Documentation Links (Open-Book SVG)**:
  Any buttons or table links pointing to documentation pages must use the Lucide/Feather **open-book** SVG (`M2 3h6a4 4 0 0 1 4 4v14...`), matching `ecosystem.md` (`CatalogList.vue`). In markdown prose/paragraphs, prefix documentation links with the open-book emoji (`📖 **[Read the Official [Name] Plugin Documentation](...)**`):
  ```html
  <a href="./doc/[feature].md" class="btn btn-secondary icon-btn" title="View Documentation">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" title="View Documentation">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
    </svg>
  </a>
  ```

- **Copy Install Command (Two Sheets SVG / Two Folded Pages)**:
  Any interactive buttons or shortcuts for copying the package install command must use the Two Sheets SVG icon (two pages with folded top-right corners, foreground sheet in bottom-left) matching `ecosystem.md` (`CatalogList.vue`):
  ```html
  <button class="action-btn copy-icon-btn" title="Copy Install Command">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 6V4a2 2 0 0 1 2-2h6l4 4v11a2 2 0 0 1-2 2h-3"></path>
      <path d="M16 2v4h4"></path>
      <path d="M10 6H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V11l-5-5z"></path>
      <path d="M10 6v5h5"></path>
    </svg>
  </button>
  ```

> [!IMPORTANT]
> **Never manually modify documents in `packages/tempo/doc/9-plugins/*` directly.** All plugin documentation must be authored strictly within each plugin's own `packages/plugins/[name]/doc/*` directory. The monorepo's automated harvester copies and indexes them into `packages/tempo/doc/9-plugins/` during `npm run docs:build`.
>
> **No `file://` Reference Links**: Never use absolute local `file://` links in `README.md`, `doc/index.md`, or notes. These links break when VitePress compiles documentation for GitHub Pages and will not resolve for users on npm or GitHub. Always use standard relative links (e.g., `../[section]/[file].md` or `/doc/9-plugins/[name].index`) or public HTTPS URLs.

## 6. Source Code (`src/index.ts`)

- Rely strictly on open core extensions (`definePlugin`, `defineTerm`, `defineNamespace`).
- While optional, it is highly recommended to provide a short `description` when using `defineTerm` (e.g., `description: 'My custom term'`) so it appears in the `Tempo.terms` registry.

### Term Plugin Guidelines (`defineTerm`)

When authoring a custom Term plugin that partitions time into ranges or named states:

1. **Standardize on `.keys` for Range-Key Discovery**:
   - Always expose an immutable, frozen array of valid range keys (strings or string union literals) via a constant:
     ```typescript
     export const FISCAL_KEYS = Object.freeze(['Q1', 'Q2', 'Q3', 'Q4'] as const);
     export type FiscalKey = (typeof FISCAL_KEYS)[number];
     ```
   - Attach `keys` to the static Term definition object:
     ```typescript
     export const FiscalTerm = defineTerm({
       key: 'cfqtr',
       scope: 'fiscalQuarter',
       description: 'Fiscal quarters',
       keys: FISCAL_KEYS,
       // ...
     });
     ```
   - Inject `keys` onto the resolved scope object in `define(keyOnly)` when `keyOnly === false`:
     ```typescript
     define(this: Tempo, keyOnly?: boolean) {
       const scope = resolveScope(this);
       if (keyOnly === true || keyOnly === undefined) return scope.key;
       return {
         ...scope,
         keys: FISCAL_KEYS,
       };
     }
     ```
   - **Avoid Custom Plural Properties**: Do **not** invent domain-specific plurals on the scope (e.g., avoid `.quarters`, `.seasons`, `.periods`, `.signs`, `.animals`). Plural names are ambiguous—consumers cannot tell whether `.seasons` returns an array of string keys or an array of resolved season scope objects. Standardizing strictly on `.keys` guarantees uniform, predictable range discovery across both static terms (`FiscalTerm.keys`) and resolved instances (`t.term.fiscalQuarter.keys`).

2. **Augment `TempoTermRegistry`**:
   - Always augment the global `TempoTermRegistry` interface so developers get full TypeScript autocomplete and type safety for shorthand keys and scope objects:
     ```typescript
     declare module 'tempo-kit' {
       interface TempoTermRegistry {
         cfqtr: FiscalKey;
         fiscalQuarter: {
           key: FiscalKey;
           keys: readonly FiscalKey[];
           span: TermSpan;
           // ...
         };
       }
     }
     ```

> [!IMPORTANT]
> **Guideline for Future Agents & Developers: Base Class Lockdown & Immutability**
>
> 1. **Prefer a Namespace over Polluting the `Tempo` Class**: Never dump multiple loose methods or properties directly onto the `Tempo` root class. Group related static utilities under a single, cohesive namespace named after the plugin (e.g., `Tempo.geo.*`, `Tempo.sync.*`, `Tempo.roman.*`). This applies equally to formatting, parsing and conversion helpers: prefer `Tempo.roman.parse(...)` and `Tempo.roman.format(...)` over root-level `Tempo.fromRoman(...)` or `Tempo.formatRoman(...)`. Likewise, on instances, prefer a single namespaced property (e.g., `t.roman.*`) over several flat `t.toRoman…()` methods.
>    - *Exceptions*: A root-level member is acceptable only when it is a deliberate, first-class extension of the core API surface that users would reasonably expect beside the built-in constructors/factories (e.g., `Tempo.fromFormats()` from `@tempo-kit/plugin-dialects`). Such exceptions should be rare, kept to a minimum, justified in the plugin's documentation, and must never collide with existing or planned core member names.
>    - *Do not overload existing option keys*: Do not re-use an established `Tempo.Options` key (such as `dialect`) for an unrelated purpose. Expose plugin-specific behavior through the plugin's own namespace instead.
> 2. **Static Namespace Immutability**: Any static object or namespace attached to the `Tempo` base class **must be strictly immutable/frozen**:
>    - The namespace object itself (including any nested objects or child namespaces) must be recursively frozen using `deepFreeze()` (available directly from `tempo-kit/plugin/sdk` or `tempo-kit/library`).
>    - The property must be mounted onto `TempoClass` using `Object.defineProperty` with `writable: false`, `configurable: false`, and `enumerable: false` (or via the SDK's `attachStatics` utility).
>    ```typescript
>    import { deepFreeze } from 'tempo-kit/plugin/sdk';
>
>    Object.defineProperty(TempoClass, 'myNamespace', {
>        value: deepFreeze(myNamespaceObject),
>        writable: false,
>        configurable: false,
>        enumerable: false,
>    });
>    ```
>    *Rationale*: This protects the host class from monkey-patching, accidental mutation, and tampering, while ensuring compatibility with Tempo's internal `@Immutable` and `@Securable` engines.
> 3. **Fluent Immutable Instance Methods**: Instance methods attached to `Tempo.prototype` must adhere to Tempo's immutable design principles. Methods should return a **new** enriched or transformed `Tempo` instance (e.g., `return new TempoClass(this, { ... })`) rather than mutating `this` in place.
> 4. **Standardized Logging & Diagnostic Output (`logWarn`, `logError`, `logDebug`)**: Plugins must **never** write directly to native `console.log`, `console.warn`, or `console.error`. Instead, import standard logging hooks from `tempo-kit/plugin/sdk`:
>    ```typescript
>    import { logWarn, logError, logDebug } from 'tempo-kit/plugin/sdk';
>    ```
>    When logging diagnostic warnings, non-fatal operational errors, or debug details from within plugin methods or callbacks, pass the active `Tempo` instance configuration (`(t as any)?.config` or `(this as any)?.config`) as the second argument:
>    ```typescript
>    // Non-fatal operational warnings (e.g. missing coordinates, fallback triggers)
>    logWarn("CelestialPlugin: Valid 'geo' coordinates were not provided.", config);
>
>    // Background task / callback failures (e.g. interval ticker failures, async rejections)
>    logError(err, config);
>
>    // Verbose diagnostics (only shown when config.debug is enabled)
>    logDebug(`[NTP] Packet received: offset=${offset}ms`, config);
>    ```
>    *Rationale*: Routing log output through Tempo's unified SDK log hooks guarantees that user runtime configurations (such as `{ silent: true }` to suppress console noise in CI/REPLs, custom logger delegates, or debug verbosity levels) are universally honored across all plugins.
>    
>    *Error Control Flow (`catch: false` vs `catch: true`)*: `logError(err, config)` automatically throws `err` when `config.catch` is `false` (default) and swallows it gracefully when `config.catch` is `true`. Plugin authors do **not** need manual `if (!config.catch) throw err;` boilerplate—invoking `logError(new Error('...'), this.config)` handles both throwing and logging automatically.

## 7. TypeScript Documentation (TSDoc)

All exported components (functions, interfaces, classes, and types) must be properly documented using the standard Magma TSDoc format. This ensures rich intellisense tooltips for developers utilizing the plugin.

### Format Rules
- Start the block with `/**`
- Provide a markdown header containing the component name (e.g., `* ## MyComponent`)
- Include a descriptive summary
- Document all parameters using `@param` and return types using `@returns`

**Example:**
```typescript
/**
 * ## myExportedFunction
 * A brief description of what this function does.
 * 
 * @param input - The input value to process
 * @returns The successfully processed result
 */
export function myExportedFunction(input: string): string { ... }
```

## 8. Monorepo & CI Configuration

### A. Update Monorepo Lockfile (`package-lock.json`)

When adding a new workspace package, you **must** update the root monorepo lockfile so that `npm ci` in CI workflows recognizes the new workspace symlink:
```bash
npm install --package-lock-only
```

### A2. Register in Plugin CI Workflow (`.github/workflows/ci.yml`)

The `plugins` job in `.github/workflows/ci.yml` uses an explicit plugin list. Whenever adding a new plugin, you **must** add `--workspace=@tempo-kit/plugin-[name]` to `Run plugin tests` and `[name]` to the `Typecheck plugin tests` loop in `.github/workflows/ci.yml`.

### B. Release Workflow Configuration (`.github/workflows/publish.yml`)

Update `.github/workflows/publish.yml` to enable manual `workflow_dispatch` provenance releases:

1. **Add Checkbox Input (`inputs:`)**: Add `plugin_[name]` with `type: boolean` (default: `false`):
   ```yaml
   plugin_[name]:
     description: '@tempo-kit/plugin-[name]'
     type: boolean
     default: false
   ```

2. **Map Environment Variable (`env:`)**: Map the input under the `Resolve Target Packages & Build` step:
   ```yaml
   INPUT_PLUGIN_[NAME]: ${{ inputs.plugin_[name] }}
   ```

3. **Add to Batch Release Array (`PKGS=(`)**: Include `"@tempo-kit/plugin-[name]"` in the all-packages list for `INPUT_ALL: true` / release triggers.

4. **Add to Individual Resolution Logic**:
   ```bash
   [ "$INPUT_PLUGIN_[NAME]" = "true" ] && PKGS+=("@tempo-kit/plugin-[name]")
   ```

5. *(Optional)* Even without adding a dedicated checkbox, any new plugin can be immediately published via the workflow's **Custom packages** text box by typing `[name]` or `@tempo-kit/plugin-[name]`.

### C. REPL Playground & Interactive Documentation Integration (`packages/tempo/public/repl/`)

When introducing or retiring a plugin, register it across the browser REPL playground, the interactive documentation components, and the plugin ecosystem catalog:

1. **Catalog Registration & Synchronization**:
   - Ensure the plugin's `package.json` contains valid metadata (`name`, `version`, `description`).
   - Run the catalog sync CLI command from the repository root:
     ```bash
     node packages/tempo-cli/index.js catalog-sync
     ```
     This automatically:
     - Updates the source catalog at `packages/plugins/.setup/catalog.json`.
     - Regenerates the dynamic ESM browser loader manifest at `packages/tempo/public/repl/plugins.manifest.js`.
     - Syncs local versions to `packages/tempo/.vitepress/theme/data/catalog.json`.

2. **Browser Import Map Registration (`public/repl/`)**:
   - Add the plugin's CDN mapping to the `<script type="importmap">` in both `packages/tempo/public/repl/index.html` and `packages/tempo/public/repl/showcase.html` using `@latest`:
     ```json
     "@tempo-kit/plugin-[name]": "https://esm.sh/@tempo-kit/plugin-[name]@latest"
     ```
     > [!NOTE]
     > Always use `@latest` in import maps rather than semver operators like `@^1` or `@^0`, as browsers percent-encode special characters (e.g. `^` $\rightarrow$ `%5E`), causing CDN resolution errors on `esm.sh`.

3. **Dedicated Playground Preset & Documentation REPL (`snippets.manifest.js` & `<PluginRepl>`)**:
   - **REPL Snippet Manifests**: Add a runnable preset entry under `SNIPPETS` in both `packages/tempo/public/repl/snippets.manifest.js` and `packages/tempo/.vitepress/theme/data/snippets.manifest.js` using the plugin's key name (e.g. `signals`, `roman`, `holidays`):
     ```javascript
     [name]: {
       label: 'Preset: [Plugin Title & Features]',
       plugin: '[name]',
       code: `// 🚀 [Plugin Name] Demo (@tempo-kit/plugin-[name])
     const { [PluginExport] } = await import('@tempo-kit/plugin-[name]');
     Tempo.use([PluginExport]);

     // Runnable domain-specific example code...
     const t = new Tempo();
     console.log(t.[name]...);
     return t.format(...);`,
     },
     ```
   - **Plugin Documentation Embed**: Embed `<PluginRepl plugin="[name]" />` in `packages/plugins/[name]/doc/index.md` so the VitePress plugin page renders the live interactive demo backed by `snippets.manifest.js`.
     > [!IMPORTANT]
     > Without the `snippets.manifest.js` entry in both locations, `<PluginRepl plugin="[name]" />` and navigating to `https://tempo-kit.web.app/repl/index.html?plugin=[name]` will fall back to displaying a generic `new Tempo()` snippet.

4. **VitePress Ecosystem & Documentation Component**:
   - **`CatalogList.vue` (`packages/tempo/.vitepress/theme/components/CatalogList.vue`)**: Ensure the plugin's ID is assigned to an appropriate functional category in `DOMAIN_GROUPS` (e.g., `geo`, `celestial`, `business`, `system`, `ai`, `dialects`) so it is listed under the proper section on the `ecosystem.md` page.
   - **`PluginRepl.vue` (`packages/tempo/.vitepress/theme/components/PluginRepl.vue`)**: Add a matching static preview code snippet to `DEFAULT_SNIPPETS` so `<PluginRepl plugin="[name]" />` embeds a clean static code box with an instant "Run Live Interactive Demo" action.

5. **Retirement Checklist**:
   - When deprecating or retiring a plugin, remove its package directory from `packages/plugins/`.
   - Rerun `node packages/tempo-cli/index.js catalog-sync` to prune `plugins.manifest.js`.
   - Remove its entries from import maps in `index.html` and `showcase.html`.
   - Prune preset references from `CatalogList.vue`, `PluginRepl.vue`, and `index.html`.

## 9. Initial Release & Trusted Publisher Configuration (OIDC & Provenance)

NPM Trusted Publishing (OIDC) requires that a package **already exists** on the npm registry before its access settings can be configured. Therefore, introducing a new plugin involves a one-time bootstrap step followed by configuring automated CI releases:

### Step 1: Manual Initial Publish (Bootstrap on `main`)
Because npm cannot configure Trusted Publishers for non-existent packages, keep `"version": "1.0.0"` in the PR merged to `main`, then perform a one-time local bootstrap publish from the fetched `main` branch using a temporary pre-release version (`1.0.0-rc.0`) and `--tag next` (so npm's `latest` dist-tag remains reserved for `v1.0.0`):
1. On your local `main` branch, temporarily change `"version"` in `packages/plugins/[name]/package.json` to `"1.0.0-rc.0"` (do **not** commit this change).
2. Build the plugin and navigate to its workspace directory:
   ```bash
   npm run build --workspace=@tempo-kit/plugin-[name]
   cd packages/plugins/[name]
   ```
3. Authenticate and publish the temporary bootstrap pre-release under the `next` dist-tag:
   ```bash
   npm login
   npm publish --access public --tag next
   ```
4. Revert `package.json` back to `"1.0.0"` locally from `packages/plugins/[name]` (`git checkout -- package.json`).

### Step 2: Configure NPM Trusted Publisher
Once the package exists on `npmjs.com`, configure GitHub Actions OIDC for all future releases:
1. **Navigate to Package Access**: Go to `https://www.npmjs.com/package/@tempo-kit/plugin-[name]/access`.
2. **Add Publisher**: Under **Publishing Access** $\rightarrow$ **Trusted Publishers**, click **Add GitHub Actions Publisher**.
3. **Configure Settings**:
   - **Organization / Owner**: `magmacomputing`
   - **Repository**: `magma`
   - **Workflow filename**: `publish.yml`
   - **Environment**: *(leave blank unless using environment-gated deployments)*

### Step 3: Official `v1.0.0` Release via CI (with Provenance)
With `main` still cleanly at `"1.0.0"`, trigger `.github/workflows/publish.yml` (`workflow_dispatch` or batch release). GitHub Actions will publish `v1.0.0` under the `latest` dist-tag, cryptographically signed with Sigstore provenance (`--provenance`) without requiring long-lived npm tokens.

---

## 10. Final Verification Checklist

Before wrapping up a new or updated community plugin, verify every item below and report status:

- [ ] **Package & Build**: `package.json` (`@tempo-kit/plugin-[name]`, `peerDependencies`, `publishConfig.access: "public"`), `tsdown` config, `CHANGELOG.md`, and `LICENSE` present.
- [ ] **Code & Tests**: All `src/` modules pass `tsc` and `vitest`, and every documented snippet/output is verified against the built plugin.
- [ ] **`README.md`**:
  - [ ] Header logo (`plugin-logo.svg`) and `# @tempo-kit/plugin-[name]` title.
  - [ ] All **5** centered badges (npm version, peer dependency, license, TypeScript, and Docs-VitePress linking to `https://tempo-kit.web.app/doc/9-plugins/[name].index.html`).
  - [ ] Interactive sandbox callout (`https://tempo-kit.web.app/repl/index.html?plugin=[name]`) directly beneath the Quick Start code block.
  - [ ] Link to full documentation (`https://tempo-kit.web.app/doc/9-plugins/[name].index.html`).
  - [ ] Explicit **Community / MIT** licensing statement.
- [ ] **`doc/index.md` & Sub-Guides**:
  - [ ] Logo (`/plugin-logo.svg`) and **4** centered badges (no redundant Docs badge).
  - [ ] `<PluginRepl plugin="[name]" />` placed directly under `## Quickstart` (no separate `## Interactive REPL` heading).
- [ ] **REPL & VitePress Wiring**:
  - [ ] `SNIPPETS.[name]` added to both `packages/tempo/public/repl/snippets.manifest.js` and `packages/tempo/.vitepress/theme/data/snippets.manifest.js`.
  - [ ] Import map entries added to `packages/tempo/public/repl/index.html` and `packages/tempo/public/repl/showcase.html`.
  - [ ] Plugin ID added to `DOMAIN_GROUPS` in `packages/tempo/.vitepress/theme/components/CatalogList.vue`.
- [ ] **Sync & Verify**:
  - [ ] `npx tempo-cli catalog-sync` and `node packages/tempo/bin/build-catalog.mjs` run (`catalog.json` & `plugins.manifest.js` updated).
  - [ ] `npm run lock:sync` run so `package-lock.json` matches bumped versions.
  - [ ] `npm run build --workspace=@tempo-kit/plugin-[name]` and `npx vitest run packages/plugins/[name]/test/` pass.
