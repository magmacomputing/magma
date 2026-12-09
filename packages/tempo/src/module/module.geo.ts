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
		const cfgMod = getRuntime().modules['ConfigModule'] as { resolveConfigSync?: () => Record<string, any> | undefined } | undefined;
		const fileCfg = cfgMod?.resolveConfigSync?.();
		const fileGeo = !state?.config?.geo ? coerceGeo(fileCfg) : undefined;
		const pendingInitGeo = !state?.config?.geo && Boolean(
			state?.userProvidedKeys?.has?.('latitude') ||
			state?.userProvidedKeys?.has?.('longitude') ||
			state?.userProvidedKeys?.has?.('lat') ||
			state?.userProvidedKeys?.has?.('lng') ||
			state?.userProvidedKeys?.has?.('lon') ||
			state?.userProvidedKeys?.has?.('long') ||
			state?.userProvidedKeys?.has?.('geo'),
		);
		if (storedGeo || fileGeo || pendingInitGeo || (disc && !state?.config?.geo && discGeo)) {
			const preserved: Record<string, any> = {};
			for (const k of state?.userProvidedKeys ?? []) {
				if (state?.config && k in state.config)
					preserved[k] = state.config[k];
			}
			const existingPluginOpts = state?.config?.pluginOptions ?? {};
			const existingPlugins = [...(state?.pluginsDb?.plugins ?? [])]
				.filter((p: any) => p && p.name !== 'GeoModule');
			const existingTerms = [...(state?.pluginsDb?.terms ?? [])];
			TempoClass.init({
				...(fileCfg ?? {}),
				...preserved,
				...(storedGeo && !discGeo && !fileGeo && !pendingInitGeo ? { geo: storedGeo } : {}),
			});
			const nextState = (TempoClass as any)[$Internal]?.();
			const termsToReplay = existingTerms.filter((t: any) =>
				t && !nextState?.pluginsDb?.terms?.some((nt: any) => nt === t || (nt?.key && nt.key === t.key)),
			);
			const pluginsToReplay = existingPlugins.filter((p: any) =>
				p && !nextState?.pluginsDb?.plugins?.some((np: any) => np === p || (np?.name && np.name === p.name)),
			);
			if (isFunction((TempoClass as any).use)) {
				if (termsToReplay.length > 0)
					(TempoClass as any).use(termsToReplay);
				if (pluginsToReplay.length > 0) {
					if (nextState?.config) {
						nextState.config.pluginOptions ??= {};
						for (const p of pluginsToReplay) {
							if (p.name && Object.hasOwn(existingPluginOpts, p.name) && !Object.hasOwn(nextState.config.pluginOptions, p.name))
								nextState.config.pluginOptions[p.name] = existingPluginOpts[p.name];
						}
					}
					(TempoClass as any).use(pluginsToReplay);
				}
			}
		}
	},
});
