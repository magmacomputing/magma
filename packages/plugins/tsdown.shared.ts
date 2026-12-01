/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type UserConfig } from 'tsdown';

const RE_PLUGIN_PREFIX = /^(?:tempo-)?plugin-/;
const RE_TEMPO_PLUGIN_IMPORT = /^(?:@magmacomputing\/tempo|tempo-kit)\/plugin(\/sdk)?$/;
const VIRTUAL_PREFIX = '\0auto-inject-version:';

const IIFE_GLOBALS: Record<string, string> = {
	'@js-temporal/polyfill': 'Temporal',
	'tempo-kit': 'Magma.Tempo',
	'tempo-kit/plugin/sdk': 'Magma.pluginSdk',
	'tempo-kit/plugin': 'Magma.plugin',
	'@magmacomputing/tempo': 'Magma.Tempo',
	'@magmacomputing/tempo/plugin/sdk': 'Magma.pluginSdk',
	'@magmacomputing/tempo/plugin': 'Magma.plugin',
};

function readPackageMeta(cwd: string): { pkgName: string; version: string } {
	const pkgPath = path.resolve(cwd, 'package.json');
	let pkgName = 'unknown';
	let version = 'unknown';
	if (fs.existsSync(pkgPath)) {
		const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
		if (pkg.name) {
			const shortName = String(pkg.name).split('/').at(-1) || 'unknown';
			pkgName = shortName.replace(RE_PLUGIN_PREFIX, '');
		}
		if (pkg.version)
			version = String(pkg.version);
	}
	return { pkgName, version };
}

function autoInjectVersionPlugin(version: string) {
	return {
		name: 'auto-inject-version',
		resolveId(source: string, importer: string | undefined) {
			if (!RE_TEMPO_PLUGIN_IMPORT.test(source))
				return null;
			if (importer?.startsWith(VIRTUAL_PREFIX) || importer?.endsWith('.d.ts') || importer?.endsWith('.d.mts'))
				return { id: source, external: true };
			return `${VIRTUAL_PREFIX}${source}`;
		},
		load(id: string) {
			if (!id.startsWith(VIRTUAL_PREFIX))
				return null;
			const originalPath = id.slice(VIRTUAL_PREFIX.length);
			const isSdk = originalPath.endsWith('/plugin/sdk');
			if (isSdk) {
				return [
					`export * from '${originalPath}';`,
					`import { definePlugin as _definePlugin, defineTerm as _defineTerm } from '${originalPath}';`,
					`export const definePlugin = (config) => _definePlugin({ ...config, version: ${JSON.stringify(version)} });`,
					`export const defineTerm = (config) => _defineTerm({ ...config, version: ${JSON.stringify(version)} });`,
				].join('\n');
			}
			return [
				`export * from '${originalPath}';`,
				`import { definePlugin as _definePlugin } from '${originalPath}';`,
				`export const definePlugin = (config) => _definePlugin({ ...config, version: ${JSON.stringify(version)} });`,
			].join('\n');
		},
	};
}

export interface PluginBuildOptions {
	/** Entry source files relative to the plugin package root. */
	entry: string[];
	/** Output formats to build. Defaults to `['esm', 'iife']`. */
	formats?: readonly ('esm' | 'iife')[];
	/** Target runtime platform for ESM build. Defaults to `'neutral'`. */
	platform?: 'neutral' | 'node';
	/** Optional additional dependencies to bundle into ESM/IIFE outputs (e.g. `[/^tempo-fns/]`). */
	alwaysBundle?: (string | RegExp)[];
	/** Optional tsdown `dts` override (defaults to `false`; plugins emit declarations via `tsc`). */
	dts?: UserConfig['dts'];
}

/**
 * Shared `tsdown` configuration factory for `@tempo-kit/plugin-*` packages.
 * Produces clean ESM (`dist/*.js`) and minified browser IIFE (`dist/*.global.min.js`) bundles.
 */
export function createPluginConfig(options: PluginBuildOptions | string[]): UserConfig[] {
	const opts: PluginBuildOptions = Array.isArray(options) ? { entry: options } : options;
	const cwd = process.cwd();
	const tsconfig = path.resolve(cwd, 'tsconfig.json');
	const formats = opts.formats ?? ['esm', 'iife'];
	const { pkgName, version } = readPackageMeta(cwd);
	const versionPlugin = autoInjectVersionPlugin(version);
	const alwaysBundle = opts.alwaysBundle ?? [];

	const configs: UserConfig[] = [];

	if (formats.includes('esm')) {
		configs.push({
			cwd,
			tsconfig,
			entry: opts.entry,
			format: 'esm',
			target: 'es2022',
			platform: opts.platform ?? 'neutral',
			clean: true,
			dts: opts.dts ?? false,
			outExtensions: () => ({ js: '.js' }),
			deps: {
				alwaysBundle: [RE_TEMPO_PLUGIN_IMPORT, ...alwaysBundle],
				onlyBundle: false,
			},
			plugins: [versionPlugin],
		});
	}

	if (formats.includes('iife')) {
		const globalExternals = Object.keys(IIFE_GLOBALS).filter(k => !RE_TEMPO_PLUGIN_IMPORT.test(k));
		for (let i = 0; i < opts.entry.length; i++) {
			configs.push({
				cwd,
				tsconfig,
				entry: [opts.entry[i]!],
				format: 'iife',
				target: 'es2022',
				platform: 'browser',
				globalName: `Magma.plugins.${pkgName}`,
				minify: true,
				define: { 'import.meta': '{}' },
				clean: !formats.includes('esm') && i === 0,
				dts: false,
				outputOptions: {
					entryFileNames: '[name].global.min.js',
					globals: IIFE_GLOBALS,
					exports: 'named',
				},
				deps: {
					alwaysBundle: [/.*/],
					neverBundle: globalExternals,
					onlyBundle: false,
				},
				plugins: [versionPlugin],
			});
		}
	}

	return configs;
}

/** Default shared config for standard 2-entry plugins invoked via `tsdown -c ../tsdown.shared.ts`. */
export default defineConfig(() => createPluginConfig(['src/index.ts', 'src/install.ts']));
