import '#library/temporal.polyfill.js';

import { Immutable, Mutable, Serializable, Branded } from '#library/decorator.library.js';
import { asArray, asError } from '#library/coercion.library.js';
import { getJsonStorage, setJsonStorage, isTestEnvironment } from '#library/runtime/storage/storage.core.js';
import { secure, proxify, delegate, indexedArray, dynamicProxy } from '#library/proxy.library.js';
import { getContext, CONTEXT } from '#library/utility.library.js';
import { ownKeys, ownEntries, ownValues, unwrap, hasOwn, hasAnyOf, hasNoneOf, defineProp } from '#library/primitive.library.js';
import { getAccessors, omit } from '#library/reflection.library.js';
import { ifDefined } from '#library/object.library.js';
import { pad, trimAll } from '#library/string.library.js';
import { compare as compareValues } from '#library/number.library.js';
import { getType, cast } from '#library/type.library.js';
import { clone, storageReplacer, storageReviver } from '#library/runtime/serialize/serialize.core.js';
import { isEmpty, isNotNullish, isUndefined, isString, isText, isObject, isPlainObject, isSymbol, isFunction, isClass, isCallable, isDate, isZonedDateTime, isInstant, isDurationLike, isNumber, isNonFinite, isNull } from '#library/assertion.library.js';
import { instant, getTemporalIds, normalizeUtcOffset, compareByUnit, getISOWeekOfYear, getTemporalEra } from '#library/temporal.library.js';
import { toJulianDay } from '#library/calendar.library.js';
import { getDateTimeFormat, getHemisphere, canonicalLocales, resolveLocale, getLC, getLI, getIntlNamespace, type ResolvedLocaleInfo, type TempoIntlNamespace } from '#library/international.library.js';
import { evaluate } from '#library/evaluation.library.js';
import { Enum } from '#library/enumerate.library.js';
import { LOG } from '#library/logger.class.js';
import type { getStashedGeo, coerceGeo } from '#library/mapper.core.js';
import type { Secure } from '#library/type.library.js';

import { interpret, ensureModule, type TempoPlugin } from './plugin/plugin.util.js'
import type { getTermRange } from './plugin/term/term.util.js';
import type { TermPlugin } from './plugin/term/term.type.js';

import { AliasEngine } from './engine/engine.alias.js';
import { PatternCompiler } from './engine/engine.pattern.js';
import { createMasterGuard } from './engine/engine.guard.js';
import { DEFAULT_LAYOUT_CLASS, resolveLayoutOrder, getLayoutOrder } from './engine/engine.layout.js';

import type { resolveConfig } from './config/config.resolve.js';
import { $Identity, $Discover, $LogConfig } from '#library/symbol.library.js';

import { resolveMonthDay, setProperty, proto } from './support/support.util.js';
import { datePattern } from './support/support.default.js';
import { sym, markConfig, TermError, getRuntime, init, extendState, setPatterns, isTempo, isSandbox, registryUpdate, registryReset, onRegistryReset, notifyConfigChange, Token, Snippet, Layout, Ignore, Default, Guard, enums, STATE, DISCOVERY, $Internal, $setConfig, $setEvents, $setPeriods, $setAliases, $buildGuard, $IsBase, $Tempo, $Register, $errored, $guard, $setDiscovery, isCompareUnit, resolveCompareUnit, logError, logDebug, logWarn, logTempo, setLogLevel, createCacheFacade, createPredicates, usePlugin, _lifecycle, ClassStates } from '#tempo/support';
import type { createSandbox } from './module/module.sandbox.js';
import * as t from './tempo.type.js';												// namespaced types (Tempo.*)

declare module '#library/type.library.js' {
	interface TypeValueMap<T> {
		Tempo: { type: 'Tempo'; value: Tempo };
		TempoSandbox: { type: 'TempoSandbox'; value: typeof Tempo };
	}
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
/** current execution context */														const Context = getContext();
// shortcut functions to common Tempo properties / methods
/** current timestamp (ts) */																export const getStamp = ((tempo: t.DateTime, options: t.Options) => new Tempo(tempo, options).ts) as t.Params<number | bigint>;
/** create new Tempo */																			export const getTempo = ((tempo: t.DateTime, options: t.Options) => new Tempo(tempo, options)) as t.Params<Tempo>;
/** format a Tempo */																				export const fmtTempo = ((fmt: string, tempo: t.DateTime, options: t.Options) => new Tempo(tempo, options).format(fmt as any)) as Internal.Fmt;
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
namespace Internal {
	// ...existing code...
	export type State = t.Internal.State;
	export type Parse = t.Internal.Parse;
	export type MatchResult = t.Internal.Match;
	export type Config = t.Internal.Config;
	export type Discovery = t.Internal.Discovery;
	export type Registry = t.Internal.Registry;
	export type DelegatorHost = t.Internal.DelegatorHost;
	export interface PluginContainer extends TempoPlugin { }

	export type Fmt = {																					// used for the fmtTempo() shortcut
		<F extends string>(fmt: F, tempo?: t.DateTime, options?: t.Options): string;
		<F extends string>(fmt: F, options: t.Options): string;
		(options: Intl.DateTimeFormatOptions & { timeZone?: string; calendar?: string }): string;
	}
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
/**
 * # Tempo
 * A powerful wrapper around `Temporal.ZonedDateTime` for flexible parsing and intuitive manipulation of date-time objects.
 * Bridges the gap between raw string/number inputs and the strict requirements of the ECMAScript Temporal API.
 */

/** Tempo state for the global configuration */
let _global = {} as Internal.State;
/** cache for next-available 'usr' Token key */
let _usrCount = 0;

const RE_ISO_INSTANT_OFFSET = /T\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2}(?::?\d{2})?)?)$/i;
const RE_FORMAT_TOKEN = /\{([^}:]+)(?::[^}]*)?\}/g;

/**
 * A powerful wrapper around `Temporal.ZonedDateTime` for flexible parsing and intuitive manipulation of date-time objects.
 * Bridges the gap between raw string/number inputs and the strict requirements of the ECMAScript Temporal API.
 */
@Serializable
@Immutable
@Branded($Identity, 'Tempo')
export class Tempo {
	/** Interval class attached by full/core/interval entry points */	static get Interval(): t.IntervalConstructor { return getRuntime().modules['Interval']; }

	/** Live registry enumerations */													static get enums() { return enums }
	/** Enum reflection and helper suite */										static get Enum() { return Enum }

	/** Weekday names (short-form) */													static get WEEKDAY() { return enums.WEEKDAY }
	/** Weekday names (long-form) */													static get WEEKDAYS() { return enums.WEEKDAYS }
	/** Month names (short-form) */														static get MONTH() { return enums.MONTH }
	/** Month names (long-form) */														static get MONTHS() { return enums.MONTHS }
	/** Time durations as seconds (singular) */								static get DURATION() { return enums.DURATION }
	/** Time durations as milliseconds (plural) */						static get DURATIONS() { return enums.DURATIONS }

	/** Quarterly Seasons */																	static get SEASON() { return enums.SEASON }
	/** Compass cardinal points */														static get COMPASS() { return enums.COMPASS }

	/** @internal check if Tempo is currently initializing */	static get isInitializing() { return !_lifecycle.ready }
	/** @internal check if Tempo is currently extending */		static get isExtending() { return _lifecycle.extendDepth > 0 }

	/** the active versions of Tempo and any registered plugins or modules */
	static get versions() { return Object.freeze({ ...getRuntime().versions }) as Readonly<Record<string, string>>; }
	/** the version of this Tempo build (stamped at build-time from package.json) */
	static get version() { return getRuntime().versions['Tempo']; }
	/** high-performance in-memory cache facade for glossary and dynamic parse results */
	static get cache() {
		return createCacheFacade(() => this[$Internal]());
	}
	/** weakly-retained object cache facade for domain objects, ASTs, and plugin instances */
	static get weakCache() {
		return this.cache.weak;
	}

	/** mutable list of registered term plugins */						static get #terms(): TermPlugin[] { return Tempo[$Internal]().pluginsDb.terms }
	/** tracks invalid locales already warned about to avoid log spam */		static #warnedLocales: Set<string> = new Set();

	/** @internal Master Guard predicate (implements RegExp-like interface) */static get [$guard]() { return (this[$Internal]() as any)[$guard] ?? { test: () => true }; }

	/** @internal */
	static [$IsBase] = true;

	/** @internal Static access to global private state. */
	static [$Internal]() {
		return ClassStates.get(this) ?? _global;
	}

	/**
	 * Registers event or period aliases and updates the corresponding snippet pattern.
	 * The {dt} layout combines date-related {snippets} (e.g. dd, mm -or- evt) into a pattern
	 * against which a string can be tested. Because it includes a list of events (e.g. 'new_years' | 'xmas'),
	 * we need to rebuild {dt} if the user adds a new event.
	 *
	 * @param shape - The internal state to update
	 * @param kind - Type of alias to register ('evt' for events, 'per' for periods)
	 * @param token - The snippet token to update
	 * @param provided - Optional array of [key, value] pairs to register
	 * @internal
	 */
	static [$setAliases](shape: Internal.State, kind: 'evt' | 'per', token: any, provided?: [string, any][]) {
		const field = kind === 'evt' ? 'event' : 'period';
		const parent = proto(shape);
		const parentMap = parent.parse?.[field] ?? {};

		// Identify local additions or overrides
		const entries = provided ?? ownEntries(shape.parse[field] as any, true).filter(([k, v]) => {
			return !(k in parentMap) || (shape.parse[field] as any)[k as string] !== parentMap[k as string];
		});

		// Sync legacy registry if provided directly
		if (provided) {
			if (!hasOwn(shape.parse, field)) (shape.parse as any)[field] = { ...(shape.parse as any)[field] };
			provided.forEach(([k, v]) => {
				if (!hasOwn(shape.parse[field] as any, k)) (shape.parse[field] as any)[k as string] = v;
			});
		}

		// If no local aliases, inherit the parent's engine (via prototype) and exit
		if (entries.length === 0 && !hasOwn(shape, 'aliasEngine'))
			return;

		// Use the correct alias engine: static for global, instance for local
		let engine = shape.aliasEngine;

		// If we have local aliases to register, we MUST have a local engine to avoid polluting the parent
		if (!hasOwn(shape, 'aliasEngine')) {
			engine = shape.aliasEngine = new AliasEngine({
				parent: parent.aliasEngine,
				config: shape.config
			});
		}

		const groups = engine!.registerAliases(kind, entries as any);
		if (groups) {
			const protoRegex = parent.parse?.snippet?.[token]?.source;
			if (groups !== protoRegex) {
				if (!hasOwn(shape.parse, 'snippet'))
					shape.parse.snippet = { ...shape.parse.snippet };

				setProperty(shape.parse.snippet, token, new RegExp(groups));
			}
		} else {
			if (hasOwn(shape.parse.snippet, token)) {
				if (!hasOwn(shape.parse, 'snippet'))
					shape.parse.snippet = { ...shape.parse.snippet };

				delete (shape.parse.snippet as any)[token];
			}
		}
	}

	/** @internal */
	static [$setEvents](shape: Internal.State, provided?: [string, any][], rebuild = true) {
		this[$setAliases](shape, 'evt', Token.evt, provided);
		if (rebuild) setPatterns(shape);
	}

	/** @internal */
	static [$setPeriods](shape: Internal.State, provided?: [string, any][], rebuild = true) {
		this[$setAliases](shape, 'per', Token.per, provided);
		if (rebuild) setPatterns(shape);
	}

	/**
	 * Infers the hemisphere (north/south) using the timezone's daylight-savings setting.
	 *
	 * @param shape - The internal state
	 * @param options - Configuration options containing sphere or timezone
	 * @returns The resolved compass direction (north/south), or undefined if not determinable
	 */
	static #setSphere = (shape: Internal.State, options: t.Options): t.COMPASS | undefined => {
		const rawSphere = options.sphere ?? options.geo?.sphere;
		if (isNotNullish(rawSphere)) {
			const evaluatedSphere = evaluate(rawSphere);
			if (isNotNullish(evaluatedSphere)) return evaluatedSphere as t.COMPASS;
		}

		const geoMod = getRuntime().modules['GeoModule'] as { coerceGeo: typeof coerceGeo; getStashedGeo: typeof getStashedGeo } | undefined;
		const geo = geoMod?.coerceGeo(options) ?? shape.config.geo ?? geoMod?.getStashedGeo();
		if (isNotNullish(geo?.sphere)) return geo.sphere as t.COMPASS;
		if (isNumber(geo?.latitude))
			return (geo.latitude > 0.001 ? 'north' : (geo.latitude < -0.001 ? 'south' : 'equator')) as t.COMPASS;

		const resolvedTz = options.timeZone ?? shape.config.timeZone;
		if (isNotNullish(resolvedTz) && String(resolvedTz).toLowerCase() !== 'utc') {
			const sphere = getHemisphere(String(resolvedTz));
			if (isNotNullish(sphere)) return sphere;
		}

		return undefined;
	}

	/**
	 * Determines if the configured timezone and locale prefer month-day-year date ordering.
	 *
	 * @param shape - The internal state containing timezone and locale configuration
	 * @returns True if the timezone/locale prefers MDY format, false otherwise
	 */
	static #isMonthDay(shape: Internal.State) {
		const { timeZone, locale } = shape.config;
		const mdy = shape.parse.monthDay;
		const globalMdy = enums.MONTH_DAY as t.MonthDay;

		const rawLocale = Tempo.#locale(locale);
		if (!getLC(rawLocale) && !Tempo.#warnedLocales.has(rawLocale)) {
			Tempo.#warnedLocales.add(rawLocale);
			logWarn(`Invalid locale encountered in #isMonthDay: ${locale}. Falling back to en-US.`, shape.config);
		}

		const tz = String(timeZone);
		const { baseName, language, timeZones } = getLI(rawLocale);
		const activeLocaleData = mdy.resolvedLocales?.find(l => l.locale === baseName || (language && l.locale === language));

		return Boolean(
			(activeLocaleData?.timeZones?.includes(tz)) ||
			(globalMdy.timezones?.[baseName]?.includes(tz)) ||
			(language && globalMdy.timezones?.[language]?.includes(tz)) ||
			((asArray(globalMdy.locales).includes(baseName) || (language && asArray(globalMdy.locales).includes(language))) && timeZones.includes(tz))
		);
	}

	/**
	 * swap parsing-order of layouts to suit different timeZones
	 * this allows the parser to try to interpret '04012023' as Apr-01-2023 before trying 04-Jan-2023
	 */
	static #swapLayout(shape: Internal.State) {
		const { layouts } = shape.parse.monthDay;
		if (isEmpty(layouts)) return;

		const isMonthDay = shape.parse.monthDay.isExplicit ? shape.parse.monthDay.active! : Tempo.#isMonthDay(shape);
		shape.parse.monthDay.active = isMonthDay;

		// ensure Token.dt matches the local monthDay preference
		const dt = isMonthDay ? datePattern.mdy : datePattern.dmy;
		if (shape.parse.layout[Token.dt] !== dt)
			shape.parse.layout = { ...shape.parse.layout, [Token.dt]: dt };

		const layoutController = (shape.parse.planner.layoutOrder?.length ?? 0) > 0
			? { [DEFAULT_LAYOUT_CLASS]: [...shape.parse.planner.layoutOrder!] }
			: undefined;

		const layout = resolveLayoutOrder({
			layout: shape.parse.layout,
			monthDayLayouts: layouts!,
			isMonthDay,
			...ifDefined({ layoutController }),
		});

		if (layout !== shape.parse.layout)
			shape.parse.layout = layout as Layout;

		logDebug(`Resolved layout order: ${getLayoutOrder(layout).join(' -> ')}`, shape.config);
	}

	/**
	 * Gets the first canonical name of a supplied locale, falling back to navigator language.
	 *
	 * @param locale - Optional locale string or array of locale strings
	 * @returns The canonical locale identifier
	 */
	static #locale = (locale?: string | readonly string[]) => {
		const global = Context.global;
		const primaryLocale = canonicalLocales(locale)[0];

		return primaryLocale ??
			global?.navigator?.languages?.[0] ??									// fallback to current first navigator.languages[]
			global?.navigator?.language ??												// else navigator.language
			Default.locale ??																			// else default locale
			asArray(locale)[0]																		// cannot determine locale
	}

	/**
	 * conform input of Snippet / Layout / Event / Period options
	 * This is needed because we allow the user to flexibly provide detail as {[key]:val} or {[key]:val}[] or [key,val][]
	 */
	/** @internal */
	static [$setConfig](shape: Internal.State, ...options: t.Options[]) {
		const providedOptions: t.Options = Object.assign({}, ...options);
		const storeKey = providedOptions.store;
		const mergedOptions: t.Options = storeKey
			? Object.assign(Tempo.readStore(storeKey), providedOptions)
			: providedOptions;

		if (isEmpty(mergedOptions)) return;

		// Apply options using extendState
		const patternsDirty = extendState(shape, mergedOptions);
		let needsRebuild = patternsDirty;

		if (patternsDirty && shape.config.scope === 'local') {
			this[$buildGuard](shape);
		}

		// Side-effects
		if ((isNotNullish(mergedOptions.sphere) || isNotNullish((mergedOptions as any).latitude) || isNotNullish((mergedOptions as any).lat) || isNotNullish(mergedOptions.geo)) && !isFunction(mergedOptions.sphere)) {
			const newSphere = Tempo.#setSphere(shape, mergedOptions);
			if (isNotNullish(newSphere)) shape.config.sphere = newSphere;
		}

		const oldLayout = shape.parse.layout;
		Tempo.#swapLayout(shape);
		if (oldLayout !== shape.parse.layout) needsRebuild = true;

		if (isNotNullish(shape.parse.event)) {
			this[$setEvents](shape, undefined, false);
			needsRebuild = true;
		}
		if (isNotNullish(shape.parse.period)) {
			this[$setPeriods](shape, undefined, false);
			needsRebuild = true;
		}

		if (needsRebuild) {
			setPatterns(shape);
			this[$buildGuard](shape);
		}
		if (shape === _global && !_lifecycle.initialising)
			notifyConfigChange(shape.config);
	}

	/** support "Global Discovery" of user-options */
	/** @internal */
	static [$setDiscovery](shape: Internal.State, discovery?: Internal.Discovery) {
		if (!isObject(discovery)) return {}

		markConfig(discovery);																	// auto-mark the discovery object

		const isSandbox = shape !== _global;
		let opts: Record<string, any> = evaluate(discovery.options, {}) ?? {};

		// 1. Process TimeZones (normalize to lowercase for lookup)
		if (discovery.timeZones) {
			const tzs = Object.fromEntries(
				ownEntries(discovery.timeZones, true)
					.map(([k, v]) => [String(k).toLowerCase(), v])
			);
			if (isSandbox) opts = { ...opts, timeZones: tzs };
			else registryUpdate('TIMEZONE', tzs);
		}

		// 1a. Process MDY settings
		if (discovery.monthDay) {
			let md = discovery.monthDay;
			if (md.timezones) {
				const zones = Object.fromEntries(
					ownEntries(md.timezones, true).map(([k, v]) => {
						const baseName = getLC(String(k))?.baseName;
						return [baseName ?? String(k), v];
					})
				);
				if (isSandbox) md = { ...md, timezones: zones };
				else registryUpdate('MONTH_DAY', { timezones: zones });
			}
			if (!isSandbox) {
				if (md.locales) registryUpdate('MONTH_DAY', { locales: asArray(md.locales) });
				if (md.layouts) registryUpdate('MONTH_DAY', { layouts: asArray(md.layouts) });
			}
			opts = { ...opts, monthDay: md };
		}

		// 1b. Process Internationalization
		if (discovery.intl) opts = { ...opts, intl: discovery.intl };

		// 1c. Process Planner
		if (isObject(discovery.planner)) opts = { ...opts, planner: discovery.planner };

		// 2. Process Terms
		if (discovery.terms)
			this.use(asArray(discovery.terms));

		// 3. Process Registry
		let registryOpts = discovery.registry ?? {};

		if (Object.keys(registryOpts).length > 0) {
			opts = { ...opts, registry: registryOpts };
			if (!isSandbox) {
				if (registryOpts.formats) registryUpdate('FORMAT', registryOpts.formats);
				if (registryOpts.locales) registryUpdate('LOCALE', registryOpts.locales);
				if (registryOpts.numbers) registryUpdate('NUMBER', registryOpts.numbers);
				if (registryOpts.ordinals) registryUpdate('ORDINAL', registryOpts.ordinals);
			}
		}

		// 4. Process Plugins & Plugin Options
		if (discovery.pluginOptions && isPlainObject(discovery.pluginOptions))
			opts = { ...opts, pluginOptions: isPlainObject(opts.pluginOptions) ? { ...opts.pluginOptions, ...discovery.pluginOptions } : discovery.pluginOptions };

		/** @deprecated Providing configuration dictionaries under 'discovery.plugins' is deprecated. Use 'discovery.pluginOptions' instead. */
		if (discovery.plugins && isPlainObject(discovery.plugins) && hasNoneOf(discovery.plugins, 'install', 'key')) {
			opts = {
				...opts,
				plugins: isPlainObject(opts.plugins) ? { ...opts.plugins, ...discovery.plugins } : discovery.plugins,
				pluginOptions: isPlainObject(opts.pluginOptions) ? { ...discovery.plugins, ...opts.pluginOptions } : discovery.plugins,
			};
		}

		// 5. Process Options
		if (discovery.ignore) {
			const ignore = evaluate(discovery.ignore);
			opts = { ...opts, ignore };
		}

		const res = evaluate(opts, {}) ?? {};

		if (shape === _global) {
			this[$buildGuard]();
			setPatterns(shape);
		}

		return res;
	}

	/** @internal */
	static [$buildGuard](targetState?: Internal.State) {
		const state = targetState ?? this[$Internal]();
		const wordsList = [
			...Enum.keys(enums.NUMBER),
			...ownKeys(state.config.registry?.numbers ?? {}, true).filter(isString),
			...Enum.keys(enums.ORDINAL),
			...ownKeys(state.config.registry?.ordinals ?? {}, true).filter(isString),
			...Enum.keys(enums.WEEKDAY),
			...Enum.keys(enums.WEEKDAYS),
			...Enum.keys(enums.MONTH),
			...Enum.keys(enums.MONTHS),
			...Enum.keys(enums.DURATION),
			...Enum.keys(enums.DURATIONS),
			...Enum.keys(enums.TIMEZONE),
			...(state.aliasEngine?.getAliases(undefined, true).map((a: any) => a.name) ?? []),
			...ownKeys(state.parse.ignore),
			...ownKeys(state.parse.snippet),
			...ownKeys(state.parse.layout),
			...[Token.slk],
			...Tempo.#terms.map(t => t.key),
			...Tempo.#terms.map(t => t.scope),
			...Guard,
			...(state.config.registry?.modifiers ? Object.values(state.config.registry.modifiers).flat() : []),
			...ownValues(state.parse.layout, true).flatMap(val => {
				const src = (val as any) instanceof RegExp ? (val as any).source : (isString(val) ? val : '');
				if (!src) return [];
				return src
					.replace(/\{[#]?[\w]+(?:\.[\w]+)*(?:\:[a-zA-Z]+)*\}/g, ' ')
					.replace(/\(\?<[\w]+>/g, ' ')
					.replace(/\\\\/g, '\u0001')
					.replace(/\\\|/g, '\u0000')
					.replace(/[\(\)\?\:\^\$\d\{\}\[\]]/g, ' ')
					.replace(/\\(.)/g, '$1')
					.replace(/\u0001/g, '\\')
					.split(/[\s\|]+/)
					.map((t: string) => t.replace(/\u0000/g, '|'))
					.filter(Boolean)
					.filter((t: string) => t !== '[' && t !== ']');
			})
		];

		const guard = createMasterGuard(wordsList);

		if (targetState) {
			targetState.parse.guard = guard as any;
			(targetState as any)[$guard] = guard;
		} else {
			(this[$Internal]() as any)[$guard] = guard;
			(this[$Internal]().parse as any).guard = guard;
		}

		if (!targetState && this[$Internal]() === _global)
			setPatterns(this[$Internal]());
	}

	/** @internal resolve a global discovery config object by symbol key */
	static #getConfig(sym: symbol) {
		const discovery = (globalThis as Record<symbol, any>)[sym];
		return proxify(omit({ ...discovery, scope: 'discovery' }, 'value'));
	}

	/**
	 * Register discovery configuration with an optional discovery symbol.
	 *
	 * @param discovery - Discovery object defining options, formats, periods, or terms.
	 * @param symbol - Optional symbol identifier under globalThis to attach discovery data.
	 */
	/**
	 * Register discovery configuration with an optional discovery symbol.
	 *
	 * @param discovery - Discovery object defining options, formats, periods, or terms.
	 * @param symbol - Optional symbol identifier under globalThis to attach discovery data.
	 */
	static use(discovery: t.Discovery, symbol?: symbol): typeof Tempo;
	/**
	 * Register an individual plugin or plugin factory.
	 *
	 * @param plugin - The plugin function or definition to register.
	 * @param options - Optional configuration for the plugin.
	 */
	static use<T extends TempoPlugin = TempoPlugin, Opts = any>(plugin: t.PluginEntry<T, Opts>, options?: t.Options): typeof Tempo;
	/**
	 * Register an array of plugins, terms, factories, or tuples.
	 *
	 * @param plugins - An array of plugins, terms, factories, or tuples to register.
	 * @param options - Optional configuration for the plugins.
	 */
	static use(plugins: (t.PluginEntry | any)[], options?: t.Options): typeof Tempo;
	/**
	 * Register multiple plugins or term extensions.
	 *
	 * @param args - A plugin, term, or list of extensions to register.
	 */
	static use(...args: any[]): typeof Tempo;
	static use(...args: any[]): typeof Tempo {
		return usePlugin(this, args);
	}

	/**
	 * 🏭 Sandbox Factory Mode
	 * Create a fresh, isolated Tempo subclass with its own configuration and registries.
	 * Returns a new class that inherits from the caller, but maintains independent state.
	 */
	/**
	 * 🏭 Sandbox Factory & Scoped Execution Mode
	 *
	 * 1. Factory Mode: Derives a fresh, isolated Tempo subclass with its own configuration and registries.
	 *    The returned class implements `Disposable` (`[Symbol.dispose]()`), allowing deterministic cleanup via `using`.
	 *
	 * 2. Scoped Execution Mode: When provided a callback, derives an isolated sandbox, executes the callback,
	 *    and automatically disposes the sandbox upon completion (supporting both synchronous and Promise returns).
	 *
	 * @example
	 * ```ts
	 * // Factory mode with `using`
	 * {
	 *   using sb = Tempo.extend({ discovery: 'test' });
	 *   sb.use(MyPlugin);
	 * }
	 *
	 * // Scoped callback mode
	 * const result = Tempo.extend((sb) => {
	 *   sb.use(MyPlugin);
	 *   return new sb('2026-05-10').format();
	 * });
	 * ```
	 */
	static extend(options?: t.Options): t.TempoSandbox;
	static extend<R>(fn: (sandbox: t.TempoSandbox) => R): R;
	static extend<R>(options: t.Options, fn: (sandbox: t.TempoSandbox) => R): R;
	static extend<R>(arg1?: t.Options | ((sandbox: t.TempoSandbox) => R), arg2?: (sandbox: t.TempoSandbox) => R): t.TempoSandbox | R {
		const factory = getRuntime().modules['SandboxModule'] as typeof createSandbox | undefined;
		if (!isFunction(factory))
			throw new Error('Tempo.extend() requires SandboxModule. Register it via Tempo.use(SandboxModule) or import from "tempo-kit".');

		return factory(this, arg1, arg2);
	}

	/**
	 * Wait for engine readiness.
	 * @returns The final status ('none' in Community Tempo)
	 */
	static async ready(): Promise<string> {
		return 'none';
	}

	/**
	 * Automatically discovers and loads configuration from `tempo.config.*`
	 * before initializing the engine.
	 */
	static async bootstrap(options?: { cwd?: string, configFile?: string }): Promise<typeof Tempo> {
		const cfgMod = getRuntime().modules['ConfigModule'] as { resolveConfig: typeof resolveConfig } | undefined;
		if (!isFunction(cfgMod?.resolveConfig))
			throw new Error('Tempo.bootstrap() requires ConfigModule. Register it via Tempo.use(ConfigModule) or import from "tempo-kit".');
		const config = await cfgMod.resolveConfig(options);
		this.init(config || {});
		await this.ready();
		return this;
	}

	/** Reset Tempo to its default, built-in registration state */
	@Mutable(isTestEnvironment)
	static init(options: t.Options = {}): typeof Tempo {
		if (_lifecycle.initialising) return this;
		_lifecycle.initialising = true;

		try {
			setLogLevel(options.debug ?? Default?.debug ?? LOG.Info);

			const rt = getRuntime();
			const prevCache = rt.state?.cache;
			const isBase = !!this[$IsBase];
			if (isBase) rt.state = undefined;

			const baseState = isBase ? undefined : Object.getPrototypeOf(this)[$Internal]();
			const state = init(options, isBase, baseState, prevCache);
			(state as any)._count = 0;
			if (isBase) {
				_global = state;
			} else {
				ClassStates.set(this, state);
			}

			// 1. Augment the parsing state (non-destructively)
			const parse = state.parse;
			parse.pattern ??= new Map<symbol, RegExp>();
			parse.monthDay = resolveMonthDay(Default.monthDay, enums.MONTH_DAY);
			parse.planner.layoutOrder = asArray<string | symbol>(Default.planner?.layoutOrder ?? (Default as any).layoutOrder);
			parse.planner.preFilter = Boolean(Default.planner?.preFilter ?? (Default as any).preFilter);
			parse.pivot ??= Default.pivot as any;
			parse.mode ??= Default.mode as any;
			parse.lazy = false;

			// 2. Establish context and keys
			const sys = getDateTimeFormat();
			const config = state.config;
			const timeZone = evaluate(config.timeZone, sys.timeZone);
			const calendar = evaluate(config.calendar, sys.calendar);
			let discovery = options.discovery ?? Symbol.keyFor($Tempo) as string;
			const storeKey = options.store || config.store || Symbol.keyFor($Tempo) as string;

			// Normalize discovery to a symbol if it's an object to prevent leakage into config state
			if (isObject(discovery) && !isSymbol(discovery)) {
				const data = discovery;
				discovery = Symbol.for(`tempo.discovery.${_usrCount++}`);
				(globalThis as any)[discovery] = data;
			}
			const normalizedDiscovery = isString(discovery) ? Symbol.for(discovery) : (discovery as symbol);
			const userDiscovery = (globalThis as any)[normalizedDiscovery] as Internal.Discovery;

			// Resolve locale if missing or invalid
			const currentLocale = options.locale ?? config.locale;
			const locale = currentLocale ?? Tempo.#locale();

			if (!hasOwn(config, 'get'))
				defineProp(config, 'get', function (this: any, key: string) { return this[key] }, 'hidden');

			_usrCount = 0;																				// reset user-key counter
			for (const key of Object.keys(Token))									// purge user-allocated Tokens
				if (key.startsWith('usr.'))													// only remove 'usr.' prefixed keys
					delete Token[key];

			getRuntime().termMap.clear();													// clear term lookup map
			registryReset();																			// purge formats and numbers

			const rtModules = getRuntime().modules;
			if (rtModules['$pendingAutoInstallsSource'] && rtModules['$pendingAutoInstallsSource'] !== normalizedDiscovery)
				rtModules['$pendingAutoInstalls'] = [];
			rtModules['$pendingAutoInstallsSource'] = normalizedDiscovery;

			// 3. Apply configuration via unified setters (non-destructive merge)
			this[$setConfig](state, {
				calendar,
				timeZone,
				locale,
				discovery: normalizedDiscovery,
				registry: {
					formats: config.registry?.formats ?? config.formats ?? enums.FORMAT,
					locales: config.registry?.locales ?? config.locales ?? proxify(STATE.LOCALE, 'frozen')
				},
				scope: 'global',
				catch: options.catch ?? config.catch ?? false
			},
				{ store: storeKey, discovery: normalizedDiscovery, scope: 'global' },
				this.readStore(storeKey),														// allow for storage-values to overwrite
				this[$setDiscovery](state, state.pluginsDb as any),	// persistent library extensions
				this[$setDiscovery](state, userDiscovery),					// user Discovery (Configuration bootstrapping)
				options,																						// explicit options from the call
			)

			setLogLevel(state.config.debug ?? options.debug ?? Default?.debug ?? LOG.Info);

			const isInstallable = (item: any) =>
				Array.isArray(item) || isFunction(item) || hasAnyOf(item, 'name', 'key', 'install', sym.$PluginType, 'type');

			const isPlainConfigDict = (item: any) =>
				isPlainObject(item) &&
				!ownKeys(item).some(key => Enum.has(DISCOVERY, key)) &&
				hasNoneOf(item, 'name', 'key', 'install', 'define', sym.$PluginType) &&
				ownKeys(item).length > 0 &&
				ownKeys(item).every(k => isObject(item[k]));

			const isPluginTuple = (item: any): item is [any, Record<string, any>] =>
				Array.isArray(item) &&
				item.length === 2 &&
				!Array.isArray(item[0]) &&
				isInstallable(item[0]) &&
				isPlainObject(item[1]) &&
				!isPlainConfigDict(item[1]) &&
				hasNoneOf(item[1], 'name', 'key', 'install', 'define', sym.$PluginType);

			const extractConfigDicts = (plugins: any): any => {
				if (!Array.isArray(plugins) || isPluginTuple(plugins)) return plugins;
				const remaining: any[] = [];
				for (const item of plugins) {
					if (isPlainConfigDict(item)) {
						state.config.plugins = { ...(state.config.plugins ?? {}), ...item };
						state.config.pluginOptions = { ...(state.config.pluginOptions ?? {}), ...item };
					} else {
						remaining.push(item);
					}
				}
				return remaining;
			};

			if (userDiscovery?.plugins && isInstallable(userDiscovery.plugins)) {
				const installable = extractConfigDicts(userDiscovery.plugins);
				const entries = isPluginTuple(installable) ? [installable] : asArray(installable);
				if (rtModules['$startupHydrating'] || (!rtModules['SandboxModule'] && !rtModules['Tempo'])) {
					const pending = rtModules['$pendingAutoInstalls'] ??= [];
					for (const item of entries) {
						if (!pending.some((p: any) => p === item))
							pending.push(item);
					}
				} else {
					const pending = rtModules['$pendingAutoInstalls'];
					if (Array.isArray(pending) && pending.length > 0) {
						rtModules['$pendingAutoInstalls'] = pending.filter(
							(p: any) => !entries.some((it: any) => it === p),
						);
					}
					this.use(installable);
				}
			}

			if (options.plugins && isInstallable(options.plugins))
				this.use(extractConfigDicts(options.plugins));

			if (Context.type === CONTEXT.Browser || state.config.debug === LOG.Debug)
				logDebug('Tempo:', this.config, state.config);

			setPatterns(state);																		// rebuild the global patterns (Master Guard etc)

			_lifecycle.ready = true;
			_lifecycle.initialising = false;
			_lifecycle.bootstrap = false;
			const pendingReinit = getRuntime().modules['$pendingReinit'];
			const hadPendingReinit = Array.isArray(pendingReinit) && pendingReinit.length > 0;
			if (hadPendingReinit) {
				getRuntime().modules['$pendingReinit'] = [];
				for (const fn of pendingReinit) fn(options);
			}
			if (isBase && !hadPendingReinit)
				notifyConfigChange(state.config);
			return this;
		} catch (err) {
			_lifecycle.ready = false;
			getRuntime().modules['$pendingReinit'] = [];
			throw err;
		} finally {
			_lifecycle.initialising = false;
			_lifecycle.bootstrap = false;
		}
	}

	/** explicitly enable/disable "catch" mode for internal errors */
	static setCatchMode(catchMode: boolean): typeof Tempo {
		this[$setConfig](this[$Internal](), { catch: catchMode });
		return this;
	}

	/** @internal unload a module by name (experimental internal use only) */
	static unloadModule(name: string): typeof Tempo {
		const rt = getRuntime();
		delete rt.modules[name];
		rt.installed.delete(name);
		const baseName = name.endsWith('Module') ? name.slice(0, -6) : name;
		rt.installed.delete(baseName);
		return this;
	}

	/** @internal check if a module is loaded */
	static hasModule(name: string): boolean {
		const rt = getRuntime();
		const mod = name === 'term' ? 'TermsModule' : name;
		return isNotNullish(rt.modules[mod]) || rt.installed.has(mod) || this[$Internal]().pluginsDb.plugins.some(p => p.name === mod);
	}

	/** @internal Reads options from persistent storage (e.g., localStorage). */
	static readStore(key: string = this[$Internal]().config.store || (Symbol.keyFor($Tempo) as string)) {
		return getJsonStorage<t.Options>(key, {}, storageReviver);
	}

	/** @internal Writes configuration into persistent storage. */
	static writeStore(config?: t.Options, key: string = this[$Internal]().config.store || (Symbol.keyFor($Tempo) as string)) {
		return setJsonStorage(key, config, { replacer: storageReplacer });
	}

	/** @internal lookup or registers a new `Symbol` for a given key. */
	static getSymbol(key?: string | symbol) {
		if (isUndefined(key)) {
			const usr = `usr.${++_usrCount}`;											// allocate a prefixed 'user' key
			return Token[usr] = Symbol(usr);											// add to Symbol register
		}

		if (isSymbol(key)) return key;

		if (isString(key) && key.includes('.')) {
			const description = key.split('.').at(-1)!;						// use last segment as description
			return Token[key] ??= Symbol(description);
		}

		return Token[key] ?? Symbol.for(`$Tempo.${key}`);
	}

	/** translates {layout} into an anchored, case-insensitive RegExp. */
	static regexp(layout: string | RegExp, snippet?: Snippet) {
		const state = this[$Internal]();

		if (!state.patternCompiler || state.patternCompiler.state !== state)
			state.patternCompiler = new PatternCompiler({ state });

		return state.patternCompiler.compileRegExp(layout, snippet as any);
	}

	/** @internal Resolve a timezone value/alias against a Tempo host using `#setLocal` dictionary precedence. */
	static #resolveTimeZone(host: typeof Tempo, classState: any, evaluatedTz: Temporal.TimeZoneLike): string {
		const tzString = isObject(evaluatedTz) ? getTemporalIds(evaluatedTz)[0] : String(evaluatedTz);
		const zone = tzString.toLowerCase();
		return (host as any).timeZones?.[zone] ?? classState.config.timeZones?.[zone] ?? enums.TIMEZONE[zone] ?? normalizeUtcOffset(tzString);
	}

	/** @internal Normalize `CompareUnit | CompareOptions` into unit granularity plus optional reference timezone/calendar frame. */
	static #resolveCompareFrame(host: typeof Tempo, unitOrOptions?: t.CompareUnit | t.CompareOptions, catchParse = false) {
		const unit = resolveCompareUnit(unitOrOptions);
		if (!isPlainObject(unitOrOptions)) return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: false };

		const opts = unitOrOptions as t.CompareOptions & Record<string, any>;
		let anchor: Tempo | undefined;
		if (isNotNullish(opts.anchor)) {
			if (host.isTempo(opts.anchor)) {
				anchor = opts.anchor;
			} else if (catchParse) {
				try {
					anchor = new host(opts.anchor as t.DateTime);
				} catch {
					return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
				}
			} else {
				anchor = new host(opts.anchor as t.DateTime);
			}
		}

		let anchorTz: string | undefined;
		let anchorCal: string | undefined;
		if (anchor) {
			let valid = false;
			try {
				valid = Boolean(anchor.isValid);
			} catch (err) {
				if (catchParse) {
					return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
				}
				throw err;
			}
			if (valid) {
				[anchorTz, anchorCal] = getTemporalIds(anchor.toDateTime());
			} else if (catchParse) {
				return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
			}
		}

		const evalTz = evaluate<Temporal.TimeZoneLike>(opts.timeZone ?? opts.timezone ?? opts.TimeZone);
		const evalCal = evaluate<Temporal.CalendarLike>(opts.calendar ?? opts.Calendar);
		const timeZone = isNotNullish(evalTz) ? Tempo.#resolveTimeZone(host, (host as any)[$Internal](), evalTz) : anchorTz;
		const calendar = isNotNullish(evalCal) ? String(evalCal) : anchorCal;

		return { unit, timeZone, calendar, anchor, anchorInvalid: false };
	}

	/** @internal Coerce one comparison operand while honoring explicit zone/calendar vs fallback frame inheritance. */
	static #coerceCompareOperand(
		host: typeof Tempo,
		input: t.DateTime | t.Options | undefined,
		frameZone?: string,
		frameCal?: string,
		targetZone?: string,
		targetCal?: string,
	): Tempo {
		if (isNull(input)) throw new RangeError('Invalid date-time: null');
		if (host.isTempo(input)) return input;
		if ((!frameZone && !frameCal && !targetZone && !targetCal) || isZonedDateTime(input)) return new host(input as t.DateTime);

		const plain = isPlainObject(input);
		const explicitZone = plain ? evaluate((input as any).timeZone ?? (input as any).timezone ?? (input as any).TimeZone) : undefined;
		const explicitCal = plain ? evaluate((input as any).calendar ?? (input as any).Calendar) : undefined;
		const hasExplicitZone = isNotNullish(explicitZone);
		const hasExplicitCal = isNotNullish(explicitCal);
		const fallbackZone = frameZone ?? targetZone;
		// Only inherit the 1st operand's calendar automatically when no explicit timezone was supplied on `input`
		const fallbackCal = frameCal ?? (hasExplicitZone ? undefined : targetCal);

		if (isOptionsObject(input)) {
			const tz = hasExplicitZone ? explicitZone : fallbackZone;
			const cal = hasExplicitCal ? explicitCal : fallbackCal;
			return new host({
				...omit(input as Record<string, any>, 'timeZone', 'timezone', 'TimeZone', 'calendar', 'Calendar'),
				...(isNotNullish(tz) ? { timeZone: tz } : {}),
				...(isNotNullish(cal) ? { calendar: cal } : {}),
			} as t.DateTime);
		}

		const inheritCal = !hasExplicitCal ? fallbackCal : undefined;
		if ((!hasExplicitZone && fallbackZone) || inheritCal) {
			const cleaned = (!hasExplicitZone && plain) ? omit(input as Record<string, any>, 'timeZone', 'timezone', 'TimeZone') : input;
			return new host(cleaned as t.DateTime, {
				...(!hasExplicitZone && fallbackZone ? { timeZone: fallbackZone } : {}),
				...(inheritCal ? { calendar: inheritCal } : {}),
			});
		}

		return new host(input as t.DateTime);
	}

	/** @internal */
	static #coerceComparePair(
		host: typeof Tempo,
		tempo1?: t.DateTime | t.Options,
		tempo2?: t.DateTime | t.Options,
		inheritTargetZone = false,
		frameZone?: string,
		frameCal?: string,
	): [Tempo, Tempo] {
		const one = Tempo.#coerceCompareOperand(host, tempo1, frameZone, frameCal);
		if (host.isTempo(tempo2)) return [one, tempo2];

		const z1 = (inheritTargetZone && !isZonedDateTime(tempo2) && one.isValid) ? one.toDateTime() : undefined;
		const two = Tempo.#coerceCompareOperand(host, tempo2, frameZone, frameCal, z1?.timeZoneId, z1?.calendarId);
		return [one, two];
	}

	/** @internal Evaluate comparison against an already-coerced pair and resolved frame. */
	static #compareWithFrame(one: Tempo, two: Tempo, frame: { unit: ReturnType<typeof resolveCompareUnit>; timeZone?: string | undefined; calendar?: string | undefined; anchor?: Tempo | undefined }): -1 | 0 | 1 {
		if (!frame.unit) return compareValues(one.epoch.ns, two.epoch.ns);

		let z1 = one.toDateTime();
		if (frame.timeZone) z1 = z1.withTimeZone(frame.timeZone);
		if (frame.calendar) z1 = z1.withCalendar(frame.calendar);

		return compareByUnit(z1, two.toDateTime(), frame.unit);
	}

	/**
	 * Compares two `Tempo` instances or date-time values. Returns `-1` (earlier), `0` (equal), or `1` (later).
	 * When `unit` (or `{ unit, timeZone, calendar, anchor }`) is provided, compares at that calendar/time granularity (e.g. `'day'`, `'month'`, `'time'`).
	 */
	static compare(tempo1?: t.DateTime | t.Options, tempo2?: t.DateTime | t.Options, unit?: t.CompareUnit | t.CompareOptions): -1 | 0 | 1 {
		const host: typeof Tempo = isCallable((this as any)?.isTempo) ? this : Tempo;
		const frame = Tempo.#resolveCompareFrame(host, unit);
		if (frame.anchor && !frame.anchor.isValid)
			throw new RangeError('Invalid anchor date-time for Tempo.compare().');

		const [one, two] = Tempo.#coerceComparePair(host, tempo1, tempo2, isNotNullish(frame.unit), frame.timeZone, frame.calendar);
		if (!one.isValid || !two.isValid)
			throw new RangeError('Cannot compare an invalid Tempo date-time.');

		return Tempo.#compareWithFrame(one, two, frame);
	}

	/** @internal Non-throwing comparison returning `-1 | 0 | 1`, or `null` if any operand/anchor/frame is invalid. */
	static #safeCompare(host: typeof Tempo, tempo1?: t.DateTime | t.Options, tempo2?: t.DateTime | t.Options, unit?: t.CompareUnit | t.CompareOptions): -1 | 0 | 1 | null {
		if (isUndefined(unit) && host.isTempo(tempo1) && host.isTempo(tempo2)) {
			try {
				if (!tempo1.isValid || !tempo2.isValid)
					return null;
				return compareValues(tempo1.epoch.ns, tempo2.epoch.ns);
			} catch {
				return null;
			}
		}

		const frame = Tempo.#resolveCompareFrame(host, unit, true);
		if (frame.anchorInvalid)
			return null;

		try {
			const [one, two] = Tempo.#coerceComparePair(host, tempo1, tempo2, isNotNullish(frame.unit), frame.timeZone, frame.calendar);
			if (!one.isValid || !two.isValid)
				return null;

			return Tempo.#compareWithFrame(one, two, frame);
		} catch {
			return null;
		}
	}

	/**
	 * Determines whether two `Tempo` instances or date-time values represent the same instant or matching unit boundary.
	 */
	static equals(tempo1?: t.DateTime | t.Options, tempo2?: t.DateTime | t.Options, unit?: t.CompareUnit | t.CompareOptions): boolean {
		const host: typeof Tempo = isCallable((this as any)?.isTempo) ? this : Tempo;
		return Tempo.#safeCompare(host, tempo1, tempo2, unit) === 0;
	}

	/** @internal Selects the earliest or latest `Tempo` instance from variadic or single-array date-time inputs. */
	static #pickExtreme(host: typeof Tempo, direction: -1 | 1, values: readonly (t.DateTime | t.Options | readonly (t.DateTime | t.Options)[])[]): Tempo | null {
		const list = (values.length === 1 && Array.isArray(values[0]) ? values[0] : values) as readonly (t.DateTime | t.Options)[];
		if (list.length === 0)
			return null;
		const methodName = direction < 0 ? 'min' : 'max';
		const coerce = (val: t.DateTime | t.Options): Tempo => {
			const operand = isOptionsObject(val) && hasOwn(val, 'value') ? val.value : val;
			if (isNull(operand) || isNonFinite(operand) || (isDate(operand) && isNonFinite(operand.getTime())))
				throw new RangeError(`Invalid date-time passed to Tempo.${methodName}().`);
			let inst: Tempo;
			try {
				if (host.isTempo(operand) && !operand.isValid)
					throw new RangeError(`Invalid date-time passed to Tempo.${methodName}().`);
				inst = host.isTempo(val) ? val : new host(val as any);
				if (!inst.isValid)
					throw new RangeError(`Invalid date-time passed to Tempo.${methodName}().`);
				return inst;
			} catch (err) {
				if (err instanceof RangeError) throw err;
				throw new RangeError(`Invalid date-time passed to Tempo.${methodName}().`, { cause: err });
			}
		};
		let best = coerce(list[0]);
		let bestNs = best.epoch.ns;
		for (let i = 1; i < list.length; i++) {
			const curr = coerce(list[i]);
			const currNs = curr.epoch.ns;
			if (compareValues(currNs, bestNs) === direction) {
				best = curr;
				bestNs = currNs;
			}
		}
		return best;
	}

	/** Returns the earliest `Tempo` instance among the provided values (or single array), or `null` when empty. */
	static min(values: readonly (t.DateTime | t.Options)[]): Tempo | null;
	static min(...values: (t.DateTime | t.Options)[]): Tempo | null;
	static min(...values: (t.DateTime | t.Options | readonly (t.DateTime | t.Options)[])[]): Tempo | null {
		const host: typeof Tempo = isCallable((this as any)?.isTempo) ? this : Tempo;
		return Tempo.#pickExtreme(host, -1, values);
	}

	/** Returns the latest `Tempo` instance among the provided values (or single array), or `null` when empty. */
	static max(values: readonly (t.DateTime | t.Options)[]): Tempo | null;
	static max(...values: (t.DateTime | t.Options)[]): Tempo | null;
	static max(...values: (t.DateTime | t.Options | readonly (t.DateTime | t.Options)[])[]): Tempo | null {
		const host: typeof Tempo = isCallable((this as any)?.isTempo) ? this : Tempo;
		return Tempo.#pickExtreme(host, 1, values);
	}

	/** global Tempo configuration */
	static get config() {
		const state = this[$Internal]();

		// Create an object that only contains CONFIG-specific defaults as its prototype,
		// preventing parse-related keys (like planner, monthDay) from leaking into the config state.
		const configDefaults = Object.fromEntries(Object.entries(Default).filter(([key]) => Enum.has(enums.CONFIG, key)));
		const out = Object.create(configDefaults);

		const descriptors = omit(Object.getOwnPropertyDescriptors(state.config), 'value', 'anchor', 'result');

		Object.defineProperties(out, descriptors);
		defineProp(out, 'toJSON', () => Object.fromEntries(Object.entries(out)), 'configurable');
		defineProp(out, sym.$Inspect, () => Object.fromEntries(Object.entries(out)), 'configurable');

		return dynamicProxy(proxify(out)) as t.Internal.Config;
	}

	/** global discovery configuration */
	static get discovery() {
		const discovery = this.config.discovery;
		const sym = isString(discovery) ? Symbol.for(discovery) : discovery;
		return Tempo.#getConfig(sym as symbol);
	}

	/**
	 * Retrieves the merged options for this Tempo class, combining defaults, storage, discovery, and config.
	 * @returns The complete options object for Tempo initialization
	 */
	static get options() {
		const keyFor = this.config.store ?? Symbol.keyFor($Tempo) as string;
		const storage = proxify(Object.assign({ key: keyFor, scope: 'storage' }, omit(Tempo.readStore(keyFor), 'value')));
		return Object.assign({}, this.default, storage, this.discovery, this.config);
	}

	/** Creates a new `Tempo` instance. */
	static from(options?: t.Options): Tempo;
	static from(tempo: t.DateTime | undefined, options?: t.Options): Tempo;
	static from(tempo?: t.DateTime | t.Options, options?: t.Options) { return new this(tempo as NonNullable<t.DateTime>, options); }

	/**
	 * Creates a new `Tempo` instance representing the current date and time.
	 * @param options - Configuration options for this specific instance.
	 */
	static now(options?: Omit<t.Options, 'value'>): Tempo {
		if (isUndefined(options))
			return new this(instant());
		if (!isObject(options))
			throw new TypeError(`Invalid options provided to Tempo.now(). Expected an options object, but received ${typeof options}. Note: In Tempo v5, Tempo.now() is an instance factory and no longer accepts legacy timestamp-unit strings.`);

		const { value: _, ...opts } = options as any;
		return new this(instant(), opts);
	}

	static #getEpoch(inst: { epochMilliseconds: number, epochNanoseconds: bigint }): Readonly<{ ss: number; ms: number; us: number; ns: bigint }> {
		return secure({
			/** seconds since epoch */														ss: Math.trunc(inst.epochMilliseconds / 1_000),
			/** milliseconds since epoch */												ms: inst.epochMilliseconds,
			/** microseconds since epoch */												us: Number(inst.epochNanoseconds / 1_000n),
			/** nanoseconds since epoch */												ns: inst.epochNanoseconds,
		});
	}

	/** static units since Unix epoch */
	static get epoch(): Readonly<{ ss: number; ms: number; us: number; ns: bigint }> {
		return Tempo.#getEpoch(instant());
	}

	/** get the current system Instant */
	static get instant() { return instant(); }

	/** static Tempo.terms (registry) */
	static get terms(): Secure<Omit<TermPlugin, 'define' | 'resolve'>[]> & Readonly<Record<string, Omit<TermPlugin, 'define' | 'resolve'>>> {
		const list = Tempo.#terms.map(({ define, resolve, ...rest }) => {
			const item: any = { ...rest };
			const aliasesSet = new Set<string>();
			for (const a of asArray(item.aliases))
				if (a !== item.key)
					aliasesSet.add(a);

			if (item.scope && item.scope !== item.key)
				aliasesSet.add(item.scope);

			if (aliasesSet.size > 0)
				item.aliases = Array.from(aliasesSet);

			return item;
		});

		// treats `Tempo.terms` as array-like and indexable by key, scope, or alias.
		return cast<Secure<Omit<TermPlugin, 'define' | 'resolve'>[]> & Readonly<Record<string, Omit<TermPlugin, 'define' | 'resolve'>>>>(
			indexedArray(list, key => list.find((t: any) => t.key === key || t.scope === key || asArray(t.aliases).includes(key)))
		);
	}

	/** static Tempo.registry */
	static get registry() {
		return this.config.registry;
	}

	/** Internationalization namespace (info, locale, and cultural metadata) for the global locale */
	static get intl(): TempoIntlNamespace {
		return getIntlNamespace(Tempo.#locale(this.config.locale), this.config.timeZone);
	}

	/** static Tempo properties getter */
	static get properties(): Secure<string[]> {
		return secure(getAccessors(Tempo)
			.filter(acc => getType(acc) !== 'Symbol') as string[]);	// omit any Symbol properties
	}

	/** Tempo initial default settings */
	static get default(): Readonly<t.Config> {
		return cast<Readonly<t.Config>>(Object.freeze({ ...Default, scope: 'default', timeZone: Default.timeZone || enums.TIMEZONE.utc }));
	}

	/**
	 * configuration governing the static 'rules' used when parsing t.DateTime argument
	 */
	static get parse() {
		const parse = this[$Internal]().parse;
		const planner = {
			/** Layout order for parsing */ layoutOrder: [...(parse.planner?.layoutOrder ?? [])],
			/** Pre-filter flag for parsing */ preFilter: parse.planner?.preFilter ?? false
		}
		return secure({
			...omit({ ...parse }, 'token', 'planner'),								// spread primitives like {pivot}
			/** Snippet registry for parsing shortcuts */ snippet: { ...parse.snippet },												// spread nested objects
			/** Layout registry for date/time patterns */ layout: { ...parse.layout },
			/** Event registry for special dates */ event: { ...parse.event },
			/** Period registry for time-of-day aliases */ period: { ...parse.period },
			/** Ignore list for noise words */ ignore: { ...parse.ignore },
			/** Month-day disambiguation settings */ monthDay: clone(parse.monthDay),
			/** Planner configuration for layout selection */ planner,
		});
	}

	/** iterate over Tempo properties */
	static [Symbol.iterator]() {
		return Tempo.properties[Symbol.iterator]();							// static Iterator over array of 'getters'
	}

	/** release global config and reset library to defaults */
	static [Symbol.dispose]() { Tempo.init() }

	/** static Tempo.ignores (registry) */
	static get ignores(): Secure<Ignore> {
		return secure(ownKeys(this[$Internal]().parse.ignore, true) as string[]);
	}

	/** allow instanceof to work across module boundaries via the local brand symbol */
	/** @internal */
	static [$Identity] = true;

	/** Type guard to check if a supplied variable is a valid Tempo instance */
	static isTempo(instance?: unknown): instance is Tempo {
		return isTempo(instance);
	}

	/** check if a supplied variable is a valid Tempo sandbox subclass or instance */
	static isSandbox = isSandbox;

	static {																									// Static initialization block to sequence the bootstrap phase
		// Define the reactive register hook
		getRuntime().setHook($Register, (plugin: TempoPlugin | TempoPlugin[]) => {
			if (!Tempo.isExtending) Tempo.use(plugin)
		});

		onRegistryReset(() => {
			const state = (Tempo as any)[sym.$Internal]();
			// 🏛️ Clear the root engine to avoid stale state and collision warnings during hard resets
			if (state.aliasEngine && state.aliasEngine.depth === 0) {
				state.aliasEngine.clear('evt');
				state.aliasEngine.clear('per');
			}
			(Tempo as any)[$buildGuard]();
			(Tempo as any)[$setEvents](state, undefined, false);
			(Tempo as any)[$setPeriods](state, undefined, false);
			setPatterns(state);
		});

		Tempo.init({});																					// synchronously initialize the library
		getRuntime().logger = logTempo;
	}

	/** constructor tempo */																	#tempo?: t.DateTime;
	/** constructor options */																#options = {} as t.Options;
	/** instantiation Temporal Instant */											#instant?: Temporal.Instant;
	/** underlying Temporal ZonedDateTime */									#zdt!: Temporal.ZonedDateTime;
	/** memoized instance properties */
	#memo: {
		zdt?: {
			tzCal?: [string, string];
			jj?: number;
			epoch?: Readonly<{ ss: number; ms: number; us: number; ns: bigint }>;
			iso?: string;
			isoWeek?: { weekOfYear: number; yearOfWeek: number };
			eraInfo?: { era: string; eraYear: number };
		};
		sphere?: t.COMPASS | undefined;
		geo?: t.GeoConfig | undefined;
		fmt?: Record<string, string | undefined>;
		config?: Readonly<t.Internal.Config>;
		is?: t.TempoPredicates;
	} = {};
	/** indicator that the instance failed to parse */				#errored = false;
	/** structured error details (allocated only on failure) */	#error?: t.TempoErrorInfo;
	/** temporary anchor used during parsing */								#anchor: Temporal.ZonedDateTime | undefined;
	/** mapping of terms to their resolved values */					#term?: any;
	/** a collection of parse rule-matches */									#matches: Internal.MatchResult[] | undefined;
	/** current parsing depth to manage state isolation */		#parseDepth = 0;
	/** current mutation depth to manage infinite recursion */#mutateDepth = 0;
	/** instance values to complement static values */				#local = {
		/** instance configuration */															config: cast<Internal.Config>({ [$LogConfig]: true }),
		/** instance parse rules (only populated if provided) */	parse: { result: [] as Internal.MatchResult[] } as Internal.Parse
	} as Internal.State;

	/** @internal internal key for signaling pre-errored state in constructor */
	static [$errored] = $errored;

	/** @internal */	static [TermError](config: Internal.Config, term: string): void {
		const hint = Tempo.#terms.length === 0 ? ". (No term plugins are registered—did you forget to register TermModule and CivicTerms via Tempo.use([TermModule, CivicTerms])?)" : "";
		const msg = `Unknown Term identifier: ${term}${hint}`;
		logError(msg, config);
	}

	/**
	 * @internal Internal access to instance private state.
	 * This surface is not part of the public contract and is subject to change.
	 */
	[$Internal]() {
		const self: Tempo = unwrap(this);
		const out = {
			get zdt() { return self.#zdt },
			set zdt(val: any) {
				if (self.#zdt !== val) {
					self.#zdt = val;
					delete self.#memo.zdt;
				}
			},
			get errored() { return self.#errored },
			set errored(val: any) {
				self.#errored = val;
				if (val && !self.#error) {
					self.#error = Object.freeze({
						reason: 'unparseable',
						explanation: 'Instance marked invalid',
						input: self.#tempo,
					});
				}
			},
			get parseDepth() { return self.#parseDepth },
			set parseDepth(val: any) { self.#parseDepth = val },
			get mutateDepth() { return self.#mutateDepth },
			set mutateDepth(val: any) { self.#mutateDepth = val },
			get matches() { return self.#matches },
			set matches(val: any) { self.#matches = val },
			get anchor() { return self.#anchor },
			set anchor(val: any) { self.#anchor = val },
			get options() { return self.#options },
			get tempo() { return self.#tempo },
			get now() { return self.#now },
			config: self.#local.config,
			parse: self.#local.parse,
			userProvidedKeys: self.#local.userProvidedKeys,
			pluginsDb: self.#local.pluginsDb,
			aliasEngine: self.#local.aliasEngine,
			_id: (self.#local as any)._id,
			tempoInstance: self,
			CONFIG: enums.CONFIG,
			PARSE: enums.PARSE,
			ZONED_DATE_TIME: enums.ZONED_DATE_TIME
		}

		return Object.setPrototypeOf(out, self.#local);
	}

	/** allow for auto-convert of Tempo to BigInt, Number or String */
	[Symbol.toPrimitive](hint?: 'string' | 'number' | 'default') {
		switch (hint) {
			case 'string': return this.toString();								// iso 8601 string
			case 'number': return this.epoch.ms;									// Unix epoch (milliseconds)
			default: return this.epoch.ns;												// Unix epoch (nanoseconds)
		}
	}

	/** iterate over instance formats */
	[Symbol.iterator]() {
		return ownEntries(this.fmt, true)[Symbol.iterator]();		// instance Iterator over tuple of FormatType[]
	}

	/**
	 * Instantiates a new `Tempo` object with configuration only.
	 *
	 * @param options - Configuration options for this specific instance.
	 */
	constructor(options?: t.Options);
	/**
	 * Instantiates a new `Tempo` object with a value.
	 *
	 * @param tempo - The date-time value to parse.
	 * @param options - Configuration options for this specific instance.
	 */
	constructor(tempo: t.DateTime, options?: t.Options);
	constructor(tempo?: t.DateTime | t.Options, options: t.Options = {}) {
		[this.#tempo, this.#options] = this.#swap(tempo, options);// swap arguments around

		if (isZonedDateTime(this.#tempo)) this.#zdt = this.#tempo;
		this.#setLocal(this.#options);													// parse local options
		this.#options = this.#local.options ?? {};
		this.#anchor = evaluate(this.#options.anchor);
		if (!this.#zdt && isObject(this.#tempo) && isDurationLike(this.#tempo)) {
			this.#zdt = this.#resolveAnchorBasis(this.#anchor)		// relative shorthand for "anchor (or now) plus duration"
				.add(this.#tempo as Temporal.DurationLike);
		}

		const input = String(this.#tempo ?? '');
		const guard = this.#local.parse.guard || this.#Tempo[$guard];
		const { mode } = this.#local.parse;

		// 🏛️ Initialization Strategy ('auto' | 'strict' | 'defer')
		if (mode === enums.MODE.Defer) this.#local.parse.lazy = true;
		else if (mode === enums.MODE.Strict) this.#local.parse.lazy = false;
		else if (isString(this.#tempo) && isText(input) && guard.test(trimAll(input)))
			this.#local.parse.lazy = true;												// auto-switch to lazy-mode for valid strings

		// 🧬 Unified State Hand-off (from clone / mutate)
		const handoff = (this.#options as any)[$Internal];
		if (isObject(handoff)) {
			this.#errored = handoff.errored ?? false;
			this.#mutateDepth = handoff.mutateDepth ?? 0;
			this.#parseDepth = 0;
			this.#matches = handoff.matches;
		} else if ((this.#options as any)[$errored]) {
			this.#errored = true;
			this.#error = Object.freeze({
				reason: 'unparseable',
				explanation: 'Invalid input',
				input: this.#tempo,
			});
		}

		if (!this.#local.parse.lazy) this.#resolve();						// attempt to interpret immediately (if not lazy)

		return Object.freeze(this) as this;
	}

	/** explicitly enable/disable "catch" mode for this instance */
	setCatchMode(catchMode: boolean): this {
		delete this.#memo.config;
		setProperty(this.#local.config, 'catch', catchMode);
		return this;
	}

	/** @internal unload a module by name (experimental internal use only) */
	unloadModule(name: string): this {
		this.#Tempo.unloadModule(name);
		return this;
	}

	/** @internal check if a module is loaded */
	hasModule(name: string): boolean {
		return this.#Tempo.hasModule(name);
	}

	/** @internal Classifies a caught parse error into a machine-readable `InvalidReason`. */
	static #classifyError(err: unknown): t.InvalidReason {
		const msg = String((err as Error)?.message ?? err ?? '').toLowerCase();
		if (msg.includes('time zone') || msg.includes('timezone')) return 'invalid-timezone';
		if (msg.includes('calendar')) return 'invalid-calendar';
		if (err instanceof RangeError || msg.includes('out of range') || msg.includes('invalid range')) return 'out-of-range';
		return 'unparseable';
	}

	/** Resolve the instance to a Temporal.ZonedDateTime (with optional callback) */
	#resolve<T>(cb?: (zdt: Temporal.ZonedDateTime) => T): T | Temporal.ZonedDateTime {
		if (!this.#zdt) {
			try {
				const skip = [this.#local.parse.format, this.#local.parse.term, this.#local.parse.result]
					.filter(isNotNullish);
				this.#zdt = this.#parse(this.#tempo as t.DateTime, this.#anchor);
				if (isUndefined(this.#zdt)) {
					this.#errored = true;
					const msg = `Tempo parse returned undefined for: ${String(this.#tempo)}`;
					this.#error = Object.freeze({
						reason: 'unparseable',
						explanation: 'Tempo parse returned undefined',
						input: this.#tempo,
					});
					logError(msg, this.#local.config);
					this.#zdt = this.#now.toZonedDateTimeISO('UTC');
				}
				delete this.#memo.config;
				secure(this.#local.config);
				secure(this.#local.parse, new WeakSet(skip));
			} catch (err) {
				delete this.#memo.config;
				this.#errored = true;																// mark as errored
				this.#error = Object.freeze({
					reason: Tempo.#classifyError(err),
					explanation: (err as Error)?.message ?? String(err),
					input: this.#tempo,
					cause: err,
				});
				const msg = `Cannot create Tempo: ${(err as Error).message}\n${(err as Error).stack}`;
				if (this.#local.config.catch === true) {
					logError(msg, this.#local.config);				// log as error if in catch-mode
					this.#zdt = this.#now.toZonedDateTimeISO('UTC');
				} else {
					logError((err as Error), this.#local.config, msg);		// log as error then re-throw
					throw err;
				}
			}
		}

		const zdt = isZonedDateTime(this.#zdt) ? this.#zdt : this.#now.toZonedDateTimeISO('UTC');
		return cb?.(zdt) ?? zdt;
	}

	#setLazy(target: any, name: PropertyKey | undefined, define: (keyOnly: boolean) => any, isKeyOnly = false) {
		if (isNotNullish(name) && isNotNullish(define)) {
			const desc = Object.getOwnPropertyDescriptor(target, name);
			if (desc) return ('value' in desc) ? () => desc.value : desc.get;
			let guard = false;
			let memo: any;
			let set = false;

			const get = () => {
				if (guard) return undefined;												// recursion guard
				guard = true;
				try {
					if (!set) {
						try {
							memo = define.call(this, isKeyOnly);				// evaluate the property
						} catch (e: any) {
							const msg = (e?.message ?? '').toLowerCase();
							if (msg.includes('constructor') || msg.includes('class') || (e instanceof TypeError) || isClass(define)) {
								logWarn(`Misidentified class in delegator evaluate: ${String(define)}`, this.#local.config, e.stack ?? e);
								memo = define;
							} else {
								throw e;
							}
						}
						set = true;
						// Promote to own property on target for subsequent calls (memoization) if extensible
						if (Reflect.isExtensible(target))
							defineProp(target, name, memo, ['readonly', 'configurable']);
					}
					return memo;
				}
				finally { guard = false; }
			}

			// shadowing chain (only if extensible)
			if (Reflect.isExtensible(target))
				Object.defineProperty(target, name, { get, enumerable: true, configurable: true });

			return get;																						// return getter closure
		}
		return undefined;
	}

	/** create a Proxy-based delegator that registers lazy properties on-demand */
	#setDelegator(host: Internal.DelegatorHost) {
		const target = Object.create(null);
		const proxy = delegate(target, (key) => {
			if (key === $Discover) return this.#discover(host, target);
			if (!isString(key)) return;

			// discovery phase
			switch (host) {
				case 'fmt': {
					if (!ensureModule(this, 'FormatModule')) return undefined;
					const allFormats = Object.assign({}, enums.FORMAT, this.#local.config.registry?.formats);
					if (isNotNullish(allFormats[key])) {
						// Do not permanently memoize now-relative presets, custom token suppliers, or formats referencing them
						return this.#isDynamicFormat(allFormats, key)
							? this.format(key as t.Format)
							: this.#setLazy(target, key, () => this.format(key as t.Format))?.();
					}
					return undefined;
				}
				case 'term': {
					if (!ensureModule(this, 'TermsModule')) return undefined;

					const terms = this.#getHostTerms();
					const term = terms.find((item: TermPlugin) => item.key === key)
						?? terms.find((item: TermPlugin) => item.scope === key || asArray(item.aliases).includes(key));
					if (term) {
						const isKeyOnly = key === term.key ? Boolean(term.scope) : key !== term.scope;
						const define = (keyOnly: boolean) => {
							try {
								const result = term.define.call(this, keyOnly, undefined, key);
								const termMod = Array.isArray(result) ? getRuntime().modules['TermModule'] as { getTermRange: typeof getTermRange } | undefined : undefined;
								if (Array.isArray(result) && !isFunction(termMod?.getTermRange))
									throw new Error('Range-based terms require TermModule. Register it via Tempo.use(TermModule) or import from "tempo-kit".');
								const res = Array.isArray(result) ? termMod!.getTermRange(this, result, keyOnly) : result;
								return isObject(res) ? secure(res) : res;
							} catch (err: unknown) {
								const error = asError(err);
								if (error.message.includes('Class constructor')) {
									logWarn(`Misidentified class in term definition: ${key}`, this.#local.config, error.stack ?? error);
								} else {
									throw error;
								}
							}

							return undefined;
						}

						return this.#setLazy(target, key, define, isKeyOnly)?.();
					}
					return undefined;
				}
				default: {
					const _exhaustive: never = host;
					return undefined;
				}
			}
		}, 'readonly');

		// Eager support during construction
		if (!this.#local.parse.lazy) this.#discover(host, target);

		return proxy;
	}

	#getHostTerms(): TermPlugin[] {
		return (this.#Tempo[$Internal]?.()?.pluginsDb?.terms ?? getRuntime().state?.pluginsDb?.terms ?? []) as TermPlugin[];
	}

	#isDynamicFormat(allFormats: Record<string, any>, fmtKey: string, seen = new Set<string>()): boolean {
		if (seen.has(fmtKey)) return false;
		seen.add(fmtKey);
		const customTokens = this.#local.config.registry?.tokens;
		if (fmtKey === 'relDay' || fmtKey === 'relTime') return true;
		if (customTokens && hasOwn(customTokens, fmtKey) && isFunction(customTokens[fmtKey])) return true;
		const tmpl = allFormats[fmtKey];
		if (!isString(tmpl)) return false;
		for (const match of tmpl.matchAll(RE_FORMAT_TOKEN)) {
			const tok = match[1];
			if (tok === 'relDay' || tok === 'relTime') return true;
			if (customTokens && hasOwn(customTokens, tok) && isFunction(customTokens[tok])) return true;
			if (hasOwn(allFormats, tok) && this.#isDynamicFormat(allFormats, tok, seen)) return true;
		}
		return false;
	}

	#discover(host: Internal.DelegatorHost, target: any) {
		if (!_lifecycle.ready) return;
		switch (host) {
			case 'fmt': {
				if (!ensureModule(this, 'FormatModule')) return;
				const allFormats = Object.assign({}, enums.FORMAT, this.#local.config.registry?.formats);
				ownKeys(allFormats).forEach(key => {
					if (!isString(key)) return;
					if (this.#isDynamicFormat(allFormats, key)) {
						if (Reflect.isExtensible(target))
							Object.defineProperty(target, key, { get: () => this.format(key as t.Format), enumerable: true, configurable: true });
					} else {
						this.#setLazy(target, key, () => this.format(key as t.Format));
					}
				});
				break;
			}
			case 'term': {
				if (!ensureModule(this, 'TermsModule')) return;
				this.#getHostTerms().forEach(term => {
					const define = (keyOnly: boolean, anchor?: any, alias?: string) => {
						try {
							const result = term.define ? term.define.call(this, keyOnly, anchor, alias) : undefined;
							const termMod = Array.isArray(result) ? getRuntime().modules['TermModule'] as { getTermRange: typeof getTermRange } | undefined : undefined;
							if (Array.isArray(result) && !isFunction(termMod?.getTermRange))
								throw new Error('Range-based terms require TermModule. Register it via Tempo.use(TermModule) or import from "tempo-kit".');
							const res = Array.isArray(result) ? termMod!.getTermRange(this, result, keyOnly, anchor) : result;
							return isObject(res) ? secure(res) : res;
						} catch (err: unknown) {
							const error = asError(err);
							if (error.message.includes('Class constructor')) {
								logWarn(`Misidentified class in term discovery: ${term.key}`, this.#local.config, error.stack ?? error);
							} else {
								throw error;
							}
						}

						return undefined;
					}
					// If the term has a scope, register key as shortform (isKeyOnly=true → returns key string)
					// and scope as longform (isKeyOnly=false → returns full Range with label).
					// If the term has NO scope, the key IS the only accessor — register it as longform
					// (isKeyOnly=false) so format() can access res.label on the returned Range.
					this.#setLazy(target, term.key, (isKey: boolean) => define(isKey, this.toDateTime(), term.key), !!term.scope);
					if (term.scope) this.#setLazy(target, term.scope, (isKey: boolean) => define(isKey, this.toDateTime(), term.scope), false);
					for (const alias of asArray(term.aliases)) {
						if (alias !== term.scope)
							this.#setLazy(target, alias, (isKey: boolean) => define(isKey, this.toDateTime(), alias), true);
					}
				});
				break;
			}
			default: {
				const _exhaustive: never = host;
				break;
			}
		}
	}

	/** 4-digit year (e.g., 2024) */													get yy() { return this.toDateTime().year }
	/** Month number: Jan=1, Dec=12 */												get mm() { return this.toDateTime().month as t.mm }
	/** Day of the month (1-31) */														get dd() { return this.toDateTime().day as t.dd }
	/** Hour of the day (0-23) */															get hh() { return this.toDateTime().hour as t.hh }
	/** Minutes of the hour (0-59) */													get mi() { return this.toDateTime().minute as t.mi }
	/** Seconds of the minute (0-59) */												get ss() { return this.toDateTime().second as t.ss }
	/** Milliseconds of the second (0-999) */									get ms() { return this.toDateTime().millisecond as t.ms }
	/** Microseconds of the millisecond (0-999) */						get us() { return this.toDateTime().microsecond as t.us }
	/** Nanoseconds of the microsecond (0-999) */							get ns() { return this.toDateTime().nanosecond as t.ns }
	/** Fractional seconds (e.g., 0.123456789) */							get ff() { return +(`0.${pad(this.ms, 3)}${pad(this.us, 3)}${pad(this.ns, 3)}`) }
	/** IANA Time Zone ID (e.g., 'Australia/Sydney') */				get tz() { return ((this.#memo.zdt ??= {}).tzCal ??= getTemporalIds(this.toDateTime()))[0] }
	/** Temporal Calendar ID (e.g., 'iso8601' | 'gregory') */	get cal() { return ((this.#memo.zdt ??= {}).tzCal ??= getTemporalIds(this.toDateTime()))[1] }
	/** Era string for the calendar (e.g., 'ce', 'bce') */		get era() { return ((this.#memo.zdt ??= {}).eraInfo ??= getTemporalEra(this.toDateTime())).era; }
	/** Year within the era (positive integer) */							get eon() { return ((this.#memo.zdt ??= {}).eraInfo ??= getTemporalEra(this.toDateTime())).eraYear; }
	/** 4-digit ISO week-numbering year */										get yow() { return ((this.#memo.zdt ??= {}).isoWeek ??= getISOWeekOfYear(this.toDateTime())).yearOfWeek; }
	/** ISO week number of the year */												get woy() { return ((this.#memo.zdt ??= {}).isoWeek ??= getISOWeekOfYear(this.toDateTime())).weekOfYear as t.woy; }
	/** Internationalization namespace (info, locale) */			get intl(): TempoIntlNamespace { return getIntlNamespace(this.locale, this.tz); }
	/** Resolved BCP 47 locale (e.g., 'en-US') */							get locale(): string { return Tempo.#locale(this.#local.config.locale ?? (this as any)[$Internal]().config.locale) }
	#getRawGeo(): t.GeoConfig | undefined {
		const geoMod = getRuntime().modules['GeoModule'] as { getStashedGeo: typeof getStashedGeo } | undefined;
		return this.#local.config.geo
			?? (this as any)[$Internal]().config.geo
			?? geoMod?.getStashedGeo();
	}

	/** Resolved geographic coordinates object ({ latitude, longitude, elevation, sphere, ... }) */
	get geo(): Readonly<t.GeoConfig> {
		if (this.#memo.geo) return this.#memo.geo;
		const rawGeo = this.#getRawGeo();
		return (this.#memo.geo = Object.freeze({
			...rawGeo,
			sphere: this.sphere
		}));
	}
	/** Resolved hemisphere ('north' | 'south' | undefined) */get sphere(): t.COMPASS | undefined {
		if (hasOwn(this.#memo, 'sphere')) return this.#memo.sphere;

		const globalTz = (this as any)[$Internal]().config.timeZone;
		const hasInstanceTzOverride = isNotNullish(this.tz) && String(this.tz).toLowerCase() !== 'utc' && (isUndefined(globalTz) || String(this.tz).toLowerCase() !== String(globalTz).toLowerCase());
		const rawGeo = this.#getRawGeo();
		const lat = rawGeo?.latitude;
		const geoSphere = rawGeo?.sphere;

		const res = evaluate(
			hasOwn(this.#local.options, 'sphere') ? this.#local.options?.sphere : undefined,
			geoSphere,
			isNumber(lat) ? (lat > 0.001 ? 'north' : (lat < -0.001 ? 'south' : 'equator')) : undefined,
			hasInstanceTzOverride ? () => getHemisphere(String(this.tz)) : undefined,
			hasOwn(this.#local.config, 'sphere') ? this.#local.config.sphere : undefined,
			() => (isNotNullish(this.tz) && String(this.tz).toLowerCase() !== 'utc' ? getHemisphere(String(this.tz)) : undefined),
			(this as any)[$Internal]().config.sphere,
			Default.sphere
		);

		return (this.#memo.sphere = res as t.COMPASS | undefined);
	}
	/** Unix timestamp (defaults to milliseconds) */					get ts() { return this.epoch[(this.#local.config.timeStamp ?? 'ms') as t.TimeStamp] }
	/** Short month name (e.g., 'Jan') */											get mmm() { return Enum.keyOf(Tempo.MONTH, this.toDateTime().month as t.Month) }
	/** Full month name (e.g., 'January') */									get mon() { return Enum.keyOf(Tempo.MONTHS, this.toDateTime().month as t.Month) }
	/** Short weekday name (e.g., 'Mon') */										get www() { return Enum.keyOf(Tempo.WEEKDAY, this.toDateTime().dayOfWeek as t.Weekday) }
	/** Full weekday name (e.g., 'Monday') */									get wkd() { return Enum.keyOf(Tempo.WEEKDAYS, this.toDateTime().dayOfWeek as t.Weekday) }
	/** iso weekday number: Mon=1, Sun=7 */										get dow() { return this.toDateTime().dayOfWeek as t.Weekday }
	/** Day of year: 1-366 */																	get doy() { return this.toDateTime().dayOfYear }
	/** Days in current month, using instance calendar. */		get dim() { return this.toDateTime().daysInMonth }
	/** Days in current year, using instance calendar. */			get diy() { return this.toDateTime().daysInYear }
	/** Julian day number for the local ISO calendar date. */	get jj() { return ((this.#memo.zdt ??= {}).jj ??= toJulianDay(this.toPlainDate().withCalendar('iso8601'))); }
	/** Standard ISO 8601 string in UTC */										get iso() { return ((this.#memo.zdt ??= {}).iso ??= this.toDateTime().toInstant().toString()); }
	/** `true` if the underlying date-time is valid. */				get isValid() { return this.#resolve(zdt => !this.#errored && isZonedDateTime(zdt)); }
	/** Structured parse error metadata, or `undefined` when valid. */
	get error(): t.TempoErrorInfo | undefined {
		this.#resolve();
		return this.#error;
	}

	/** current Tempo configuration */
	get config(): Readonly<t.Internal.Config> {
		if (this.#zdt && this.#memo.config) return this.#memo.config;

		const global = (this as any)[$Internal]().config;
		const out = markConfig(Object.create(global));
		Object.entries(this.#local.config).forEach(([k, v]) => setProperty(out, k, v));

		Object.defineProperty(out, 'sphere', {
			get: () => this.sphere,
			enumerable: true, configurable: true
		});

		Object.defineProperty(out, 'toJSON', {
			value: () => Object.fromEntries(											// bare-bones: only show local overrides
				Object.entries(out)),																// proxify sees own toJSON, skips allObject
			enumerable: false, configurable: true
		});

		const configProxy = dynamicProxy(proxify(out, 'readonly')) as Readonly<t.Internal.Config>;
		if (this.#zdt) this.#memo.config = configProxy;
		return configProxy;
	}

	/** Instance-specific parse rules (merged with global) */
	get parse(): Internal.Parse {
		const self: Tempo = unwrap(this);
		self.#resolve();

		// Return a shadowed view so we can safely inject matches without breaking the freeze on the original state
		const out = Object.create(self.#local.parse);

		// Explicitly surface key debug properties as "own" properties for better visibility in consoles/REPLs
		const keys = ['anchor', 'isAnchored', 'mode', 'lazy', 'pivot'] as const;
		for (const key of keys) {
			if (self.#local.parse[key] !== undefined)
				defineProp(out, key, self.#local.parse[key], ['readonly', 'configurable']);
		}

		// Always surface the result (prioritizing current operation matches)
		defineProp(out, 'result', self.#matches ?? self.#local.parse.result ?? [], ['readonly', 'configurable']);

		return out as t.Internal.Parse;
	}

	/** returns the underlying Temporal.ZonedDateTime */			get zdt(): Temporal.ZonedDateTime { return this.toDateTime(); }
	/** Keyed results for all resolved terms */								get term(): TempoTermRegistry { return this.#term ??= this.#setDelegator('term'); }
	/** Formatted results for all pre-defined format codes */ get fmt(): Record<string, string | undefined> { return this.#memo.fmt ??= this.#setDelegator('fmt'); }
	/** units since epoch for this date-time instance */			get epoch() { return ((this.#memo.zdt ??= {}).epoch ??= Tempo.#getEpoch(this.toDateTime())); }

	/**
	 * @Immutable class decorators wrap the class but leave internal lexical bindings pointing to the original, undecorated class.
	 * To ensure new instances returned by instance methods are properly frozen,
	 * we must instantiate internally from the decorated wrapper (which is bound to `this.constructor`)
	 * rather than using `new Tempo(..)`.
	 */
	/** @internal */																					get #Tempo() { return this.constructor as typeof Tempo; }
	/** @internal */																					get #now(): Temporal.Instant { return this.#instant ??= instant(); }

	/** Format a `Tempo` or `Temporal` value (attached when `FormatModule` is installed). */
	declare static format: (obj?: any, fmt?: any, options?: any) => any;

	/** apply a custom format. */															format(fmt?: any, options?: any): string { return this.#resolve(() => interpret(this, 'FormatModule', () => `{${String(fmt)}}`, false, fmt, options)) as string; }
	/** time duration until another date-time */
	until(dateTimeOrOpts?: t.DateTime | t.Options, opts?: t.Options): t.Duration;
	until(unit: t.Unit, opts?: t.Options): number;
	until(dateTimeOrOpts: t.DateTime | t.Options, unit: t.Unit): number;
	until(arg0?: any, arg1?: any): any { return this.#resolve(() => interpret(this, 'DurationModule', undefined, false, 'until', arg0, arg1) ?? this); }

	/** time elapsed since another date-time */
	since(dateTimeOrOpts?: t.DateTime | t.Options, opts?: t.Options): t.Duration;
	since(unit: t.Unit, opts?: t.Options): number;
	since(dateTimeOrOpts: t.DateTime | t.Options, unit: t.Unit): number;
	since(arg0?: any, arg1?: any): any { return this.#resolve(() => interpret(this, 'DurationModule', undefined, false, 'since', arg0, arg1) ?? this); }

	/** returns a new `Tempo` with specific duration added. */add(tempo?: t.MutateAdd, options?: t.Options): Tempo { return this.#resolve(() => interpret(this, 'MutateModule', 'add', false, tempo, options) ?? this); }
	/** @hidden */																						plus(tempo?: t.MutateAdd, options?: t.Options): Tempo { return this.add(tempo, options); }
	/** returns a new `Tempo` with specific duration subtracted. */subtract(tempo?: t.MutateAdd, options?: t.Options): Tempo { return this.#resolve(() => interpret(this, 'MutateModule', 'subtract', false, tempo, options) ?? this); }
	/** @hidden */																						sub(tempo?: t.MutateAdd, options?: t.Options): Tempo { return this.subtract(tempo, options); }
	/** @hidden */																						minus(tempo?: t.MutateAdd, options?: t.Options): Tempo { return this.subtract(tempo, options); }
	/** returns a new `Tempo` with specific offsets. */				set(tempo?: t.MutateSet, options?: t.Options): Tempo { return this.#resolve(() => interpret(this, 'MutateModule', 'set', false, tempo, options) ?? this); }
	/** @hidden */																						with(tempo?: t.MutateSet, options?: t.Options): Tempo { return this.set(tempo, options); }

	/** checks whether this `Tempo` matches `now` at the requested unit or options precision. */
	equals(unitOrOptions: t.CompareUnit | t.CompareOptions): boolean;
	/** checks whether this `Tempo` matches another date-time value (at full instant or optional unit precision). */
	equals(other?: t.DateTime | t.Options, unit?: t.CompareUnit | t.CompareOptions): boolean;
	equals(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions, unit?: t.CompareUnit | t.CompareOptions): boolean {
		const host: typeof Tempo = isCallable((this?.constructor as any)?.equals) ? (this.constructor as typeof Tempo) : Tempo;
		if (isUndefined(unit) && (isCompareUnit(otherOrUnit) || (isPlainObject(otherOrUnit) && 'unit' in otherOrUnit && !('value' in otherOrUnit))))
			return host.equals(this, undefined, otherOrUnit as t.CompareUnit | t.CompareOptions);
		return host.equals(this, otherOrUnit as t.DateTime | t.Options, unit);
	}

	/** Clamps this `Tempo` inclusively to an `Interval`. */
	clamp(interval: t.Interval): Tempo;
	/** Clamps this `Tempo` inclusively to `[min, max]`, auto-swapping reversed bounds. Pass `null` for an unbounded side. */
	clamp(min: t.DateTime | t.Options | null | undefined, max?: t.DateTime | t.Options | null | undefined): Tempo;
	clamp(minOrInterval: t.Interval | t.DateTime | t.Options | null | undefined, max?: t.DateTime | t.Options | null | undefined): Tempo {
		const host: typeof Tempo = isCallable((this?.constructor as any)?.isTempo) ? (this.constructor as typeof Tempo) : Tempo;
		const IntervalCtor = getRuntime().modules['Interval'];
		let rawMin = minOrInterval as t.DateTime | t.Options | null | undefined;
		let rawMax = max;
		if (IntervalCtor?.isInterval?.(minOrInterval)) {
			rawMin = (minOrInterval as t.Interval).start;
			rawMax = (minOrInterval as t.Interval).end;
		}
		if (!this.isValid)
			throw new RangeError('Cannot clamp an invalid Tempo date-time.');
		const minIsWrapped = isOptionsObject(rawMin) && hasOwn(rawMin, 'value');
		const maxIsWrapped = isOptionsObject(rawMax) && hasOwn(rawMax, 'value');
		const minOperand = minIsWrapped ? (rawMin as t.Options).value : rawMin;
		const maxOperand = maxIsWrapped ? (rawMax as t.Options).value : rawMax;
		if (isNonFinite(minOperand) || (minIsWrapped && isNull(minOperand)) || (isDate(minOperand) && isNonFinite(minOperand.getTime())))
			throw new RangeError('Invalid minimum bound for Tempo.clamp().');
		if (isNonFinite(maxOperand) || (maxIsWrapped && isNull(maxOperand)) || (isDate(maxOperand) && isNonFinite(maxOperand.getTime())))
			throw new RangeError('Invalid maximum bound for Tempo.clamp().');
		const resolveBound = (raw: any, operand: any, label: string): Tempo | null => {
			if (!isNotNullish(raw))
				return null;
			try {
				if (host.isTempo(operand) && !operand.isValid)
					throw new RangeError(`Invalid ${label} bound for Tempo.clamp().`);
				const inst = host.isTempo(raw) ? raw : new host(raw as any);
				if (!inst.isValid)
					throw new RangeError(`Invalid ${label} bound for Tempo.clamp().`);
				return inst;
			} catch (err) {
				if (err instanceof RangeError) throw err;
				throw new RangeError(`Invalid ${label} bound for Tempo.clamp().`, { cause: err });
			}
		};
		let minT = resolveBound(rawMin, minOperand, 'minimum');
		let maxT = resolveBound(rawMax, maxOperand, 'maximum');
		if (minT && maxT && minT.epoch.ns > maxT.epoch.ns)
			[minT, maxT] = [maxT, minT];
		const selfNs = this.epoch.ns;
		if (minT && selfNs < minT.epoch.ns) return minT;
		if (maxT && selfNs > maxT.epoch.ns) return maxT;
		return this;
	}

	/** lazy-memoized relational, calendar-state, and custom predicate namespace */
	get is(): t.TempoPredicates {
		const host: typeof Tempo = isCallable((this?.constructor as any)?.isTempo) ? (this.constructor as typeof Tempo) : Tempo;
		return this.#memo.is ??= createPredicates(this, host, this.#local.config, Tempo.#safeCompare);
	}

	/** returns the underlying Temporal.ZonedDateTime */			toDateTime() { return this.#resolve() as Temporal.ZonedDateTime; }
	/** returns a Temporal.PlainDate representation */				toPlainDate() { return this.toDateTime().toPlainDate() }
	/** returns a Temporal.PlainTime representation */				toPlainTime() { return this.toDateTime().toPlainTime() }
	/** returns a Temporal.PlainDateTime representation */		toPlainDateTime() { return this.toDateTime().toPlainDateTime() }
	/** returns the underlying Temporal.Instant */						toInstant() { return this.toDateTime().toInstant() }

	/** the current system time localized to this instance. */toNow() {
		const [tz, cal] = getTemporalIds(this.#local.config.timeZone, this.#local.config.calendar);
		return instant().toZonedDateTimeISO(tz).withCalendar(cal);
	}
	/** the date-time as a standard `Date` object. */					toDate() { return new Date(this.toDateTime().round({ smallestUnit: enums.ELEMENT.ms }).epochMilliseconds) }
	/** Custom JSON serialization for `JSON.stringify`. */		toJSON() { return { ...this.#local.config, value: this.toString() } }
	/** iso8601 string representation of the date-time. */		toString() {
		return (this.isValid && !this.#errored)
			? this.toPlainDateTime().toString({ calendarName: 'never' })
			: String(this.#tempo ?? '');
	}

	/** setup local 'config' and 'parse' rules (prototype-linked to global) */
	#setLocal(rawOptions: t.Options = {}) {
		const classState = (this.#Tempo as any)[$Internal]();
		const storeKey = rawOptions.store;
		const storeOptions = storeKey ? (this.#Tempo as any).readStore(storeKey) : {};
		const options: t.Options = { ...storeOptions, ...rawOptions };

		this.#local = Object.create(classState);
		const self = unwrap(this);
		this.#local.config = markConfig(Object.create(classState.config));
		if (classState.config.registry) this.#local.config.registry = Object.create(classState.config.registry);

		Object.assign(this.#local.config, { scope: 'local' });
		this.#local.userProvidedKeys = new Set(classState.userProvidedKeys);

		// Evaluate and snapshot dynamic context suppliers for this specific Tempo instance
		const rawTz = options.timeZone ?? (options as any).timezone ?? (options as any).TimeZone;
		const explicitTz = evaluate<Temporal.TimeZoneLike>(rawTz);
		const evaluatedTz = explicitTz ?? evaluate<Temporal.TimeZoneLike>(classState.config.timeZone);
		let resolvedZone: string | undefined;
		if (isNotNullish(evaluatedTz)) {
			resolvedZone = Tempo.#resolveTimeZone(this.#Tempo, classState, evaluatedTz);
			setProperty(this.#local.config, 'timeZone', resolvedZone);
			if (isNotNullish(explicitTz)) this.#local.userProvidedKeys.add('timeZone');
		}

		const rawCal = options.calendar ?? (options as any).Calendar;
		const explicitCal = evaluate<Temporal.CalendarLike>(rawCal);
		const evaluatedCal = explicitCal ?? evaluate<Temporal.CalendarLike>(classState.config.calendar);
		if (isNotNullish(evaluatedCal))
			setProperty(this.#local.config, 'calendar', String(evaluatedCal));

		let finalLocale: string | readonly string[] | undefined;
		const rawLoc = options.locale ?? (options as any).Locale;
		const explicitLoc = evaluate(rawLoc);
		const evaluatedLoc = explicitLoc ?? evaluate(classState.config.locale);
		if (isNotNullish(evaluatedLoc)) {
			finalLocale = resolveLocale(evaluatedLoc);
			if (finalLocale) setProperty(this.#local.config, 'locale', finalLocale);
			if (isNotNullish(explicitLoc)) this.#local.userProvidedKeys.add('locale');
		}

		let explicitSphere: t.COMPASS | undefined;
		let evalSphere: t.COMPASS | undefined;
		const rawSphere = options.sphere ?? (options as any).Sphere ?? options.geo?.sphere;
		if (isNotNullish(rawSphere)) {
			explicitSphere = evaluate(rawSphere) as t.COMPASS;
			evalSphere = explicitSphere;
			setProperty(this.#local.config, 'sphere', evalSphere);
			this.#local.userProvidedKeys.add('sphere');
		} else if (classState.userProvidedKeys?.has('sphere')) {
			evalSphere = evaluate(classState.config.sphere);
			setProperty(this.#local.config, 'sphere', evalSphere);
		}

		const geoMod = getRuntime().modules['GeoModule'] as { coerceGeo: typeof coerceGeo } | undefined;
		const explicitGeo = geoMod?.coerceGeo(options);
		if (isNotNullish(explicitGeo)) {
			setProperty(this.#local.config, 'geo', explicitGeo);
			this.#local.userProvidedKeys.add('geo');
			if (isUndefined(evalSphere) && isNotNullish(explicitGeo.sphere)) {
				evalSphere = explicitGeo.sphere as t.COMPASS;
				setProperty(this.#local.config, 'sphere', evalSphere);
			}
		} else if (classState.userProvidedKeys?.has('geo')) {
			setProperty(this.#local.config, 'geo', classState.config.geo);
		}

		const optionsSnapshot = {
			...options,
			...(isNotNullish(explicitTz) ? { timeZone: resolvedZone } : {}),
			...(isNotNullish(explicitCal) ? { calendar: String(evaluatedCal) } : {}),
			...(isNotNullish(explicitLoc) ? { locale: finalLocale } : {}),
			...(isNotNullish(explicitSphere) ? { sphere: explicitSphere } : {}),
			...(isNotNullish(explicitGeo) ? { geo: explicitGeo } : {}),
		};

		this.#local.options = optionsSnapshot;

		this.#local.parse = markConfig(Object.create(classState.parse));
		this.#local.parse.event = { ...classState.parse.event };
		this.#local.parse.period = { ...classState.parse.period };
		this.#local.parse.snippet = { ...classState.parse.snippet };
		this.#local.parse.planner = {
			...(classState.parse.planner.layoutOrder ? { layoutOrder: [...asArray<string | symbol>(classState.parse.planner.layoutOrder)] } : {}),
			...(isNotNullish(classState.parse.planner.preFilter) ? { preFilter: Boolean(classState.parse.planner.preFilter) } : {}),
		};
		this.#local.parse.monthDay = {
			...classState.parse.monthDay,
			locales: [...asArray(classState.parse.monthDay.locales)],
			layouts: [...asArray(classState.parse.monthDay.layouts)],
			timezones: { ...classState.parse.monthDay.timezones },
			...(classState.parse.monthDay.resolvedLocales ? {
				resolvedLocales: classState.parse.monthDay.resolvedLocales.map((l: any) => ({ ...l, timeZones: [...l.timeZones] }))
			} : {})
		};
		setProperty(this.#local.parse, 'result', [...(options.result ?? [])]);

		defineProp(this.#local, 'tempoInstance', self, 'configurable'); // Link this instance to its state for static alias access

		(this.#Tempo as any)[$setConfig](this.#local, optionsSnapshot);				// set #local config
	}

	/** parse DateTime input */
	#parse(tempo: t.DateTime, dateTime?: Temporal.ZonedDateTime, term?: string): Temporal.ZonedDateTime {
		if (!ensureModule(this, 'ParseModule', true)) return this.#fallbackParse(tempo, dateTime, term);

		const res = interpret(this, 'ParseModule', 'parse', false, tempo, dateTime, term);
		if (isUndefined(res)) {
			const msg = `ParseModule error. Could not parse ${String(tempo)}`;
			logError(msg, this.#local.config);
			return undefined as any;
		}
		if (hasOwn(res, 'value')) {
			return res.value ?? (undefined as any);
		}
		return res;
	}

	#fallbackParse(tempo: t.DateTime, dateTime?: Temporal.ZonedDateTime, term?: string): Temporal.ZonedDateTime {
		if (isZonedDateTime(tempo)) return tempo;
		if (isTempo(tempo)) return tempo.toDateTime();
		if (isInstant(tempo)) return tempo.toZonedDateTimeISO(this.#local.config.timeZone);
		if (isString(tempo)) {
			try {
				const tz = (this.#local.config.timeZone as string) ?? 'UTC';
				if ((tempo as string).includes('[')) return Temporal.ZonedDateTime.from(tempo as string);
				if (RE_ISO_INSTANT_OFFSET.test(tempo as string)) return Temporal.Instant.from(tempo as string).toZonedDateTimeISO(tz);
				return Temporal.PlainDateTime.from(tempo as string).toZonedDateTime(tz);
			} catch { /* ignore and throw below */ }
		}
		if (isUndefined(tempo) || isEmpty(tempo)) return dateTime ?? instant().toZonedDateTimeISO(this.#local.config.timeZone);

		const msg = 'Tempo ParseModule not loaded. Did you forget to Tempo.use(ParseModule)?';
		logError(msg, this.#local.config);
		return undefined as any;
	}

	#resolveAnchorBasis(anchor: unknown): Temporal.ZonedDateTime {
		if (isTempo(anchor)) return anchor.toDateTime();
		if (isZonedDateTime(anchor)) return anchor;
		if (isNotNullish(anchor)) return new this.#Tempo(anchor as any, this.#options).toDateTime();
		return this.#now.toZonedDateTimeISO(this.#local.config.timeZone);
	}

	/** resolve constructor / method arguments */
	#swap(tempo?: t.DateTime | t.Options, options: t.Options = {}): [t.DateTime | undefined, t.Options] {
		if (isTempo(tempo))
			// preserve parse result history when creating new instance from an existing one
			return [tempo, Object.assign({ result: [...tempo.parse.result] }, options)];

		let mappedTempo = tempo as t.DateTime;
		if (isObject(tempo) && isDurationLike(tempo)) {
			const record = { ...cast<Record<string, unknown>>(tempo) };
			let hasMapped = false;
			for (const [k, v] of Object.entries(record)) {
				const resolved = Enum.has(enums.ELEMENT, k) ? `${enums.ELEMENT[k as t.Element]}s` : undefined;
				if (resolved) {
					record[resolved] = v;
					delete record[k];
					hasMapped = true;
				}
			}
			if (hasMapped) mappedTempo = record as t.DateTime;
		}

		return isOptionsObject(mappedTempo)
			? [mappedTempo.value, Object.assign({}, mappedTempo)]
			: [mappedTempo, options];
	}

}

/** Check if we've been given a Tempo Options object */
function isOptionsObject(arg: any): arg is t.Options {
	if (!isPlainObject(arg)) return false;

	const keys = ownKeys(arg);																// if it contains any 'mutation' keys, then it's not (just) an options object
	if (keys.some(key => Enum.has(enums.MUTATION, key)))
		return false;

	// 2. If it contains any recognized Date/Time value keys (e.g. year, month, day, hours, minutes), it's likely an input value
	if (keys.some(key => (Enum.has(enums.ZONED_DATE_TIME, key) && !Enum.has(enums.CONFIG, key)) || Enum.has(enums.DURATIONS, key)))
		return false;

	// 3. If it contains any recognized Config or Parse keys, it's definitely an options object
	if (keys.some(key => Enum.has(enums.CONFIG, key) || Enum.has(enums.PARSE, key)))
		return true;

	// 4. Otherwise, it is a plain object (possibly empty), so we treat it as an options object
	return true;
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

/**
 * Keyed lookup surface for resolved term values returned by Tempo.term.
 */
export interface TempoTermRegistry {
	[key: string]: any;
}

// Keep in sync with `namespace Tempo` in `./lite.index.ts`.
export namespace Tempo {
	/** Represents any value that can be parsed as a date/time */
	export type DateTime = t.DateTime;
	/** String or RegExp pattern for matching dates/times */
	export type Pattern = t.Pattern;
	/** Function or string logic for event/period evaluation */
	export type Logic = t.Logic;
	/** Pair of values for date ranges */
	export type Pair = t.Pair;
	/** Regex capture groups from pattern matching */
	export type Groups = t.Groups;

	/** Base configuration options for Tempo */
	export interface BaseOptions extends t.Internal.BaseOptions { }
	/** Full configuration options for Tempo */
	export type Options = t.Options;
	/** Formatting options for date/time display */
	export interface FormatOptions extends t.FormatOptions { }

	/** Configuration to use for #until() and #since() argument */
	export type Unit = t.Unit;
	/** Supported unit granularity for Tempo.compare() and .equals() */
	export type CompareUnit = t.CompareUnit;
	/** Options controlling comparison granularity in Tempo.compare() and .equals() */
	export type CompareOptions = t.CompareOptions;
	/** Options controlling comparison granularity in Tempo.equals() and .equals() */
	export type EqualOptions = t.EqualOptions;
	/** Interval and range boundary inclusivity modes (`'[)' | '[]' | '()' | '(]'`) */
	export type Bounds = t.Bounds;
	/** Interval and range boundary inclusivity enum type */
	export type BOUNDS = t.BOUNDS;
	/** Options for `t.is.between()` controlling unit granularity, anchor frame, and boundary inclusivity */
	export type BetweenOptions = t.BetweenOptions;
	/** Range-like input accepted by `t.is.between(range, options?)` */
	export type BetweenRange = t.BetweenRange;
	/** Custom predicate function registered via `config.registry.predicates` */
	export type PredicateFn<Args extends any[] = any[]> = t.PredicateFn<Args>;
	/** Frozen predicate namespace exposed on `Tempo` instances via `t.is` */
	export type Predicates = t.TempoPredicates;
	/** Options for calculating duration until/since another date */
	export type Until = t.Until;
	/** Mutation operations for date/time modification */
	export type Mutate = t.Mutate;
	/** Set operations for setting specific date/time values */
	export type Set = t.MutateSet;
	/** Add operations for adding durations to date/time */
	export type Add = t.MutateAdd;

	/** Collection of format string templates */
	export type Formats = t.Formats;
	/** A single format string template name */
	export type Format = t.Format;
	/** Registry of format strings */
	export type FormatRegistry = t.FormatRegistry;

	/** Temporal direction modifier (next, last, this, etc.) */
	export type Modifier = t.Modifier;
	/** Relative temporal expression (e.g., 'next week', '2 days ago') */
	export type Relative = t.Relative;

	/** Month numeric value (1-12) */
	export type mm = t.mm;
	/** Hour numeric value (0-23) */
	export type hh = t.hh;
	/** Minute numeric value (0-59) */
	export type mi = t.mi;
	/** Second numeric value (0-59) */
	export type ss = t.ss;
	/** Millisecond numeric value */
	export type ms = t.ms;
	/** Microsecond numeric value */
	export type us = t.us;
	/** Nanosecond numeric value */
	export type ns = t.ns;

	/** Timestamp precision unit (ss, ms, us, ns) */
	export type TimeStamp = t.Internal.TimeStamp;
	/** Temporal duration object */
	export type Duration = t.Duration;

	/** Weekday enumeration (short form) */
	export type WEEKDAY = t.WEEKDAY;
	/** Weekday enumeration (long form) */
	export type WEEKDAYS = t.WEEKDAYS;
	/** Month enumeration (short form) */
	export type MONTH = t.MONTH;
	/** Month enumeration (long form) */
	export type MONTHS = t.MONTHS;
	/** Duration in seconds */
	export type DURATION = t.DURATION;
	/** Duration in milliseconds */
	export type DURATIONS = t.DURATIONS;
	/** Cardinal directions */
	export type COMPASS = t.COMPASS;
	/** Calendar seasons */
	export type SEASON = t.SEASON;
	/** Date-time element tokens */
	export type ELEMENT = t.ELEMENT;

	/** Weekday numeric value */
	export type Weekday = t.Weekday;
	/** Month numeric value */
	export type Month = t.Month;
	/** Date-time element name */
	export type Element = t.Element;

	/**
	 * Helper function signature for creating Tempo instances with flexible parameter order.
	 * @template T Return type
	 */
	export interface Params<T> extends t.Params<T> { }
}

/** Check if a supplied value is a valid Tempo instance */
export { isTempo };

/** Check if a supplied value is a valid Tempo sandbox subclass or instance */
export { isSandbox };
