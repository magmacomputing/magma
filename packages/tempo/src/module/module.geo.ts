import { evaluate } from '#library/evaluation.library.js';
import { isString } from '#library/assertion.library.js';
import { getRuntime, $Internal } from '#tempo/support';
import { coerceGeo, getStashedGeo } from '#library/mapper.core.js';
import { defineModule } from '../plugin/plugin.util.js';
import type { Tempo } from '../tempo.class.js';

/**
 * GeoModule enables `{ geo }`, `{ latitude, longitude }`, stashed geolocation lookup,
 * and coordinate-based hemisphere inference.
 */
export const GeoModule = defineModule({
	/** Module name identifier */
	name: 'GeoModule',
	/** Installs geolocation mapper hooks into the Tempo runtime */
	install(this: typeof Tempo, TempoClass: typeof Tempo) {
		getRuntime().modules['GeoModule'] = { coerceGeo, getStashedGeo };
		const state = (TempoClass as any)[$Internal]?.();
		const discKey = state?.config?.discovery;
		const disc = discKey
			? ((globalThis as any)[isString(discKey) ? Symbol.for(discKey) : discKey] ?? (globalThis as any)[discKey])
			: undefined;
		const hasStoredGeo = !state?.config?.geo && Boolean(coerceGeo((TempoClass as any).readStore?.()));
		if (hasStoredGeo || (disc && !state?.config?.geo && (coerceGeo(disc) || coerceGeo(evaluate(disc.options))))) {
			const cfgMod = getRuntime().modules['ConfigModule'] as { resolveConfigSync?: () => Record<string, any> | undefined } | undefined;
			TempoClass.init(cfgMod?.resolveConfigSync?.() ?? {});
		}
	},
});
