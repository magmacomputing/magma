import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isString, isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

const RE_NON_DIGITS_PREFIX = /^[^\d]+/;
const RE_DIGITS_PREFIX = /^\d+/;
const RE_LEAP_MONTH_SUFFIX = /(?:bis|l)$/i;

const INTL_PARTS_CACHE = new Map<string, Intl.DateTimeFormat>();
const INTL_MONTH_NAME_CACHE = new Map<string, Intl.DateTimeFormat>();

export interface CalendarTermOptions {
	/** `Temporal` calendar identifier (e.g. `'persian'`, `'indian'`, `'ethiopic'`, `'coptic'`, `'buddhist'`, `'chinese'`, `'dangi'`). */
	calendar: string;
	/** Shorthand term key on `t.term.<key>` (e.g. `'persian'`, `'saka'`). */
	key: string;
	/** Full scope property on `t.term.<scope>` (defaults to `${key}Month`). */
	scope?: string;
	/** Optional shorthand aliases on `t.term.<alias>`. */
	aliases?: readonly string[];
	/** Optional human-readable description for `Tempo.terms`. */
	description?: string;
	/** Optional default BCP 47 locale for localized month names (defaults to instance locale or `'en-US'`). */
	locale?: string;
}

export interface CalendarTermScope {
	readonly key: string;
	readonly calendar: string;
	readonly year: number;
	readonly month: number;
	readonly monthCode: string;
	readonly day: number;
	readonly era: string | undefined;
	readonly eraYear: number | undefined;
	readonly isLeapYear: boolean;
	readonly locale: string;
	readonly group: string;
	readonly span: TermSpan;
}

/** @internal Normalized calendar projection fields with optional native `calZdt` when supported by the runtime. */
export interface ResolvedCalendarDate {
	readonly year: number;
	readonly month: number;
	readonly monthCode: string;
	readonly day: number;
	readonly era: string | undefined;
	readonly eraYear: number | undefined;
	readonly isLeapYear: boolean;
	readonly calZdt: Temporal.ZonedDateTime | undefined;
}

function getNumericPartsFormatter(calendar: string, timeZone: string): Intl.DateTimeFormat {
	const cacheKey = `${calendar}|${timeZone}`;
	let dtf = INTL_PARTS_CACHE.get(cacheKey);
	if (!dtf) {
		dtf = new Intl.DateTimeFormat('en-US', {
			calendar,
			timeZone,
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
		});
		INTL_PARTS_CACHE.set(cacheKey, dtf);
	}
	return dtf;
}

function getMonthNameFormatter(calendar: string, locale: string, timeZone: string): Intl.DateTimeFormat {
	const cacheKey = `${calendar}|${locale}|${timeZone}`;
	let dtf = INTL_MONTH_NAME_CACHE.get(cacheKey);
	if (!dtf) {
		dtf = new Intl.DateTimeFormat(locale, {
			calendar,
			timeZone,
			month: 'long',
		});
		INTL_MONTH_NAME_CACHE.set(cacheKey, dtf);
	}
	return dtf;
}

function readIntlCalendarParts(epochMs: number, calendar: string, timeZone: string) {
	const parts = getNumericPartsFormatter(calendar, timeZone).formatToParts(epochMs);
	let year = 0;
	let monthRaw = '1';
	let day = 1;
	let era: string | undefined;

	for (const p of parts) {
		const partType = p.type as string;
		if (partType === 'year' || partType === 'relatedYear')
			year = Number.parseInt(p.value, 10);
		else if (partType === 'month')
			monthRaw = p.value;
		else if (partType === 'day')
			day = Number.parseInt(p.value, 10);
		else if (partType === 'era')
			era = p.value.toLowerCase();
	}

	const cleaned = monthRaw.replace(RE_NON_DIGITS_PREFIX, '');
	const digitsMatch = RE_DIGITS_PREFIX.exec(cleaned);
	const monthNum = digitsMatch ? Number.parseInt(digitsMatch[0], 10) : 1;
	const isLeapMonth = RE_LEAP_MONTH_SUFFIX.test(cleaned);
	const monthCode = `M${String(monthNum).padStart(2, '0')}${isLeapMonth ? 'L' : ''}`;

	return { year, month: monthNum, monthCode, day, era, isLeapMonth };
}

function findLunarNewYearZdt(
	isoYear: number,
	calendar: 'chinese' | 'dangi',
	refZdt: Temporal.ZonedDateTime,
): Temporal.ZonedDateTime {
	const hostCal = refZdt.calendarId;
	const timeZone = refZdt.timeZoneId;
	// Chinese / Korean Lunar New Year always falls between Jan 20 and Feb 21 (ISO)
	let cursor = refZdt.withCalendar('iso8601').with({ year: isoYear, month: 1, day: 20 }).startOfDay();
	for (let i = 0; i < 35; i++) {
		const parts = readIntlCalendarParts(cursor.epochMilliseconds, calendar, timeZone);
		if (parts.year === isoYear && parts.monthCode === 'M01' && parts.day === 1)
			return cursor.withCalendar(hostCal);
		cursor = cursor.add({ days: 1 }).startOfDay();
	}
	return cursor.withCalendar(hostCal);
}

/**
 * @internal Projects a `Temporal.ZonedDateTime` into any `Temporal` calendar,
 * falling back to `Intl.DateTimeFormat.formatToParts` when `@js-temporal/polyfill`
 * fails on newer ICU data (e.g. `ethiopic`, `coptic`, `chinese`, `dangi` on Node 22).
 */
export function resolveCalendarDate(
	refZdt: Temporal.ZonedDateTime,
	calendar: string,
): ResolvedCalendarDate {
	try {
		const calZdt = refZdt.withCalendar(calendar);
		const year = calZdt.year;
		const month = calZdt.month;
		const monthCode = calZdt.monthCode;
		const day = calZdt.day;
		const era = calZdt.era;
		const eraYear = calZdt.eraYear;
		const isLeapYear = Boolean(calZdt.inLeapYear);
		return { year, month, monthCode, day, era, eraYear, isLeapYear, calZdt };
	} catch {
		const timeZone = refZdt.timeZoneId;
		const parts = readIntlCalendarParts(refZdt.epochMilliseconds, calendar, timeZone);
		let isLeapYear = false;

		if (calendar === 'ethiopic' || calendar === 'coptic')
			isLeapYear = ((parts.year % 4) + 4) % 4 === 3;
		else if (calendar === 'chinese' || calendar === 'dangi') {
			if (parts.isLeapMonth)
				isLeapYear = true;
			else {
				const startCny = findLunarNewYearZdt(parts.year, calendar, refZdt);
				const nextCny = findLunarNewYearZdt(parts.year + 1, calendar, refZdt);
				const days = (nextCny.epochMilliseconds - startCny.epochMilliseconds) / 86_400_000;
				isLeapYear = days > 370;
			}
		}

		return {
			year: parts.year,
			month: parts.month,
			monthCode: parts.monthCode,
			day: parts.day,
			era: parts.era,
			eraYear: parts.era ? parts.year : undefined,
			isLeapYear,
			calZdt: undefined,
		};
	}
}

/**
 * @internal Computes the exact `[start, end)` `TermSpan` for the active month of any `Temporal` calendar,
 * projecting boundary instants back into the host's calendar and timezone.
 */
export function resolveCalendarMonthSpan(
	t: Tempo,
	calOrZdt: ResolvedCalendarDate | Temporal.ZonedDateTime,
	hostCalendarId: string,
	refTempo: Tempo,
	calendar?: string,
): TermSpan {
	const Host = t.constructor as any;
	const calZdt = ('calZdt' in calOrZdt) ? calOrZdt.calZdt : calOrZdt;

	if (calZdt) {
		const firstOfMonth = calZdt.with({ day: 1 }).startOfDay();
		const startZdt = firstOfMonth.withCalendar(hostCalendarId);
		const endZdt = firstOfMonth.add({ months: 1 }).startOfDay().withCalendar(hostCalendarId);
		const hostOpts = { timeZone: calZdt.timeZoneId };
		return defineSpan(t, new Host(startZdt, hostOpts), new Host(endZdt, hostOpts), refTempo);
	}

	const resolved = calOrZdt as ResolvedCalendarDate;
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const calId = calendar ?? 'iso8601';
	const startZdt = refZdt.subtract({ days: resolved.day - 1 }).startOfDay();
	const minJump = (resolved.month === 13) ? 5 : 28;
	let endZdt = startZdt.add({ days: minJump }).startOfDay();

	for (let i = 0; i < 6; i++) {
		const nextParts = readIntlCalendarParts(endZdt.epochMilliseconds, calId, timeZone);
		if (nextParts.monthCode !== resolved.monthCode)
			break;
		endZdt = endZdt.add({ days: 1 }).startOfDay();
	}

	const hostOpts = { timeZone };
	return defineSpan(t, new Host(startZdt, hostOpts), new Host(endZdt, hostOpts), refTempo);
}

/**
 * @internal Computes the exact `[M01-01, next M01-01)` Chinese New Year `TermSpan`
 * with polyfill-safe fallback on ICU 76+.
 */
export function resolveChineseNewYearSpan(
	t: Tempo,
	refZdt: Temporal.ZonedDateTime,
	resolved: ResolvedCalendarDate,
	refTempo: Tempo,
): TermSpan {
	const Host = t.constructor as any;
	if (resolved.calZdt) {
		const cnyStart = resolved.calZdt.with({ monthCode: 'M01', day: 1 }).startOfDay();
		const startZdt = cnyStart.withCalendar(refZdt.calendarId);
		const endZdt = cnyStart.add({ years: 1 }).startOfDay().withCalendar(refZdt.calendarId);
		const hostOpts = { timeZone: resolved.calZdt.timeZoneId };
		return defineSpan(t, new Host(startZdt, hostOpts), new Host(endZdt, hostOpts), refTempo);
	}

	const startZdt = findLunarNewYearZdt(resolved.year, 'chinese', refZdt);
	const endZdt = findLunarNewYearZdt(resolved.year + 1, 'chinese', refZdt);
	const hostOpts = { timeZone: refZdt.timeZoneId };
	return defineSpan(t, new Host(startZdt, hostOpts), new Host(endZdt, hostOpts), refTempo);
}

function resolveCalendarLocale(refTempo: Tempo, defaultLocale?: string): string {
	const instLocale = (refTempo as any).config?.locale ?? (refTempo as any).locale;
	const hostDefaultLocale = (refTempo.constructor as any)?.config?.locale;
	const hasExplicitInstLocale = isString(instLocale) && instLocale.length > 0 && instLocale !== hostDefaultLocale;

	if (hasExplicitInstLocale)
		return instLocale;

	if (isString(defaultLocale) && defaultLocale.length > 0)
		return defaultLocale;

	return (isString(instLocale) && instLocale.length > 0)
		? instLocale
		: 'en-US';
}

function getCalendarTermScope(
	t: Tempo,
	options: CalendarTermOptions,
	anchor?: any,
): CalendarTermScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const resolved = resolveCalendarDate(refZdt, options.calendar);
	const locale = resolveCalendarLocale(refTempo, options.locale);
	const key = resolved.calZdt
		? resolved.calZdt.toPlainDate().toLocaleString(locale, {
			calendar: options.calendar,
			month: 'long',
		})
		: getMonthNameFormatter(options.calendar, locale, refZdt.timeZoneId).format(refZdt.epochMilliseconds);

	let _span: TermSpan | undefined;

	return {
		key,
		calendar: options.calendar,
		year: resolved.year,
		month: resolved.month,
		monthCode: resolved.monthCode,
		day: resolved.day,
		era: resolved.era,
		eraYear: resolved.eraYear,
		isLeapYear: resolved.isLeapYear,
		locale,
		group: `calendar-${options.calendar}`,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, resolved, refZdt.calendarId, refTempo, options.calendar));
		},
	};
}

/**
 * ## createCalendarTerm
 * Generic factory creating a Tempo Term for any `Temporal`-supported calendar system
 * (`'persian'`, `'indian'`, `'ethiopic'`, `'coptic'`, `'buddhist'`, `'chinese'`, `'dangi'`, etc.)
 * using runtime `Intl` month names with zero hardcoded lookup tables.
 *
 * @param options - Calendar identifier, term key/scope names, and optional locale
 * @returns Configured Term definition ready for `Tempo.use(...)`
 */
export function createCalendarTerm(options: CalendarTermOptions) {
	const scopeName = options.scope ?? `${options.key}Month`;

	return /*#__PURE__*/ defineTerm({
		key: options.key,
		scope: scopeName,
		...(options.aliases ? { aliases: [...options.aliases] } : {}),
		description: options.description ?? `Temporal '${options.calendar}' calendar month and year`,

		resolve(this: Tempo, anchor?: any) {
			return [getCalendarTermScope(this, options, anchor)];
		},

		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getCalendarTermScope(this, options, anchor);
			return (keyOnly === true || isUndefined(keyOnly))
				? scopeObj.key
				: scopeObj;
		},

		[TermHook.format](this: any, token: string, tempo: Tempo) {
			return resolveRangeFormat(this, token, tempo);
		},
	});
}
