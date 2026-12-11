import { isString } from '#library/assertion.library.js';
import { evaluate } from '#library/evaluation.library.js';
import { coerceGeo, getStashedGeo } from '#library/mapper.core.js';
import { getRuntime, $Internal, reinitPreservingState } from '#tempo/support';
import { defineModule } from '../plugin/plugin.util.js';
import type { Tempo } from '../tempo.class.js';

const GEO_KEYS = ['latitude', 'longitude', 'lat', 'lng', 'lon', 'long', 'geo'] as const;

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
		const discGeo = disc ? (coerceGeo(disc) ?? coerceGeo(evaluate(disc.options))) : undefined;
		const storedRaw = !state?.config?.geo ? (TempoClass as any).readStore?.(state?.config?.store) : undefined;
		const storedGeo = storedRaw ? coerceGeo(storedRaw) : undefined;
		const cfgMod = getRuntime().modules['ConfigModule'] as { resolveConfigSync?: () => Record<string, any> | undefined } | undefined;
		const fileCfg = cfgMod?.resolveConfigSync?.();
		const fileGeo = !state?.config?.geo ? coerceGeo(fileCfg) : undefined;
		const pendingInitGeo = !state?.config?.geo && GEO_KEYS.some(k => state?.userProvidedKeys?.has?.(k));

		if (storedGeo || fileGeo || pendingInitGeo || (disc && !state?.config?.geo && discGeo)) {
			reinitPreservingState(TempoClass, {
				...(fileCfg ?? {}),
				...(storedGeo && !discGeo && !fileGeo && !pendingInitGeo ? { geo: storedGeo } : {}),
			}, 'GeoModule');
		}
	},
});
