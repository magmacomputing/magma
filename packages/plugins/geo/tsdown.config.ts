import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

/**
 * Local override required because `src/index.ts` imports private monorepo geolocation
 * mappers (`tempo-lib/{runtime,server,browser}/mapper.library.js`) that are not published
 * on npm or re-exported by `tempo-kit/library`. Both runtime code (`alwaysBundle`) and
 * declarations (`dts: true`) must therefore be bundled into `dist/`.
 *
 * Moving the geo mapper modules into `packages/plugins/geo/src/` and switching assertion
 * imports to `tempo-kit/library` would allow this plugin to drop its local config and use
 * `tsdown -c ../tsdown.shared.ts && tsc` like the standard plugins.
 */
export default defineConfig(createPluginConfig({
	entry: ['src/index.ts', 'src/install.ts'],
	alwaysBundle: [/^tempo-lib/, /^#library/, /^#server/, /^#browser/],
	dts: true,
}));
