import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarDate, resolveCalendarMonthSpan } from './calendar.js';

export const COPTIC_MONTH_KEYS = Object.freeze([
	'Tout',
	'Baba',
	'Hator',
	'Kiahk',
	'Toba',
	'Amshir',
	'Baramhat',
	'Baramouda',
	'Bashans',
	'Paona',
	'Epep',
	'Mesra',
	'Pi Kogi Enavot',
] as const);

export type CopticMonthKey = (typeof COPTIC_MONTH_KEYS)[number];

export interface CopticScope {
	readonly key: CopticMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly coptic: string;
	readonly isEpagomenal: boolean;
	readonly isLeapYear: boolean;
	readonly group: 'coptic-month';
	readonly keys: readonly CopticMonthKey[];
	readonly span: TermSpan;
}

interface CopticMonthMeta {
	readonly key: CopticMonthKey;
	readonly coptic: string;
}

const COPTIC_MONTHS: readonly CopticMonthMeta[] = [
	{ key: 'Tout', coptic: 'Ⲑⲱⲟⲩⲧ' },
	{ key: 'Baba', coptic: 'Ⲡⲁⲱⲡⲓ' },
	{ key: 'Hator', coptic: 'Ϩⲁⲑⲱⲣ' },
	{ key: 'Kiahk', coptic: 'Ⲭⲟⲓⲁⲕ' },
	{ key: 'Toba', coptic: 'Ⲧⲱⲃⲓ' },
	{ key: 'Amshir', coptic: 'Ⲙⲉϣⲓⲣ' },
	{ key: 'Baramhat', coptic: 'Ⲡⲁⲣⲉⲙϩⲁⲧ' },
	{ key: 'Baramouda', coptic: 'Ⲡⲁⲣⲙⲟⲩⲧⲉ' },
	{ key: 'Bashans', coptic: 'Ⲡⲁϣⲟⲛⲥ' },
	{ key: 'Paona', coptic: 'Ⲡⲁⲱⲛⲓ' },
	{ key: 'Epep', coptic: 'Ⲉⲡⲏⲡ' },
	{ key: 'Mesra', coptic: 'Ⲙⲉⲥⲱⲣⲏ' },
	{ key: 'Pi Kogi Enavot', coptic: 'Ⲡⲓⲕⲟⲩϫⲓ ⲛ̀ⲁ̀ⲃⲟⲧ' },
];

function getCopticScope(t: Tempo, anchor?: any): CopticScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const cop = resolveCalendarDate(refZdt, 'coptic');

	const meta = COPTIC_MONTHS[cop.month - 1] ?? COPTIC_MONTHS[0]!;
	let _span: TermSpan | undefined;

	return {
		key: meta.key,
		month: cop.month,
		year: cop.year,
		day: cop.day,
		coptic: meta.coptic,
		isEpagomenal: cop.month === 13,
		isLeapYear: cop.isLeapYear,
		group: 'coptic-month',
		keys: COPTIC_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, cop, refZdt.calendarId, refTempo, 'coptic'));
		},
	};
}

/**
 * ## CopticTerm
 * Coptic (Alexandrian) 13-month calendar term (`t.term.coptic`, `t.term.copticMonth`).
 *
 * Uses `Temporal`'s built-in `'coptic'` calendar engine with twelve 30-day months
 * plus the 5- or 6-day epagomenal 13th month (*Pi Kogi Enavot*).
 */
export const CopticTerm = /*#__PURE__*/ defineTerm({
	key: 'coptic',
	scope: 'copticMonth',
	description: 'Coptic (Alexandrian) 13-month calendar month and year',
	keys: COPTIC_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getCopticScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getCopticScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		coptic: CopticMonthKey;
		copticMonth: CopticScope;
	}
}
