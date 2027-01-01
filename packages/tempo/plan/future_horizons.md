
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

* **No-Arg `t.since()` Default Return (`v6.0.0`)** *(Decided for v6)*:
  - Currently, calling `t.since()` / `t.since(other)` without a unit or `{ calendarUnit }` returns an ISO duration string (e.g. `'PT0S'`, `'PT2H14M'`), which overlaps with `t.until().iso` and creates a mild expectation mismatch when `.since()` is positioned as the human-readable counterpart to `.until()`.
  - Changing the default return of `t.since()` is a **SemVer breaking change** for `v5.x` (existing tests assert `expect(t.since(t)).toBe('PT0S')`), so keep ISO as-is in `v5.x` (no global ISO-vs-prose toggle).
  - For **`v6.0.0`**, change the default no-arg output of `t.since()` to an `Intl.RelativeTimeFormat` auto-unit relative-time string (matching `tempo-fns` `formatRelative()` / `formatDistanceToNow()`), controlled by the existing `config.intl.relativeTimeFormat` settings (`style`, `numeric`, `locale`).


