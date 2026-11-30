import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isString, isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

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

/**
 * @internal Computes the exact `[start, end)` `TermSpan` for the active month of any `Temporal` calendar,
 * projecting boundary instants back into the host's calendar and timezone.
 */
export function resolveCalendarMonthSpan(
	t: Tempo,
	calZdt: Temporal.ZonedDateTime,
	hostCalendarId: string,
	refTempo: Tempo,
): TermSpan {
	const firstOfMonth = calZdt.with({ day: 1 }).startOfDay();
	const startZdt = firstOfMonth.withCalendar(hostCalendarId);
	const endZdt = firstOfMonth.add({ months: 1 }).startOfDay().withCalendar(hostCalendarId);

	const Host = t.constructor as any;
	const hostOpts = { timeZone: calZdt.timeZoneId };
	const start = new Host(startZdt, hostOpts);
	const end = new Host(endZdt, hostOpts);

	return defineSpan(t, start, end, refTempo);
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
	const calZdt = refZdt.withCalendar(options.calendar);
	const locale = resolveCalendarLocale(refTempo, options.locale);
	const key = calZdt.toPlainDate().toLocaleString(locale, {
		calendar: options.calendar,
		month: 'long',
	});

	let _span: TermSpan | undefined;

	return {
		key,
		calendar: options.calendar,
		year: calZdt.year,
		month: calZdt.month,
		monthCode: calZdt.monthCode,
		day: calZdt.day,
		era: calZdt.era,
		eraYear: calZdt.eraYear,
		isLeapYear: Boolean(calZdt.inLeapYear),
		locale,
		group: `calendar-${options.calendar}`,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, calZdt, refZdt.calendarId, refTempo));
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
