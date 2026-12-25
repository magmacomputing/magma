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
let parseJs = null;
let acornPromise = null;
let initPromise = null;
const loadedPlugins = new Set();

function ensureAcorn() {
	if (parseJs) return Promise.resolve(parseJs);
	if (!acornPromise) {
		acornPromise = import(ACORN_URL)
			.then((mod) => {
				parseJs = mod.parse;
				return parseJs;
			})
			.catch(() => {
				acornPromise = null;
				return null;
			});
	}
	return acornPromise;
}

const ACORN_URL = 'https://esm.sh/acorn@8';
const ASYNC_WRAP_PREFIX = 'async function __repl() {\n';
const ASYNC_WRAP_SUFFIX = '\n}';
const PARSE_OPTIONS = {
	ecmaVersion: 'latest',
	sourceType: 'script',
	allowReturnOutsideFunction: false,
	allowAwaitOutsideFunction: false,
	allowHashBang: true,
};

function rewriteDynamicImports(code) {
	if (!parseJs) {
		return code.replace(/(?<![.\p{ID_Continue}$#])import\s*\(/gu, '__replImport(');
	}
	let ast;
	try {
		ast = parseJs(ASYNC_WRAP_PREFIX + code + ASYNC_WRAP_SUFFIX, PARSE_OPTIONS);
	} catch {
		return code;
	}

	const offsets = [];
	(function walk(node) {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'ImportExpression') {
			const start = node.start - ASYNC_WRAP_PREFIX.length;
			if (start >= 0 && start + 6 <= code.length) offsets.push(start);
		}
		for (const key in node) {
			if (key === 'loc' || key === 'range') continue;
			const value = node[key];
			if (Array.isArray(value)) {
				for (const item of value) walk(item);
			} else if (value && typeof value.type === 'string') {
				walk(value);
			}
		}
	})(ast);

	if (offsets.length === 0) return code;
	// Rewrite right-to-left so earlier byte offsets stay valid.
	offsets.sort((a, b) => b - a);
	let out = code;
	for (const start of offsets) {
		out = out.slice(0, start) + '__replImport' + out.slice(start + 6);
	}
	return out;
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
			try {
				const [temporalMod] = await Promise.all([
					import('https://esm.sh/@js-temporal/polyfill@0.5.1'),
					ensureAcorn(),
				]);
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
			} catch (err) {
				initPromise = null;
				throw err;
			}
		})();
	}

	await initPromise;
	if (!parseJs) await ensureAcorn();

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

		let startTime = null;
		let isInitPhase = true;
		try {
			await initRuntime(pluginName);
			isInitPhase = false;
			startTime = performance.now();
			const rewrittenCode = rewriteDynamicImports(code);
			const replImport = async (spec, options) => {
				const key = String(spec);
				const mapped = importMap && Object.hasOwn(importMap, key) ? importMap[key] : key;
				return options !== undefined ? import(mapped, options) : import(mapped);
			};
			const asyncFn = new Function('Tempo', 'Temporal', 'console', '__replImport', `
				return (async () => {
					${rewrittenCode}
				})();
			`);
			const result = await asyncFn(Tempo, Temporal, customConsole, replImport);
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
			const duration = startTime !== null ? (performance.now() - startTime).toFixed(1) : '0.0';
			self.postMessage({
				type: 'error',
				id,
				duration,
				isInitError: isInitPhase,
				name: err?.name || 'Error',
				message: err?.message || String(err),
				stack: err?.stack || err?.message || String(err),
				isRateLimit: Boolean(err?.status === 429 || err?.message?.includes('rate limit')),
			});
		}
	}
});
