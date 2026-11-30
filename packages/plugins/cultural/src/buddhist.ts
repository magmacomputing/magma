import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarMonthSpan } from './calendar.js';

export const BUDDHIST_MONTH_KEYS = Object.freeze([
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
] as const);

export type BuddhistMonthKey = (typeof BUDDHIST_MONTH_KEYS)[number];

export interface BuddhistScope {
	readonly key: BuddhistMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly thai: string;
	readonly thaiShort: string;
	readonly isLeapYear: boolean;
	readonly group: 'buddhist-month';
	readonly keys: readonly BuddhistMonthKey[];
	readonly span: TermSpan;
}

interface BuddhistMonthMeta {
	readonly key: BuddhistMonthKey;
	readonly thai: string;
	readonly thaiShort: string;
}

const BUDDHIST_MONTHS: readonly BuddhistMonthMeta[] = [
	{ key: 'January', thai: 'มกราคม', thaiShort: 'ม.ค.' },
	{ key: 'February', thai: 'กุมภาพันธ์', thaiShort: 'ก.พ.' },
	{ key: 'March', thai: 'มีนาคม', thaiShort: 'มี.ค.' },
	{ key: 'April', thai: 'เมษายน', thaiShort: 'เม.ย.' },
	{ key: 'May', thai: 'พฤษภาคม', thaiShort: 'พ.ค.' },
	{ key: 'June', thai: 'มิถุนายน', thaiShort: 'มิ.ย.' },
	{ key: 'July', thai: 'กรกฎาคม', thaiShort: 'ก.ค.' },
	{ key: 'August', thai: 'สิงหาคม', thaiShort: 'ส.ค.' },
	{ key: 'September', thai: 'กันยายน', thaiShort: 'ก.ย.' },
	{ key: 'October', thai: 'ตุลาคม', thaiShort: 'ต.ค.' },
	{ key: 'November', thai: 'พฤศจิกายน', thaiShort: 'พ.ย.' },
	{ key: 'December', thai: 'ธันวาคม', thaiShort: 'ธ.ค.' },
];

function getBuddhistScope(t: Tempo, anchor?: any): BuddhistScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const bud = refZdt.withCalendar('buddhist');

	const meta = BUDDHIST_MONTHS[bud.month - 1] ?? BUDDHIST_MONTHS[0]!;
	let _span: TermSpan | undefined;

	return {
		key: meta.key,
		month: bud.month,
		year: bud.year,
		day: bud.day,
		thai: meta.thai,
		thaiShort: meta.thaiShort,
		isLeapYear: Boolean(bud.inLeapYear),
		group: 'buddhist-month',
		keys: BUDDHIST_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, bud, refZdt.calendarId, refTempo));
		},
	};
}

/**
 * ## BuddhistTerm
 * Thai Solar Buddhist Era (B.E. = Gregorian + 543) calendar month term (`t.term.buddhist`, `t.term.buddhistMonth`).
 *
 * Uses `Temporal`'s built-in `'buddhist'` calendar engine with Thai month names,
 * standard abbreviations, Buddhist Era years, and exact month spans.
 */
export const BuddhistTerm = /*#__PURE__*/ defineTerm({
	key: 'buddhist',
	scope: 'buddhistMonth',
	aliases: ['thai'],
	description: 'Thai Buddhist Era (B.E.) solar calendar month and year',
	keys: BUDDHIST_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getBuddhistScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getBuddhistScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const ThaiTerm = BuddhistTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		buddhist: BuddhistMonthKey;
		thai: BuddhistMonthKey;
		buddhistMonth: BuddhistScope;
	}
}
