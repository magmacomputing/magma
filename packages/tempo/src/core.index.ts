/**
 * Tempo Core (Compatibility Entry)
 *
 * Pre-registers `[SandboxModule, TermModule, ConfigModule, GeoModule]` for v5.x
 * backwards compatibility.
 *
 * @deprecated Use `'tempo-kit/lite'` and opt into only the modules you need via `Tempo.use(...)`.
 */
import { Tempo } from './tempo.class.js';
import { getRuntime, onRegistryReset } from '#tempo/support';
import { SandboxModule } from './module/module.sandbox.js';
import { TermModule } from './module/module.term.js';
import { ConfigModule } from './module/module.config.js';
import { GeoModule } from './module/module.geo.js';
import { bindInterval } from './interval.index.js';
import './support/support.startup.js';

getRuntime().modules['Tempo'] = Tempo;
bindInterval(Tempo);
const coreModules = [SandboxModule, TermModule, ConfigModule, GeoModule];
onRegistryReset(() => { Tempo.use(coreModules); });
try {
	Tempo.use(coreModules);
} finally {
	getRuntime().modules['$startupHydrating'] = false;
}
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
