import { isString, isObject, isPlainObject, isUndefined, isDefined, isNotNullish, isSymbol, isEmpty, isFunction, isText, isClass } from '#library/assertion.library.js';
import { ownKeys, hasKey, hasAnyOf, hasNoneOf } from '#library/primitive.library.js';
import { asArray } from '#library/coercion.library.js';
import { Enum } from '#library/enumerate.library.js';
import { pad } from '#library/string.library.js';

import { sym, isSandbox, $Internal, $setConfig, $setDiscovery, $setEvents, $setPeriods, $buildGuard } from './support.symbol.js';
import { DISCOVERY, enums } from './support.enum.js';
import { getRuntime, _lifecycle } from './support.runtime.js';
import { setPatterns } from '../engine/engine.pattern.js';
import { logWarn, logDebug, logError } from './support.util.js';

import { registerPlugin } from '../plugin/plugin.util.js';
import type { registerTerm } from '../plugin/term/term.util.js';
import type { TermPlugin } from '../plugin/term/term.type.js';
import type { Tempo } from '../tempo.class.js';

const $PendingTerm = Symbol.for('tempo.pendingTerm');

/**
 * Identifies whether a queued `$pendingAutoInstalls` entry is a Term plugin.
 */
const isTermPendingEntry = (entry: any): boolean => {
	if (entry && (entry as any)[$PendingTerm]) return true;
	const item = Array.isArray(entry) ? entry[0] : entry;
	if (!item || (!isObject(item) && !isFunction(item))) return false;
	const pluginType = (item as any)[sym.$PluginType] || (item as any).type;
	if (pluginType) return pluginType === 'term';
	return hasKey(item, 'define', isFunction) && hasKey(item, 'key');
};

const isPendingPluginLike = (arg: any): boolean =>
	Array.isArray(arg) ||
	isFunction(arg) ||
	hasAnyOf(arg, 'install', 'define', sym.$PluginType);

const isPendingPlainDict = (arg: any): boolean =>
	isPlainObject(arg) &&
	!ownKeys(arg).some(key => Enum.has(DISCOVERY, key)) &&
	hasNoneOf(arg, 'name', 'key', 'install', 'define', sym.$PluginType) &&
	ownKeys(arg).length > 0 &&
	ownKeys(arg).every(k => isObject(arg[k]));

const isPendingPluginTuple = (entry: any): boolean =>
	Array.isArray(entry) &&
	entry.length === 2 &&
	!Array.isArray(entry[0]) &&
	isPendingPluginLike(entry[0]) &&
	isObject(entry[1]) &&
	!isPendingPlainDict(entry[1]) &&
	!isPendingPluginLike(entry[1]);

const flattenPendingEntries = (arr: any[]): any[] => {
	const out: any[] = [];
	for (const item of arr) {
		if (item && (item as any)[$PendingTerm]) {
			out.push(item);
		} else if (isPendingPluginTuple(item)) {
			out.push(item);
		} else if (Array.isArray(item)) {
			out.push(...flattenPendingEntries(item));
		} else if (item != null) {
			out.push(item);
		}
	}
	return out;
};

let _reinitDepth = 0;
let _reinitActive = false;
const _reinitVisited = new Set<string>();
const _reinitQueue: Array<() => void> = [];

/**
 * Re-initializes `TempoClass` with `baseConfig` while preserving `userProvidedKeys`
 * and replaying any previously registered plugins and terms.
 *
 * @internal
 */
export function reinitPreservingState(
	TempoClass: any,
	baseConfig: Record<string, any>,
	options: string | { excludeModuleName?: string; preserveUserKeys?: boolean } = {}
): void {
	const { excludeModuleName, preserveUserKeys = true } = typeof options === 'string'
		? { excludeModuleName: options, preserveUserKeys: true }
		: options;
	if (_reinitDepth > 0) {
		if (!excludeModuleName || !_reinitVisited.has(excludeModuleName)) {
			_reinitQueue.push(() => reinitPreservingState(TempoClass, baseConfig, options));
		}
		return;
	}
	if (_lifecycle.initialising) {
		const pendingReinit = getRuntime().modules['$pendingReinit'] ??= [];
		pendingReinit.push((initOptions?: Record<string, any>) => {
			const { plugins: _plugins, ...overrides } = initOptions ?? {};
			const currentState = TempoClass?.[$Internal]?.();
			const explicitPluginOpts = currentState?.config?.pluginOptions;
			const mergedPluginOpts = (baseConfig.pluginOptions || overrides.pluginOptions || explicitPluginOpts)
				? {
					...(baseConfig.pluginOptions ?? {}),
					...(explicitPluginOpts ?? {}),
					...(overrides.pluginOptions ?? {}),
				}
				: undefined;
			reinitPreservingState(TempoClass, {
				...baseConfig,
				...overrides,
				...(mergedPluginOpts ? { pluginOptions: mergedPluginOpts } : {}),
			}, options);
		});
		return;
	}
	const isOuter = !_reinitActive;
	if (isOuter) {
		_reinitActive = true;
		_reinitVisited.clear();
	}
	try {
		if (excludeModuleName) _reinitVisited.add(excludeModuleName);
		_reinitDepth++;
		try {
			const state = TempoClass?.[$Internal]?.();
		const preserved: Record<string, any> = {};
		if (preserveUserKeys) {
			for (const k of state?.userProvidedKeys ?? []) {
				if (state?.config && k in state.config) {
					preserved[k] = state.config[k];
				} else if (k === 'monthDay' && state?.parse?.monthDay) {
					preserved[k] = isObject(state.parse.monthDay)
						? ((state.parse.monthDay as any).isExplicit ? { active: Boolean(state.parse.monthDay.active) } : {})
						: state.parse.monthDay;
				} else if (k === 'planner' && state?.parse?.planner) {
					preserved[k] = {
						layoutOrder: [...(state.parse.planner.layoutOrder ?? [])],
						preFilter: Boolean(state.parse.planner.preFilter),
					};
				} else if (k === 'layoutOrder' && state?.parse?.planner?.layoutOrder) {
					preserved[k] = [...state.parse.planner.layoutOrder];
				} else if (k === 'preFilter' && state?.parse?.planner) {
					preserved[k] = Boolean(state.parse.planner.preFilter);
				} else if (state?.parse && k in state.parse) {
					preserved[k] = state.parse[k];
				}
			}
		}
		const existingPluginOpts = state?.config?.pluginOptions ?? {};
		const existingPlugins = [...(state?.pluginsDb?.plugins ?? [])]
			.filter((p: any) => p && (!excludeModuleName || p.name !== excludeModuleName));
		const existingTerms = [...(state?.pluginsDb?.terms ?? [])];

		TempoClass.init({
			...baseConfig,
			...preserved,
		});

		const nextState = TempoClass?.[$Internal]?.();
		const termsToReplay = existingTerms.filter((t: any) =>
			t && !nextState?.pluginsDb?.terms?.some((nt: any) => nt === t || (nt?.key && nt.key === t.key)),
		);
		const pluginsToReplay = existingPlugins.filter((p: any) =>
			p && !nextState?.pluginsDb?.plugins?.some((np: any) => np === p || (np?.name && np.name === p.name)),
		);
		if (isFunction(TempoClass?.use)) {
			if (termsToReplay.length > 0)
				TempoClass.use(termsToReplay);
			if (pluginsToReplay.length > 0) {
				if (nextState?.config) {
					nextState.config.pluginOptions ??= {};
					for (const p of pluginsToReplay) {
						if (p.name && Object.hasOwn(existingPluginOpts, p.name) && !Object.hasOwn(nextState.config.pluginOptions, p.name))
							nextState.config.pluginOptions[p.name] = existingPluginOpts[p.name];
					}
				}
				TempoClass.use(pluginsToReplay);
			}
		}
		} finally {
			_reinitDepth--;
		}
		if (isOuter) {
			while (_reinitQueue.length > 0) {
				const next = _reinitQueue.shift()!;
				next();
			}
		}
	} finally {
		if (isOuter) {
			_reinitActive = false;
			_reinitVisited.clear();
			_reinitQueue.length = 0;
		}
	}
}

/**
 * Drains queued `$pendingAutoInstalls` entries onto `TempoClass`, optionally deferring or
 * isolating term entries until `TermModule` is registered.
 */
export function drainPendingAutoInstalls(
	TempoClass: any,
	options: { deferTerms?: boolean; onlyTerms?: boolean } = {}
): void {
	const rtModules = getRuntime().modules;
	const pending = rtModules['$pendingAutoInstalls'];
	if (!Array.isArray(pending) || pending.length === 0) return;

	const initialSource = rtModules['$pendingAutoInstallsSource'];
	const { deferTerms = false, onlyTerms = false } = options;
	const hasTermModule = isFunction((rtModules['TermModule'] as any)?.registerTerm);
	const shouldDeferTerms = deferTerms && !hasTermModule;

	const flattened = flattenPendingEntries(pending);
	const toInstall: any[] = [];
	const remaining: any[] = [];
	for (const entry of flattened) {
		const isTerm = isTermPendingEntry(entry);
		if (onlyTerms ? !isTerm : (shouldDeferTerms && isTerm)) {
			remaining.push(entry);
		} else {
			toInstall.push(entry);
		}
	}

	pending.splice(0, pending.length, ...remaining);
	for (let i = 0; i < toInstall.length; i++) {
		if (rtModules['$pendingAutoInstallsSource'] !== initialSource) return;
		const entry = toInstall[i];
		try {
			if (entry && (entry as any)[$PendingTerm]) {
				const term = (entry as any)[$PendingTerm];
				const target = (entry as any).target ?? TempoClass;
				target.use(term);
				if (TempoClass && target !== TempoClass && !isSandbox(target)) {
					TempoClass.use(term);
				}
			} else {
				TempoClass.use(entry);
			}
		} catch (err) {
			if (rtModules['$pendingAutoInstallsSource'] === initialSource) {
				const activePending = Array.isArray(rtModules['$pendingAutoInstalls'])
					? rtModules['$pendingAutoInstalls']
					: (rtModules['$pendingAutoInstalls'] = []);
				for (const item of toInstall.slice(i)) {
					if (!activePending.includes(item)) activePending.push(item);
				}
			}
			throw err;
		}
	}
}

/**
 * Applies plugins, terms, modules, and discovery configurations to a Tempo class or sandbox subclass.
 *
 * @param TempoClass - The Tempo class or sandbox subclass to extend
 * @param args - Plugin entries, terms, tuples, or options
 * @returns The extended Tempo class for chaining
 * @internal
 */
export function usePlugin(TempoClass: typeof Tempo, args: any[]): typeof Tempo {
	const isPluginLike = (arg: any): boolean =>
		Array.isArray(arg) ||
		isFunction(arg) ||
		hasAnyOf(arg, 'install', 'define', sym.$PluginType);

	const isPlainConfigDict = (arg: any) =>
		isPlainObject(arg) &&
		!ownKeys(arg).some(key => Enum.has(DISCOVERY, key)) &&
		hasNoneOf(arg, 'name', 'key', 'install', 'define', sym.$PluginType) &&
		ownKeys(arg).length > 0 &&
		ownKeys(arg).every(k => isObject(arg[k]));

	const isPluginTuple = (entry: any): entry is [any, any] =>
		Array.isArray(entry) &&
		entry.length === 2 &&
		!Array.isArray(entry[0]) &&
		isPluginLike(entry[0]) &&
		isObject(entry[1]) &&
		!isPlainConfigDict(entry[1]) &&
		!isPluginLike(entry[1]);

	const isOptionsArg = (arg: any) =>
		isObject(arg) &&
		!isPluginLike(arg) &&
		!isPlainConfigDict(arg);

	const lastArg = args.at(-1);
	let options = (args.length > 1 && (isOptionsArg(lastArg) || isSymbol(lastArg)))
		? args.pop()
		: undefined;

	const flattenPlugins = (arr: any[]): any[] => {
		const result: any[] = [];
		for (const item of arr) {
			if (isPluginTuple(item)) {
				result.push(item);
			} else if (Array.isArray(item)) {
				result.push(...flattenPlugins(item));
			} else if (item != null) {
				result.push(item);
			}
		}
		return result;
	};

	const items = flattenPlugins(args);
	if (isEmpty(items)) return TempoClass;

	const rt = getRuntime();
	_lifecycle.extendDepth++; // increment the re-entrant nesting counter
	try {
		items.forEach(item => {
			let plugin = item;
			let callSiteOptions: any = undefined;

			// 1. Unpack tuple syntax: [Plugin, Options]
			if (isPluginTuple(item)) {
				plugin = item[0];
				callSiteOptions = item[1];
			}

			// 2. Resolve Factory Closures or Callable Plugins
			if (isFunction(plugin)) {
				if (plugin[sym.$PluginType] || isFunction(plugin.install) || isFunction(plugin.define)) {
					callSiteOptions = { ...((plugin as any).options ?? {}), ...(callSiteOptions ?? {}) };
				} else if (plugin.length === 0 && !isUndefined(callSiteOptions)) {
					// Potential factory function passed in tuple: [factoryFn, opts]
					const res = (plugin as any)(callSiteOptions);
					if (hasAnyOf(res, 'install', 'define', sym.$PluginType)) {
						plugin = res;
						callSiteOptions = { ...((res as any).options ?? {}), ...(callSiteOptions ?? {}) };
					}
				}
			} else if (hasKey(plugin, 'options') && plugin.options) {
				callSiteOptions = { ...((plugin as any).options ?? {}), ...(callSiteOptions ?? {}) };
			}

			let pluginType = (plugin as any)?.[sym.$PluginType] || (plugin as any)?.type;
			if (!pluginType && hasKey(plugin, 'define', isFunction) && hasKey(plugin, 'key')) pluginType = 'term';
			if (!pluginType && hasKey(plugin, 'install', isFunction)) pluginType = 'plugin';

			if (!pluginType && isFunction(plugin)) {
				// Legacy Standard Plugin registration callback: (Tempo, options, rehydrator)
				const state = (TempoClass as any)[$Internal]();
				const installed = state.installed ?? rt.installed; // ScopedSet for sandboxes, global Set for Tempo
				if (installed.has(plugin)) return;
				installed.add(plugin); // mark as installed (BEFORE side-effects)

				registerPlugin(plugin, state);
				const pluginName = (plugin as any).name;
				const existingConfigOpts = isText(pluginName)
					? (state.config.pluginOptions?.[pluginName] ?? state.config.plugins?.[pluginName])
					: undefined;
				const resolvedOptions = {
					...(isObject(existingConfigOpts) ? existingConfigOpts : {}),
					...(isObject(options) ? options : {}),
					...(isObject(callSiteOptions) ? callSiteOptions : {})
				};

				if (isText(pluginName) && pluginName !== 'anonymous' && !isEmpty(resolvedOptions)) {
					state.config.pluginOptions = {
						...(state.config.pluginOptions ?? {}),
						[pluginName]: resolvedOptions
					};
				}

				try {
					(plugin as any)(TempoClass, !isEmpty(resolvedOptions) ? resolvedOptions : options, (val: any) => new TempoClass(val));
				} catch (e: any) {
					const msg = (e?.message ?? '').toLowerCase();
					if (msg.includes('constructor') || msg.includes('class') || msg.includes('extensible') || msg.includes('read only') || isClass(plugin)) {
						logWarn(`Misidentified class or frozen sandbox in plugin registration: ${(plugin as any).name}`, state.config, e.stack ?? e);
					} else {
						throw e;
					}
				}
				return;
			}

			if (isObject(plugin) || isFunction(plugin)) {
				const assertContract = (isValid: boolean, msg: string) => {
					if (!isValid) {
						const config = (TempoClass as any)[$Internal]().config;
						if (config.catch) {
							logError(msg, config);
							return false;
						}
						throw new TypeError(msg);
					}
					return true;
				};

				switch (pluginType) {
					case 'plugin':
					case 'namespace':
					case 'properties':
					case 'module': {
						if (!assertContract(isFunction(plugin.install), `[Tempo] Invalid ${pluginType} object: missing 'install()' method.`)) return;

						const name = (plugin as any).name;
						const state = (TempoClass as any)[$Internal]();
						const installed = state.installed ?? rt.installed; // ScopedSet for sandboxes, global Set for Tempo

						// Resolve options precedence: existingConfigOpts < options < callSiteOptions
						const existingConfigOpts = name
							? (state.config.pluginOptions?.[name] ?? state.config.plugins?.[name])
							: undefined;
						const resolvedOptions = {
							...(isObject(existingConfigOpts) ? existingConfigOpts : {}),
							...(isObject(options) ? options : {}),
							...(isObject(callSiteOptions) ? callSiteOptions : {})
						};

						const prevPluginOpts = (name && state.config.pluginOptions) ? state.config.pluginOptions[name] : undefined;
						const hadPluginOpts = Boolean(name && state.config.pluginOptions && Object.hasOwn(state.config.pluginOptions, name));

						// Automatically synchronize resolved options to state.config.pluginOptions
						if (name && !isEmpty(resolvedOptions)) {
							state.config.pluginOptions = {
								...(state.config.pluginOptions ?? {}),
								[name]: resolvedOptions
							};
						}

						const hasExplicitOptions = (isObject(callSiteOptions) && !isEmpty(callSiteOptions)) ||
							(isObject(options) && !isEmpty(options));

						const isAlreadyInstalled = (!Object.isFrozen(TempoClass) && isFunction((installed as any).hasOwn))
							? (installed as any).hasOwn(name)
							: installed.has(name);

						if (name && isAlreadyInstalled) {
							if (pluginType === 'properties') {
								logDebug(`Properties plugin already installed by name: ${name}`, state.config);
								return;
							}
							if (hasExplicitOptions) {
								const hadExtensionEntry = rt.extensions.includes(plugin);
						registerPlugin(plugin, state);
						const addedExtensionEntry = !hadExtensionEntry && rt.extensions.includes(plugin);
								const installOpts = resolvedOptions;
								(plugin as any).install.call(TempoClass, TempoClass, installOpts);
							} else {
								logDebug(`Plugin already installed by name: ${name}`, state.config);
							}
							return;
						}
						if (!name && installed.has(plugin)) return; // identity-based dedup for unnamed plugins
						if (name) installed.add(name); else installed.add(plugin);

						const hadExtensionEntry = rt.extensions.includes(plugin);
						registerPlugin(plugin, state);
						const addedExtensionEntry = !hadExtensionEntry && rt.extensions.includes(plugin);
						let versionKey: string | undefined;
						let prevVersion: string | undefined;
						let hadVersion = false;
						let prevOwner: any;
						let didRecordWrittenVersion = false;
						let prevWriter: any;
						if (plugin.version && isString(name)) {
							let suffix = '';
							if (pluginType === 'plugin') suffix = 'Plugin';
							else if (pluginType === 'namespace') suffix = 'Namespace';
							else if (pluginType === 'module') suffix = 'Module';
							else suffix = 'Plugin';

							versionKey = `${name}${name.endsWith(suffix) ? '' : suffix}`;
							hadVersion = hasKey(rt.versions, versionKey);
							prevVersion = rt.versions[versionKey];
							prevOwner = rt.versionOwners?.get(versionKey);
							const owner = state ?? TempoClass;
							rt.versions[versionKey] = plugin.version;
							rt.versionOwners?.set(versionKey, owner);
							if (state) {
								if (!Object.hasOwn(state, 'writtenVersions')) (state as any).writtenVersions = new Map<string, { prevVersion?: string; hadVersion: boolean; prevOwner?: any }>();
								if (!Object.hasOwn(state, 'versionWriters')) (state as any).versionWriters = new Map<string, any>();
								prevWriter = (state as any).versionWriters.get(versionKey);
								(state as any).versionWriters.set(versionKey, plugin);
								if (!(state as any).writtenVersions.has(versionKey)) {
									(state as any).writtenVersions.set(versionKey, { prevVersion, hadVersion, prevOwner });
									didRecordWrittenVersion = true;
								}
							}
						}
						const installOpts = !isEmpty(resolvedOptions) ? resolvedOptions : options;
						try {
							plugin.install.call(TempoClass, TempoClass, installOpts);
						} catch (error) {
							if (name) installed.delete(name); else installed.delete(plugin);
							if (state?.pluginsDb?.plugins) {
								const pIdx = state.pluginsDb.plugins.indexOf(plugin);
								if (pIdx >= 0) {
									state.pluginsDb.plugins.splice(pIdx, 1);
								} else if (name) {
									const nIdx = state.pluginsDb.plugins.findIndex((p: any) => p?.name === name);
									if (nIdx >= 0) state.pluginsDb.plugins.splice(nIdx, 1);
								}
							}
							if (addedExtensionEntry) {
								const extIdx = rt.extensions.indexOf(plugin);
								if (extIdx >= 0) rt.extensions.splice(extIdx, 1);
							}

							if (versionKey) {
								const stillOwnsVersion =
									(!rt.versionOwners || rt.versionOwners.get(versionKey) === (state ?? TempoClass)) &&
									(state && (state as any).versionWriters
										? (state as any).versionWriters.get(versionKey) === plugin
										: rt.versions[versionKey] === plugin.version);

								if (stillOwnsVersion) {
									if (hadVersion && prevVersion !== undefined) {
										rt.versions[versionKey] = prevVersion;
									} else {
										delete rt.versions[versionKey];
									}
									if (prevOwner) {
										rt.versionOwners?.set(versionKey, prevOwner);
									} else {
										rt.versionOwners?.delete(versionKey);
									}
									if (didRecordWrittenVersion && state && (state as any).writtenVersions)
										(state as any).writtenVersions.delete(versionKey);
									if (state && (state as any).versionWriters) {
										if (prevWriter) (state as any).versionWriters.set(versionKey, prevWriter);
										else (state as any).versionWriters.delete(versionKey);
									}
								}
							}

							if (pluginType === 'properties') {
								if (name && state.config.pluginOptions) {
									if (hadPluginOpts) {
										state.config.pluginOptions[name] = prevPluginOpts;
									} else {
										delete state.config.pluginOptions[name];
									}
								}
							}
							throw error;
						}
						break;
					}
					case 'term': {
						if (!assertContract(isFunction(plugin.define), `[Tempo] Invalid term object: missing 'define()' method.`)) return;
						if (!isFunction((getRuntime().modules['TermModule'] as any)?.registerTerm) && !_lifecycle.initialising)
							throw new Error('TermPlugin registration requires TermModule. Register it via Tempo.use(TermModule) or import from "tempo-kit".');

						const config = plugin as TermPlugin;
						const state = (TempoClass as any)[$Internal]();
						const termName = config.scope || config.key;

						// Resolve options precedence: existingConfigOpts < options < callSiteOptions
						const existingConfigOpts = termName
							? (state.config.pluginOptions?.[termName] ?? state.config.plugins?.[termName])
							: undefined;
						const resolvedOptions = {
							...(isObject(existingConfigOpts) ? existingConfigOpts : {}),
							...(isObject(options) ? options : {}),
							...(isObject(callSiteOptions) ? callSiteOptions : {})
						};

						// Automatically synchronize resolved options to state.config.pluginOptions
						if (termName && !isEmpty(resolvedOptions)) {
							state.config.pluginOptions = {
								...(state.config.pluginOptions ?? {}),
								[termName]: resolvedOptions
							};
						}

						const termConfig: TermPlugin = !isEmpty(resolvedOptions)
							? { ...config, options: resolvedOptions }
							: config;

						const syncTermAliases = () => {
							if (!config.scope || !config.ranges) return;
							const type = config.scope === 'period' ? 'per' : (config.scope === 'event' ? 'evt' : undefined);
							if (!type) return;

							const aliases: [string, any][] = [];
							const monthKeys = Enum.keys(enums.MONTH);
							config.ranges.forEach(r => {
								if (!r.key) return;
								let val: string | undefined;
								if (isNotNullish(r.hour)) {
									if (Number.isInteger(r.hour) && r.hour >= 0 && r.hour <= 23)
										val = `${r.hour}:${pad(r.minute ?? 0)}`;
								} else if (r.month) {
									if (Number.isInteger(r.month) && r.month >= 1 && r.month <= 12)
										val = `${pad(r.day ?? 1)} ${monthKeys[r.month - 1]}`;
								}
								if (val) aliases.push([r.key, val]);
							});

							if (aliases.length > 0) {
								if (type === 'per') (TempoClass as any)[$setPeriods](state, aliases);
								else if (type === 'evt') (TempoClass as any)[$setEvents](state, aliases);
							}
						};

						const register = (term: TermPlugin, targetState: any) => {
							const termMod = getRuntime().modules['TermModule'] as { registerTerm: typeof registerTerm } | undefined;
							if (!isFunction(termMod?.registerTerm)) {
								if (_lifecycle.initialising) {
									const pending = getRuntime().modules['$pendingAutoInstalls'] ??= [];
									pending.push({ [$PendingTerm]: term, target: TempoClass });
									return;
								}
								throw new Error('TermPlugin registration requires TermModule. Register it via Tempo.use(TermModule) or import from "tempo-kit".');
							}
							termMod.registerTerm(term, targetState);
						};
						const hasTermInState = state.pluginsDb?.terms?.some((t: TermPlugin) => t?.key === config.key) ?? false;

						if (rt.termMap.get(config.key) === config) {
							if (!isEmpty(resolvedOptions)) {
								rt.termMap.set(config.key, termConfig);
								if (config.scope) rt.termMap.set(config.scope, termConfig);
								register(termConfig, state);
								syncTermAliases();
							} else if (!hasTermInState) {
								register(termConfig, state);
								syncTermAliases();
							}
							return;
						}
						if (rt.termMap.has(config.key)) {
							const existing = rt.termMap.get(config.key);
							const rangesMatch = JSON.stringify(existing?.ranges) === JSON.stringify(config.ranges);
							if (existing?.scope === config.scope && existing?.description === config.description && rangesMatch) {
								logDebug(`[Tempo#extend] Duplicate term registration ignored for key: "${config.key}"`, state.config);
								if (!isEmpty(resolvedOptions)) {
									rt.termMap.set(config.key, termConfig);
									if (config.scope) rt.termMap.set(config.scope, termConfig);
									register(termConfig, state);
									syncTermAliases();
								} else if (!hasTermInState) {
									register(termConfig, state);
									syncTermAliases();
								}
								return;
							}
							logError(`[Tempo#extend] Term collision on key: "${config.key}". Registration aborted.`, state.config);
							return;
						}
						if (config.scope && rt.termMap.get(config.scope) === config) { /* continue */ }
						else if (config.scope && rt.termMap.has(config.scope)) {
							const existingScope = rt.termMap.get(config.scope);
							const rangesMatch = JSON.stringify(existingScope?.ranges) === JSON.stringify(config.ranges);
							if (existingScope?.key === config.key && existingScope?.description === config.description && rangesMatch) {
								/* continue */
							} else {
								logError(`[Tempo#extend] Term collision on scope: "${config.scope}". Registration aborted.`, state.config);
								return;
							}
						}

						rt.termMap.set(config.key, termConfig);
						if (config.scope) rt.termMap.set(config.scope, termConfig);
						for (const alias of asArray(config.aliases))
							if (!rt.termMap.has(alias)) rt.termMap.set(alias, termConfig);

						if (config.version) {
							const raw = config.scope || config.key;
							const pascalKey = `${raw.charAt(0).toUpperCase()}${raw.slice(1)}Term`;
							const rawKey = `${raw}Term`;
							const owners: Map<string, string> = (rt as any).termVersionOwners ?? ((rt as any).termVersionOwners = new Map<string, string>());
							const pascalOwner = owners.get(pascalKey);
							const unownedConflict = isUndefined(pascalOwner) && hasKey(rt.versions, pascalKey) && rawKey !== pascalKey;
							const versionKey = (isDefined(pascalOwner) && pascalOwner !== raw) || unownedConflict
								? (rawKey !== pascalKey ? rawKey : `${raw}#Term`)
								: pascalKey;
							owners.set(versionKey, raw);
							rt.versions[versionKey] = config.version;
						}

						register(termConfig, (TempoClass as any)[$Internal]());

						// 1a. sync with alias engine
						syncTermAliases();
						break;
					}
					default: {
						// Safe fallback to Discovery Object parsing
						const discovery = item as any;
						const opts = (TempoClass as any)[$setDiscovery]((TempoClass as any)[$Internal](), discovery);
						if (!isEmpty(opts)) (TempoClass as any)[$setConfig]((TempoClass as any)[$Internal](), opts);

						// If a plain configuration dictionary was supplied directly in the plugins array (e.g. { ai: { timeout: 1000 } })
						const isPlainConfigDict = isPlainObject(discovery) &&
							!ownKeys(discovery).some(key => Enum.has(DISCOVERY, key)) &&
							hasNoneOf(discovery, 'name', 'key', 'install');
						if (isPlainConfigDict) {
							const state = (TempoClass as any)[$Internal]();
							/** @deprecated Supplying plain configuration dictionaries in the plugins array is deprecated. Use 'pluginOptions' instead. */
							state.config.plugins = { ...(state.config.plugins ?? {}), ...discovery };
							state.config.pluginOptions = { ...(state.config.pluginOptions ?? {}), ...discovery };
						}

						if (discovery.plugins && (Array.isArray(discovery.plugins) || isFunction(discovery.plugins) || hasAnyOf(discovery.plugins, 'name', 'key', 'install')))
							TempoClass.use(discovery.plugins);

						// only trigger init if we're assigning a new discovery object to a symbol
						if (ownKeys(item).some(key => Enum.has(DISCOVERY, key))) {
							const discoveryArg = (isSymbol(options) ? options : (options as any)?.discovery) ?? sym.$Tempo;
							const discoverySymbol = isString(discoveryArg) ? Symbol.for(discoveryArg) : discoveryArg;

							if ((globalThis as Record<symbol, any>)[discoverySymbol as symbol] !== item)
								(globalThis as Record<symbol, any>)[discoverySymbol as symbol] = item;

							(TempoClass as any)[$setConfig]((TempoClass as any)[$Internal](), { discovery: discoverySymbol });
						}
						break;
					}
				}
			}
		});
	} finally {
		_lifecycle.extendDepth--; // decrement the re-entrant nesting counter
	}

	if (_lifecycle.extendDepth === 0) {
		(TempoClass as any)[$buildGuard]();
		setPatterns((TempoClass as any)[$Internal]()); // rebuild the global patterns
	}

	return TempoClass;
}
