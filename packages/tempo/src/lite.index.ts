/**
 * Tempo Lite (Zero-Default-Module Entry)
 *
 * Exports the bare `Tempo` class and fundamental primitives (`enums`, guards)
 * with NO optional modules pre-registered. Consumers opt into capabilities explicitly
 * via `Tempo.use(...)` (e.g., `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`,
 * `TermModule`, `ConfigModule`, `GeoModule`, `SandboxModule`).
 */
import { Tempo as BaseTempo, fmtTempo, getStamp, getTempo } from './tempo.class.js';
import type { DateTime, IntervalConstructor, Options } from './tempo.type.js';
import { getRuntime, onRegistryReset } from '#tempo/support';
import './support/support.startup.js';

getRuntime().modules['Tempo'] = BaseTempo;
onRegistryReset(() => { getRuntime().modules['Tempo'] = BaseTempo; });
getRuntime().modules['$startupHydrating'] = false;

const pending = getRuntime().modules['$pendingAutoInstalls'];
if (Array.isArray(pending) && pending.length > 0) {
	BaseTempo.use(pending);
	pending.length = 0;
}

type TempoLiteConstructor = {
	new (options?: Options): BaseTempo;
	new (tempo: DateTime, options?: Options): BaseTempo;
} & Omit<typeof BaseTempo, 'Interval'> & {
	readonly Interval?: IntervalConstructor;
};

type Tempo = BaseTempo;
const Tempo: TempoLiteConstructor = BaseTempo as any;

export { enums, Token, Snippet, Match, Default, Guard } from '#tempo/support';
export type { TempoFormatTokens, TempoPredicateRegistry } from './tempo.type.js';

export { Tempo, fmtTempo, getStamp, getTempo };
export default Tempo;
