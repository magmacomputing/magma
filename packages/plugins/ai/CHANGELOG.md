# Changelog

All notable changes to the `@tempo-kit/plugin-ai` project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.0.2] - 2026-12-05

### Changed
- **Documentation & Static Manifest URLs**: Updated `DEFAULT_REMOTE_MANIFEST_URL` (`providers.v1.json`), onboarding links, REPL sandbox URLs, and README documentation links to `https://tempo-kit.web.app`.

## [3.0.1] - 2026-12-03

### Fixed & Improved
- **Neuro-Symbolic Date Plan Resolution (`parseAI`, `extractAI`)**: Added deterministic Temporal evaluation (`evaluateDatePlan`) for structured LLM `"plan"` / `"startPlan"` / `"endPlan"` recipes covering `anchor: "now"`, fixed calendar dates, Nth weekdays of a month (positive and negative `nth`), Gregorian Easter Computus (`holiday: "easter"`), weekday shifts (`<`, `<=`, `>`, `>=`, `this`), duration additions, and month/year boundaries. Eliminates LLM mental-calendar hallucinations (such as wrong weekday-of-date or off-by-one subtraction on queries like *"Friday before Melbourne Cup next year"*) while remaining 100% backwards-compatible with providers returning only `iso`.

## [3.0.0] - 2026-11-27

### Breaking Changes
- Migrated package namespace from `@magmacomputing/tempo-plugin-ai` to `@tempo-kit/plugin-ai`.
- Updated `peerDependencies` to `tempo-kit@^5.0.0`.


### Changed & Fixed
- **Nullish & Defined Guard Alignment (`v5.0.0`)**:
  - Migrated nullish checks across `discovery`, `logger`, `support`, `context`, `diff`, `extract`, and `format` to `!isNullish(...)` and strict `isDefined(...)` (`!== undefined`), ensuring explicit `null` `anchor` inputs are validated and rejected with `TempoAiError(400)` while explicit `null` `minConfidence` arguments fall back to the configured threshold (or `undefined` when no threshold is configured).
- **PII Redaction Hardening (`maskPii`)**:
  - Normalized non-string prompt metadata (`rawPrompt`, `normalizedPrompt`) via `String(...)` prior to `maskPii` redaction during inspection formatting.
- **Peer Dependency Alignment**:
  - Expanded `@magmacomputing/tempo` peer and dev dependencies to support `^4.5.0 || ^5.0.0`.
### Maintenance
- **Internal SDK Imports**: Streamlined primitive guard imports (`isObject`, `hasOwn`) to source directly from `@magmacomputing/tempo/plugin/sdk` instead of reaching into internal subpaths.

## [2.3.1] - 2026-10-02

### Enhanced
- **Runtime Introspection & Branding (`Symbol.toStringTag`)**:
  - Added `[Symbol.toStringTag]` getters returning `'Tempo.AiError'` on `TempoAiError` and `'Tempo.HttpError'` on `HttpError` for consistent runtime error inspection.

### Changed
- **Intl Namespace Integration**: Updated grounding context and prompts across `diffAI`, `scheduleAI`, `parseAI`, `recurrenceAI`, `formatAI`, and `extractAI` to target the structured `tempo.intl.info.*` namespace properties.

## [2.3.0] - 2026-09-24

### Added
- **Comprehensive `Intl.LocaleInfo` Cultural Grounding Across All AI Handlers**:
  - **`diffAI`**: Integrated with `startTempo.intl.weekend`, dynamically excluding culturally authentic regional weekends (e.g. Friday & Saturday `[5, 6]` in Saudi Arabia/Egypt, Friday-only `[5]` in Iran, or Thursday & Friday `[4, 5]` in Afghanistan) alongside user-defined holidays.
  - **`scheduleAI`**: Default `workingHours.days` now dynamically calculates from `anchorTempo.intl.weekend` (excluding regional non-working days rather than assuming Monday–Friday), and includes `firstDay` / `weekend` context in LLM prompts.
  - **`parseAI`**: Injects `Week Starts On: ${firstDay}` and `Regional Weekend Days: [${weekend}]` into the LLM context prompt to prevent cultural hallucinations on relative expressions like *"this week"*, *"early next week"*, or *"over the weekend"*.
  - **`recurrenceAI`**: Augments recurrence compiler prompt with `firstDay` (RFC 5545 `WKST`) and `weekend` (`BYDAY`), ensuring expressions like *"every weekend"* or *"every working day"* map to culturally accurate weekday masks.
  - **`formatAI`**: Injects `targetTempo.intl.hourCycle` (`h12` vs `h23`) and `direction` (`ltr` vs `rtl`) into narrative formatting grounding context.
  - **`extractAI`**: Enhances entity extraction context with regional week boundaries and weekend definitions for disambiguating relative temporal references in unstructured text.
  - **`resolveAnchorTempo`**: Preserves target locale when rehydrating `Tempo` instances so `t.intl` resolves with the active request locale.

## [2.2.1] - 2026-09-24

### Added
- **Global `force` Configuration Support**: Added `force` option to `AiConfig` (`initAI({ force: true })`) enabling global bypass of local deterministic pre-parsing across all subsequent `parseAI` invocations.

### Changed & Fixed
- **Interactive REPL Sandbox Integration**:
  - Fixed syntax issue in interactive browser REPL snippet by migrating from static imports to dynamic imports (`await import('@tempo-kit/plugin-ai')`) and `Tempo.use(AiPlugin)`.
  - Updated default AI REPL preset to demonstrate semantic calendar parsing (`"The Friday before Melbourne Cup next year"`), live reasoning capture (`t.ai.reasoning`), and provider telemetry with `debug: true`.
- **Documentation Refinements**:
  - Reorganized documentation sidebar to place `AI Configuration & Onboarding Guide` at position #2 directly after Overview.
  - Abstracted ephemeral model identifiers in onboarding documentation to highlight dynamic `DEFAULT_PROVIDERS` and remote manifest resolution.

## [2.2.0] - 2026-09-22

### Added
- **Unified 3-Tier AI Configuration Architecture**:
  - **Tier 1 (Evaluation Sandbox)**: Added default built-in `tempo` provider pointing to `https://tempo.magmacomputing.com.au/api/ai/tempo` (`llama-3.3-70b-versatile`) with declarative opt-in (`initAI({ provider: 'tempo' })`).
  - **Tier 2 (Global Backend Proxy)**: Added root `endpoint` configuration in `AiConfig` (`initAI({ endpoint: 'https://api.yourdomain.com/api/aiProxy' })`) to route all AI provider requests through a single secure backend proxy.
  - **Tier 3 (Per-Provider Endpoints & Direct Keys)**: Added single-provider shorthand options (`initAI({ provider: 'groq', apiKey: '...' })`) and per-provider `endpoint` configuration on `AiProvider` with dynamic evaluable supplier support for custom gateways and private model deployments.
  - **Actionable Diagnostics & Onboarding Link**: When unconfigured, AI operations throw a structured `TempoAiError` with copy-paste initialization examples and direct links to GitHub Pages onboarding guides.
- **Documentation & Onboarding Guides**:
  - Added [onboarding.md](doc/onboarding.md) with an architecture flowchart, comparison matrix, and clear differentiation between Core Tempo (deterministic, 0 tokens) and Tempo AI (semantic reasoning).
  - Updated [init.md](doc/init.md) and companion proxy recipe documentation with transparent trial data handling and retention disclosures.

## [2.1.0] - 2026-09-18

### Added
- **`Tempo.ai` Static Action Namespace**:
  - Implemented cohesive `Tempo.ai` static engine grouping all AI capabilities (`Tempo.ai.parse`, `Tempo.ai.schedule`, `Tempo.ai.format`, `Tempo.ai.extract`, `Tempo.ai.diff`, `Tempo.ai.recurrence`, `Tempo.ai.context`, `Tempo.ai.models`, `Tempo.ai.init`, `Tempo.ai.reset`).
  - Added readonly property accessors for `Tempo.ai.config`, `Tempo.ai.rateLimits`, and `Tempo.ai.providerRateLimits`.
  - Added `AiPlugin` via `definePlugin` with deep-frozen namespace attachment and side-effect auto-registration when `Tempo` is globally available.
  - Retained fine-grained named exports (`parseAI`, `formatAI`, etc.) to preserve 100% tree-shakeability for bundlers.
- **Interactive REPL Showcase**:
  - Added dedicated AI semantic parsing and scheduling presets and snippets for the browser playground.

## [2.0.0] - 2026-09-08

### Breaking Changes & Major Release
- **Standardized on Tempo v4.1.0+ Community Core**:
  - Requires `@magmacomputing/tempo` `^4.1.0`.
  - Migrated configuration discovery to the dedicated `pluginOptions.ai` configuration slot introduced in Tempo v4.1.0, deprecating legacy `plugins.ai` dictionary passing.
- **Self-Contained Network Transport (`fetch.ts`)**:
  - Decoupled network transport entirely from `@magmacomputing/tempo/library` (removing reliance on core internal `HttpError` and `fetchRequest`).
  - Implemented proactive stream consumption via `res.body.getReader()` with strict byte accounting and upfront `Content-Length` enforcement against `maxBytes` to prevent memory exhaustion.

## [1.2.1] - 2026-09-07

### Security & Reliability
- **Self-Contained Network Transport (`fetch.ts`)**:
  - Decoupled network request utilities from `@magmacomputing/tempo/library` into a self-contained local transport helper.
  - Added chunk-by-chunk stream consumption via `res.body.getReader()` with proactive byte accounting and immediate reader cancellation (`await reader.cancel()`).
  - Enforced upfront `Content-Length` checks against `maxBytes` and strictly bounded stream reads to prevent unbounded memory allocation and OS thread starvation.

## [1.2.0] - 2026-09-06

### Added
- **`pluginOptions.ai` Configuration Auto-Discovery (`discovery.ts`)**:
  - Integrated support for the dedicated `pluginOptions` configuration slot introduced in Tempo v4.1.0.
  - Automatically resolves AI configuration from `Tempo.config.pluginOptions.ai` and filesystem `pluginOptions.ai` across `tempo.config.*` files, prioritizing `pluginOptions` over the deprecated `plugins.ai` dictionary slot.

### Changed & Security
- **Ephemeral Credential Hardening (`transport.ts`)**:
  - Outgoing HTTP provider requests now wrap sensitive authorization headers (`Bearer ${key}`) in an `ephemeral()` revocable proxy handle.
  - Headers are permanently revoked as soon as the network transport Promise settles, preventing subsequent access to request headers through the revoked proxy handle.
- **Peer Dependency Alignment**:
  - Updated `@magmacomputing/tempo` peer dependency requirement to `^4.1.0`.

## [1.1.0] - 2026-08-19

### Added
- **Dynamic Context & Lazy Provider Resolution**: Upgraded `AiConfig` and all AI handlers (`parseAI`, `formatAI`, `diffAI`, `extractAI`, `recurrenceAI`, `scheduleAI`, `contextAI`) to support `Evaluable<T>` and `AsyncEvaluable<T>` configuration suppliers (`T | (() => T | Promise<T>)`).
- **Dynamic Secret Rotation & Custom Endpoints**: AI provider configurations (`AiProvider`) now accept dynamic functions for `key`, `url`, and `model`, enabling automated secret vault rotation and dynamic proxy routing evaluated just-in-time on each request dispatch.
- **Provider Fallback & Default Hierarchy**: Hardened `fetchFromProvider` in `transport.ts` with automated fallback defaults via `evaluate`/`evaluateAsync`, cleanly resolving `DEFAULT_PROVIDERS` templates and environment keys when explicit provider fields are omitted.

## [1.0.0] - 2026-08-15

### Added
- **Zero-Configuration Auto-Discovery (`discovery.ts`)**: Enabled zero-boilerplate AI initialization. The plugin automatically scans environment variables (`GROQ_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `MISTRAL_API_KEY`) and resolves `tempo.config.*` files via `@magmacomputing/tempo/config`, making explicit `initAI()` calls completely optional in server and CLI environments.
- **Environment Template Interpolation**: Added support for `${VAR_NAME}`, `${env:VAR_NAME}`, and `$env:VAR_NAME` variable templates within AI configuration files and manifests, featuring case-insensitive environment matching and safe empty-string fallbacks.
- **Lazy AI State Initialization**: Standardized `_state.config` to trigger auto-discovery on first AI function invocation (`parseAI`, `formatAI`, `diffAI`, `extractAI`, `recurrenceAI`, `scheduleAI`, `contextAI`), eliminating repetitive initialization boilerplate across all AI handlers.
- **Cache Eviction Synchronization**: Enhanced `aiCache.clear()` to flush matching keys and prefixes across both `Tempo.cache` and custom `AiCacheAdapter` storage engines, returning `Promise<void>` to await async adapter eviction.
- **Temporal Difference & Relative Grounding (`diffAI`)**: Added natural language temporal difference calculation and narrative summarization between two `Tempo` points, dates, or timestamps.
  - Pre-computes mathematical grounding metrics (`calendarDays`, `elapsedHours`, `businessDays` with weekend and holiday exclusion) to provide strict arithmetic backing for LLM narrative formatting.
  - Supports domain-specific delta formatting (e.g. accounting terms, working days, human relative explanations, or business SLAs).
  - Handles reversible date intervals with signed/negative business day counts when `start > end`.
  - Integrates with the multi-provider dispatch orchestrator (`executeWithMode`) supporting Fallback, Race, Consensus, Hedged, RoundRobin, and Adaptive execution modes.
  - Partitioned caching using `diff::` namespace, incorporating start/end epochs, normalized prompts, timezones, locales, regional settings, and sorted holiday lists.
  - Supports parallel array batching with optional `softErrors` normalization to `TempoAiError`.
- **Context & Region Inference (`contextAI`)**: Added a context-deduction handler to extract localized environmental settings (`timeZone`, `locale`, `calendar`, `sphere`) from unstructured text inputs, such as user bios, location descriptions, or email bodies.
  - Returns `TempoContext` result including IANA timezone, BCP 47 locale tag, Unicode calendar system, and Optional hemisphere (`'north' | 'south'`).
  - Supports parallel array batching with optional soft-error mapping.
  - Automatically hooks into `executeWithMode` allowing Fallback, Race, and Consensus execution mode routing.
  - Fully integrated with caching layers using `context::` namespace partition to prevent collision.
  - Enforces minimum confidence checks and validates returned IANA timezones against native Javascript environment `Intl` schemas.
  - Resolves workstations and browser-based environment default variables dynamically to construct LLM baseline context prompts.
- **Intelligent Calendar Scheduling (`scheduleAI`)**: Introduced natural language appointment scheduling with deterministic conflict detection and automated slot bumping powered by `Interval.overlaps()`.
- **RFC 5545 Recurrence Engine (`recurrenceAI`)**: Added full recurrence pattern expansion with Cartesian product support across `BYDAY`, `BYHOUR`, `BYMINUTE`, and `BYMONTH` rules, backed by lazy page-based iteration.
- **Deep-Immutability for Default Config**: Migrated `DEFAULT_PROVIDERS` to the `secure()` Proxy utility, enforcing zero-mutation safety across AI provider configurations without dictionary lookup overhead.
- **3-Tier Timeout Resolution Hierarchy**: Introduced flexible, multi-level request timeout control for LLM API queries to prevent network hangs and ensure predictable SLAs:
  1. *Call-site override*: `parseAI(input, { timeout: 3000 })`
  2. *Provider-specific override*: `{ id: 'groq', options: { timeout: 2000 } }`
  3. *Global baseline default*: `initAI({ timeout: 5000 })` (falls back to default 15,000ms).
- **Timeout-Triggered Provider Cascade**: Stalled or slow provider requests trigger an `AbortSignal` cancellation, allowing `AiMode.Fallback` to instantly cascade to secondary providers and `AiMode.Race` to clean up lagging request promises.
- **Request-Locked `.ai.limits` Metadata**: Attached `limits` (`remainingRequests`, `remainingTokens`, `resetAt`) directly to the `.ai` metadata container (`TempoAiMeta`) of returned `Tempo` instances, locking HTTP header rate-limit snapshots to individual requests and preventing concurrency overwrites.
- **Async Storage Adapters (`AiCacheAdapter`)**: Introduced custom storage engine support (`AiCacheAdapter`) in `initAI` and `parseAI` for distributed serverless environments (e.g. Upstash Redis, Cloudflare KV, Memcached).
- **Cascading Cache TTL Hierarchy**: Implemented strict 4-tier TTL resolution (`options.ttl` > `provider.ttl` > `global config.ttl` > default 1 hour / 3,600,000 ms for `parseAI` or 24 hours / 86,400,000 ms for context/difference handlers) for fine-grained cache entry expiration control on stores enforcing TTL.
- **Fail-Open Storage Resilience**: Custom cache adapter errors during `get()` or `set()` operations fail open silently to direct LLM resolution, preserving application request uptime.
- **Dynamic Remote Provider Manifest (`loadRemoteManifest`)**: Lazily fetches remote provider defaults (`providers.v1.json`) on initialization with a 1500ms timeout and automatic air-gapped fallback to compiled `DEFAULT_PROVIDERS`.

### Changed & Hardened
- **Consensus Mode TTL Resolution**: Fixed a runtime bug where standard provider TTL lookups failed in Consensus mode due to the synthetic sentinel provider ID (`'consensus'`), which caused lookups on the winning provider array to return undefined. Now reduces over all participating provider configs to select the minimum (most conservative) TTL.
- **Deterministic Conflict Bumping (`scheduleAI`)**: Enhanced the scheduling engine's conflict-adjustment logic to iteratively shift proposed intervals against conflicting event bounds, re-verifying against all `busyEvents` and `workingHours` with finite loop guards to guarantee deterministic non-overlapping slots.
- **Streamlined ISO Parsing**: Refactored internal date resolution in `scheduleAI` to delegate directly to core `Tempo` constructors (`new Tempo(str, { timeZone })`), removing redundant regex parsing layers and manual `Temporal.PlainDateTime` conversions.
- **Streamlined Public API Surface**: Removed redundant RFC 5545 utility exports (`isFiniteRule`, `parseRRule`) from the AI plugin entry point in favor of direct imports from `@magmacomputing/tempo/library`.
- **Test Lifecycle & Mock Isolation**: Upgraded all test suite cleanup hooks (`afterEach`) to utilize `vi.restoreAllMocks()` instead of `vi.clearAllMocks()`, ensuring network fetch and console mocks are completely reverted between test cases. Standardized `beforeEach` hooks to run asynchronously and pin `remoteConfigUrl: false` to ensure isolated, deterministic CI test runs.
- **Revision-Guarded State Initialization**: Implemented revision tracking in `initAI` to prevent background remote manifest network resolutions from overwriting newer local initialization configurations.
- **Context Propagation in Recurrence**: Hardened `recurrenceAI` to resolve and propagate full `Tempo` context (`timeZone`, `calendar`, `locale`, `sphere`) across anchor initialization and subsequent recurrence occurrence expansions.

## [0.2.0] - 2026-07-30

### Added
- **Parallel Array Batching & Index Locking**: Concurrently processes array prompt inputs via `Promise.all` (or `Promise.allSettled` when `softErrors: true`) with guaranteed index-locked alignment between inputs and output arrays.
- **Multi-Stream Provider Execution Modes (`AiMode`)**: Added `mode` options (`AiMode.Fallback`, `AiMode.Race`, `AiMode.Consensus`) for fine-grained control over provider routing, speculative racing, and multi-LLM consensus verification with confidence boosting.
- **Runtime Configuration Module (`parseAI.config.ts`)**: Extracted `AiMode`, `RESERVED_PROVIDER_IDS`, and `DEFAULT_PROVIDERS` into a runtime module adhering to Tempo's monorepo `as const` object map and `Object.freeze()` immutability standards.
- **Secured `.ai` Metadata Interceptor**: Proxy-based `.ai` metadata injection for frozen `Tempo` instances, preserving private class field access while exposing provider resolution lineage, ambiguity metrics, and PII-isolated debugging fields (`debug: true`).
- **Semantic LLM Failure & Soft Error Handling**: Opt-in `softErrors: true` for returning `TempoAiError` objects directly within batch output arrays without throwing, and graceful mapping of LLM `"INVALID"` responses to `isValid = false` `Tempo` instances.
- **Centralized Caching Integration**: Powered by core Tempo's centralized `BoundedCache` singleton (`Tempo.cache`) enforcing memory safety, capacity-bounded LRU eviction (`maxSize`), time-to-live expiration (`ttl`), and static immortal glossary isolation.
- **Multi-Provider Fallback Routing**: Robust failover loop across configured LLM providers (`groq`, `openai`, `gemini`, `mistral`, or custom endpoints). Supports custom `tokenParam` mappings (`max_tokens` vs `max_completion_tokens`) and request timeout control via `AbortController`.
- **Rate Limit Tracking (`getAiRateLimits`)**: Inspects provider HTTP response headers (`x-ratelimit-remaining-requests`, `x-ratelimit-remaining-tokens`, `x-ratelimit-reset-tokens`) and exposes real-time quota status via `getAiRateLimits()`, including a `resetAt` `Tempo` timestamp.
- **Structured Error Handling (`TempoAiError`)**: Custom error class providing HTTP status codes (`code`) and optional `retryAt` `Tempo` timestamps. Features a circuit-breaker that immediately stops provider failovers when an LLM returns an explicit `INVALID` parse result (422 status).
- **Documentation & Spec Suite**: Complete architectural guides (`architecture.md`, `context.md`, `rate-limits.md`, `index.md`) and a full Vitest test suite (`test/index.spec.ts`) covering live and mocked provider workflows.

### Changed & Performance
- **Centralized Caching Architecture**: Delegated all cache capacity and TTL parameters directly to core `Tempo.init()`, allowing `initAI` to focus strictly on LLM provider registration.
- **Non-Destructive Glossary Appending**: Custom glossaries provided via `initAI({ cache })` are safely appended to `Tempo.cache` as static immortal terms without destructive overrides.
- **Silent Native Pre-Parsing & Cache Controls**: `parseAI` attempts fast, zero-latency native `Tempo` resolution and checks `Tempo.cache` before initiating LLM network calls. Supports `cache: false` to bypass cache lookups and `force: true` to force a fresh LLM API request.
- **Anchor Instance Reuse & Cache Salting**: Reuses anchor `Tempo` instances to minimize memory allocations and salts cache keys with the anchor's date and system context (`timeZone`, `calendar`, `locale`, `sphere`), preventing stale cache hits across midnight boundaries or context shifts.
- **Resilient Cache Invalidation**: Normalized cache key input (whitespace trimming and case insensitivity) for `aiCache.clear()` and internal lookups.

## [0.1.0] - 2026-07-26

### Added
- Initial scaffolding of the AI natural language parsing plugin.
- Functional exports for `parseAI`, `initAI`, and `aiCache`.
- Initial provider fallback-routing engine supporting HTTP requests to configured LLM provider endpoints.
