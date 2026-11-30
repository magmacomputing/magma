import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarDate, resolveCalendarMonthSpan } from './calendar.js';

export const ETHIOPIAN_MONTH_KEYS = Object.freeze([
	'Meskerem',
	'Tekemt',
	'Hedar',
	'Tahsas',
	'Ter',
	'Yekatit',
	'Megabit',
	'Miazia',
	'Genbot',
	'Sene',
	'Hamle',
	'Nehase',
	'Pagume',
] as const);

export type EthiopianMonthKey = (typeof ETHIOPIAN_MONTH_KEYS)[number];

export interface EthiopianScope {
	readonly key: EthiopianMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly amharic: string;
	readonly isEpagomenal: boolean;
	readonly isLeapYear: boolean;
	readonly group: 'ethiopian-month';
	readonly keys: readonly EthiopianMonthKey[];
	readonly span: TermSpan;
}

interface EthiopianMonthMeta {
	readonly key: EthiopianMonthKey;
	readonly amharic: string;
}

const ETHIOPIAN_MONTHS: readonly EthiopianMonthMeta[] = [
	{ key: 'Meskerem', amharic: 'መስከረም' },
	{ key: 'Tekemt', amharic: 'ጥቅምት' },
	{ key: 'Hedar', amharic: 'ኅዳር' },
	{ key: 'Tahsas', amharic: 'ታኅሣሥ' },
	{ key: 'Ter', amharic: 'ጥር' },
	{ key: 'Yekatit', amharic: 'የካቲት' },
	{ key: 'Megabit', amharic: 'መጋቢት' },
	{ key: 'Miazia', amharic: 'ሚያዝያ' },
	{ key: 'Genbot', amharic: 'ግንቦት' },
	{ key: 'Sene', amharic: 'ሰኔ' },
	{ key: 'Hamle', amharic: 'ሐምሌ' },
	{ key: 'Nehase', amharic: 'ነሐሴ' },
	{ key: 'Pagume', amharic: 'ጳጉሜን' },
];

function getEthiopianScope(t: Tempo, anchor?: any): EthiopianScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const eth = resolveCalendarDate(refZdt, 'ethiopic');

	const meta = ETHIOPIAN_MONTHS[eth.month - 1] ?? ETHIOPIAN_MONTHS[0]!;
	let _span: TermSpan | undefined;

	return {
		key: meta.key,
		month: eth.month,
		year: eth.year,
		day: eth.day,
		amharic: meta.amharic,
		isEpagomenal: eth.month === 13,
		isLeapYear: eth.isLeapYear,
		group: 'ethiopian-month',
		keys: ETHIOPIAN_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, eth, refZdt.calendarId, refTempo, 'ethiopic'));
		},
	};
}

/**
 * ## EthiopianTerm
 * Ethiopian (Ge'ez) 13-month calendar term (`t.term.ethiopian`, `t.term.ethiopianMonth`).
 *
 * Uses `Temporal`'s built-in `'ethiopic'` calendar engine with twelve 30-day months
 * plus the 5- or 6-day epagomenal 13th month (*Pagume*).
 */
export const EthiopianTerm = /*#__PURE__*/ defineTerm({
	key: 'ethiopian',
	scope: 'ethiopianMonth',
	aliases: ['ethiopic'],
	description: 'Ethiopian 13-month calendar month and year',
	keys: ETHIOPIAN_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getEthiopianScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getEthiopianScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const EthiopicTerm = EthiopianTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		ethiopian: EthiopianMonthKey;
		ethiopic: EthiopianMonthKey;
		ethiopianMonth: EthiopianScope;
	}
}
