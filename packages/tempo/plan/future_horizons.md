
## Future Horizons / Exploratory Proposals (Post-v5.0 GA)

For features and architectural investigations targeted beyond the initial v5.0 General Availability release, refer to active exploratory RFCs:

* **Optional Formatter & Semicolon Policy (`biome.json` / `.prettierrc`)** *(Decided: Not pursuing for now)*:
  - Only add if external contributor volume warrants automated formatting to avoid style nitpicks in PR reviews. For now, `styleGuide.md` is sufficient without noisy mass-reformatting diffs that bring no user-facing benefit.

* **`Temporal`-Native / `Tempo`-Optional Term Evaluation** *(Decided: Not pursuing)*:
  - Previously explored as a thought experiment for running Term plugins (e.g. `QuarterTerm`) directly on raw `Temporal.ZonedDateTime` without a `Tempo` wrapper.
  - **Decision rationale:**
    1. *Natural home in `Tempo`:* Term plumbing is intentionally tied to `Tempo`'s runtime context (`sphere`, `locale`, `geo`, and plugin hooks), which is one of `tempo-kit`'s core strengths as an extensible business-logic layer on top of `Temporal`.
    2. *Ecosystem clarity & tree-shaking:* `tempo-fns` should remain minimal and maximally tree-shakeable; overlapping Term logic between `tempo-kit` and `tempo-fns` would blur package boundaries and confuse the ecosystem model.
    3. *No user demand:* Consumers wanting lightweight Term evaluation can already use `tempo-kit/lite` with `TermModule`.

* **Sphere-Scoped `t.term.season.keys` (`v6.0.0`)**:
  - Currently, `t.term.season.keys` returns the full frozen `SEASON_KEYS` catalog (`['Spring', 'Summer', 'Autumn', 'Winter', 'Dry', 'Wet']`) regardless of hemisphere, even though `'Dry'` / `'Wet'` only apply to `COMPASS.Equator` and `'Spring'`–`'Winter'` only apply to `COMPASS.North` / `COMPASS.South` (asserted in `packages/plugins/.terms/test/term_unified.test.ts`).
  - For `v6.0.0`, introduce shared frozen arrays (`TEMPERATE_SEASON_KEYS` and `EQUATORIAL_SEASON_KEYS`) and return the sphere-matching array from `SeasonTerm.define()` (`packages/plugins/.terms/src/term.season.ts`) while keeping `SeasonTerm.keys` as the full static `SEASON_KEYS` catalog.

* **Non-Enumerable Term Metadata via `withHidden()` (`v6.0.0`)**:
  - Changing `t.term.*.keys` from enumerable to non-enumerable is a **SemVer breaking change** for consumers relying on `Object.keys()`, `for..in`, `JSON.stringify()`, or `{ ...t.term.quarter }.keys`.
  - For `v6.0.0` (paired with sphere-scoped `SeasonTerm.keys`), add a generic `withHidden(scope, fields)` helper in `packages/tempo/src/plugin/term/term.util.ts` (exported via `tempo-kit/plugin/sdk`) built on existing repo helpers:
    - `isObject(scope)` from `assertion.library` (no raw `typeof`).
    - `defineFrom({}, scope)` from `primitive.library` to preserve all existing descriptors (including symbols, getters, and non-enumerable entries).
    - `defineProp(out, key, value, 'configurable')` from `primitive.library` to attach each field as non-enumerable, read-only, and configurable.
  - **Centralize in `defineTerm()`** (rather than repeating `withHidden()` in every plugin) so both built-in terms (`QuarterTerm`, `SeasonTerm`, `DstTerm`, `TimelineTerm`, `FiscalTerm`) and custom/community terms (e.g. `AstroTerm`, `LunarTerm`) automatically inherit non-enumerable `.keys` metadata. When a term's `define()` already sets its own `keys` (such as sphere-scoped `SeasonTerm`), preserve that value while still marking it non-enumerable. In `term.fiscal.ts`, replace `{ _startMonth, _startDay, ...cleanScope } = scope` with `defineFrom({}, scope)` + `Reflect.deleteProperty` before attaching `year` (enumerable).

* **Dev Environment & Dependency Maintenance**:
  - Periodic workspace dependency and security hygiene pass across root and packages:
    1. *Tooling & doc-stack bumps*: Review and bump `rollup` / `@rollup/*`, `typedoc`, `vue`, `vitepress`, `vitest`, `markdown-it-mathjax`, `mermaid` and `typescript` via `npm run update:check` (and `update:patch` / `update:minor` / `update:all`, followed by `npm install` or `npm run lock:sync`).
    2. *Security audit*: Run `npm audit` / `npm audit fix` to resolve transitive vulnerability advisories.
    3. *Verification*: Validate the updated toolchain with `npm run build:all`, `npm test`, `npm run test:dist`, and `npm run docs:build`.

* **Optional `bounds` Parameter on `Interval.contains()`** *(Consideration)*:
  - Keep `Interval` and `TermSpan` strictly half-open `'[)'` (matching Luxon, Joda-Time, and ThreeTen-Extra) so `abuts()`, `union()`, `intersection()`, `each()`, `splitBy()`, and `clamp()` avoid a 4×4 mixed-bounds matrix.
  - If inclusive/open membership checks on an `Interval` come up in real use, add an optional parameter to `contains()` only (e.g., `interval.contains(point, bounds = '[)')`) reusing the existing `BOUNDS` enum (`'[)' | '[]' | '()' | '(]'`) with zero extra state on `Interval`.

* **Re-align `t.since()` with `Temporal` (`v6.0.0`)** *(Decided for v6)*:
  - Currently, `t.since()` diverges from both `t.until()` and native `Temporal.ZonedDateTime.prototype.since()` by returning a `string` (ISO `'PT...'` with no unit, or `Intl.RelativeTimeFormat` prose with a unit / `{ calendarUnit }`).
  - For **`v6.0.0`**, bring `t.since()` back into strict symmetry with `t.until()` and `Temporal`:
    - `t.since(other?)` returns a **`Tempo.Duration`** object (with `.iso`, `.balance()`, `.format()`, and numeric fields).
    - `t.since(unit)` / `t.since(other, unit)` returns a **`number`** (matching `t.until()`).
    - Keep human-readable relative phrasing on chained `Duration.format()` / `.balance()`, `t.fmt.relDay` / `t.fmt.relTime`, and `tempo-fns` (`formatDistanceToNow()`, `formatRelative()`, `formatCalendar()`). *(Exact `.format()` ergonomics for `since()`-derived relative phrasing TBD during v6 design.)*

* **Expand Slick-Syntax Shorthand for Yearless Dates (`>= 20-May`)** *(Exploratory)*:
  - Instead of adding a `{ forwardDate: true }` parser option (as in `chrono-node`), investigate extending Tempo's directional slick-syntax shorthand to support yearless dates (e.g. `">= 20-May"` resolving to the next occurrence in the current or following year, and `"<= 20-May"` for the previous occurrence).

