/**
 * Tempo Lite (Zero-Default-Module Entry)
 *
 * Exports the bare `Tempo` class and fundamental primitives (`Interval`, `enums`, guards)
 * with NO optional modules pre-registered. Consumers opt into capabilities explicitly
 * via `Tempo.use(...)` (e.g., `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`,
 * `TermModule`, `ConfigModule`, `GeoModule`, `SandboxModule`).
 */
import { Tempo } from './tempo.class.js';
import { getRuntime, onRegistryReset } from '#tempo/support';
import './support/support.startup.js';

getRuntime().modules['Tempo'] = Tempo;
onRegistryReset(() => { getRuntime().modules['Tempo'] = Tempo; });
getRuntime().modules['$startupHydrating'] = false;

const pending = getRuntime().modules['$pendingAutoInstalls'];
if (Array.isArray(pending) && pending.length > 0) {
	Tempo.use(pending);
	pending.length = 0;
}

export { enums, Token, Snippet, Match, Default, Guard } from '#tempo/support';
export type { TempoFormatTokens, TempoPredicateRegistry } from './tempo.type.js';

export { Interval, type IntervalStep, type IntervalDurationLike } from './interval.index.js';
export * from './tempo.class.js';
export default Tempo;
