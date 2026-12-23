/**
 * Tempo Browser REPL Execution Worker
 *
 * Runs user snippets off the main thread so runaway loops (e.g. `while (true) {}`)
 * can be terminated cleanly via `worker.terminate()` without freezing the browser tab.
 *
 * Note: Module Workers do not inherit the host page's `<script type="importmap">`,
 * so core dependencies are imported directly from `https://esm.sh/`.
 */

let Tempo = null;
let Temporal = null;
let initPromise = null;
const loadedPlugins = new Set();

const RE_DYNAMIC_IMPORT = /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g;

function rewriteBareImports(code, importMap) {
	if (!importMap) return code;
	return code.replace(RE_DYNAMIC_IMPORT, (match, quote, spec) => {
		const mapped = Object.hasOwn(importMap, spec) ? importMap[spec] : undefined;
		return mapped ? `import(${quote}${mapped}${quote})` : match;
	});
}

const RE_FORMAT_VALUE = (arg) => {
	if (arg === null) return 'null';
	if (arg === undefined) return 'undefined';
	if (typeof arg === 'object') {
		try {
			return JSON.stringify(arg, null, 2);
		} catch {
			return String(arg);
		}
	}
	return String(arg);
};

async function initRuntime(pluginName) {
	if (!initPromise) {
		initPromise = (async () => {
			const temporalMod = await import('https://esm.sh/@js-temporal/polyfill@0.5.1');
			Temporal = temporalMod.Temporal;
			if (!globalThis.Temporal && Temporal) globalThis.Temporal = Temporal;

			const { Tempo: TempoClass } = await import('https://esm.sh/tempo-kit');
			const { GeoPlugin } = await import('https://esm.sh/@tempo-kit/plugin-geo');
			const { CelestialPlugin } = await import('https://esm.sh/@tempo-kit/plugin-celestial');

			Tempo = TempoClass;
			Tempo.use(GeoPlugin);
			Tempo.use(CelestialPlugin);
			loadedPlugins.add('geo');
			loadedPlugins.add('celestial');
		})();
	}

	await initPromise;

	if (pluginName && !loadedPlugins.has(pluginName)) {
		try {
			const pmod = await import('./plugins.manifest.js');
			const entry = pmod.SUPPORTED_EXTRA_PLUGINS?.[pluginName];
			if (entry) {
				const mod = await import(`https://esm.sh/${entry.name}@${entry.version}`);
				const pluginObj = Object.values(mod).find(
					(v) => (typeof v === 'object' || typeof v === 'function') && v !== null && 'name' in v && 'install' in v,
				);
				if (pluginObj && Tempo) Tempo.use(pluginObj);
				loadedPlugins.add(pluginName);
			}
		} catch (err) {
			self.postMessage({
				type: 'log',
				id: null,
				level: 'warn',
				text: `Worker plugin load (${pluginName}): ${err?.message ?? err}`,
			});
		}
	}
}

const RE_AI_USAGE = /\b(plugin-ai|Tempo\.ai)\b/;

function extractAiQuota(result, code, pluginName) {
	const usesAi = Boolean(result?.ai?.limits) || pluginName === 'ai' || RE_AI_USAGE.test(code || '');
	if (!usesAi) return null;
	const aiLimits = result?.ai?.limits
		|| (typeof Tempo?.ai?.rateLimits === 'function' ? Tempo.ai.rateLimits() : (Tempo?.ai?.rateLimits || Tempo?.ai?.limits));
	if (!aiLimits || typeof aiLimits.remainingRequests !== 'number') return null;
	return {
		remainingRequests: aiLimits.remainingRequests,
		resetAtText: aiLimits.resetAt && typeof aiLimits.resetAt.format === 'function'
			? ` · Resets ${aiLimits.resetAt.format('{hh}:{mi}')}`
			: '',
		isCached: Boolean(result?.ai?.cached || result?.ai?.provider === 'cache'),
	};
}

self.addEventListener('message', async (event) => {
	const msg = event.data;
	if (!msg || typeof msg !== 'object') return;

	if (msg.type === 'init') {
		try {
			await initRuntime(msg.pluginName);
			self.postMessage({ type: 'ready', version: Tempo?.version ?? null });
		} catch (err) {
			self.postMessage({
				type: 'init-error',
				name: err?.name || 'Error',
				message: err?.message || String(err),
			});
		}
		return;
	}

	if (msg.type === 'run') {
		const { id, code, pluginName, importMap } = msg;
		const customConsole = {
			log: (...args) => self.postMessage({ type: 'log', id, level: 'log', text: args.map(RE_FORMAT_VALUE).join(' ') }),
			info: (...args) => self.postMessage({ type: 'log', id, level: 'info', text: args.map(RE_FORMAT_VALUE).join(' ') }),
			warn: (...args) => self.postMessage({ type: 'log', id, level: 'warn', text: args.map(RE_FORMAT_VALUE).join(' ') }),
			error: (...args) => self.postMessage({ type: 'log', id, level: 'error', text: args.map(RE_FORMAT_VALUE).join(' ') }),
		};

		try {
			await initRuntime(pluginName);
			const startTime = performance.now();
			const rewrittenCode = rewriteBareImports(code, importMap);
			const asyncFn = new Function('Tempo', 'Temporal', 'console', `
				return (async () => {
					${rewrittenCode}
				})();
			`);
			const result = await asyncFn(Tempo, Temporal, customConsole);
			const duration = (performance.now() - startTime).toFixed(1);
			self.postMessage({
				type: 'done',
				id,
				duration,
				hasResult: result !== undefined,
				resultText: result !== undefined ? RE_FORMAT_VALUE(result) : '',
				aiQuota: extractAiQuota(result, code, pluginName),
			});
		} catch (err) {
			self.postMessage({
				type: 'error',
				id,
				duration: '0.0',
				name: err?.name || 'Error',
				message: err?.message || String(err),
				stack: err?.stack || err?.message || String(err),
				isRateLimit: Boolean(err?.status === 429 || err?.message?.includes('rate limit')),
			});
		}
	}
});
