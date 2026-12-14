import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDist = process.env.TEST_DIST === 'true';
const polyfill = resolve(__dirname, '../library/test/support/temporal-polyfill.ts');
const spy = resolve(__dirname, '../tempo/test/support/setup.console-spy.ts');

const termsDist = resolve(__dirname, '.terms/dist/index.js');
const termsSrc = resolve(__dirname, '.terms/src/index.ts');
const hasTermsDist = existsSync(termsDist);
const termsDistEntry = hasTermsDist ? termsDist : termsSrc;
const termsDistSubpath = hasTermsDist
	? resolve(__dirname, '.terms/dist/term.$1.js')
	: resolve(__dirname, '.terms/src/term.$1.ts');

export default defineConfig({
	esbuild: false,
	plugins: [
		swc.vite({
			jsc: {
				target: 'es2022',
				parser: { syntax: 'typescript', decorators: true },
				transform: { decoratorVersion: '2023-11' },
			},
		}),
	],
	test: {
		globals: true,
		isolate: true,
		environment: 'node',
		include: ['test/**/*.{test,spec}.ts'],
		setupFiles: [polyfill, spy],
		alias: isDist ? [
			{ find: /^#library\/(primitives|temporal|security|scheduling|runtime)\/(.*)\.js$/, replacement: resolve(__dirname, '../library/dist/common/$1/$2.js') },
			{ find: /^#library\/([^/]+)\/index\.js$/, replacement: resolve(__dirname, '../library/dist/common/$1/index.js') },
			{ find: /^#library\/(browser|server)\/(.*)\.js$/, replacement: resolve(__dirname, '../library/dist/$1/$2.js') },
			{ find: /^#library\/(array|assertion|coercion|number|object|primitive|string|symbol|type)\.library\.js$/, replacement: resolve(__dirname, '../library/dist/common/primitives/$1.library.js') },
			{ find: /^#library\/(calendar|temporal)\.library\.js$/, replacement: resolve(__dirname, '../library/dist/common/temporal/$1.library.js') },
			{ find: /^#library\/temporal\.polyfill\.js$/, replacement: resolve(__dirname, '../library/dist/common/temporal/temporal.polyfill.js') },
			{ find: /^#library\/(buffer|cipher|webtoken)\.library\.js$/, replacement: resolve(__dirname, '../library/dist/common/security/$1.library.js') },
			{ find: /^#library\/(cron|rrule|schedule)\.library\.js$/, replacement: resolve(__dirname, '../library/dist/common/scheduling/$1.library.js') },
			{ find: /^#library\/(.*)\.js$/, replacement: resolve(__dirname, '../library/dist/common/runtime/$1.js') },
			{ find: /^#tempo\/plugin\.(util|type)\.js$/, replacement: resolve(__dirname, '../tempo/dist/plugin/plugin.$1.js') },
			{ find: /^#tempo\/plugin\.(.*)\.js$/, replacement: resolve(__dirname, '../tempo/dist/plugin/extend/plugin.$1.js') },
			{ find: /^#tempo\/(parse|format|mutate|duration|sandbox)$/, replacement: resolve(__dirname, '../tempo/dist/module/module.$1.js') },
			{ find: /^#tempo\/core$/, replacement: resolve(__dirname, '../tempo/dist/core.index.js') },
			{ find: /^#tempo\/module$/, replacement: resolve(__dirname, '../tempo/dist/module/module.index.js') },
			{ find: /^#tempo\/support$/, replacement: resolve(__dirname, '../tempo/dist/support/support.index.js') },
			{ find: /^#tempo\/tempo\.class\.js$/, replacement: resolve(__dirname, '../tempo/dist/tempo.index.js') },
			{ find: /^#tempo\/terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
			{ find: /^#tempo\/terms$/, replacement: termsDistEntry },
			{ find: /^#tempo\/std$/, replacement: termsDistEntry },
			{ find: /^@tempo-kit\/builtin-terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
			{ find: /^@tempo-kit\/builtin-terms$/, replacement: termsDistEntry },
			{ find: /^#tempo\/plugin\/sdk$/, replacement: resolve(__dirname, '../tempo/dist/plugin/plugin.sdk.js') },
			{ find: /^#tempo\/(.*)\.js$/, replacement: resolve(__dirname, '../tempo/dist/$1.js') },
			{ find: /^#tempo\/(.*)$/, replacement: resolve(__dirname, '../tempo/dist/$1.js') },
			{ find: /^#tempo$/, replacement: resolve(__dirname, '../tempo/dist/tempo.index.js') },
			{ find: /^#functions\/(.*)\.js$/, replacement: resolve(__dirname, '../functions/dist/$1.js') },
			{ find: /^#functions$/, replacement: resolve(__dirname, '../functions/dist/index.js') },
			{ find: /^tempo-fns$/, replacement: resolve(__dirname, '../functions/src/index.ts') },
			{ find: /^tempo-fns\/(.*)$/, replacement: resolve(__dirname, '../functions/src/$1.ts') },
			{ find: /^@tempo-kit\/plugin-([^/]+)$/, replacement: resolve(__dirname, '$1/src/index.ts') },
			{ find: /^@tempo-kit\/plugin-([^/]+)\/(.*)$/, replacement: resolve(__dirname, '$1/src/$2.ts') },
			{ find: /^tempo-lib$/, replacement: resolve(__dirname, '../library/dist/common.index.js') },
			{ find: /^tempo-lib\/(primitives|temporal|security|scheduling|runtime)\/(.*)$/, replacement: resolve(__dirname, '../library/dist/common/$1/$2') },
			{ find: /^tempo-lib\/(browser|server)\/(.*)$/, replacement: resolve(__dirname, '../library/dist/$1/$2') },
			{ find: /^tempo-lib\/(.*)$/, replacement: resolve(__dirname, '../library/dist/$1') },
			{ find: /^tempo-kit\/plugin\/sdk$/, replacement: resolve(__dirname, '../tempo/dist/plugin/plugin.sdk.js') },
			{ find: /^tempo-kit\/library$/, replacement: resolve(__dirname, '../tempo/dist/library.index.js') },
			{ find: /^tempo-kit$/, replacement: resolve(__dirname, '../tempo/dist/tempo.index.js') },
			{ find: /^tempo-kit\/(parse|format|mutate|duration|sandbox)$/, replacement: resolve(__dirname, '../tempo/dist/module/module.$1.js') },
			{ find: /^tempo-kit\/core$/, replacement: resolve(__dirname, '../tempo/dist/core.index.js') },
			{ find: /^tempo-kit\/plugin$/, replacement: resolve(__dirname, '../tempo/dist/plugin/plugin.index.js') },
			{ find: /^tempo-kit\/plugin\/(.*)$/, replacement: resolve(__dirname, '../tempo/dist/plugin/$1.js') },
			{ find: /^tempo-kit\/term\/fiscal$/, replacement: resolve(__dirname, '../tempo/dist/term/term.fiscal.js') },
			{ find: /^tempo-kit\/term$/, replacement: resolve(__dirname, '../tempo/dist/plugin/term/term.index.js') },
			{ find: /^tempo-kit\/term\/(.*)$/, replacement: resolve(__dirname, '../tempo/dist/plugin/term/term.$1.js') },
			{ find: /^tempo-kit\/terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
			{ find: /^tempo-kit\/terms$/, replacement: termsDistEntry },
			{ find: /^tempo-kit\/support$/, replacement: resolve(__dirname, '../tempo/dist/support/support.index.js') },
			{ find: /^tempo-kit\/(.*)$/, replacement: resolve(__dirname, '../tempo/dist/$1.js') },
		] : [
			{ find: /^#library\/(primitives|temporal|security|scheduling|runtime)\/(.*)\.js$/, replacement: resolve(__dirname, '../library/src/common/$1/$2.ts') },
			{ find: /^#library\/([^/]+)\/index\.js$/, replacement: resolve(__dirname, '../library/src/common/$1/index.ts') },
			{ find: /^#library\/(browser|server)\/(.*)\.js$/, replacement: resolve(__dirname, '../library/src/$1/$2.ts') },
			{ find: /^#library\/(array|assertion|coercion|number|object|primitive|string|symbol|type)\.library\.js$/, replacement: resolve(__dirname, '../library/src/common/primitives/$1.library.ts') },
			{ find: /^#library\/(calendar|temporal)\.library\.js$/, replacement: resolve(__dirname, '../library/src/common/temporal/$1.library.ts') },
			{ find: /^#library\/temporal\.polyfill\.js$/, replacement: resolve(__dirname, '../library/src/common/temporal/temporal.polyfill.ts') },
			{ find: /^#library\/(buffer|cipher|webtoken)\.library\.js$/, replacement: resolve(__dirname, '../library/src/common/security/$1.library.ts') },
			{ find: /^#library\/(cron|rrule|schedule)\.library\.js$/, replacement: resolve(__dirname, '../library/src/common/scheduling/$1.library.ts') },
			{ find: /^#library\/(.*)\.js$/, replacement: resolve(__dirname, '../library/src/common/runtime/$1.ts') },
			{ find: /^#tempo\/plugin\.(util|type)\.js$/, replacement: resolve(__dirname, '../tempo/src/plugin/plugin.$1.ts') },
			{ find: /^#tempo\/plugin\.(.*)\.js$/, replacement: resolve(__dirname, '../tempo/src/plugin/extend/plugin.$1.ts') },
			{ find: /^#tempo\/(parse|format|mutate|duration|sandbox)$/, replacement: resolve(__dirname, '../tempo/src/module/module.$1.ts') },
			{ find: /^#tempo\/core$/, replacement: resolve(__dirname, '../tempo/src/core.index.ts') },
			{ find: /^#tempo\/module$/, replacement: resolve(__dirname, '../tempo/src/module/module.index.ts') },
			{ find: /^#tempo\/support$/, replacement: resolve(__dirname, '../tempo/src/support/support.index.ts') },
			{ find: /^#tempo\/tempo\.class\.js$/, replacement: resolve(__dirname, '../tempo/src/tempo.index.ts') },
			{ find: /^#tempo\/terms\/(.*?)(\.js)?$/, replacement: resolve(__dirname, '.terms/src/term.$1.ts') },
			{ find: /^#tempo\/terms$/, replacement: resolve(__dirname, '.terms/src/index.ts') },
			{ find: /^#tempo\/std$/, replacement: resolve(__dirname, '.terms/src/index.ts') },
			{ find: /^@tempo-kit\/builtin-terms\/(.*?)(\.js)?$/, replacement: resolve(__dirname, '.terms/src/term.$1.ts') },
			{ find: /^@tempo-kit\/builtin-terms$/, replacement: resolve(__dirname, '.terms/src/index.ts') },
			{ find: /^#tempo\/plugin\/sdk$/, replacement: resolve(__dirname, '../tempo/src/plugin/plugin.sdk.ts') },
			{ find: /^#tempo\/(.*)\.js$/, replacement: resolve(__dirname, '../tempo/src/$1.ts') },
			{ find: /^#tempo\/(.*)$/, replacement: resolve(__dirname, '../tempo/src/$1.ts') },
			{ find: /^#tempo$/, replacement: resolve(__dirname, '../tempo/src/tempo.index.ts') },
			{ find: /^#functions\/(.*)\.js$/, replacement: resolve(__dirname, '../functions/src/$1.ts') },
			{ find: /^#functions$/, replacement: resolve(__dirname, '../functions/src/index.ts') },
			{ find: /^tempo-fns$/, replacement: resolve(__dirname, '../functions/src/index.ts') },
			{ find: /^tempo-fns\/(.*)$/, replacement: resolve(__dirname, '../functions/src/$1.ts') },
			{ find: /^@tempo-kit\/plugin-([^/]+)$/, replacement: resolve(__dirname, '$1/src/index.ts') },
			{ find: /^@tempo-kit\/plugin-([^/]+)\/(.*)$/, replacement: resolve(__dirname, '$1/src/$2.ts') },
			{ find: /^tempo-lib$/, replacement: resolve(__dirname, '../library/src/common.index.ts') },
			{ find: /^tempo-lib\/(primitives|temporal|security|scheduling|runtime)\/(.*)$/, replacement: resolve(__dirname, '../library/src/common/$1/$2') },
			{ find: /^tempo-lib\/(browser|server)\/(.*)$/, replacement: resolve(__dirname, '../library/src/$1/$2') },
			{ find: /^tempo-lib\/(.*)$/, replacement: resolve(__dirname, '../library/src/$1.ts') },
			{ find: /^tempo-kit\/plugin\/sdk$/, replacement: resolve(__dirname, '../tempo/src/plugin/plugin.sdk.ts') },
			{ find: /^tempo-kit\/library$/, replacement: resolve(__dirname, '../tempo/src/library.index.ts') },
			{ find: /^tempo-kit$/, replacement: resolve(__dirname, '../tempo/src/tempo.index.ts') },
			{ find: /^tempo-kit\/(parse|format|mutate|duration|sandbox)$/, replacement: resolve(__dirname, '../tempo/src/module/module.$1.ts') },
			{ find: /^tempo-kit\/core$/, replacement: resolve(__dirname, '../tempo/src/core.index.ts') },
			{ find: /^tempo-kit\/plugin$/, replacement: resolve(__dirname, '../tempo/src/plugin/plugin.index.ts') },
			{ find: /^tempo-kit\/plugin\/(.*)$/, replacement: resolve(__dirname, '../tempo/src/plugin/$1.ts') },
			{ find: /^tempo-kit\/term\/fiscal$/, replacement: resolve(__dirname, '.terms/src/term.fiscal.ts') },
			{ find: /^tempo-kit\/term$/, replacement: resolve(__dirname, '../tempo/src/plugin/term/term.index.ts') },
			{ find: /^tempo-kit\/term\/(.*)$/, replacement: resolve(__dirname, '../tempo/src/plugin/term/term.$1.ts') },
			{ find: /^tempo-kit\/terms\/(.*?)(\.js)?$/, replacement: resolve(__dirname, '.terms/src/term.$1.ts') },
			{ find: /^tempo-kit\/terms$/, replacement: resolve(__dirname, '.terms/src/index.ts') },
			{ find: /^tempo-kit\/support$/, replacement: resolve(__dirname, '../tempo/src/support/support.index.ts') },
			{ find: /^tempo-kit\/(.*)$/, replacement: resolve(__dirname, '../tempo/src/$1.ts') },
		]
	}
});
