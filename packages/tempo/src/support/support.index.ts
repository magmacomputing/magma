/**
 * Internal Support & Diagnostics
 * 
 * Centralizes the internal support infrastructure (enums, symbols, logging, configurations).
 * These exports are primarily consumed by core modules or advanced Plugin API integrations.
 */
export {
	Enum,
	enums,
	STATE,
	DEFAULTS,
	REGISTRIES,
	DISCOVERY,
	MODE,
	CACHE,
	BOUNDS,
	COMPASS,
	WEEKDAY,
	WEEKDAYS,
	MONTH,
	MONTHS,
	DURATION,
	DURATIONS,
	SEASON,
	ELEMENT,
	FORMAT,
	NUMBER,
	ORDINAL,
	LIMIT,
	TIMEZONE,
	MUTATION,
	ZONED_DATE_TIME,
	CONFIG,
	PARSE,
	MONTH_DAY,
} from './support.enum.js';

export { markConfig, markExtensible, markSymbol } from '#library/symbol.library.js';
export { BoundedCache } from '#library/cache.class.js';
export { sym, isTempo, isSandbox, Token, TermError, TermHook, type TempoBrand } from './support.symbol.js';
export { $Tempo, $Register, $Interpreter, $guard, $errored, $Internal, $Bridge, $RuntimeBrand, $Descriptor, $setConfig, $setDiscovery, $setEvents, $setPeriods, $setAliases, $buildGuard, $IsBase, $Identity, $LogConfig, $Discover, $Sandbox } from './support.symbol.js';
export { registryUpdate, registryReset, onRegistryReset, onConfigChange, notifyConfigChange } from './support.register.js';
export { getRuntime, resetRuntime, TempoRuntime, _lifecycle, ClassStates } from './support.runtime.js';
export { usePlugin, drainPendingAutoInstalls, reinitPreservingState } from './support.plugin.js';
export { Match, Snippet, Layout, Event, Period, Ignore, Guard, Default } from './support.default.js';
export { SCHEMA, getLargestUnit, isCompareUnit, resolveCompareUnit, logError, logWarn, logDebug, logTrace, setLogLevel, logTempo, hasNativeFormatBraces, applyMeridiem, MOMENT_DIALECTS, LDML_DIALECTS, raise } from './support.util.js';
export { setPatterns } from '../engine/engine.pattern.js';
export { init, extendState } from './support.init.js';
export { TempoError } from './support.error.js';
export { createCacheFacade } from './support.cache.js';
export { createPredicates } from './support.predicate.js';
export { isOptionsObject, compareTempo, safeCompareTempo, pickExtreme, clampTempo } from './support.compare.js';