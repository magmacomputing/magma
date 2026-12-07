import { getRuntime } from '#tempo/support';
import { coerceGeo, getStashedGeo } from '#library/mapper.core.js';
import { defineModule } from '../plugin/plugin.util.js';

/**
 * GeoModule enables `{ geo }`, `{ latitude, longitude }`, stashed geolocation lookup,
 * and coordinate-based hemisphere inference.
 */
export const GeoModule = defineModule({
	/** Module name identifier */
	name: 'GeoModule',
	/** Installs geolocation mapper hooks into the Tempo runtime */
	install() {
		getRuntime().modules['GeoModule'] = { coerceGeo, getStashedGeo };
	},
});
