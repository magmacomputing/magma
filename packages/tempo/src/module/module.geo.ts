import { evaluate } from '#library/evaluation.library.js';
import { isFunction, isString } from '#library/assertion.library.js';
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
		const discGeo = disc ? (coerceGeo(disc) ?? coerceGeo(evaluate(disc.options))) : undefined;
		const storedRaw = !state?.config?.geo ? (TempoClass as any).readStore?.(state?.config?.store) : undefined;
		const storedGeo = storedRaw ? coerceGeo(storedRaw) : undefined;
		if (storedGeo || (disc && !state?.config?.geo && discGeo)) {
			const cfgMod = getRuntime().modules['ConfigModule'] as { resolveConfigSync?: () => Record<string, any> | undefined } | undefined;
			const preserved: Record<string, any> = {};
			for (const k of state?.userProvidedKeys ?? []) {
				if (state?.config && k in state.config)
					preserved[k] = state.config[k];
			}
			const existingPlugins = [...(state?.pluginsDb?.plugins ?? [])];
			const existingTerms = [...(state?.pluginsDb?.terms ?? [])];
			TempoClass.init({
				...preserved,
				...(cfgMod?.resolveConfigSync?.() ?? {}),
				...(storedGeo && !discGeo ? { geo: storedGeo } : {}),
			});
			const nextState = (TempoClass as any)[$Internal]?.();
			const toReplay = [
				...existingPlugins.filter((p: any) =>
					p && p.name !== 'GeoModule' &&
					!nextState?.pluginsDb?.plugins?.some((np: any) => np === p || (np?.name && np.name === p.name)),
				),
				...existingTerms.filter((t: any) =>
					t && !nextState?.pluginsDb?.terms?.some((nt: any) => nt === t || (nt?.key && nt.key === t.key)),
				),
			];
			if (toReplay.length > 0 && isFunction((TempoClass as any).use))
				(TempoClass as any).use(toReplay);
		}
	},
});
