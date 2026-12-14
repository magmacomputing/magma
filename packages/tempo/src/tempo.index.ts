/**
 * Tempo Core Engine (Main Entry)
 * 
 * This is the primary export barrel for the `tempo-kit` package.
 * It registers the "batteries-included" modules (Parse, Format, Mutate, Duration, Terms)
 * and exports the initialized `Tempo` class alongside core types and utilities.
 */
import { Tempo } from './tempo.class.js';
import { onRegistryReset, enums, getRuntime } from '#tempo/support';
import './support/support.startup.js';

import { ParseModule } from '#tempo/parse';
import { FormatModule } from '#tempo/format';

import { MutateModule } from '#tempo/mutate';
import { DurationModule } from '#tempo/duration';
import { SandboxModule } from './module/module.sandbox.js';
import { TermModule } from './module/module.term.js';
import { ConfigModule } from './module/module.config.js';
import { GeoModule } from './module/module.geo.js';
import { QuarterTerm } from '#tempo/terms/quarter';
import { SeasonTerm } from '#tempo/terms/season';
import { TimelineTerm } from '#tempo/terms/timeline';
import { defineModule } from './plugin/plugin.util.js';
import { bindInterval } from './interval.index.js';

bindInterval(Tempo);

/**
 * Built-in civic term plugins (`QuarterTerm`, `SeasonTerm`, `TimelineTerm`).
 * Pass to `Tempo.use(CivicTerms)` when opting into civic terms on `tempo-kit/lite`
 * (alongside `TermModule`).
 */
export const CivicTerms = [QuarterTerm, SeasonTerm, TimelineTerm];

/**
 * TermsModule provides the standard civic term definitions for Tempo (`#quarter`, `#season`, `#timeOfDay`).
 *
 * This module automatically registers standard civic temporal terms and ensures
 * they are re-registered on registry resets.
 *
 * @deprecated Use `CivicTerms` (alongside `TermModule`) instead; `TermsModule` is scheduled for removal in `v6.0.0`. Note: unlike `TermsModule`, `Tempo.init()` does not automatically restore directly registered `CivicTerms`—pass them via `Tempo.init({ plugins: [...] })` or re-register after `Tempo.init()`.
 */
export const TermsModule = defineModule({
	/** Module name identifier */
	name: 'TermsModule',
	/** Installs standard civic terms into the Tempo class */
	install(this: typeof Tempo, TempoClass: typeof Tempo) {
		if (!(getRuntime().modules['TermModule'] as any)?.registerTerm)
			TempoClass.use(TermModule);
		getRuntime().modules['TermsModule'] = true;
		onRegistryReset(() => { TempoClass.use(CivicTerms); });
		TempoClass.use(CivicTerms);
	},
});

// Batteries Included: Register standard modules
const core = [ParseModule, FormatModule, MutateModule, DurationModule, TermModule, TermsModule, SandboxModule, ConfigModule, GeoModule];

getRuntime().modules['Tempo'] = Tempo;
onRegistryReset(() => {
	getRuntime().modules['Tempo'] = Tempo;
	try {
	Tempo.use(core);
} finally {
	getRuntime().modules['$startupHydrating'] = false;
}
});

try {
	Tempo.use(core);
} finally {
	getRuntime().modules['$startupHydrating'] = false;
}

const pending = getRuntime().modules['$pendingAutoInstalls'];
if (Array.isArray(pending) && pending.length > 0) {
	Tempo.use(pending);
	pending.length = 0;
}

export { parse, format } from '#tempo/module';
export { enums };

// make the Tempo type augmentations available
export type * from '#tempo/parse';
export type * from '#tempo/format';
export type * from '#tempo/mutate';
export type * from '#tempo/duration';
export type * from '#tempo/term';
export { TermHook } from '#tempo/support';
export type { TempoFormatTokens, TempoPredicateRegistry } from './tempo.type.js';

export { defineConfig } from './config/config.define.js';
export { definePlugin, defineNamespace, defineProperties, defineProperty } from './plugin/plugin.util.js';
export { Interval, type IntervalStep, type IntervalDurationLike } from './interval.index.js';
export * from './tempo.class.js';
export default Tempo;
