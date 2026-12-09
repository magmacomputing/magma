import { isBoolean, isError } from '#library/assertion.library.js';
import { Logger, LOG, parseLogLevel, type DebugLevel } from '#library/logger.class.js';
import { raise as boundaryRaise } from '#library/boundary.library.js';

import { sym, Token } from './support.symbol.js';
import { asType, getType } from '#library/type.library.js';
import { asArray, asError } from '#library/coercion.library.js';
import { isSymbol, isUndefined, isNotNullish, isString, isNumber, isNumeric, isObject, isPlainObject, RE_COMBINING_MARKS, RE_HEX_8 } from '#library/assertion.library.js';
import { ownEntries, unwrap, defineProp } from '#library/primitive.library.js';
import { ifNumeric } from '#library/coercion.library.js';
import { singular } from '#library/string.library.js';
import { memoizeFunction } from '#library/function.library.js';
import { getDTF, getLC } from '#library/international.library.js';
import { Enum } from '#library/enumerate.library.js';
import type { TemporalCompareUnit } from '#library/temporal.library.js';
import { enums } from './support.enum.js';
import { getRuntime } from './support.runtime.js';
import type * as t from '../tempo.type.js';

const COMPARE_UNITS = new Set([
	'year', 'month', 'week', 'day',
	'hour', 'minute', 'second', 'millisecond', 'microsecond', 'nanosecond',
	'time'
]);

/** @internal Normalizes a candidate comparison unit string without throwing. */
function normalizeCompareUnit(unit: string): TemporalCompareUnit | undefined {
	const raw = unit.trim().toLowerCase();
	let normalized = raw;
	if (Enum.has(enums.ELEMENT, raw)) {
		normalized = enums.ELEMENT[raw as t.Element];
	} else if (raw === 'date' || raw === 'dates') {
		normalized = 'day';
	} else if (raw === 'time' || raw === 'times') {
		normalized = 'time';
	} else {
		normalized = singular(raw);
	}

	return COMPARE_UNITS.has(normalized) ? (normalized as TemporalCompareUnit) : undefined;
}

/** @internal Type guard checking whether `value` is a valid `CompareUnit` string. */
export function isCompareUnit(value: unknown): value is t.CompareUnit {
	return isString(value) && normalizeCompareUnit(value) !== undefined;
}

/**
 * @internal Normalizes a `Tempo` comparison unit or options object (`{ unit }`, canonical units, plurals, `'date'`/`'time'`, or `ELEMENT` tokens)
 * into a unit accepted by `compareByUnit`.
 */
export function resolveCompareUnit(unitOrOptions?: t.CompareUnit | t.CompareOptions): TemporalCompareUnit | undefined {
	if (isUndefined(unitOrOptions)) return undefined;

	let unit: unknown = unitOrOptions;
	if (isPlainObject(unitOrOptions)) {
		unit = unitOrOptions.unit;
		if (isUndefined(unit)) return undefined;
	}

	if (!isString(unit))
		throw new TypeError(`Invalid comparison unit: expected a string, received ${typeof unit}.`);

	const normalized = normalizeCompareUnit(unit);
	if (!normalized)
		throw new TypeError(`Invalid comparison unit: '${unit}'. Expected a calendar/time unit (e.g. 'year', 'month', 'week', 'day', 'date', 'time', 'hour', 'minute', 'second').`);

	return normalized;
}

/** @internal normalize layout-order options into a clean string array */
export function normalizeLayoutOrder(value: unknown): string[] {
	return asArray(value)
		.map(v => String(v).trim())
		.filter(Boolean);
}

/** @internal set a mutable, enumerable property on a target */
export const setProperty = <T>(target: object, key: PropertyKey, value: T) => {
	if (Object.isExtensible(target)) {
		defineProp(target, key, value);
	} else {
		logWarn(`[tempo] setProperty: Cannot define property '${String(key)}' on non-extensible object`, {}, target);
	}
}

/** @internal set multiple mutable, enumerable properties on a target */
export const setProperties = (target: object, properties: Record<PropertyKey, any>) => {
	ownEntries(properties).forEach(([key, value]) => setProperty(target, key, value));
}

export const logTempo = new Logger('Tempo');
export const logParse = new Logger('Tempo:Parse');
export const logEngine = new Logger('Tempo:Engine');

const loggers = [logTempo, logParse, logEngine];

/** @internal Centralized setter for global verbosity */
export function setLogLevel(debug?: DebugLevel) {
	const level = parseLogLevel(debug, LOG.Info);
	loggers.forEach(l => l.level = level);
}

/** @internal Concatenate multiple arguments into a single string for logging */
const concatMsg = (msg: any[]) => msg.map(m => isError(m) ? m.message : String(m)).join(' ');

/** @internal Centralized Error Boundary — evaluates config.catch and logs automatically */
export function raise(err: Error | string | unknown, config: any = {}, ...msg: any[]) {
	const error = asError(err);

	if (msg.length > 0) {
		const text = concatMsg(msg);
		if (text) error.message = `${error.message} ${text}`;
	}

	boundaryRaise(error, {
		catch: config?.catch ?? false,
		silent: config?.silent ?? false,
		logger: logTempo
	});
}

/** @internal Wrapper for legacy logError calls */
export const logError = raise;

const createLogger = (level: 'warn' | 'debug' | 'trace') =>
	(msg: any, config: any = {}, ...extraMsg: any[]) => {
		if (!config?.silent) {
			if (config[sym.$LogConfig]) logTempo[level](config, msg, ...extraMsg);
			else logTempo[level](msg, ...extraMsg);
		}
	};

/** @internal Centralized Warning Logger */
export const logWarn = createLogger('warn');

/** @internal Centralized Debug Logger */
export const logDebug = createLogger('debug');

/** @internal Centralized Trace Logger */
export const logTrace = createLogger('trace');

/** @internal check if an object is a proxy */
export const isProxy = (obj: any): boolean => isNotNullish(obj?.[sym.$Target]);


/** @internal get the prototype of an object */
export const proto = (obj: any): any => Object.getPrototypeOf(unwrap(obj));

/** @internal create a new shadowed object from a prototype */
export function create<T extends object>(obj: any, name: string): T {
	const prototype = proto(obj);
	if (!isObject(prototype)) {
		logError(`[Tempo#create] Failed to create shadowed object for '${name}'. Proto(obj) is null or not an object.`, null);
		return {} as T;
	}

	const entry = prototype[name];
	if (!isObject(entry)) {
		logError(`[Tempo#create] Failed to create shadowed object for '${name}'. The prototype entry from proto(obj) is missing or not an object (received: ${getType(entry)}).`, null);
		return {} as T;
	}

	return { ...entry } as T;
}

/** @internal resolve a key to a symbol from Token or sym registries */
export function getSymbol(key?: string | symbol): symbol {
	if (isSymbol(key))
		return key as symbol;

	if (isUndefined(key)) {
		const runtime = getRuntime();
		const usr = `usr.${++runtime.usrCount}`;								// allocate a prefixed 'user' key
		return (Token as any)[usr] = Symbol(usr);								// add to Symbol register
	}

	if (isString(key) && (key as string).includes('.')) {
		const description = (key as string).split('.').at(-1)!;	// use last segment as description
		return (Token as any)[key as string] ??= Symbol(description);
	}

	return (Token as any)[key!] ?? (sym as any)[key!] ?? Symbol.for(`$Tempo.${key as string}`);
}

/** @internal helper to normalize snippet/layout Options into the target Config */
export function collect(target: Record<symbol, any>, value: any, convert: (v: any) => any) {
	const itm = asType(value);

	switch (itm.type) {
		case 'Object':
			ownEntries(itm.value as Record<string, any>)
				.forEach(([k, v]) => target[getSymbol(k)] = convert(v));
			break;
		case 'String':
		case 'RegExp':
			target[getSymbol()] = convert(itm.value);
			break;
		case 'Array':
			(itm.value as any[]).forEach(elm => collect(target, elm, convert));
			break;
	}
}

/** @internal standard date/time component order */
export const SCHEMA = [
	['year', 'yy'], ['month', 'mm'], ['day', 'dd'], ['hour', 'hh'], ['minute', 'mi'], ['second', 'ss'], ['millisecond', 'ms'], ['microsecond', 'us'], ['nanosecond', 'ns']
] as const;

/** @internal get the largest defined unit from a list of ranges */
export function getLargestUnit(list: readonly any[]): string {
	for (const [unit] of SCHEMA) {
		if (list.some(r => r[unit] !== undefined)) return unit;
	}
	return 'nanosecond';
}

/**
 * @internal Normalize a MonthDay configuration value against a base.
 * @param value The user-supplied value to normalize
 * @param base The base/default value (e.g., enums.MONTH_DAY)
 */
export function resolveMonthDay(value: t.MonthDay | boolean | Readonly<t.MonthDay> = {}, base: t.MonthDay): t.MonthDay {
	const isExplicit = isBoolean(value) || isNotNullish((value as t.MonthDay).active);
	if (isBoolean(value)) value = { active: value } as t.MonthDay;
	const warned = new Set<string>();

	// 1. Merge Locales and Layouts (Additive)
	const localesList = [...new Set([...asArray(base.locales), ...asArray(value.locales)])];
	const layoutsList = [...new Set([...asArray(base.layouts), ...asArray(value.layouts)])];

	// 2. Merge TimeZones (Deep Additive)
	const tzs: Record<string, string[]> = { ...base.timezones } as any;
	if (value.timezones) {
		Object.entries(value.timezones).forEach(([k, v]) => {
			const normalized = getLC(k)?.baseName ?? k;
			tzs[normalized] = [...new Set([...asArray(tzs[normalized] || []), ...asArray(v)])];
		});
	}

	const resolvedLocales = localesList.map(mdy => {
		const intl = getLC(mdy);
		const baseName = intl?.baseName ?? mdy;
		const tzs_intl = (intl as any)?.getTimeZones?.() ?? [];
		const fallback = tzs[baseName] ?? [];

		if (tzs_intl.length === 0 && fallback.length === 0 && !warned.has(baseName)) {
			warned.add(baseName);
			// Optionally: warn here if needed
		}

		return {
			locale: baseName,
			timeZones: tzs_intl.length > 0 ? tzs_intl : fallback
		}
	});

	return {
		...value,
		isExplicit: isExplicit || (base as any).isExplicit,
		locales: localesList as any,
		layouts: layoutsList as any,
		timezones: tzs,
		resolvedLocales
	}
}
const RE_REGEX_ESCAPE = /[.*+?^${}()|[\]\\]/g;
const RE_TRAILING_ESCAPED_DOT = /\\?\.$/;
const RE_TRAILING_DOT = /\.$/;

const escapeRegex = (s: string) => s.replace(RE_REGEX_ESCAPE, '\\$&');
const optionalPunctuation = (s: string) => s.replace(RE_TRAILING_ESCAPED_DOT, '\\.?');
const normalizeKey = (s: string) => s.replace(RE_TRAILING_DOT, '').toLowerCase();
const removeAccents = (s: string) => s.normalize('NFD').replace(RE_COMBINING_MARKS, '');

/** @internal identify valid sync tokens */
export function isSyncToken(status: any): status is string {
	return isString(status) && RE_HEX_8.test(status);
}

/** @internal generate localized snippets for months, weekdays, and relative events */
const _generateLocalizedSnippets = memoizeFunction((localeKey: string) => {
	const locales = localeKey.split(',');
	const monthMap: Record<string, { value: number; locale: string }> = {};
	const weekdayMap: Record<string, { value: number; locale: string }> = {};
	const mon: string[] = [];
	const mmm: string[] = [];
	const wkd: string[] = [];
	const www: string[] = [];
	const events: Record<string, string> = {};

	const dtOptions: Intl.DateTimeFormatOptions = { timeZone: 'UTC' };

	const addEntry = (map: Record<string, { value: number; locale: string }>, locale: string, str: string, index: number, longList: string[], shortList?: string[]) => {
		const key = normalizeKey(str);
		const unaccented = removeAccents(key);

		map[key] = { value: index, locale };
		if (unaccented !== key) map[unaccented] = { value: index, locale };

		longList.push(optionalPunctuation(escapeRegex(str)));
		if (unaccented !== key)
			longList.push(optionalPunctuation(escapeRegex(unaccented)));

		if (shortList) {
			shortList.push(optionalPunctuation(escapeRegex(str)));
			if (unaccented !== key)
				shortList.push(optionalPunctuation(escapeRegex(unaccented)));
		}
	};

	const extractPart = (dtf: Intl.DateTimeFormat, date: Date, partType: 'month' | 'weekday'): string | undefined =>
		dtf.formatToParts(date).find(p => p.type === partType)?.value?.toLowerCase();

	for (const locale of locales) {
		const monthLongFormat = getDTF(locale, { ...dtOptions, month: 'long' });
		const monthShortFormat = getDTF(locale, { ...dtOptions, month: 'short' });
		const monthLongCtxFormat = getDTF(locale, { ...dtOptions, day: 'numeric', month: 'long' });
		const monthShortCtxFormat = getDTF(locale, { ...dtOptions, day: 'numeric', month: 'short' });

		for (let m = 0; m < 12; m++) {
			const date = new Date(Date.UTC(2024, m, 15));
			const longStr = monthLongFormat.format(date).toLowerCase();
			const shortStr = monthShortFormat.format(date).toLowerCase();
			const ctxLongStr = extractPart(monthLongCtxFormat, date, 'month');
			const ctxShortStr = extractPart(monthShortCtxFormat, date, 'month');

			addEntry(monthMap, locale, longStr, m + 1, mon, mmm);
			if (shortStr !== longStr) addEntry(monthMap, locale, shortStr, m + 1, mmm);
			if (ctxLongStr && ctxLongStr !== longStr) addEntry(monthMap, locale, ctxLongStr, m + 1, mon, mmm);
			if (ctxShortStr && ctxShortStr !== shortStr && ctxShortStr !== ctxLongStr)
				addEntry(monthMap, locale, ctxShortStr, m + 1, mmm);
		}

		const weekdayLongFormat = getDTF(locale, { ...dtOptions, weekday: 'long' });
		const weekdayShortFormat = getDTF(locale, { ...dtOptions, weekday: 'short' });
		const weekdayLongCtxFormat = getDTF(locale, { ...dtOptions, weekday: 'long', day: 'numeric', month: 'long' });
		const weekdayShortCtxFormat = getDTF(locale, { ...dtOptions, weekday: 'short', day: 'numeric', month: 'long' });

		// 2024-01-01 is Monday (1). 2024-01-07 is Sunday (7).
		for (let d = 1; d <= 7; d++) {
			const date = new Date(Date.UTC(2024, 0, d));
			const longStr = weekdayLongFormat.format(date).toLowerCase();
			const shortStr = weekdayShortFormat.format(date).toLowerCase();
			const ctxLongStr = extractPart(weekdayLongCtxFormat, date, 'weekday');
			const ctxShortStr = extractPart(weekdayShortCtxFormat, date, 'weekday');

			addEntry(weekdayMap, locale, longStr, d, wkd, www);
			if (shortStr !== longStr) addEntry(weekdayMap, locale, shortStr, d, www);
			if (ctxLongStr && ctxLongStr !== longStr) addEntry(weekdayMap, locale, ctxLongStr, d, wkd, www);
			if (ctxShortStr && ctxShortStr !== shortStr && ctxShortStr !== ctxLongStr)
				addEntry(weekdayMap, locale, ctxShortStr, d, www);
		}

		try {
			const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
			const yesterday = rtf.format(-1, 'day').toLowerCase();
			const today = rtf.format(0, 'day').toLowerCase();
			const tomorrow = rtf.format(1, 'day').toLowerCase();

			const addEvent = (val: string, logic: string) => {
				if (!val) return;
				events[val] = logic;
				const unaccented = removeAccents(val);
				if (unaccented !== val) events[unaccented] = logic;
			};

			addEvent(yesterday, 'yesterday');
			addEvent(today, 'today');
			addEvent(tomorrow, 'tomorrow');
		} catch {
			// safe fallback if RelativeTimeFormat is unsupported
		}
	}

	const sortByLength = (a: string, b: string) => b.length - a.length;
	const dedup = (arr: string[]) => [...new Set(arr)];

	return {
		snippets: {
			mon: dedup(mon).sort(sortByLength).join('|'),
			mmm: dedup([...mon, ...mmm]).sort(sortByLength).join('|'),
			wkd: dedup(wkd).sort(sortByLength).join('|'),
			www: dedup([...wkd, ...www]).sort(sortByLength).join('|')
		},
		events,
		monthMap,
		weekdayMap
	}
});

/** @internal generate localized snippets for a locale or list of locales */
export const generateLocalizedSnippets = (locales: string | readonly string[]) => _generateLocalizedSnippets(asArray(locales).join(','));

/** @internal Regex to match bracket-escaped literals in Moment / Day.js masks (e.g. `[literal]`) */
export const RE_BRACKETED_LITERAL = /\[[^\]]*\]/g;

/** @internal Regex to match single-quote escaped literals in LDML masks (e.g. `'literal'` or `''`) */
export const RE_QUOTED_LITERAL = /'([^']|'')*'/g;

/** @internal Dialects using bracket-escaped literals */
export const MOMENT_DIALECTS = ['moment', 'dayjs'] as const;

/** @internal Dialects using single-quote escaped literals */
export const LDML_DIALECTS = ['ldml', 'luxon', 'datefns', 'cldr'] as const;

const RE_COMPLETE_BRACED_TOKEN = /\{[^}]+\}/;
const RE_MERIDIEM = /^\s*(a|p)(?:\.?m\.?)?\s*$/i;

/**
 * @internal Checks whether a format mask contains unescaped native Tempo braced tokens (`{token}`).
 * Strips dialect-specific escaped literals before evaluating:
 * - Moment/Day.js: `[...]`
 * - LDML/Luxon/date-fns: `'...'`
 */
export function hasNativeFormatBraces(fmt: unknown, dialect?: unknown): boolean {
	if (!isString(fmt) || !fmt.includes('{')) return false;
	const d = isString(dialect) ? dialect.trim().toLowerCase() : '';

	let clean = fmt;
	if (MOMENT_DIALECTS.includes(d as any)) {
		clean = clean.replace(RE_BRACKETED_LITERAL, '');
	} else if (LDML_DIALECTS.includes(d as any)) {
		clean = clean.replace(RE_QUOTED_LITERAL, '');
	}

	return RE_COMPLETE_BRACED_TOKEN.test(clean);
}

/**
 * @internal Resolves `mer` / `meridiem` on a mutation payload, normalizing `hour` / `hh` in place to 24-hour time.
 */
export function applyMeridiem(payload: Record<string, any>, fallbackHour?: number): {
	hasMeridiem: boolean;
	valid: boolean;
	applied: boolean;
	isPm?: boolean;
} {
	const hasMeridiem = Object.hasOwn(payload, 'meridiem') || Object.hasOwn(payload, 'mer');
	if (!hasMeridiem)
		return { hasMeridiem: false, valid: true, applied: false };

	const raw = Object.hasOwn(payload, 'meridiem') ? payload.meridiem : payload.mer;
	const match = isString(raw) ? raw.match(RE_MERIDIEM) : null;
	if (!match)
		return { hasMeridiem: true, valid: false, applied: false };

	const isPm = match[1].toLowerCase() === 'p';
	const convertHour = (h: number): number => (isPm ? (h < 12 ? h + 12 : h) : (h >= 12 ? h - 12 : h));

	let applied = false;
	for (const key of ['hour', 'hh'] as const) {
		if (!Object.hasOwn(payload, key)) continue;
		const val = isString(payload[key]) && isNumeric(payload[key]) ? ifNumeric(payload[key], true) : payload[key];
		if (isNumber(val)) {
			payload[key] = convertHour(val);
			applied = true;
		}
	}

	if (!applied && isNumber(fallbackHour)) {
		payload.hour = convertHour(fallbackHour);
		applied = true;
	}

	return { hasMeridiem: true, valid: true, applied, isPm };
}
