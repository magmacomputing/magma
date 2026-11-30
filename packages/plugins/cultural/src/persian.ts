import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarMonthSpan } from './calendar.js';

export const PERSIAN_MONTH_KEYS = Object.freeze([
	'Farvardin',
	'Ordibehesht',
	'Khordad',
	'Tir',
	'Mordad',
	'Shahrivar',
	'Mehr',
	'Aban',
	'Azar',
	'Dey',
	'Bahman',
	'Esfand',
] as const);

export type PersianMonthKey = (typeof PERSIAN_MONTH_KEYS)[number];
export type PersianSeason = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export interface PersianScope {
	readonly key: PersianMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly persian: string;
	readonly season: PersianSeason;
	readonly isLeapYear: boolean;
	readonly group: 'persian-month';
	readonly keys: readonly PersianMonthKey[];
	readonly span: TermSpan;
}

interface PersianMonthMeta {
	readonly key: PersianMonthKey;
	readonly persian: string;
	readonly season: PersianSeason;
}

const PERSIAN_MONTHS: readonly PersianMonthMeta[] = [
	{ key: 'Farvardin', persian: 'فروردین', season: 'Spring' },
	{ key: 'Ordibehesht', persian: 'اردیبهشت', season: 'Spring' },
	{ key: 'Khordad', persian: 'خرداد', season: 'Spring' },
	{ key: 'Tir', persian: 'تیر', season: 'Summer' },
	{ key: 'Mordad', persian: 'مرداد', season: 'Summer' },
	{ key: 'Shahrivar', persian: 'شهریور', season: 'Summer' },
	{ key: 'Mehr', persian: 'مهر', season: 'Autumn' },
	{ key: 'Aban', persian: 'آبان', season: 'Autumn' },
	{ key: 'Azar', persian: 'آذر', season: 'Autumn' },
	{ key: 'Dey', persian: 'دی', season: 'Winter' },
	{ key: 'Bahman', persian: 'بهمن', season: 'Winter' },
	{ key: 'Esfand', persian: 'اسفند', season: 'Winter' },
];

function getPersianScope(t: Tempo, anchor?: any): PersianScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const per = refZdt.withCalendar('persian');

	const meta = PERSIAN_MONTHS[per.month - 1] ?? PERSIAN_MONTHS[0]!;
	let _span: TermSpan | undefined;

	return {
		key: meta.key,
		month: per.month,
		year: per.year,
		day: per.day,
		persian: meta.persian,
		season: meta.season,
		isLeapYear: Boolean(per.inLeapYear),
		group: 'persian-month',
		keys: PERSIAN_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, per, refZdt.calendarId, refTempo));
		},
	};
}

/**
 * ## PersianTerm
 * Solar Hijri (Jalali / Shamsi) calendar month term (`t.term.persian`, `t.term.persianMonth`).
 *
 * Uses `Temporal`'s built-in `'persian'` calendar engine (Nowruz vernal equinox new year,
 * Persian script month names, seasonal alignment, and exact month spans).
 */
export const PersianTerm = /*#__PURE__*/ defineTerm({
	key: 'persian',
	scope: 'persianMonth',
	aliases: ['jalali', 'shamsi'],
	description: 'Persian (Solar Hijri / Jalali) calendar month and year',
	keys: PERSIAN_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getPersianScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getPersianScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const JalaliTerm = PersianTerm;
export const ShamsiTerm = PersianTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		persian: PersianMonthKey;
		jalali: PersianMonthKey;
		shamsi: PersianMonthKey;
		persianMonth: PersianScope;
	}
}
