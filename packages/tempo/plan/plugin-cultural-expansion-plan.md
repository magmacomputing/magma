# Implementation Plan: `@tempo-kit/plugin-cultural` Term Expansion (Waves 1 & 2)

> **Status**: Proposed (Ready for Review)
> **Target Package**: `@tempo-kit/plugin-cultural` (`packages/plugins/cultural/`)
> **Estimated Effort**: **~16–22 hours (~2.5–3 engineering days)** total across two phased minor releases:
> - **Wave 1 (`v1.1.0`)**: ~6–8 hours (low–medium complexity — `Temporal`-native calendars, zero custom astronomical math)
> - **Wave 2 (`v1.2.0`)**: ~10–14 hours (medium complexity — Meeus solar longitude solver, Gregorian Computus, traditional cycles & demographic cohorts)
> **SemVer Classification**: **Minor (`1.0.0 → 1.1.0` for Wave 1, `1.1.0 → 1.2.0` for Wave 2)** — Strictly additive new Terms, granular subpath exports, and plugin-bundle registration with zero breaking changes to existing `ZodiacTerm`, `EasternTerm`, or `CulturalPlugin` consumers.

---

## 1. Architectural Principles

1. **Granular Tree-Shakeable Subpath Exports**: Every new Term ships as its own subpath export (e.g. `@tempo-kit/plugin-cultural/nengo`, `/hijri`, `/hebrew`, `/jieqi`, `/liturgical`, `/quarter-days`, `/generation`) in `package.json` and `tsup.config.ts`, in addition to being re-exported from the root barrel (`@tempo-kit/plugin-cultural`).
2. **Opt-In vs. Default `CulturalPlugin` Bundle**:
   - `CulturalPlugin` continues to bundle the flagship cultural terms cleanly, while consumers wanting minimal bundles import individual Terms (`import { NengoTerm } from '@tempo-kit/plugin-cultural/nengo'`).
   - All Terms follow Tempo's `defineTerm` + `defineSpan` + `[TermHook.format]` (`resolveRangeFormat`) + `Object.freeze` conventions and augment `TempoTermRegistry` via `declare module 'tempo-kit'`.
3. **Open-Ended Span Convention (`null`, Mirroring `Tempo.Interval`)**:
   - Following `Interval` (`packages/library/src/common/scheduling/interval.class.ts`, which uses `start: T | null` and `end: T | null` for unbounded boundaries), `OpenTermSpan` supports **`null` on either boundary**:
     - **Unbounded end** (e.g. current *Reiwa* era, latest *Generation* cohort): `end: null`, `total: null`, `remaining: null`, `progress: null`, while `start` and `elapsed` remain live.
     - **Unbounded start** (e.g. pre-Meiji / pre-first-cohort dates): `start: null`, `total: null`, `elapsed: null`, `progress: null`, while `end` and `remaining` remain live.
   - Sentinel dates (like `9999-12-31` / `LIMIT.maxTempo`) are **avoided** because they fabricate misleading `total`/`remaining` durations and near-zero `progress` values.
   - Closed historical ranges (*Meiji*, *Taishō*, *Shōwa*, *Heisei*, *Millennials*, *Gen X*, etc.) return a full closed `TermSpan`.
4. **Zero Coupling to Other Plugins**:
   - `JieqiTerm` uses a tiny (~40-line) self-contained Meeus apparent solar-longitude solver rather than depending on `@tempo-kit/plugin-celestial`, keeping `@tempo-kit/plugin-cultural` standalone with only `tempo-fns` and peer `tempo-kit`.

---

## 2. Wave 1 (`v1.1.0`): `Temporal`-Native Calendar Terms

Leverages `Temporal`'s built-in non-ISO calendar engines (`'japanese'`, `'islamic-umalqura'`, `'hebrew'`) with zero hardcoded date lookup tables.

### 2.1 `NengoTerm` (`@tempo-kit/plugin-cultural/nengo`)
- **Keys & Aliases**: `key: 'nengo'`, `scope: 'era'`, `aliases: ['wareki']`
- **Calendar Engine**: `t.toDateTime().withCalendar('japanese')`
- **Resolved Scope (`NengoScope`)**:
  - `key`: English era name (`'Reiwa'`, `'Heisei'`, `'Showa'`, `'Taisho'`, `'Meiji'`)
  - `kanji`: `'令和'` | `'平成'` | `'昭和'` | `'大正'` | `'明治'`
  - `code`: `'R'` | `'H'` | `'S'` | `'T'` | `'M'`
  - `eraYear`: numeric year within the era (e.g. `8` for 2026 → `R8` / `令和8年`)
  - `formatted`: localized Wareki string (e.g. `'令和8年'`, with `元年` support for year 1)
  - `keys`: frozen `NENGO_KEYS`
  - `span`: closed `TermSpan` for historical eras (*Meiji* `1868-01-25` → *Heisei* `2019-04-30`); open-ended `OpenTermSpan` (`end: null`, `total: null`, `remaining: null`, `progress: null`, live `start` & `elapsed`) for *Reiwa* (`2019-05-01`–present).
- **Formatting Tokens**: `{#nengo}` → `'Reiwa'`, `{#nengo.kanji}` → `'令和'`, `{#nengo.formatted}` → `'令和8年'`, `{#nengo.code}{#nengo.eraYear}` → `'R8'`.
- **Estimated Effort**: 2–3 hours.

### 2.2 `HijriTerm` (`@tempo-kit/plugin-cultural/hijri`)
- **Keys & Aliases**: `key: 'hijri'`, `scope: 'islamic'`, `aliases: ['islamicMonth']`
- **Calendar Engine**: `t.toDateTime().withCalendar('islamic-umalqura')` (configurable via `HijriTerm({ calendar: 'islamic-umalqura' | 'islamic-civil' | 'islamic-tbla' })`).
- **Resolved Scope (`HijriScope`)**:
  - `key`: canonical month name (`'Muharram'`, `'Safar'`, ..., `'Ramadan'`, `'Shawwal'`, ..., `'Dhu al-Hijjah'`)
  - `month`: `1..12`, `year`: Hijri year (e.g. `1447`), `day`: day of Hijri month (`1..30`)
  - `arabic`: Arabic month name (e.g. `'رمضان'`)
  - `isSacred`: boolean (`Muharram`, `Rajab`, `Dhu al-Qi'dah`, `Dhu al-Hijjah`)
  - `keys`: frozen `HIJRI_MONTH_KEYS`
  - `span`: exact closed `TermSpan` from Hijri day `1` (`00:00:00`) to next Hijri month day `1` (`00:00:00`), unlocking `t.term.islamic.span.remaining` / `.progress`.
- **Estimated Effort**: 2 hours.

### 2.3 `HebrewTerm` (`@tempo-kit/plugin-cultural/hebrew`)
- **Keys & Aliases**: `key: 'hebrew'`, `scope: 'hebrewMonth'`
- **Calendar Engine**: `t.toDateTime().withCalendar('hebrew')`
- **Resolved Scope (`HebrewScope`)**:
  - `key`: canonical month name (`'Tishrei'`, `'Cheshvan'`, ..., `'Adar'`, `'Adar I'`, `'Adar II'`, `'Nisan'`, ..., `'Elul'`)
  - `monthCode`: `Temporal` `monthCode` (`'M01'`..`'M12'`, `'M05L'` for leap-year `Adar I`)
  - `year`: Hebrew year (e.g. `5786`), `day`: day of Hebrew month (`1..30`), `isLeapYear`: boolean
  - `hebrew`: Hebrew script month name (e.g. `'תשרי'`, `'ניסן'`)
  - `keys`: frozen `HEBREW_MONTH_KEYS`
  - `span`: exact closed `TermSpan` from day `1` to next month's day `1`.
- **Estimated Effort**: 2 hours.

---

## 3. Wave 2 (`v1.2.0`): Astronomical, Liturgical & Traditional Cycles

### 3.1 `JieqiTerm` (`@tempo-kit/plugin-cultural/jieqi`)
- **Keys & Aliases**: `key: 'jieqi'`, `scope: 'solarTerm'`, `aliases: ['sekki']`
- **Calculation**: Self-contained Meeus apparent ecliptic solar longitude solver (`0°` = Vernal Equinox *Chunfen*, advancing in `15°` increments across all 24 solar terms; `315°` = *Lichun*). Bisection search finds exact transition instants (`start`, `end`) to ~1-minute accuracy.
- **Resolved Scope (`JieqiScope`)**:
  - `key`: Pinyin / English key (`'Lichun'`, `'Yushui'`, ..., `'Qingming'`, ..., `'Dongzhi'`, `'Dahan'`)
  - `longitude`: `0..345` (multiples of `15`)
  - `english`: English translation (e.g. `'Start of Spring'`, `'Clear and Bright'`)
  - `variants`: `{ cn, jp, kr, vn }` localized names & characters (mirroring `EasternTerm`'s regional variant pattern)
  - `keys`: frozen `JIEQI_KEYS` (24 entries)
  - `span`: exact closed `TermSpan` between consecutive `15°` solar longitude crossings.
- **Estimated Effort**: 4–6 hours (including verification against Hong Kong Observatory / USNO solar term tables across 2020–2030).

### 3.2 `LiturgicalTerm` (`@tempo-kit/plugin-cultural/liturgical`)
- **Keys & Aliases**: `key: 'liturgy'`, `scope: 'liturgical'`, `aliases: ['ecclesiastical']`
- **Calculation**: Anonymous Gregorian Computus for Easter Sunday + Advent Sunday (4th Sunday before Dec 25). Defaults to Western Gregorian (Roman Rite / Revised Common Lectionary).
- **Resolved Scope (`LiturgicalScope`)**:
  - `key`: `'Advent'` | `'Christmastide'` | `'Epiphany'` | `'Ordinary Time'` | `'Lent'` | `'Triduum'` | `'Eastertide'` | `'Pentecost'`
  - `color`: traditional liturgical color (`'purple'` | `'white'` | `'green'` | `'red'`)
  - `liturgicalYear`: `'A'` | `'B'` | `'C'` (3-year Sunday lectionary cycle)
  - `keys`: frozen `LITURGICAL_KEYS`
  - `span`: exact closed `TermSpan` for the active liturgical season.
- **Estimated Effort**: 3–4 hours.

### 3.3 `QuarterDaysTerm` (`@tempo-kit/plugin-cultural/quarter-days`)
- **Keys & Aliases**: `key: 'qday'`, `scope: 'quarterDay'`, `aliases: ['crossQuarter']`
- **Configuration**: `QuarterDaysTerm({ tradition: 'english' | 'scottish' | 'celtic' })` (defaults to `'english'`).
- **Design**: Models **contiguous periods** between traditional quarter/cross-quarter dates (rather than point-in-time holidays) so `.span.remaining` reports exact time until the next quarter/rent day:
  - `'english'`: *Lady Day* (Mar 25), *Midsummer* (Jun 24), *Michaelmas* (Sep 29), *Christmas* (Dec 25)
  - `'scottish'`: *Candlemas* (Feb 2), *Whitsunday* (May 15), *Lammas* (Aug 1), *Martinmas* (Nov 11)
  - `'celtic'`: *Imbolc* (Feb 1), *Beltane* (May 1), *Lughnasadh* (Aug 1), *Samhain* (Nov 1)
- **Resolved Scope (`QuarterDayScope`)**: `key`, `tradition`, `dateLabel`, `keys`, `span`.
- **Estimated Effort**: 2 hours.

### 3.4 `GenerationTerm` (`@tempo-kit/plugin-cultural/generation`)
- **Keys & Aliases**: `key: 'gen'`, `scope: 'generation'`
- **Configuration**: Ships with Pew Research standard cohort ranges by default (`Greatest`, `Silent`, `Baby Boomer`, `Gen X`, `Millennial`, `Gen Z`, `Gen Alpha`, `Gen Beta`), with optional custom range overrides via `GenerationTerm({ ranges })` or `pluginOptions.generation.ranges`.
- **Resolved Scope (`GenerationScope`)**:
  - `key`: e.g. `'Millennial'`, `'Gen Z'`, `'Gen Alpha'`
  - `startYear`, `endYear` (`number | null` for open-ended latest cohort)
  - `keys`: frozen `GENERATION_KEYS`
  - `span`: closed `TermSpan` for historical cohorts; open-ended `OpenTermSpan` (`end: null`, `total: null`, `remaining: null`, `progress: null`) for the latest open-ended cohort.
- **Estimated Effort**: 1–2 hours.

---

## 4. Packaging, Docs & Verification Plan

### Packaging (`packages/plugins/cultural/`)
- Add subpath entries in `package.json` `"exports"` and `tsup.config.ts` for each new module (`./nengo`, `./hijri`, `./hebrew` in Wave 1; `./jieqi`, `./liturgical`, `./quarter-days`, `./generation` in Wave 2).
- Export `OpenTermSpan` alongside each Term's scope interface and frozen `*_KEYS` constant.
- Run `npm run lock:sync` and `node packages/tempo-cli/index.js catalog-sync` upon release prep.

### Documentation & REPL
- Update `packages/plugins/cultural/README.md`, `doc/index.md`, and `doc/use-cases-and-patterns.md` (with runnable, verified snippets for each new Term and explicit documentation of `OpenTermSpan` `null` fields).
- Add a cultural REPL preset showcase in `packages/tempo/.vitepress/theme/data/snippets.manifest.js`.

### Verification Matrix
- Unit tests in `packages/plugins/cultural/test/` covering:
  - Era transitions (e.g. `2019-04-30` Heisei → `2019-05-01` Reiwa `元年`, open-ended `span.end === null` on Reiwa).
  - Hijri Ramadan boundaries & Hebrew leap years (`Adar I` / `Adar II` in 5784 vs regular `Adar` in 5785).
  - `JieqiTerm` transition timestamps against reference astronomical tables & `cn`/`jp`/`kr`/`vn` locale resolution.
  - `LiturgicalTerm` early/late Easter years (e.g. 2024 Mar 31, 2025 Apr 20, 2026 Apr 5) and Advent rollover.
  - `QuarterDaysTerm` across `'english'`, `'scottish'`, and `'celtic'` traditions.
  - `GenerationTerm` boundary years, custom range overrides, and open-ended cohort handling.
- Full validation before release: `npm run build:all`, `npm test`, `npm run test:dist`, `npm run docs:build --workspace=tempo-kit`, and `node packages/plugins/.bin/check-plugins.mjs main`.
