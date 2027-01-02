import '#library/temporal.polyfill.js';
import { pad, toTitleCase } from '#library/string.library.js';
import { deepMerge } from '#library/object.library.js';
import { suffix, toRoman } from '#library/number.library.js';
import { isString, isObject, isDate, isBigInt, isNull, isZonedDateTime, isInstant, isPlainDate, isPlainDateTime, isPlainYearMonth, isPlainMonthDay, isPlainTime, isUndefined, isNotNullish, isFunction, isSafeKey, isNullish, isNumber, RE_DIGITS, isDigits, RE_INTEGER } from '#library/assertion.library.js';
import { evaluate, evaluateString } from '#library/evaluation.library.js';
import { getISOWeekOfYear, getTemporalEra } from '#library/temporal.library.js';
import { formatDayPeriod, getDTF, getPR, getLocaleWeekOfYear, getLanguage, getLI, getLC, canonicalLocales, localizeDigits, isolateBidi, getHemisphere } from '#library/international.library.js';
import { coerceGeo, getStashedGeo } from '#library/mapper.core.js';
import { delegator } from '#library/proxy.library.js';
import { hasOwn } from '#library/primitive.library.js';
import { cast } from '#library/type.library.js';

import { isTempo, isOptionsObject, enums, Enum, Match, getRuntime, $Internal, TermHook, hasNativeFormatBraces, raise, Default } from '#tempo/support';
import { defineInterpreterModule } from '../plugin/plugin.util.js';
import { findTermPlugin } from '../plugin/term/term.util.js';
import type { FormatOptions, ValidateFormat, TempoFormatTokens } from '../tempo.type.js';
import type { Tempo } from '../tempo.class.js';

declare module '../tempo.class.js' {
	interface Tempo {
		/** applies a format to the instance. */								format(options: FormatOptions): string;

		/**
		 * Applies a format to the instance.
		 * Format strings are validated at compile time — any unrecognised `{token}`
		 * will produce an IDE error showing the bad token name.
		 * @see {@link TempoFormatTokens} to extend the token set.
		*/
		format<S extends string>(
			fmt: string extends S
				? S																									// variable string — no validation, accept as-is
				: string extends ValidateFormat<S>
				? S																									// ValidateFormat<S> is `string` → all tokens valid, accept
				: ValidateFormat<S>,	// ValidateFormat<S> is an error literal → mismatch forces IDE error
			options?: any
		): string;
		/** applies a format to the instance (zero-argument — returns a pre-built format proxy). */	format(): string;
	}
}

const RE_SIGNED_DIGITS = /^-?\d+$/;
const RE_H12_TAG = /\{h12[^}]*\}/;
const RE_H12_GLOBAL = /\{h12[^}]*\}/g;
const RE_MI_GLOBAL = /\{mi[^}]*\}/g;
const RE_SS_GLOBAL = /\{ss[^}]*\}/g;
const RE_MS_GLOBAL = /\{ms[^}]*\}/g;
const RE_DIALECT_MASK = /^(?:%[a-zA-Z][-_:.\s/]*)+$|^(?:(?:YYYY|YY|MM|DD)[-/. ]+(?:YYYY|YY|MM|DD)(?:[-/. ]+(?:YYYY|YY|MM|DD))?(?:[ T]+(?:HH|hh):mm(?::ss)?)?)$/i;
const RE_US_GLOBAL = /\{us[^}]*\}/g;
const RE_NS_GLOBAL = /\{ns[^}]*\}/g;
const RE_FF_GLOBAL = /\{ff[^}]*\}/g;
const RE_SPACE_MODIFIER = /:space/g;
const RE_FORMAT_BRACES = new RegExp(Match.formatBraces.source, 'g');
const RE_DOT = /\./g;
const RE_HASH_PREFIX = /^#/;
const RE_COLON = /:/g;
const RE_ISO_OFFSET = /T\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2}(?::?\d{2})?)?)$/i;
const RE_TZ_ANNOTATION = /\[!?[^=\]]+\]/;
const RE_CAL_ANNOTATION = /\[!?[^=\]]+=[^\]]+\]/g;
const RE_MER_TOKEN = /\{mer(?::[^}]*)?\}/;
const BUILTIN_TOKENS = new Set([
	'yyyy', 'yy', 'yow', 'woy', 'era', 'eon', 'mm', 'mon', 'mmm',
	'dd', 'doy', 'dow', 'wkd', 'www', 'hh', 'h12', 'mer',
	'mi', 'ss', 'ms', 'us', 'ns', 'ff', 'ymd', 'dmy', 'mdy', 'hms',
	'time', 'ts', 'tz', 'cal', 'locale', 'sphere', 'iso', 'dim', 'diy',
	'jj', 'relDay', 'relTime',
]);

function getCustomTokenFn(config: any, token: string): ((zdt: any, ctx: any) => any) | undefined {
	const customTokens = config?.registry?.tokens;
	if (!customTokens) return undefined;
	const fn = customTokens[token];
	return hasOwn(customTokens, token) && isFunction(fn) ? fn : undefined;
}

const ANCHOR_TS_SCALES: Readonly<Record<string, bigint>> = {
	s: 1_000_000_000n,
	ss: 1_000_000_000n,
	sec: 1_000_000_000n,
	second: 1_000_000_000n,
	seconds: 1_000_000_000n,
	ms: 1_000_000n,
	millisecond: 1_000_000n,
	milliseconds: 1_000_000n,
	us: 1_000n,
	microsecond: 1_000n,
	microseconds: 1_000n,
	ns: 1n,
	nanosecond: 1n,
	nanoseconds: 1n,
};

function numericAnchorToEpochNs(rawAnchor: number | bigint, unit?: string): bigint {
	const scale = ANCHOR_TS_SCALES[unit?.toLowerCase() ?? 'ms'] ?? 1_000_000n;
	if (isBigInt(rawAnchor))
		return rawAnchor * scale;
	if (Number.isInteger(rawAnchor))
		return BigInt(rawAnchor) * scale;
	const absVal = Math.abs(rawAnchor);
	let whole = BigInt(Math.trunc(absVal));
	let frac = BigInt(Math.round((absVal - Math.trunc(absVal)) * 1_000_000_000));
	if (frac === 1_000_000_000n) {
		whole += 1n;
		frac = 0n;
	}
	const mag = (whole * 1_000_000_000n + frac) * scale / 1_000_000_000n;
	return rawAnchor < 0 ? -mag : mag;
}

function resolveAnchorZdt(rawAnchor: any, fallbackZdt: any, tz: string, timeStampUnit?: string, hostCtor?: any): Temporal.ZonedDateTime {
	if (isUndefined(rawAnchor))
		return Temporal.Now.zonedDateTimeISO(tz).withCalendar(fallbackZdt.calendarId);
	if (isNull(rawAnchor))
		throw new RangeError('Invalid anchor date-time: null');
	if (isTempo(rawAnchor))
		return (rawAnchor as any).toDateTime();
	if (isZonedDateTime(rawAnchor))
		return rawAnchor as Temporal.ZonedDateTime;
	if (isInstant(rawAnchor))
		return (rawAnchor as Temporal.Instant).toZonedDateTimeISO(tz).withCalendar(fallbackZdt.calendarId);
	if (isString(rawAnchor)) {
		const s = rawAnchor as string;
		const stripped = s.replace(RE_CAL_ANNOTATION, '');
		const parsed = RE_TZ_ANNOTATION.test(s)
			? Temporal.ZonedDateTime.from(s)
			: (RE_ISO_OFFSET.test(stripped)
				? Temporal.Instant.from(s).toZonedDateTimeISO(tz)
				: (s.includes('T')
					? Temporal.PlainDateTime.from(s).toZonedDateTime(tz)
					: Temporal.PlainDate.from(s).toZonedDateTime(tz)));
		return parsed.withCalendar(fallbackZdt.calendarId);
	}
	if (isPlainDateTime(rawAnchor) || isPlainDate(rawAnchor))
		return (rawAnchor as any).toZonedDateTime(tz).withCalendar(fallbackZdt.calendarId);
	if (isDate(rawAnchor))
		return Temporal.Instant.fromEpochMilliseconds((rawAnchor as Date).getTime()).toZonedDateTimeISO(tz).withCalendar(fallbackZdt.calendarId);
	if (isNumber(rawAnchor) || isBigInt(rawAnchor))
		return Temporal.Instant.fromEpochNanoseconds(numericAnchorToEpochNs(rawAnchor, timeStampUnit)).toZonedDateTimeISO(tz).withCalendar(fallbackZdt.calendarId);
	if (isObject(rawAnchor)) {
		if (isFunction(hostCtor)) {
			const defaults = { timeZone: tz, calendar: fallbackZdt.calendarId, ...(isNotNullish(timeStampUnit) ? { timeStamp: timeStampUnit } : {}) };
			const parsed = isOptionsObject(rawAnchor)
				? new hostCtor({ ...defaults, ...(rawAnchor as Record<string, any>) })
				: new hostCtor(rawAnchor, defaults);
			if (!parsed.isValid)
				throw new RangeError(`Invalid anchor date-time: ${String(rawAnchor)}`);
			return parsed.toDateTime();
		}
		const rec = rawAnchor as Record<string, any>;
		const parsed = isNotNullish(rec.timeZone)
			? Temporal.ZonedDateTime.from(rec as Temporal.ZonedDateTimeLike)
			: Temporal.PlainDateTime.from(rec as Temporal.PlainDateTimeLike).toZonedDateTime(tz);
		return parsed.withCalendar(fallbackZdt.calendarId);
	}
	throw new TypeError(`Unsupported anchor value for relative format: ${String(rawAnchor)}`);
}


function formatRelativeDay(zdt: Temporal.ZonedDateTime, config: any, tz: string, includeTime: boolean, hostCtor?: any): string {
	const locale = canonicalLocales(config?.locale)[0] ?? 'en';
	const anchorZdt = resolveAnchorZdt(config?.anchor, zdt, tz, config?.timeStamp, hostCtor);
	const targetDay = zdt.toPlainDate();
	const baseDay = anchorZdt.withTimeZone(zdt.timeZoneId).toPlainDate().withCalendar(zdt.calendarId);
	const delta = baseDay.until(targetDay, { largestUnit: 'days' }).days;

	if (Math.abs(delta) >= 7) {
		return getDTF(locale, {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			timeZone: zdt.timeZoneId,
			calendar: zdt.calendarId,
		}).format(zdt.epochMilliseconds);
	}

	const isEnglish = locale.toLowerCase().startsWith('en');
	let dayLabel: string;
	if (delta >= -1 && delta <= 1) {
		const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
		dayLabel = toTitleCase(rtf.format(delta, 'day'));
	} else if (delta < 0) {
		if (isEnglish) {
			const weekday = getDTF(locale, {
				weekday: 'long',
				timeZone: zdt.timeZoneId,
			}).format(zdt.epochMilliseconds);
			dayLabel = `Last ${weekday}`;
		} else {
			const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
			dayLabel = rtf.format(delta, 'day');
		}
	} else {
		dayLabel = getDTF(locale, {
			weekday: 'long',
			timeZone: zdt.timeZoneId,
		}).format(zdt.epochMilliseconds);
	}

	if (!includeTime)
		return dayLabel;

	const timeStr = getDTF(locale, {
		timeStyle: 'short',
		timeZone: zdt.timeZoneId,
	}).format(zdt.epochMilliseconds);
	return isEnglish ? `${dayLabel} at ${timeStr}` : `${dayLabel}, ${timeStr}`;
}

/**
 * Resolves dot-delimited namespace tokens (e.g. '{geo.city}', '{custom.tag.name}')
 * against a Tempo instance with safety guards and graceful fallback.
 */
function resolveNamespaceToken(obj: unknown, token: string): string {
	const parts = token.split('.');
	if (!parts.every(isSafeKey)) return `{${token}}`;

	const [root, ...rest] = parts;
	let curr = (obj as any)[root];

	if (isNullish(curr))
		return root === 'geo' ? '' : `{${token}}`;

	for (const key of rest) {
		if (isNullish(curr)) return '';
		curr = curr[key];
	}

	if (isNullish(curr) || isFunction(curr)) return '';
	return isObject(curr)
		? String(curr.label ?? curr.key ?? curr.name ?? curr.value ?? curr)
		: String(curr);
}

/**
 * Resolves localized translations from a nested registry.locales dictionary,
 * cascading from deep hierarchical token path -> leaf property -> flat value.
 */
function resolveLocaleFromDictionary(
	dict: Record<string, any> | undefined,
	tokenPath: string[],
	rawValue: string,
	locale?: string
): string | undefined {
	if (!isObject(dict)) return undefined;

	// 1. Hierarchical traversal: dict.geo.sphere['south']
	let curr: any = dict;
	for (const segment of tokenPath) {
		if (!hasOwn(curr, segment)) {
			curr = undefined;
			break;
		}
		curr = curr[segment];
	}
	if (hasOwn(curr, rawValue))
		return evaluateString(curr[rawValue], locale);

	// 2. Leaf property: dict.sphere['south']
	const leaf = tokenPath.at(-1);
	if (leaf && hasOwn(dict, leaf) && hasOwn(dict[leaf], rawValue))
		return evaluateString(dict[leaf][rawValue], locale);

	// 3. Flat match: dict['south']
	if (hasOwn(dict, rawValue))
		return evaluateString(dict[rawValue], locale);

	return undefined;
}

/**
 * Standalone Formatter
 * Returns a formatted string from a Temporal.ZonedDateTime or Tempo instance.
 *
 * @example
 * import { format } from 'tempo-kit/format';
 * const str = format(Temporal.Now.zonedDateTimeISO(), '{yyyy}-{mm}-{dd}');
 *
 * // Proxy usage (zero or one argument)
 * const weekDate = format(zdt).weekDate;
 * const stamp = format().logStamp; // defaults to 'Now'
 */
export function format(obj?: any): any;
export function format(obj: any, options: FormatOptions): string;

export function format(obj: any, fmt: string | symbol, options?: any): string;
/**
 * Formats a supported date-time value using a named format, template, or internationalization options.
 * Scoped day/week time fields count wall-clock units from local midnight or Monday, independent of offset transitions.
 * The roman modifier converts integers 1-3999 and leaves other values unchanged.
 * `{woy:cal}` counts seven-day groups from the first day of the resolved date's calendar year, padded to two digits;
 * `{woy:cal:raw}` removes padding.
 *
 * @param obj - The value to format; omitted values use the current date and time.
 * @param fmt - A registered format name or literal format template.
 * @param options - Formatting and configuration overrides.
 * @returns The formatted date-time string, a format proxy when no format or options are supplied, or an empty string
 * when a format is supplied and the resolved value is not a ZonedDateTime.
 * @throws Error when a requested dialect formatter is unavailable. Temporal input conversion errors,
 * formatter or custom token callback errors, and Intl errors when no fallback succeeds also propagate.
 */
export function format(obj?: any, fmt?: any, options?: any): any {
	return formatWithHostConfig(obj, fmt, options);
}

function formatWithHostConfig(obj?: any, fmt?: any, options?: any, hostConfig?: any): any {
	const state = getRuntime().state;
	const baseConfig = isTempo(obj) ? obj.config : (hostConfig ?? state?.config);
	let config = baseConfig;
	if (isObject(fmt) && isUndefined(options)) {
		options = fmt;
		fmt = undefined;
	}

	if (options) {
		config = { ...baseConfig, ...options };
		if (options.intl) config.intl = deepMerge(baseConfig?.intl || {}, options.intl);

		if (options.registry) {
			config.registry = { ...baseConfig?.registry, ...options.registry };
			if (options.registry.formats) config.registry.formats = { ...baseConfig?.registry?.formats, ...options.registry.formats };
			if (options.registry.locales) config.registry.locales = { ...baseConfig?.registry?.locales, ...options.registry.locales };
			if (options.registry.tokens) config.registry.tokens = { ...baseConfig?.registry?.tokens, ...options.registry.tokens };
		}
	}
	const formats = Object.assign({}, enums.FORMAT, config?.registry?.formats);
	const tz = config?.timeZone ?? 'UTC';

	let zdt: any;
	switch (true) {
		case isTempo(obj):
			zdt = (obj as any).toDateTime();
			break;
		case isZonedDateTime(obj):
			zdt = obj;
			break;
		case isInstant(obj):
			zdt = (obj as any).toZonedDateTimeISO(tz);
			break;
		case isString(obj):
			zdt = (obj as any).includes('[')
				? Temporal.ZonedDateTime.from(obj as any)
				: ((obj as any).includes('T')
					? Temporal.PlainDateTime.from(obj as any).toZonedDateTime(tz)
					: Temporal.PlainDate.from(obj as any).toZonedDateTime(tz));
			break;
		case isPlainDateTime(obj):
		case isPlainDate(obj):
			zdt = (obj as any).toZonedDateTime(tz);
			break;
		case isPlainYearMonth(obj): {
			try {
				zdt = (obj as any).toPlainDate({ day: 1 }).toZonedDateTime(tz);
			} catch (err) {
				// Validate timeZone first so invalid zones propagate immediately instead of retrying days 2..31
				Temporal.PlainDate.from('2000-01-01').toZonedDateTime(tz);
				// Boundary year-months (e.g. -271821-04) may start after day 1; probe for the first representable day
				for (let d = 2; d <= 31; d++) {
					try {
						zdt = (obj as any).toPlainDate({ day: d }).toZonedDateTime(tz);
						break;
					} catch { /* continue */ }
				}
				if (!zdt) throw err;
			}
			break;
		}
		case isPlainMonthDay(obj): {
			const md = obj as any;
			let pd: any;
			// Probe leap year 1972 first (protects ISO Feb 29), then a 32-year span to preserve non-ISO monthCode/day (e.g. islamic-civil M12 day 30)
			for (const year of [1972, ...Array.from({ length: 32 }, (_, i) => 1995 + i)]) {
				try {
					const candidate = md.toPlainDate({ year });
					if (candidate.monthCode === md.monthCode && candidate.day === md.day) {
						pd = candidate;
						break;
					}
				} catch { /* continue */ }
			}
			zdt = (pd ?? md.toPlainDate({ year: 1972 })).toZonedDateTime(tz);
			break;
		}
		case isPlainTime(obj):
			zdt = Temporal.PlainDate.from('1970-01-01').toZonedDateTime({ timeZone: tz, plainTime: obj as any });
			break;
		case obj === undefined:
			zdt = Temporal.Now.zonedDateTimeISO(tz);
			break;
		default:
			zdt = obj;
	}

	if (config?.timeZone && zdt?.timeZoneId && zdt.timeZoneId !== config.timeZone) {
		try {
			zdt = zdt.withTimeZone(config.timeZone);
		} catch (e) { }
	}
	if (config?.calendar && zdt?.calendarId && zdt.calendarId !== config.calendar) {
		try {
			zdt = zdt.withCalendar(config.calendar);
		} catch (e) { }
	}

	if (isUndefined(fmt)) {
		if (options) {
			try {
				// Defensive performance boost: Once V8 natively supports Temporal, this memoized instance will succeed.
				return getDTF(config?.locale, options).format(zdt);
			} catch (e) {
				// Fallback: Node < 22 lacks native Temporal support in Intl, so we format the epoch.
				const fallbackOptions = { timeZone: zdt.timeZoneId, ...options };
				if (zdt.calendarId !== 'iso8601' && !fallbackOptions.calendar)
					fallbackOptions.calendar = zdt.calendarId;

				return getDTF(config?.locale, fallbackOptions).format(zdt.epochMilliseconds);
			}
		}
		return delegator(formats, (prop) => formatWithHostConfig(isTempo(obj) ? obj : zdt, prop, undefined, hostConfig));
	}

	if (!isZonedDateTime(zdt)) return '';

	const isNamedFormat = isString(fmt) && hasOwn(formats, fmt);
	const dialect = evaluate(options?.dialect ?? config?.dialect);
	const isDialectMask = isString(fmt) && fmt.length > 0 && (Boolean(dialect) || dialect === '' || RE_DIALECT_MASK.test(fmt));
	if (isDialectMask && !isNamedFormat && !hasNativeFormatBraces(fmt, dialect === '' ? 'ldml' : dialect)) {
		const TempoClass = getRuntime().modules['Tempo'] ?? (obj as any)?.constructor;
		const dialectsRegistry = config?.registry?.dialects
			?? (getRuntime() as any).dialects
			?? (getRuntime().modules as any)?.['DialectsModule']
			?? (globalThis as any)[Symbol.for('Tempo.dialects')]
			?? (TempoClass as any)?.dialectsRegistry;
		const formatter = dialectsRegistry?.format ?? (dialect ? dialectsRegistry?.[dialect]?.format : undefined);

		if (isFunction(formatter))
			return formatter(zdt, String(fmt), { ...config, dialect });

		const dialectDetail = dialect ? `with dialect '${dialect}' ` : '';
		raise(`[Tempo] Formatting ${dialectDetail}unbraced format mask '${fmt}' requires '@tempo-kit/plugin-dialects'.`, config);
		return '';
	}

	let template = (isString(fmt) && formats && (fmt as string in formats))
		? (formats as Record<string, string>)[fmt as string]
		: String(fmt);

	// auto-meridiem: if {h12} is present and {mer} is absent, append it after the last time component
	const applyAutoMeridiem = (tmpl: string): string => {
		if (!tmpl.includes('{h12') || tmpl.includes('{mer'))
			return tmpl;
		const hMatch = tmpl.match(RE_H12_TAG);
		let merMod = '';
		let skipMeridiem = false;
		if (hMatch) {
			const modifiers = hMatch[0].toLowerCase();
			if (modifiers.includes('raw')) skipMeridiem = true;

			if (modifiers.includes('upper')) merMod += ':upper';
			if (modifiers.includes('lower')) merMod += ':lower';
			if (modifiers.includes('dots')) merMod += ':dots';
			if (modifiers.includes('locale')) merMod += ':locale';
			if (modifiers.includes('space')) merMod += ':space';
		}

		if (skipMeridiem)
			return tmpl;

		const lastSearch = (rgx: RegExp) => {
			const matches = [...tmpl.matchAll(rgx)];
			return matches.at(-1)?.index ?? -1;
		};
		const hIndex = lastSearch(RE_H12_GLOBAL);
		const miIndex = lastSearch(RE_MI_GLOBAL);
		const ssIndex = lastSearch(RE_SS_GLOBAL);
		const subIndex = Math.max(
			lastSearch(RE_MS_GLOBAL),
			lastSearch(RE_US_GLOBAL),
			lastSearch(RE_NS_GLOBAL),
			lastSearch(RE_FF_GLOBAL),
		);
		const index = Math.max(hIndex, miIndex, ssIndex, subIndex);

		if (index !== -1) {
			const end = tmpl.indexOf('}', index) + 1;
			const prefix = merMod.includes(':space') ? ' ' : '';
			const cleanMod = merMod.replace(RE_SPACE_MODIFIER, '');
			return tmpl.slice(0, end) + `${prefix}{mer${cleanMod}}` + tmpl.slice(end);
		}
		return tmpl;
	};
	const presetMeridiemMemo = new Map<string, boolean>();
	const hasExplicitMeridiem = (tmpl: string, seen = new Set<string>()): boolean => {
		if (RE_MER_TOKEN.test(tmpl))
			return true;
		if (!formats)
			return false;
		for (const m of tmpl.matchAll(RE_FORMAT_BRACES)) {
			const [tok] = m[1].split(':');
			if (seen.has(tok) || !isSafeKey(tok) || BUILTIN_TOKENS.has(tok) || !hasOwn(formats, tok) || getCustomTokenFn(config, tok))
				continue;
			const cached = presetMeridiemMemo.get(tok);
			if (!isUndefined(cached)) {
				if (cached) return true;
				continue;
			}
			const nested = (formats as Record<string, unknown>)[tok];
			if (!isString(nested))
				continue;
			seen.add(tok);
			const found = hasExplicitMeridiem(nested, seen);
			seen.delete(tok);
			presetMeridiemMemo.set(tok, found);
			if (found)
				return true;
		}
		return false;
	};
	const outerHasMeridiem = hasExplicitMeridiem(template);
	template = outerHasMeridiem ? template : applyAutoMeridiem(template);

	const li = getLI(canonicalLocales(config?.locale)[0]);
	let isoWeek: { weekOfYear: number; yearOfWeek: number } | undefined;
	let localeWeek: { weekOfYear: number; yearOfWeek: number } | undefined;
	const getIsoWeek = () => (isoWeek ??= (isTempo(obj) && zdt === (obj as any).toDateTime()
		? { yearOfWeek: (obj as any).yow, weekOfYear: (obj as any).woy }
		: getISOWeekOfYear(zdt)));
	const getLocaleWeek = () => (localeWeek ??= getLocaleWeekOfYear(zdt, li));

	const initialSeen = new Set<string>();
	if (isString(fmt) && formats && hasOwn(formats, fmt as string))
		initialSeen.add(fmt as string);

	const renderTemplate = (tmpl: string, seen: Set<string>, hasMeridiem: boolean): string => {
		return tmpl.replace(RE_FORMAT_BRACES, (_match: string, fullToken: string) => {
		let [token, ...modifiers] = fullToken.split(':');
		const normMods = modifiers.map(m => {
			const lower = m.toLowerCase();
			return lower === 'gen' ? 'genitive' : lower;
		});
		let res: any;

		switch (token) {
			case 'yyyy': res = pad(zdt.year, 4); break;
			case 'yy':
				res = normMods.includes('long')
					? (zdt.year < 0 ? `-${pad(Math.abs(zdt.year), 4)}` : (zdt.year > 9999 ? `+${zdt.year}` : pad(zdt.year, 4)))
					: pad(zdt.year % 100);
				break;
			case 'yow': {
				const yow = normMods.includes('locale')
					? getLocaleWeek().yearOfWeek
					: getIsoWeek().yearOfWeek;
				res = normMods.includes('short') ? pad(Math.abs(yow) % 100) : pad(yow, 4);
				break;
			}
			case 'woy': {
				if (normMods.includes('cal')) {
					const w = Math.ceil(zdt.dayOfYear / 7);
					res = pad(normMods.includes('zero') || normMods.includes('0') ? w - 1 : w);
				} else if (normMods.includes('month')) {
					const w = Math.ceil(zdt.day / 7);
					res = (normMods.includes('zero') || normMods.includes('0') ? w - 1 : w).toString();
				} else if (normMods.includes('locale')) {
					const w = getLocaleWeek().weekOfYear;
					res = pad(normMods.includes('zero') || normMods.includes('0') ? w - 1 : w);
				} else {
					const w = getIsoWeek().weekOfYear;
					res = pad(normMods.includes('zero') || normMods.includes('0') ? w - 1 : w);
				}
				break;
			}
			case 'era': {
				const dtfOptions = (config?.intl?.dateTimeFormat || {}) as any;
				res = getDTF(config?.locale, {
					timeZone: zdt.timeZoneId,
					calendar: zdt.calendarId,
					era: dtfOptions.era ?? 'short'
				}).formatToParts(zdt.epochMilliseconds).find(p => p.type === 'era')?.value ?? '';
				break;
			}
			case 'eon':
				res = getTemporalEra(zdt).eraYear.toString();
				break;
			case 'dim':
				res = zdt.daysInMonth.toString();
				break;
			case 'diy': {
				const customTokens = (config?.registry as any)?.tokens ?? {};
				res = (hasOwn(customTokens, 'diy') && isFunction(customTokens.diy))
					? customTokens.diy(zdt, { modifiers, config })
					: zdt.daysInYear.toString();
				break;
			}
			case 'jj': {
				const pd = zdt.toPlainDate().withCalendar('iso8601');
				const epochDays = Math.floor(pd.since(Temporal.PlainDate.from('1970-01-01'), { largestUnit: 'day' }).days);
				res = (2440588 + epochDays).toString();
				break;
			}
			case 'mm': {
				const m = (normMods.includes('zero') || normMods.includes('0')) ? zdt.month - 1 : zdt.month;
				res = pad(m);
				break;
			}
			case 'mon': res = Enum.keyOf(enums.MONTHS, zdt.month); break;
			case 'mmm': res = Enum.keyOf(enums.MONTH, zdt.month); break;
			case 'dd': {
				if (normMods.includes('year')) {
					const d = (normMods.includes('zero') || normMods.includes('0')) ? zdt.dayOfYear - 1 : zdt.dayOfYear;
					res = pad(d, 3);
				} else if (normMods.includes('week')) {
					res = (normMods.includes('zero') || normMods.includes('0')) ? (zdt.dayOfWeek % 7).toString() : zdt.dayOfWeek.toString();
				} else {
					const d = (normMods.includes('zero') || normMods.includes('0')) ? zdt.day - 1 : zdt.day;
					res = pad(d);
				}
				break;
			}
			case 'dow': {
				const isZero = normMods.includes('zero') || normMods.includes('0');
				const isLocale = normMods.includes('locale');
				if (isLocale) {
					const firstDay = li.firstDay;
					const localDow = ((zdt.dayOfWeek - firstDay + 7) % 7) + 1;
					res = (isZero ? localDow - 1 : localDow).toString();
				} else if (isZero) {
					res = (zdt.dayOfWeek % 7).toString();
				} else {
					res = zdt.dayOfWeek.toString();
				}
				break;
			}
			case 'doy': {
				const d = (normMods.includes('zero') || normMods.includes('0')) ? zdt.dayOfYear - 1 : zdt.dayOfYear;
				res = pad(d, 3);
				break;
			}
			case 'wkd': res = Enum.keyOf(enums.WEEKDAYS, zdt.dayOfWeek); break;
			case 'www': res = Enum.keyOf(enums.WEEKDAY, zdt.dayOfWeek); break;
			case 'hh': {
				if (normMods.includes('week')) {
					res = ((zdt.dayOfWeek - 1) * 24 + zdt.hour).toString();
				} else if (normMods.includes('locale') && token === 'hh') {
					const hc = li.hourCycle;
					if (hc === 'h12') {
						res = pad(zdt.hour > 12 ? zdt.hour % 12 : zdt.hour || 12);
					} else if (hc === 'h11') {
						res = pad(zdt.hour % 12);
					} else if (hc === 'h24') {
						res = pad(zdt.hour === 0 ? 24 : zdt.hour);
					} else {
						res = pad(zdt.hour);
					}
				} else {
					res = pad(zdt.hour);
				}
				break;
			}
			case 'h12': res = pad(zdt.hour > 12 ? zdt.hour % 12 : zdt.hour || 12); break;
			case 'mer': res = zdt.hour >= 12 ? 'pm' : 'am'; break;
			case 'mi': {
				if (normMods.includes('day')) {
					res = (zdt.hour * 60 + zdt.minute).toString();
				} else if (normMods.includes('week')) {
					res = (((zdt.dayOfWeek - 1) * 1440) + (zdt.hour * 60 + zdt.minute)).toString();
				} else {
					res = pad(zdt.minute);
				}
				break;
			}
			case 'ss': {
				if (normMods.includes('day')) {
					res = (zdt.hour * 3600 + zdt.minute * 60 + zdt.second).toString();
				} else if (normMods.includes('week')) {
					res = (((zdt.dayOfWeek - 1) * 86400) + (zdt.hour * 3600 + zdt.minute * 60 + zdt.second)).toString();
				} else {
					res = pad(zdt.second);
				}
				break;
			}
			case 'ms': {
				if (normMods.includes('day')) {
					res = ((zdt.hour * 3600 + zdt.minute * 60 + zdt.second) * 1000 + zdt.millisecond).toString();
				} else {
					res = pad(zdt.millisecond, 3);
				}
				break;
			}
			case 'us': res = pad(zdt.microsecond, 3); break;
			case 'ns': {
				if (normMods.includes('day')) {
					const totalNs = BigInt((zdt.hour * 3600 + zdt.minute * 60 + zdt.second) * 1000 + zdt.millisecond) * 1000000n + BigInt(zdt.microsecond * 1000 + zdt.nanosecond);
					res = totalNs.toString();
				} else {
					res = pad(zdt.nanosecond, 3);
				}
				break;
			}
			case 'ff': res = `${pad(zdt.millisecond, 3)}${pad(zdt.microsecond, 3)}${pad(zdt.nanosecond, 3)}`; break;
			case 'dmy':
			case 'mdy':
			case 'ymd': {
				const isShort = normMods.includes('short');
				const y = pad(isShort ? zdt.year % 100 : zdt.year, isShort ? 2 : 4);
				const m = pad(zdt.month);
				const d = pad(zdt.day);
				if (token === 'dmy') res = `${d}${m}${y}`;
				else if (token === 'mdy') res = `${m}${d}${y}`;
				else res = `${y}${m}${d}`;
				break;
			}
			case 'hms': res = `${pad(zdt.hour)}${pad(zdt.minute)}${pad(zdt.second)}`; break;
			case 'time': {
				if (normMods.includes('locale')) {
					const is12 = li.hourCycle === 'h12' || li.hourCycle === 'h11';
					const h12 = zdt.hour % 12;
					const h = li.hourCycle === 'h11' ? pad(h12)
						: li.hourCycle === 'h12' ? pad(h12 || 12)
							: li.hourCycle === 'h24' ? pad(zdt.hour || 24)
								: pad(zdt.hour);
					const m = pad(zdt.minute);
					const s = pad(zdt.second);
					if (is12) {
						const dtOptions = config?.intl?.dateTimeFormat ?? {};
						const mer = formatDayPeriod(zdt.epochMilliseconds, config?.locale, { ...dtOptions, hour: 'numeric', hour12: true, timeZone: tz })
							|| (zdt.hour >= 12 ? 'pm' : 'am');
						res = `${h}:${m}:${s} ${mer}`;
					} else {
						res = `${h}:${m}:${s}`;
					}
				} else {
					res = `${pad(zdt.hour)}:${pad(zdt.minute)}:${pad(zdt.second)}`;
				}
				break;
			}
			case 'ts': {
				switch (config?.timeStamp ?? baseConfig?.timeStamp ?? 'ms') {
					case 'ss': res = Math.trunc(zdt.epochMilliseconds / 1_000).toString(); break;
					case 'us': res = Number(zdt.epochNanoseconds / 1_000n).toString(); break;
					case 'ns': res = zdt.epochNanoseconds.toString(); break;
					default: res = zdt.epochMilliseconds.toString(); break;
				}
				break;
			}
			case 'tz': res = zdt.timeZoneId; break;
			case 'cal': res = zdt.calendarId; break;
			case 'relDay': {
				const customRelDay = getCustomTokenFn(config, token);
				res = customRelDay
					? customRelDay(zdt, { modifiers, config })
					: formatRelativeDay(zdt, config, tz, false, isTempo(obj) ? obj.constructor : undefined);
				break;
			}
			case 'relTime': {
				const customRelTime = getCustomTokenFn(config, token);
				res = customRelTime
					? customRelTime(zdt, { modifiers, config })
					: formatRelativeDay(zdt, config, tz, true, isTempo(obj) ? obj.constructor : undefined);
				break;
			}
			case 'locale': {
				const customLocale = getCustomTokenFn(config, token);
				if (customLocale) {
					res = customLocale(zdt, { modifiers, config });
					break;
				}
				res = (isTempo(obj) && !options?.locale)
					? (obj as any).locale
					: getLC(canonicalLocales(config?.locale)[0]);
				break;
			}
			case 'iso': {
				const customIso = getCustomTokenFn(config, token);
				if (customIso) {
					res = customIso(zdt, { modifiers, config });
					break;
				}
				res = (isTempo(obj) && !options?.timeZone && !options?.calendar)
					? (obj as any).iso
					: zdt.toInstant().toString();
				break;
			}
			case 'sphere': {
				const customSphere = getCustomTokenFn(config, token);
				if (customSphere) {
					res = customSphere(zdt, { modifiers, config });
					break;
				}
				const s = (isTempo(obj) && !options?.sphere && !options?.geo && !options?.timeZone)
					? (obj as any).sphere
					: (() => {
						const baseTz = isTempo(obj) ? (obj as any).tz : state?.config?.timeZone;
						const zdtTz = zdt.timeZoneId;
						const hasTzOverride = isNotNullish(zdtTz) && String(zdtTz).toLowerCase() !== 'utc' && (isUndefined(baseTz) || String(zdtTz).toLowerCase() !== String(baseTz).toLowerCase());
						const rawGeo = options?.geo ?? config?.geo ?? getStashedGeo();
						const geo = rawGeo ? coerceGeo(rawGeo as any) : undefined;
						const lat = geo?.latitude ?? (rawGeo as any)?.latitude;
						return evaluate(
							options && hasOwn(options, 'sphere') ? options.sphere : undefined,
							rawGeo?.sphere,
							isNumber(lat) ? (lat > 0.001 ? 'north' : (lat < -0.001 ? 'south' : 'equator')) : undefined,
							hasTzOverride ? () => getHemisphere(String(zdtTz)) : undefined,
							isTempo(obj) ? (obj as any).sphere : undefined,
							baseConfig?.sphere,
							() => (isNotNullish(zdtTz) && String(zdtTz).toLowerCase() !== 'utc' ? getHemisphere(String(zdtTz)) : undefined),
							Default.sphere
						);
					})();
				res = isNotNullish(s) ? String(s) : '{sphere}';
				break;
			}
			default: {
				const customTokenFn = getCustomTokenFn(config, token);
				if (customTokenFn) {
					res = customTokenFn(zdt, { modifiers, config });
				} else if (formats && isSafeKey(token) && hasOwn(formats, token) && isString((formats as Record<string, unknown>)[token]) && !seen.has(token)) {
					const nextSeen = new Set(seen);
					nextSeen.add(token);
					const nested = (formats as Record<string, string>)[token];
					const nextHasMeridiem = hasMeridiem || hasExplicitMeridiem(nested, nextSeen);
					res = renderTemplate(hasMeridiem ? nested : applyAutoMeridiem(nested), nextSeen, nextHasMeridiem);
				} else if (token.startsWith('#') && isTempo(obj)) {
					const termName = token.slice(1).split('.')[0];
					const plugin = findTermPlugin(termName, (obj.constructor as any)[$Internal]?.());
					const pluginHook = (plugin as any)?.[TermHook.format];
					let hookRes: any;
					if (isFunction(pluginHook))
						hookRes = pluginHook.call(plugin, token, cast<Tempo>(obj));

					if (isNullish(hookRes)) {
						const instanceHook = ((obj as any)?.term?.[termName] as any)?.[TermHook.format];
						if (isFunction(instanceHook))
							hookRes = instanceHook.call(((obj as any)?.term?.[termName]), token, cast<Tempo>(obj));
					}
					if (isNotNullish(hookRes)) {
						res = hookRes;
						break;
					}
					const termObj = cast<Tempo>(obj).term[token.slice(1)];
					res = isObject(termObj)
						? (termObj.label ?? termObj.key ?? `{${token}}`)
						: (termObj ?? `{${token}}`);
				} else if (token.includes('.')) {
					if (token.startsWith('intl.')) {
						res = resolveNamespaceToken({ intl: { ...li, info: li, locale: getLC(canonicalLocales(config?.locale)[0]) } }, token);
					} else if (isTempo(obj)) {
						res = resolveNamespaceToken(obj, token);
					} else {
						res = `{${token}}`;
					}
				} else if (isTempo(obj) && isSafeKey(token) && token in obj) {
					try {
						const val = (obj as any)[token];
						if (isNotNullish(val) && !isFunction(val)) {
							res = isObject(val)
								? String(val.label ?? val.key ?? val.name ?? val.value ?? val)
								: String(val);
						} else {
							res = `{${token}}`;
						}
					} catch {
						res = `{${token}}`;
					}
				} else {
					res = `{${token}}`;
				}
				break;
			}
		}

		if (res === `{${token}}` || modifiers.length === 0) return res;

		let canonicalTerm: string | undefined;
		if (token.startsWith('#') && isTempo(obj)) {
			const termVal = cast<Tempo>(obj).term[token.slice(1)];
			if (isObject(termVal)) {
				canonicalTerm = String(termVal.key ?? termVal.id ?? res);
			} else if (isNotNullish(termVal)) {
				canonicalTerm = String(termVal);
			}
		}

		const dtOptions = config?.intl?.dateTimeFormat ?? {};

		for (let i = 0; i < modifiers.length; i++) {
			const mod = modifiers[i];
			switch (normMods[i]) {
				case 'lower':
					res = String(res).toLocaleLowerCase(config?.locale);
					break;
				case 'upper':
					res = String(res).toLocaleUpperCase(config?.locale);
					break;
				case 'title':
					res = toTitleCase(String(res), config?.locale);
					break;
				case 'ord':
				case 'nth': {
					const val = parseInt(String(res), 10);
					const lang = getLanguage(config?.locale);
					const dict = config?.registry?.locales?.[lang]?.['ordinal'];

					if (isObject(dict)) {
						const pr = getPR(config?.locale, { type: 'ordinal' });
						const category = pr.select(val);
						res = `${val}${dict[category] ?? dict.other ?? suffix(val)}`;
					} else if (isFunction(dict)) {
						res = dict(val);
					} else {
						res = suffix(val);
					}
					break;
				}
				case 'raw':
					if (RE_DIGITS.test(String(res)))
						res = BigInt(String(res)).toString();
					break;
				case 'roman': {
					const roman = toRoman(Number(res));
					if (roman) res = roman;
					break;
				}
				case 'dots': {
					if (token === 'mer' || token === 'era')
						res = String(res).replace(RE_DOT, '').split('').join('.') + '.';
					break;
				}
				case 'locale': {
					try {
						const lang = getLanguage(config?.locale);
						const dict = config?.registry?.locales?.[lang];
						const tokenPath = token.replace(RE_HASH_PREFIX, '').split('.');
						const valStr = canonicalTerm ?? String(res);

						// 1. Check user-defined registry.locales (hierarchical, leaf, or flat)
						let registered = resolveLocaleFromDictionary(dict, tokenPath, valStr, config?.locale);
						if (isNullish(registered) && canonicalTerm && canonicalTerm !== String(res))
							registered = resolveLocaleFromDictionary(dict, tokenPath, String(res), config?.locale);

						if (isNotNullish(registered)) {
							res = registered;
						} else if (token.startsWith('#') && isTempo(obj)) {
							// 2. Fall back to Term Plugin bundled dictionary
							const termKey = token.slice(1);
							const termName = termKey.split('.')[0];
							const plugin = findTermPlugin(termName, (obj.constructor as any)[$Internal]());

							if (plugin) {
								let locRes: any;
								const flatGroups = Array.isArray(plugin.groups) ? plugin.groups : (isObject(plugin.groups) ? Object.values(plugin.groups).flat() : []);
								const group = flatGroups.find((g: any) => g.key === valStr);
								if (group && isObject(group.locale))
									locRes = group.locale[lang] ?? group.locale.en;

								if (isNotNullish(locRes))
									res = evaluateString(locRes, config?.locale);
							}
						} else {
							// 3. Fall back to native Intl for core date tokens
							const { dateStyle: _ds, timeStyle: _ts, ...baseDtOpts } = dtOptions ?? {};
							const tzOpts = { ...baseDtOpts, timeZone: zdt.timeZoneId, calendar: zdt.calendarId };
							if (normMods.includes('genitive') && (token === 'mon' || token === 'mmm' || token === 'wkd' || token === 'www')) {
								// Handled once by `case 'genitive'`
							} else if (token === 'mon') {
								res = getDTF(config?.locale, { ...tzOpts, month: 'long' }).format(zdt.epochMilliseconds);
							} else if (token === 'mmm') {
								res = getDTF(config?.locale, { ...tzOpts, month: 'short' }).format(zdt.epochMilliseconds);
							} else if (token === 'wkd') {
								res = getDTF(config?.locale, { ...tzOpts, weekday: 'long' }).format(zdt.epochMilliseconds);
							} else if (token === 'www') {
								res = getDTF(config?.locale, { ...tzOpts, weekday: 'short' }).format(zdt.epochMilliseconds);
							} else if (token === 'mer') {
								const period = formatDayPeriod(zdt.epochMilliseconds, config?.locale, { ...dtOptions, hour: 'numeric', hour12: true, timeZone: tz });
								if (period) res = period;
							}
						}
					} catch (e) {
						// Fallback to the current base token string
					}
					break;
				}
				case 'genitive': {
					if (token === 'mon' || token === 'mmm' || token === 'wkd' || token === 'www') {
						try {
							const { dateStyle: _ds, timeStyle: _ts, ...baseDtOpts } = dtOptions ?? {};
							const tzOpts = { ...baseDtOpts, timeZone: zdt.timeZoneId, calendar: zdt.calendarId };
							const partType = (token === 'mon' || token === 'mmm') ? 'month' : 'weekday';
							const style = normMods.includes('long')
								? 'long'
								: normMods.includes('short')
									? 'short'
									: normMods.includes('narrow')
										? 'narrow'
										: (token === 'mon' || token === 'wkd')
											? 'long'
											: 'short';
							const ctxOpts = partType === 'month'
								? { ...tzOpts, day: 'numeric' as const, month: style as 'long' | 'short' | 'narrow' }
								: { ...tzOpts, weekday: style as 'long' | 'short' | 'narrow', day: 'numeric' as const, month: 'long' as const };
							res = getDTF(config?.locale, ctxOpts).formatToParts(zdt.epochMilliseconds).find(p => p.type === partType)?.value ?? res;
						} catch {
							// Fallback to the current base token string
						}
					}
					break;
				}
				case 'short':
				case 'long':
				case 'narrow':
				case 'shortoffset':
				case 'longoffset':
				case 'shortgeneric':
				case 'longgeneric': {
					const modKey = mod.toLowerCase();
					if (token === 'tz') {
						if (normMods.includes('offset')) {
							// Handled by case 'offset'
						} else if (modKey !== 'narrow') {
							const styleMap: Record<string, any> = { short: 'short', long: 'long', shortoffset: 'shortOffset', longoffset: 'longOffset', shortgeneric: 'shortGeneric', longgeneric: 'longGeneric' };
							const parts = getDTF(config?.locale, { ...dtOptions, timeZone: zdt.timeZoneId, timeZoneName: styleMap[modKey] }).formatToParts(zdt.epochMilliseconds);
							res = parts.find(p => p.type === 'timeZoneName')?.value ?? zdt.timeZoneId;
						}
					} else if (token === 'mon' || token === 'mmm') {
						if (!normMods.includes('genitive') && (modKey === 'short' || modKey === 'long' || modKey === 'narrow')) res = getDTF(config?.locale, { ...dtOptions, timeZone: zdt.timeZoneId, calendar: zdt.calendarId, month: modKey }).format(zdt.epochMilliseconds);
					} else if (token === 'wkd' || token === 'www') {
						if (!normMods.includes('genitive') && (modKey === 'short' || modKey === 'long' || modKey === 'narrow')) res = getDTF(config?.locale, { ...dtOptions, timeZone: zdt.timeZoneId, calendar: zdt.calendarId, weekday: modKey }).format(zdt.epochMilliseconds);
					} else if (token === 'era') {
						if (modKey === 'short' || modKey === 'long' || modKey === 'narrow') {
							const parts = getDTF(config?.locale, { ...dtOptions, timeZone: zdt.timeZoneId, calendar: zdt.calendarId, era: modKey }).formatToParts(zdt.epochMilliseconds);
							res = parts.find(p => p.type === 'era')?.value ?? res;
						}
					}
					break;
				}
				case 'offset': {
					if (token === 'tz') {
						const sep = normMods.includes('compact') ? '' : ':';
						const isUtc = zdt.offset === '+00:00' || zdt.offset === '-00:00' || zdt.offset === 'Z' || zdt.offsetNanoseconds === 0;
						const sign = zdt.offset.startsWith('-') ? '-' : '+';
						const cleanOffset = (zdt.offset.startsWith('+') || zdt.offset.startsWith('-'))
							? zdt.offset.slice(1)
							: zdt.offset === 'Z' ? '00:00' : zdt.offset;
						const [hStr = '00', mStr = '00', sStr = '00'] = cleanOffset.split(':');

						if ((normMods.includes('utc') || normMods.includes('z')) && isUtc) { // :utc canon, :z @internal alias
							res = 'Z';
						} else if (normMods.includes('hh') || normMods.includes('hour')) {
							res = `${sign}${hStr}`;
						} else if (normMods.includes('mi') || normMods.includes('min')) {
							res = mStr;
						} else if (normMods.includes('ss') || normMods.includes('sec')) {
							res = `${sign}${hStr}${sep}${mStr}${sep}${sStr}`;
						} else if (normMods.includes('short')) {
							if (mStr === '00' && sStr === '00') {
								res = `${sign}${hStr}`;
							} else {
								res = `${sign}${hStr}${sep}${mStr}`;
							}
						} else {
							res = `${sign}${hStr}${sep}${mStr}`;
						}
					}
					break;
				}
				case 'compact':
					if (token !== 'tz' || !normMods.includes('offset'))
						res = String(res).replace(RE_COLON, '');
					break;
				case 'space': {
					if (!normMods.some(m => RE_INTEGER.test(m) && m !== '0')) {
						const defaultWidth = (token === 'doy' || (token === 'dd' && normMods.includes('year')))
							? 3
							: (token === 'ss' && normMods.includes('day'))
								? 5
								: 2;
						const strVal = String(res);
						if (RE_SIGNED_DIGITS.test(strVal)) {
							const unpadded = (strVal.startsWith('-'))
								? '-' + BigInt(strVal.slice(1)).toString()
								: BigInt(strVal).toString();
							res = (unpadded.startsWith('-'))
								? '-' + unpadded.slice(1).padStart(Math.max(1, defaultWidth - 1), ' ')
								: unpadded.padStart(defaultWidth, ' ');
						}
					}
					break;
				}
				case 'zero':
				case '0':
				case 'day':
				case 'week':
				case 'month':
				case 'year':
				case 'cal':
					break;
				default: {
					if (RE_INTEGER.test(mod) && mod !== '0') {
						const width = parseInt(mod, 10);
						const strVal = String(res);
						if (RE_SIGNED_DIGITS.test(strVal)) {
							if (token === 'ff') {
								res = width > 0 ? strVal.slice(0, width) : strVal;
							} else if (width > 0) {
								if (normMods.includes('space')) {
									const unpadded = (strVal.startsWith('-'))
										? '-' + BigInt(strVal.slice(1)).toString()
										: BigInt(strVal).toString();
									res = (unpadded.startsWith('-'))
										? '-' + unpadded.slice(1).padStart(Math.max(1, width - 1), ' ')
										: unpadded.padStart(width, ' ');
								} else {
									res = (strVal.startsWith('-'))
										? '-' + strVal.slice(1).padStart(Math.max(1, width - 1), '0')
										: strVal.padStart(width, '0');
								}
							} else if (width < 0) {
								res = strVal.slice(width);
							}
						}
					}
					break;
				}
			}
		}

		const isGenitiveNameToken = normMods.includes('genitive') && (token === 'mon' || token === 'mmm' || token === 'wkd' || token === 'www');
		if (normMods.includes('locale') || isGenitiveNameToken) {
			if (li.numberingSystem && li.numberingSystem !== 'latn')
				res = localizeDigits(res, li.numberingSystem);

			if (li.direction === 'rtl' && (token === 'mon' || token === 'mmm' || token === 'wkd' || token === 'www' || token.startsWith('#') || token === 'time'))
				res = isolateBidi(res, 'rtl');
		}

		return res;
	});
	};

	const result = renderTemplate(template, initialSeen, outerHasMeridiem);
	return result as any;
}

/**
 * Format Module Plugin
 */
// @ts-ignore
export const FormatModule: Tempo.Module = defineInterpreterModule(
	'FormatModule',
	function (this: Tempo, fmt: any, options?: any) {
		if (!this.isValid) return '' as unknown as any;
		return format(this, fmt, options);
	},
	{
		format(this: any, obj?: any, fmt?: any, options?: any) {
			const hostCfg = this?.[$Internal]?.()?.config;
			return formatWithHostConfig(obj, fmt, options, hostCfg);
		},
	},
);
