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

const RE_REGEX_PREFIX_KW = /^(?:return|throw|case|typeof|void|delete|in|instanceof|new|of|await|yield)$/;
const RE_CONTROL_PAREN_KW = /^(?:if|while|for|with)$/;
const RE_METHOD_MOD_KW = /^(?:async|static|get|set)$/;
const RE_ID_START = /[\p{ID_Start}$_]/u;
const RE_ID_CONTINUE = /[\p{ID_Continue}$\u200C\u200D]/u;

function consumeUnicodeEscape(code, idx) {
	if (code[idx] !== '\\' || code[idx + 1] !== 'u') return -1;
	if (code[idx + 2] === '{') {
		const close = code.indexOf('}', idx + 3);
		return close === -1 ? -1 : close + 1;
	}
	return idx + 6 <= code.length ? idx + 6 : -1;
}

function canStartRegex(lastTok, closedExprBrace, closedControlParen) {
	if (closedExprBrace) return false;
	if (closedControlParen && lastTok.ch === ')') return true;
	if (!lastTok.ch) return true;
	if (lastTok.ch === '=>') return true;
	if ('(,=:[!&|?{};'.includes(lastTok.ch)) return true;
	return Boolean(!lastTok.afterDot && lastTok.word && RE_REGEX_PREFIX_KW.test(lastTok.word));
}

function isObjectLiteralBrace(lastTok, braceStack) {
	if (!lastTok.ch) return false;
	// A colon inside a statement block (label: {} or case x: {}) is NOT an object literal.
	if (lastTok.ch === ':') {
		const top = braceStack.length > 0 ? braceStack[braceStack.length - 1] : null;
		return Boolean(top && top.kind === 'expr');
	}
	if ('(,=[!&|?'.includes(lastTok.ch)) return true;
	return Boolean(!lastTok.afterDot && lastTok.word && RE_REGEX_PREFIX_KW.test(lastTok.word));
}

function isClassBodyBrace(pendingClass) {
	return pendingClass;
}

function isMethodContext(lastTok, braceStack) {
	const top = braceStack.length > 0 ? braceStack[braceStack.length - 1] : null;
	if (!top || (top.kind !== 'expr' && top.kind !== 'class' && top.kind !== 'class-expr')) return false;
	if (lastTok.ch === '{' || lastTok.ch === ',' || lastTok.ch === ';' || lastTok.ch === '}' || lastTok.ch === '*') return true;
	return Boolean(lastTok.word && RE_METHOD_MOD_KW.test(lastTok.word));
}

function skipWsAndComments(code, idx) {
	const len = code.length;
	let j = idx;
	while (j < len) {
		if (/\s/.test(code[j])) { j++; continue; }
		if (code[j] === '/' && code[j + 1] === '/') {
			const end = code.indexOf('\n', j + 2);
			j = end === -1 ? len : end + 1;
			continue;
		}
		if (code[j] === '/' && code[j + 1] === '*') {
			const end = code.indexOf('*/', j + 2);
			j = end === -1 ? len : end + 2;
			continue;
		}
		break;
	}
	return j;
}

function isMethodDefinition(code, openParenIdx) {
	let depth = 0;
	let j = openParenIdx;
	const len = code.length;
	while (j < len) {
		const c = code[j];
		if (c === "'" || c === '"') {
			j++;
			while (j < len) {
				if (code[j] === '\\') { j += 2; continue; }
				if (code[j] === c) { j++; break; }
				j++;
			}
			continue;
		}
		if (c === '(') depth++;
		else if (c === ')') {
			depth--;
			if (depth === 0) {
				const after = skipWsAndComments(code, j + 1);
				return code[after] === '{';
			}
		}
		j++;
	}
	return false;
}

function rewriteDynamicImports(code) {
	let out = '';
	let i = 0;
	const len = code.length;
	// Stack entries: { kind: 'block' | 'expr' | 'class' | 'template' }
	const braceStack = [];
	const parenStack = [];
	let closedExprBrace = false;
	let closedControlParen = false;
	let lastTok = { ch: '', word: '', afterDot: false };
	let pendingClass = false;
	let pendingClassIsExpr = false;
	let pendingFnExpr = false;

	while (i < len) {
		const ch = code[i];
		const next = code[i + 1];

		// Line comment (leave lastTok unchanged)
		if (ch === '/' && next === '/') {
			const end = code.indexOf('\n', i + 2);
			if (end === -1) { out += code.slice(i); break; }
			out += code.slice(i, end + 1);
			i = end + 1;
			continue;
		}
		// Block comment (leave lastTok unchanged)
		if (ch === '/' && next === '*') {
			const end = code.indexOf('*/', i + 2);
			if (end === -1) { out += code.slice(i); break; }
			out += code.slice(i, end + 2);
			i = end + 2;
			continue;
		}
		// Regex literal vs division operator
		if (ch === '/' && canStartRegex(lastTok, closedExprBrace, closedControlParen)) {
			let j = i + 1;
			let inClass = false;
			while (j < len) {
				if (code[j] === '\\') { j += 2; continue; }
				if (code[j] === '[') inClass = true;
				else if (code[j] === ']') inClass = false;
				else if (code[j] === '/' && !inClass) { j++; break; }
				else if (code[j] === '\n') break;
				j++;
			}
			while (j < len && /[a-z]/i.test(code[j])) j++;
			out += code.slice(i, j);
			i = j;
			lastTok = { ch: '/', word: '' };
			closedExprBrace = false;
			closedControlParen = false;
			continue;
		}
		// Single or double quoted string
		if (ch === "'" || ch === '"') {
			const quote = ch;
			let j = i + 1;
			while (j < len) {
				if (code[j] === '\\') { j += 2; continue; }
				if (code[j] === quote) { j++; break; }
				j++;
			}
			out += code.slice(i, j);
			i = j;
			lastTok = { ch: quote, word: '' };
			closedExprBrace = false;
			continue;
		}
		// Template literal (copy text, recurse into ${...} expressions)
		if (ch === '`') {
			out += ch;
			i++;
			while (i < len) {
				if (code[i] === '\\') { out += code.slice(i, i + 2); i += 2; continue; }
				if (code[i] === '`') { out += '`'; i++; lastTok = { ch: '`', word: '', afterDot: false }; break; }
				if (code[i] === '$' && code[i + 1] === '{') {
					out += '${';
					i += 2;
					braceStack.push({ kind: 'template' });
					lastTok = { ch: '{', word: '', afterDot: false };
					break;
				}
				out += code[i++];
			}
			closedExprBrace = false;
			continue;
		}
		// Track brace kinds for regex-vs-division and method context
		if (ch === '{') {
			const kind = isClassBodyBrace(pendingClass)
				? (pendingClassIsExpr ? 'class-expr' : 'class')
				: pendingFnExpr
					? 'expr'
					: isObjectLiteralBrace(lastTok, braceStack)
						? 'expr'
						: 'block';
			braceStack.push({ kind });
			pendingClass = false;
			pendingClassIsExpr = false;
			pendingFnExpr = false;
			out += ch;
			i++;
			lastTok = { ch: '{', word: '', afterDot: false };
			closedExprBrace = false;
			continue;
		}
		if (ch === '}') {
			const top = braceStack.pop();
			out += ch;
			i++;
			if (top?.kind === 'template') {
				while (i < len) {
					if (code[i] === '\\') { out += code.slice(i, i + 2); i += 2; continue; }
					if (code[i] === '`') { out += '`'; i++; lastTok = { ch: '`', word: '', afterDot: false }; break; }
					if (code[i] === '$' && code[i + 1] === '{') {
						out += '${';
						i += 2;
						braceStack.push({ kind: 'template' });
						lastTok = { ch: '{', word: '', afterDot: false };
						break;
					}
					out += code[i++];
				}
				closedExprBrace = false;
			} else {
				closedExprBrace = top?.kind === 'expr' || top?.kind === 'class-expr';
				lastTok = { ch: '}', word: '', afterDot: false };
			}
			continue;
		}
		// Identifiers / keywords (including Unicode IDs, escapes, `class`, `function`, and dynamic `import(...)`)
		const idEscEnd = ch === '\\' ? consumeUnicodeEscape(code, i) : -1;
		if (RE_ID_START.test(ch) || idEscEnd !== -1) {
			let j = idEscEnd !== -1 ? idEscEnd : i + 1;
			while (j < len) {
				const escEnd = code[j] === '\\' ? consumeUnicodeEscape(code, j) : -1;
				if (escEnd !== -1) { j = escEnd; continue; }
				if (RE_ID_CONTINUE.test(code[j])) { j++; continue; }
				break;
			}
			const word = code.slice(i, j);
			const afterDot = lastTok.ch === '.' || lastTok.ch === '#';

			if (word === 'class' && !afterDot) {
				const nextIdx = skipWsAndComments(code, j);
				if (code[nextIdx] !== ':') {
					pendingClass = true;
					pendingClassIsExpr = Boolean(
						lastTok.ch && ('(,=:[!&|?'.includes(lastTok.ch) || (!lastTok.afterDot && lastTok.word && RE_REGEX_PREFIX_KW.test(lastTok.word))),
					);
				}
			} else if (word === 'function' && !afterDot) {
				pendingFnExpr = Boolean(
					lastTok.ch && ('(,=:[!&|?'.includes(lastTok.ch) || (!lastTok.afterDot && lastTok.word && RE_REGEX_PREFIX_KW.test(lastTok.word))),
				);
			} else if (word === 'import' && !afterDot) {
				const parenIdx = skipWsAndComments(code, j);
				const isMethod = code[parenIdx] === '(' && isMethodContext(lastTok, braceStack) && isMethodDefinition(code, parenIdx);
				if (code[parenIdx] === '(' && !isMethod) {
					out += '__replImport' + code.slice(j, parenIdx + 1);
					parenStack.push(false);
					i = parenIdx + 1;
					lastTok = { ch: '(', word: '', afterDot: false };
					closedExprBrace = false;
					closedControlParen = false;
					continue;
				}
			}

			out += word;
			i = j;
			lastTok = { ch: word[word.length - 1], word, afterDot };
			closedExprBrace = false;
			closedControlParen = false;
			continue;
		}

		if (ch === '=' && next === '>') {
			out += '=>';
			i += 2;
			lastTok = { ch: '=>', word: '', afterDot: false };
			closedExprBrace = false;
			closedControlParen = false;
			continue;
		}
		if (ch === '(') {
			parenStack.push(Boolean(!lastTok.afterDot && lastTok.word && RE_CONTROL_PAREN_KW.test(lastTok.word)));
			lastTok = { ch: '(', word: '', afterDot: false };
			closedExprBrace = false;
			closedControlParen = false;
			out += ch;
			i++;
			continue;
		}
		if (ch === ')') {
			closedControlParen = Boolean(parenStack.pop());
			lastTok = { ch: ')', word: '', afterDot: false };
			closedExprBrace = false;
			out += ch;
			i++;
			continue;
		}
		if (ch === ';') {
			pendingClass = false;
			pendingClassIsExpr = false;
			pendingFnExpr = false;
		}
		if (!/\s/.test(ch)) {
			lastTok = { ch, word: '', afterDot: false };
			closedExprBrace = false;
			closedControlParen = false;
		}
		out += ch;
		i++;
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
			} catch (err) {
				initPromise = null;
				throw err;
			}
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
