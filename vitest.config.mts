import path, { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import swc from 'unplugin-swc'

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDist = process.env.TEST_DIST === 'true';

const OPT_IN_MODULES = ['parse', 'format', 'mutate', 'duration', 'sandbox', 'geo'] as const;
const RE_TEMPO_OPT_IN = new RegExp(`^tempo-kit/(${OPT_IN_MODULES.join('|')})$`);
const RE_INTERNAL_OPT_IN = new RegExp(`^#tempo/(${OPT_IN_MODULES.join('|')})$`);

const termsDist = path.resolve(__dirname, './packages/plugins/.terms/dist/index.js');
const termsSrc = path.resolve(__dirname, './packages/plugins/.terms/src/index.ts');
const hasTermsDist = existsSync(termsDist);
const termsDistEntry = hasTermsDist ? termsDist : termsSrc;
const termsDistSubpath = hasTermsDist
  ? path.resolve(__dirname, './packages/plugins/.terms/dist/term.$1.js')
  : path.resolve(__dirname, './packages/plugins/.terms/src/term.$1.ts');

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
  resolve: {
    alias: isDist ? [
      { find: /^tempo-kit\/plugin$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.index.js') },
      { find: /^tempo-kit\/plugin\/sdk$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.sdk.js') },
      { find: /^tempo-kit\/plugin\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/$1.js') },
      { find: /^tempo-kit\/term\/fiscal$/, replacement: path.resolve(__dirname, './packages/tempo/dist/term/term.fiscal.js') },
      { find: /^tempo-kit\/term$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/term/term.index.js') },
      { find: /^tempo-kit\/term\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/term/term.$1.js') },
      { find: /^tempo-kit\/terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
      { find: /^tempo-kit\/terms$/, replacement: termsDistEntry },
      { find: /^tempo-kit\/core$/, replacement: path.resolve(__dirname, './packages/tempo/dist/core.index.js') },
      { find: /^tempo-kit\/lite$/, replacement: path.resolve(__dirname, './packages/tempo/dist/lite.index.js') },
      { find: /^tempo-kit\/interval$/, replacement: path.resolve(__dirname, './packages/tempo/dist/interval.index.js') },
      { find: /^tempo-kit\/config$/, replacement: path.resolve(__dirname, './packages/tempo/dist/config/config.index.js') },
      { find: /^tempo-kit\/library$/, replacement: path.resolve(__dirname, './packages/tempo/dist/library.index.js') },
      { find: RE_TEMPO_OPT_IN, replacement: path.resolve(__dirname, './packages/tempo/dist/module/module.$1.js') },
      { find: /^tempo-kit\/module\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/dist/module/$1.js') },
      { find: /^tempo-kit\/support$/, replacement: path.resolve(__dirname, './packages/tempo/dist/support/support.index.js') },
      { find: /^tempo-kit\/enums$/, replacement: path.resolve(__dirname, './packages/tempo/dist/support/support.enum.js') },
      { find: /^tempo-kit$/, replacement: path.resolve(__dirname, './packages/tempo/dist/tempo.index.js') },
      { find: /^tempo-fns$/, replacement: path.resolve(__dirname, './packages/functions/src/index.ts') },
      { find: /^tempo-fns\/(.*)$/, replacement: path.resolve(__dirname, './packages/functions/src/$1.ts') },
      { find: /^@tempo-kit\/plugin-([^/]+)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/index.ts') },
      { find: /^@tempo-kit\/plugin-([^/]+)\/(.*)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/$2.ts') },
      { find: /^@magmacomputing\/tempo-plugin-([^/]+)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/index.ts') },
      { find: /^@magmacomputing\/tempo-plugin-([^/]+)\/(.*)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/$2.ts') },
      { find: /^tempo-lib$/, replacement: path.resolve(__dirname, './packages/library/dist/common.index.js') },
      { find: /^tempo-lib\/common$/, replacement: path.resolve(__dirname, './packages/library/dist/common.index.js') },
      { find: /^tempo-lib\/browser$/, replacement: path.resolve(__dirname, './packages/library/dist/browser.index.js') },
      { find: /^tempo-lib\/server$/, replacement: path.resolve(__dirname, './packages/library/dist/server.index.js') },
      { find: /^tempo-lib\/(primitives|temporal|security|scheduling|runtime)\/(.*)$/, replacement: path.resolve(__dirname, './packages/library/dist/common/$1/$2') },
      { find: /^tempo-lib\/(browser|server)\/(.*)$/, replacement: path.resolve(__dirname, './packages/library/dist/$1/$2') },
      { find: /^tempo-lib\/(.*)$/, replacement: path.resolve(__dirname, './packages/library/dist/$1') },
      { find: /^#functions\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/functions/dist/$1.js') },
      { find: /^#functions$/, replacement: path.resolve(__dirname, './packages/functions/dist/index.js') },
      { find: /^#library\/(primitives|temporal|security|scheduling|runtime)\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/$1/$2.js') },
      { find: /^#library\/(browser|server)\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/$1/$2.js') },
      { find: /^#library\/(array|assertion|coercion|number|object|primitive|string|symbol|type)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/primitives/$1.library.js') },
      { find: /^#library\/(cron|rrule|schedule)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/scheduling/$1.library.js') },
      { find: /^#library\/(buffer|cipher|webtoken)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/security/$1.library.js') },
      { find: /^#library\/(calendar|temporal)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/temporal/$1.library.js') },
      { find: /^#library\/temporal\.polyfill\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/temporal/temporal.polyfill.js') },
      { find: /^#library\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/dist/common/runtime/$1.js') },
      { find: /^#library$/, replacement: path.resolve(__dirname, './packages/library/dist/common.index.js') },
      { find: /^#tempo\/core$/, replacement: path.resolve(__dirname, './packages/tempo/dist/core.index.js') },
      { find: /^#tempo\/lite$/, replacement: path.resolve(__dirname, './packages/tempo/dist/lite.index.js') },
      { find: /^#tempo\/interval$/, replacement: path.resolve(__dirname, './packages/tempo/dist/interval.index.js') },
      { find: /^#tempo\/config\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/config/$1.js') },
      { find: /^#tempo\/config$/, replacement: path.resolve(__dirname, './packages/tempo/dist/config/config.index.js') },
      { find: /^#tempo\/term$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/term/term.index.js') },
      { find: /^#tempo\/term\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/term/$1') },
      { find: RE_INTERNAL_OPT_IN, replacement: path.resolve(__dirname, './packages/tempo/dist/module/module.$1.js') },
      { find: /^#tempo\/module$/, replacement: path.resolve(__dirname, './packages/tempo/dist/module/module.index.js') },
      { find: /^#tempo\/support$/, replacement: path.resolve(__dirname, './packages/tempo/dist/support/support.index.js') },
      { find: /^#tempo\/plugin\/plugin\.(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.$1.js') },
      { find: /^#tempo\/plugin\/extend\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/extend/$1.js') },
      { find: /^#tempo\/engine\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/engine/$1.js') },
      { find: /^#tempo\/module\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/module/$1.js') },
      { find: /^#tempo\/plugin\/term\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/term/$1.js') },
      { find: /^#tempo\/plugin\.(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.$1.js') },
      { find: /^#tempo\/plugin\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/$1.js') },
      { find: /^#tempo\/plugin\/sdk$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.sdk.js') },
      { find: /^#tempo\/plugin$/, replacement: path.resolve(__dirname, './packages/tempo/dist/plugin/plugin.index.js') },
      { find: /^#tempo\/terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
      { find: /^#tempo\/terms$/, replacement: termsDistEntry },
      { find: /^#tempo\/std$/, replacement: termsDistEntry },
      { find: /^@tempo-kit\/builtin-terms\/(.*?)(\.js)?$/, replacement: termsDistSubpath },
      { find: /^@tempo-kit\/builtin-terms$/, replacement: termsDistEntry },
      { find: /^#tempo\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/dist/$1.js') },
      { find: /^#tempo$/, replacement: path.resolve(__dirname, './packages/tempo/dist/tempo.index.js') }
    ] : [
      { find: /^tempo-kit\/plugin$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.index.ts') },
      { find: /^tempo-kit\/plugin\/sdk$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.sdk.ts') },
      { find: /^tempo-kit\/plugin\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/$1.ts') },
      { find: /^tempo-kit\/term\/fiscal$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/term.fiscal.ts') },
      { find: /^tempo-kit\/term$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/term/term.index.ts') },
      { find: /^tempo-kit\/term\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/term/term.$1.ts') },
      { find: /^tempo-kit\/terms\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/term.$1.ts') },
      { find: /^tempo-kit\/terms$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/index.ts') },
      { find: /^tempo-kit\/core$/, replacement: path.resolve(__dirname, './packages/tempo/src/core.index.ts') },
      { find: /^tempo-kit\/lite$/, replacement: path.resolve(__dirname, './packages/tempo/src/lite.index.ts') },
      { find: /^tempo-kit\/interval$/, replacement: path.resolve(__dirname, './packages/tempo/src/interval.index.ts') },
      { find: /^tempo-kit\/config$/, replacement: path.resolve(__dirname, './packages/tempo/src/config/config.index.ts') },
      { find: /^tempo-kit\/library$/, replacement: path.resolve(__dirname, './packages/tempo/src/library.index.ts') },
      { find: RE_TEMPO_OPT_IN, replacement: path.resolve(__dirname, './packages/tempo/src/module/module.$1.ts') },
      { find: /^tempo-kit\/module\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/src/module/$1.ts') },
      { find: /^tempo-kit\/support$/, replacement: path.resolve(__dirname, './packages/tempo/src/support/support.index.ts') },
      { find: /^tempo-kit\/enums$/, replacement: path.resolve(__dirname, './packages/tempo/src/support/support.enum.ts') },
      { find: /^tempo-kit$/, replacement: path.resolve(__dirname, './packages/tempo/src/tempo.index.ts') },
      { find: /^tempo-fns$/, replacement: path.resolve(__dirname, './packages/functions/src/index.ts') },
      { find: /^tempo-fns\/(.*)$/, replacement: path.resolve(__dirname, './packages/functions/src/$1.ts') },
      { find: /^@tempo-kit\/plugin-([^/]+)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/index.ts') },
      { find: /^@tempo-kit\/plugin-([^/]+)\/(.*)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/$2.ts') },
      { find: /^@magmacomputing\/tempo-plugin-([^/]+)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/index.ts') },
      { find: /^@magmacomputing\/tempo-plugin-([^/]+)\/(.*)$/, replacement: path.resolve(__dirname, './packages/plugins/$1/src/$2.ts') },
      { find: /^tempo-lib$/, replacement: path.resolve(__dirname, './packages/library/src/common.index.ts') },
      { find: /^tempo-lib\/common$/, replacement: path.resolve(__dirname, './packages/library/src/common.index.ts') },
      { find: /^tempo-lib\/browser$/, replacement: path.resolve(__dirname, './packages/library/src/browser.index.ts') },
      { find: /^tempo-lib\/server$/, replacement: path.resolve(__dirname, './packages/library/src/server.index.ts') },
      { find: /^tempo-lib\/(primitives|temporal|security|scheduling|runtime)\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/library/src/common/$1/$2.ts') },
      { find: /^tempo-lib\/(common|browser|server)\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/library/src/$1/$2.ts') },
      { find: /^tempo-lib\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/library/src/common/$1.ts') },
      { find: /^#functions\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/functions/src/$1.ts') },
      { find: /^#functions$/, replacement: path.resolve(__dirname, './packages/functions/src/index.ts') },
      { find: /^#library\/(primitives|temporal|security|scheduling|runtime)\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/$1/$2.ts') },
      { find: /^#library\/(browser|server)\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/src/$1/$2.ts') },
      { find: /^#library\/(array|assertion|coercion|number|object|primitive|string|symbol|type)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/primitives/$1.library.ts') },
      { find: /^#library\/(cron|rrule|schedule)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/scheduling/$1.library.ts') },
      { find: /^#library\/(buffer|cipher|webtoken)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/security/$1.library.ts') },
      { find: /^#library\/(calendar|temporal)\.library\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/temporal/$1.library.ts') },
      { find: /^#library\/temporal\.polyfill\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/temporal/temporal.polyfill.ts') },
      { find: /^#library\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/library/src/common/runtime/$1.ts') },
      { find: /^#library$/, replacement: path.resolve(__dirname, './packages/library/src/common.index.ts') },
      { find: /^#tempo\/core$/, replacement: path.resolve(__dirname, './packages/tempo/src/core.index.ts') },
      { find: /^#tempo\/lite$/, replacement: path.resolve(__dirname, './packages/tempo/src/lite.index.ts') },
      { find: /^#tempo\/interval$/, replacement: path.resolve(__dirname, './packages/tempo/src/interval.index.ts') },
      { find: /^#tempo\/config\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/config/$1.ts') },
      { find: /^#tempo\/config$/, replacement: path.resolve(__dirname, './packages/tempo/src/config/config.index.ts') },
      { find: /^#tempo\/term$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/term/term.index.ts') },
      { find: /^#tempo\/term\/(.*)$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/term/$1') },
      { find: RE_INTERNAL_OPT_IN, replacement: path.resolve(__dirname, './packages/tempo/src/module/module.$1.ts') },
      { find: /^#tempo\/module$/, replacement: path.resolve(__dirname, './packages/tempo/src/module/module.index.ts') },
      { find: /^#tempo\/support$/, replacement: path.resolve(__dirname, './packages/tempo/src/support/support.index.ts') },
      { find: /^#tempo\/scripts\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/scripts/$1.ts') },
      { find: /^#tempo\/plugin\/plugin\.(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.$1.ts') },
      { find: /^#tempo\/plugin\/extend\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/extend/$1.ts') },
      { find: /^#tempo\/engine\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/engine/$1.ts') },
      { find: /^#tempo\/module\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/module/$1.ts') },
      { find: /^#tempo\/plugin\/term\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/term/$1.ts') },
      { find: /^#tempo\/plugin\.(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.$1.ts') },
      { find: /^#tempo\/plugin\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/$1.ts') },
      { find: /^#tempo\/plugin\/sdk$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.sdk.ts') },
      { find: /^#tempo\/plugin$/, replacement: path.resolve(__dirname, './packages/tempo/src/plugin/plugin.index.ts') },
      { find: /^#tempo\/terms\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/term.$1.ts') },
      { find: /^#tempo\/terms$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/index.ts') },
      { find: /^#tempo\/std$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/index.ts') },
      { find: /^@tempo-kit\/builtin-terms\/(.*?)(\.js)?$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/term.$1.ts') },
      { find: /^@tempo-kit\/builtin-terms$/, replacement: path.resolve(__dirname, './packages/plugins/.terms/src/index.ts') },
      { find: /^#tempo\/(.*)\.js$/, replacement: path.resolve(__dirname, './packages/tempo/src/$1.ts') },
      { find: /^#tempo$/, replacement: path.resolve(__dirname, './packages/tempo/src/tempo.index.ts') }
    ]
  },
  test: {
    globals: true,
    environment: 'node',
    isolate: true,
    slowTestThreshold: 2000,
    projects: [
      {
        extends: './packages/tempo/vitest.config.ts',
        test: {
          name: 'Tempo',
          color: 'cyan',
          isolate: true,
          include: ['packages/tempo/test/**/*.{test,spec}.ts'],
          exclude: ['**/node_modules/**', '**/test/**/*.core.test.ts', '**/test/**/*.lazy.test.ts'],
          setupFiles: ['./packages/library/test/support/temporal-polyfill.ts', './packages/tempo/test/support/setup.console-spy.ts'],
        } as any
      },
      {
        extends: './packages/tempo/vitest.config.ts',
        test: {
          name: 'Tempo: Core',
          color: 'blue',
          isolate: true,
          include: ['packages/tempo/test/**/*.core.test.ts', 'packages/tempo/test/**/*.lazy.test.ts'],
          exclude: ['**/node_modules/**'],
          setupFiles: ['./packages/library/test/support/temporal-polyfill.ts', './packages/tempo/test/support/setup.console-spy.ts'],
        } as any
      },
      {
        extends: './packages/tempo/vitest.config.ts',
        test: {
          name: 'Library',
          color: 'magenta',
          isolate: false,
          include: ['packages/library/test/**/*.{test,spec}.ts'],
          exclude: ['**/node_modules/**', '**/dist/**', '**/test/dom/**'],
          setupFiles: ['./packages/library/test/setup.ts'],
        } as any
      },
      {
        extends: './packages/tempo/vitest.config.ts',
        test: {
          name: 'Browser: DOM',
          color: 'blue',
          environment: 'happy-dom',
          isolate: true,
          include: ['packages/library/test/dom/**/*.{test,spec}.ts'],
          exclude: ['**/node_modules/**', '**/dist/**'],
          setupFiles: ['./packages/library/test/setup.ts'],
        } as any
      },
      {
        extends: './packages/tempo/vitest.config.ts',
        test: {
          name: 'Functions',
          color: 'yellow',
          isolate: false,
          include: ['packages/functions/test/**/*.{test,spec}.ts'],
          exclude: ['**/node_modules/**'],
          setupFiles: ['./packages/functions/test/setup.ts'],
        } as any
      },
      {
        extends: './packages/plugins/vitest.shared.ts',
        test: {
          name: 'Plugins',
          color: 'green',
          isolate: true,
          include: ['packages/plugins/*/test/**/*.{test,spec}.ts'],
          exclude: ['**/node_modules/**'],
          maxWorkers: process.env.CI ? 2 : undefined,
          setupFiles: ['./packages/library/test/support/temporal-polyfill.ts', './packages/tempo/test/support/setup.console-spy.ts'],
        } as any
      }
    ]
  }
})
