import {
	coerceZonedDateTime,
	getDateTimeFormat,
	getLocale,
	getTemporal,
	isDate,
	isFunction,
	isNullish,
	isNumber,
	isObject,
	isString,
	isTempo,
	isTemporal,
	unwrapTemporal,
	type DateInput,
	type TempoLike,
} from '../support/index.js';

/**
 * Inputs accepted by `format()` — all `DateInput` values plus `Temporal.PlainTime`.
 */
export type FormatInput = DateInput | Temporal.PlainTime;

/**
 * Options for standalone `format()`.
 */
export interface FormatOptions {
	/** BCP 47 locale tag used for localized month, weekday, time zone, and ordinal formatting. */
	locale?: string | undefined;
	/** IANA time zone used when coercing `Instant`, `Date`, epoch timestamps, or offset-less timestamps. */
	timeZone?: string | undefined;
}

const RE_FORMAT_BRACES = /\{([^{}]+)\}/g;
const RE_PLAIN_DATE = /^(?:[+-]\d{4,6}|\d{4})-\d{2}-\d{2}$/;
const RE_PLAIN_YEAR_MONTH = /^(?:[+-]\d{4,6}|\d{4})-\d{2}$/;
const RE_NUMERIC_WIDTH = /^\d+$/;
const RE_WHITESPACE_SPLIT = /(\s+)/;
const RE_WHITESPACE_ONLY = /^\s+$/;
const RE_ENGLISH_LOCALE = /^en(?:$|[-_])/i;
const RE_MONTH_CODE = /^M(\d{2})/;
const RE_INTEGER = /^-?\d+$/;

const NATIVE_TOKEN_GETTERS = new Set<string>([
	'year',
	'month',
	'monthCode',
	'day',
	'dayOfWeek',
	'dayOfYear',
	'weekOfYear',
	'daysInMonth',
	'daysInYear',
	'hour',
	'minute',
	'second',
	'millisecond',
	'microsecond',
	'nanosecond',
	'offset',
	'timeZoneId',
	'calendarId',
	'era',
	'eraYear',
]);

// Unadvertised Tempo-style short aliases mapped to canonical behavior
const TEMPO_ALIAS_TO_NATIVE: Record<string, string> = {
	yyyy: 'year',
	yy: 'year',
	mm: 'month',
	dd: 'day',
	hh: 'hour',
	mi: 'minute',
	ss: 'second',
	mon: 'month',
	mmm: 'month',
	wkd: 'dayOfWeek',
	www: 'dayOfWeek',
	tz: 'timeZoneId',
};

const DEFAULT_PAD_WIDTH: Record<string, number> = {
	yyyy: 4,
	yy: 2,
	mm: 2,
	dd: 2,
	hh: 2,
	mi: 2,
	ss: 2,
};

const ENGLISH_ORDINAL_SUFFIXES = ['th', 'st', 'nd', 'rd'] as const;

function applyEnglishOrdinal(value: number): string {
	const v = Math.abs(Math.trunc(value)) % 100;
	const suffix = ENGLISH_ORDINAL_SUFFIXES[(v - 20) % 10] ?? ENGLISH_ORDINAL_SUFFIXES[v] ?? ENGLISH_ORDINAL_SUFFIXES[0];
	return `${value}${suffix}`;
}

function toTitleCase(text: string, locale: string): string {
	return text
		.split(RE_WHITESPACE_SPLIT)
		.map(part => {
			if (!part || RE_WHITESPACE_ONLY.test(part))
				return part;
			return part[0]!.toLocaleUpperCase(locale) + part.slice(1).toLocaleLowerCase(locale);
		})
		.join('');
}

function isEnglishLocale(locale: string): boolean {
	return RE_ENGLISH_LOCALE.test(locale);
}

function resolveTarget(input: FormatInput, options?: FormatOptions): {
	target: any;
	locale: string;
	timeZone: string;
} {
	const T = getTemporal();
	let tempoInstance: TempoLike | undefined;
	if (isTempo(input)) tempoInstance = input;

	const rawLocale = options?.locale ?? tempoInstance?.config?.locale;
	const locale = getLocale(rawLocale).toString();
	const timeZone = options?.timeZone ?? (tempoInstance as any)?.tz ?? tempoInstance?.config?.timeZone ?? 'UTC';

	if (tempoInstance) {
		const unwrapped = tempoInstance.zdt ?? (isFunction(tempoInstance.toDateTime) ? tempoInstance.toDateTime() : undefined);
		return { target: unwrapped ?? coerceZonedDateTime(input as DateInput, timeZone), locale, timeZone };
	}

	const unwrapped = unwrapTemporal(input);
	if (isTemporal(unwrapped)) {
		const tag = Object.prototype.toString.call(unwrapped);
		return (tag === '[object Temporal.Instant]')
			? { target: (unwrapped as Temporal.Instant).toZonedDateTimeISO(timeZone), locale, timeZone }
			: { target: unwrapped, locale, timeZone };
	}

	if (isString(input)) {
		const trimmed = input.trim();
		if (RE_PLAIN_DATE.test(trimmed))
			return { target: T.PlainDate.from(trimmed), locale, timeZone };

		if (RE_PLAIN_YEAR_MONTH.test(trimmed))
			return { target: T.PlainYearMonth.from(trimmed), locale, timeZone };
	}

	if (isDate(input) || isNumber(input) || isString(input) || isObject(input))
		return { target: coerceZonedDateTime(input as DateInput, timeZone), locale, timeZone };

	throw new TypeError('[tempo-fns] format() received an unsupported date input.');
}

function toFormatDate(target: any): Date | undefined {
	if (!target || !isObject(target))
		return undefined;
	if (isNumber(target.epochMilliseconds))
		return new Date(target.epochMilliseconds);

	const T = getTemporal();
	const tag = Object.prototype.toString.call(target);
	if (tag === '[object Temporal.PlainDateTime]' || tag === '[object Temporal.PlainDate]') {
		try {
			return new Date(target.toZonedDateTime('UTC').epochMilliseconds);
		} catch (error) {
			if (target.calendarId === 'iso8601' || target.calendarId === 'gregory') {
				const shift = 2000 - Math.floor(target.year / 400) * 400;
				return new Date(target.with({ year: target.year + shift }).toZonedDateTime('UTC').epochMilliseconds);
			}
			throw error;
		}
	}
	if (tag === '[object Temporal.PlainYearMonth]') {
		for (let d = 1; d <= 31; d++) {
			try {
				return new Date(target.toPlainDate({ day: d }).toZonedDateTime('UTC').epochMilliseconds);
			} catch { /* continue probing */ }
		}
		if (target.calendarId === 'iso8601' || target.calendarId === 'gregory') {
			const shift = 2000 - Math.floor(target.year / 400) * 400;
			return new Date(target.with({ year: target.year + shift }).toPlainDate({ day: 1 }).toZonedDateTime('UTC').epochMilliseconds);
		}
		return undefined;
	}
	if (tag === '[object Temporal.PlainMonthDay]') {
		for (const year of [1972, ...Array.from({ length: 32 }, (_, i) => 1995 + i)]) {
			try {
				const pd = target.toPlainDate({ year });
				if (pd.monthCode === target.monthCode && pd.day === target.day)
					return new Date(pd.toZonedDateTime('UTC').epochMilliseconds);
			} catch { /* continue probing */ }
		}
		return new Date(target.toPlainDate({ year: 1972 }).toZonedDateTime('UTC').epochMilliseconds);
	}
	if (tag === '[object Temporal.PlainTime]') {
		const pdt = T.PlainDateTime.from({
			year: 1970,
			month: 1,
			day: 1,
			hour: target.hour,
			minute: target.minute,
			second: target.second,
			millisecond: target.millisecond,
			microsecond: target.microsecond,
			nanosecond: target.nanosecond,
		});
		return new Date(pdt.toZonedDateTime('UTC').epochMilliseconds);
	}
	return undefined;
}

function formatLocalizedField(
	target: any,
	nativeToken: string,
	width: 'short' | 'long' | 'narrow',
	locale: string,
): string | undefined {
	const date = toFormatDate(target);
	if (!date)
		return undefined;

	const tz = isString(target?.timeZoneId) ? target.timeZoneId : 'UTC';
	const rawCalendar = isString(target?.calendarId) ? target.calendarId : undefined;
	// Map iso8601 -> gregory to preserve ISO calendar over locale -u-ca-* extensions
	// while avoiding empty month:long output on Node 22 ICU builds.
	const calendar = rawCalendar === 'iso8601' ? 'gregory' : rawCalendar;
	const baseOpts: Intl.DateTimeFormatOptions = {
		timeZone: tz,
		...(calendar ? { calendar } : {}),
	};

	if (nativeToken === 'month')
		return getDateTimeFormat(locale, { ...baseOpts, month: width }).format(date);
	if (nativeToken === 'dayOfWeek')
		return getDateTimeFormat(locale, { ...baseOpts, weekday: width }).format(date);
	if (nativeToken === 'timeZoneId') {
		const tzWidth = width === 'narrow' ? 'short' : width;
		const parts = getDateTimeFormat(locale, { ...baseOpts, timeZoneName: tzWidth }).formatToParts(date);
		return parts.find(p => p.type === 'timeZoneName')?.value ?? String(target.timeZoneId ?? tz);
	}
	return undefined;
}

/**
 * Formats a `Temporal` value, `TempoLike` instance, `Date`, ISO string, or epoch timestamp
 * using Tempo-style `{token:modifier}` placeholders without depending on `tempo-kit`.
 *
 * Supported tokens include native Temporal getters (`year`, `month`, `monthCode`, `day`,
 * `dayOfWeek`, `dayOfYear`, `weekOfYear`, `daysInMonth`, `daysInYear`, `hour`, `minute`,
 * `second`, `millisecond`, `microsecond`, `nanosecond`, `offset`, `timeZoneId`,
 * `calendarId`, `era`, `eraYear`).
 *
 * Supported modifiers:
 * - Numeric zero-padding width: `:2`, `:3`, `:4`
 * - Case transforms: `:upper`, `:lower`, `:title`
 * - Localized width (`Intl.DateTimeFormat`): `:short`, `:long`, `:narrow`
 * - Ordinal suffix (`en*` locales only): `:ord`
 */
export function format(input: FormatInput, template: string, options?: FormatOptions): string {
	if (!isString(template)) {
		throw new TypeError('[tempo-fns] format() expects a string template.');
	}

	const { target, locale } = resolveTarget(input, options);

	return template.replace(RE_FORMAT_BRACES, (match, rawExpr: string) => {
		const [rawToken, ...rawModifiers] = rawExpr.split(':');
		if (!rawToken) return match;

		const nativeToken = NATIVE_TOKEN_GETTERS.has(rawToken)
			? rawToken
			: TEMPO_ALIAS_TO_NATIVE[rawToken];

		if (!nativeToken) return match;

		let value = target?.[nativeToken];
		if (isNullish(value) && nativeToken === 'month' && isString(target?.monthCode)) {
			const monthMatch = RE_MONTH_CODE.exec(target.monthCode);
			if (monthMatch)
				value = Number(monthMatch[1]);
		}
		if (isNullish(value))
			return match;

		const normMods = rawModifiers.map(m => m.toLowerCase());
		let res: string;
		let isNumeric = isNumber(value);
		const numericValue = isNumeric ? value : Number.NaN;

		// Check localized width modifiers for month / dayOfWeek / timeZoneId first
		const widthMod = normMods.find(m => m === 'short' || m === 'long' || m === 'narrow') as
			| 'short'
			| 'long'
			| 'narrow'
			| undefined;

		if (widthMod && (nativeToken === 'month' || nativeToken === 'dayOfWeek' || nativeToken === 'timeZoneId')) {
			res = formatLocalizedField(target, nativeToken, widthMod, locale) ?? String(value);
			isNumeric = false;
		} else if (rawToken === 'mon' || rawToken === 'wkd') {
			res = formatLocalizedField(target, nativeToken, 'long', locale) ?? String(value);
			isNumeric = false;
		} else if (rawToken === 'mmm' || rawToken === 'www') {
			res = formatLocalizedField(target, nativeToken, 'short', locale) ?? String(value);
			isNumeric = false;
		} else if (rawToken === 'yy') {
			res = String(Math.abs(Number(value)) % 100).padStart(2, '0');
			isNumeric = false;
		} else if (rawToken in DEFAULT_PAD_WIDTH && isNumber(value)) {
			const width = DEFAULT_PAD_WIDTH[rawToken]!;
			res = value < 0
				? `-${String(Math.abs(value)).padStart(width, '0')}`
				: String(value).padStart(width, '0');
		} else {
			res = String(value);
		}

		for (const mod of normMods) {
			if (mod === 'short' || mod === 'long' || mod === 'narrow')
				continue;

			if (RE_NUMERIC_WIDTH.test(mod)) {
				const width = Number(mod);
				if (width > 0) {
					const num = isNumeric ? numericValue : Number(res);
					if (isNumber(num) && RE_INTEGER.test(res)) {
						res = num < 0
							? `-${String(Math.abs(num)).padStart(width, '0')}`
							: String(num).padStart(width, '0');
					} else {
						res = res.padStart(width, '0');
					}
				}
				continue;
			}

			switch (mod) {
				case 'ord':
					if (isNumeric && isEnglishLocale(locale)) {
						res = applyEnglishOrdinal(numericValue);
						isNumeric = false;
					}
					break;
				case 'upper':
					res = res.toLocaleUpperCase(locale);
					break;
				case 'lower':
					res = res.toLocaleLowerCase(locale);
					break;
				case 'title':
					res = toTitleCase(res, locale);
					break;
				default:
					break;
			}
		}

		return res;
	});
}
