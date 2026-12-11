import { getRuntime, reinitPreservingState } from '#tempo/support';
import { resolveConfig, resolveConfigSync } from '../config/config.resolve.js';
import { defineModule } from '../plugin/plugin.util.js';
import type { Tempo } from '../tempo.class.js';

/**
 * ConfigModule enables `tempo.config.*` file discovery (`Tempo.bootstrap()`
 * and synchronous startup config resolution).
 */
export const ConfigModule = defineModule({
	/** Module name identifier */
	name: 'ConfigModule',
	/** Installs config resolution hooks and applies any synchronous tempo.config.* file */
	install(this: typeof Tempo, TempoClass: typeof Tempo) {
		getRuntime().modules['ConfigModule'] = { resolveConfig, resolveConfigSync };
		const syncConfig = resolveConfigSync();
		if (syncConfig)
			reinitPreservingState(TempoClass, syncConfig, { excludeModuleName: 'ConfigModule', preserveUserKeys: false });
	},
});
