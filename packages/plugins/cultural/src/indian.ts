import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarMonthSpan } from './calendar.js';

export const INDIAN_MONTH_KEYS = Object.freeze([
	'Chaitra',
	'Vaishakha',
	'Jyeshtha',
	'Ashadha',
	'Shravana',
	'Bhadrapada',
	'Ashwin',
	'Kartika',
	'Agrahayana',
	'Pausha',
	'Magha',
	'Phalguna',
] as const);

export type IndianMonthKey = (typeof INDIAN_MONTH_KEYS)[number];

export interface IndianScope {
	readonly key: IndianMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly devanagari: string;
	readonly isLeapYear: boolean;
	readonly group: 'indian-month';
	readonly keys: readonly IndianMonthKey[];
	readonly span: TermSpan;
}

interface IndianMonthMeta {
	readonly key: IndianMonthKey;
	readonly devanagari: string;
}

const INDIAN_MONTHS: readonly IndianMonthMeta[] = [
	{ key: 'Chaitra', devanagari: 'चैत्र' },
	{ key: 'Vaishakha', devanagari: 'वैशाख' },
	{ key: 'Jyeshtha', devanagari: 'ज्येष्ठ' },
	{ key: 'Ashadha', devanagari: 'आषाढ़' },
	{ key: 'Shravana', devanagari: 'श्रावण' },
	{ key: 'Bhadrapada', devanagari: 'भाद्रपद' },
	{ key: 'Ashwin', devanagari: 'अश्विन' },
	{ key: 'Kartika', devanagari: 'कार्तिक' },
	{ key: 'Agrahayana', devanagari: 'अग्रहायण' },
	{ key: 'Pausha', devanagari: 'पौष' },
	{ key: 'Magha', devanagari: 'माघ' },
	{ key: 'Phalguna', devanagari: 'फाल्गुन' },
];

function getIndianScope(t: Tempo, anchor?: any): IndianScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const ind = refZdt.withCalendar('indian');

	const meta = INDIAN_MONTHS[ind.month - 1] ?? INDIAN_MONTHS[0]!;
	let _span: TermSpan | undefined;

	return {
		key: meta.key,
		month: ind.month,
		year: ind.year,
		day: ind.day,
		devanagari: meta.devanagari,
		isLeapYear: Boolean(ind.inLeapYear),
		group: 'indian-month',
		keys: INDIAN_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, ind, refZdt.calendarId, refTempo));
		},
	};
}

/**
 * ## IndianTerm
 * Indian National (Saka) civil calendar month term (`t.term.indian`, `t.term.indianMonth`).
 *
 * Uses `Temporal`'s built-in `'indian'` calendar engine with Saka era years,
 * Devanagari script month names, and exact month spans.
 */
export const IndianTerm = /*#__PURE__*/ defineTerm({
	key: 'indian',
	scope: 'indianMonth',
	aliases: ['saka'],
	description: 'Indian National (Saka) calendar month and year',
	keys: INDIAN_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getIndianScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getIndianScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const SakaTerm = IndianTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		indian: IndianMonthKey;
		saka: IndianMonthKey;
		indianMonth: IndianScope;
	}
}
