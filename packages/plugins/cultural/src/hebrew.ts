import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

export const HEBREW_MONTH_KEYS = Object.freeze([
	'Tishrei',
	'Cheshvan',
	'Kislev',
	'Tevet',
	'Shevat',
	'Adar',
	'Adar I',
	'Adar II',
	'Nisan',
	'Iyar',
	'Sivan',
	'Tammuz',
	'Av',
	'Elul',
] as const);

export type HebrewMonthKey = (typeof HEBREW_MONTH_KEYS)[number];

export interface HebrewScope {
	readonly key: HebrewMonthKey;
	readonly monthCode: string;
	readonly year: number;
	readonly day: number;
	readonly isLeapYear: boolean;
	readonly hebrew: string;
	readonly group: 'hebrew-month';
	readonly keys: readonly HebrewMonthKey[];
	readonly span: TermSpan;
}

interface HebrewMonthMeta {
	readonly key: HebrewMonthKey;
	readonly hebrew: string;
}

const HEBREW_MONTH_MAP: Record<string, HebrewMonthMeta> = {
	M01: { key: 'Tishrei', hebrew: 'תשרי' },
	M02: { key: 'Cheshvan', hebrew: 'חשון' },
	M03: { key: 'Kislev', hebrew: 'כסלו' },
	M04: { key: 'Tevet', hebrew: 'טבת' },
	M05: { key: 'Shevat', hebrew: 'שבט' },
	M05L: { key: 'Adar I', hebrew: 'אדר א׳' },
	M06: { key: 'Adar', hebrew: 'אדר' },
	M07: { key: 'Nisan', hebrew: 'ניסן' },
	M08: { key: 'Iyar', hebrew: 'אייר' },
	M09: { key: 'Sivan', hebrew: 'סיון' },
	M10: { key: 'Tammuz', hebrew: 'תמוז' },
	M11: { key: 'Av', hebrew: 'אב' },
	M12: { key: 'Elul', hebrew: 'אלול' },
};

const ADAR_II_META: HebrewMonthMeta = { key: 'Adar II', hebrew: 'אדר ב׳' };

/**
 * Resolves the Hebrew (Jewish) lunisolar calendar month scope using `Temporal`'s built-in `'hebrew'` calendar.
 *
 * @param t - The source Tempo instance
 * @param anchor - Optional reference time override
 * @returns Resolved Hebrew month scope with Hebrew script, leap-year Adar I/II handling, and exact month span
 * @internal
 */
function getHebrewScope(t: Tempo, anchor?: any): HebrewScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const heb = refZdt.withCalendar('hebrew');

	const monthCode = heb.monthCode;
	const isLeapYear = Boolean(heb.inLeapYear);
	const meta = (monthCode === 'M06' && isLeapYear)
		? ADAR_II_META
		: (HEBREW_MONTH_MAP[monthCode] ?? HEBREW_MONTH_MAP.M01!);

	const startZdt = heb.with({ day: 1 }).startOfDay().withCalendar(refZdt.calendarId);
	const endZdt = heb.with({ day: 1 }).startOfDay().add({ months: 1 }).startOfDay().withCalendar(refZdt.calendarId);

	const Host = t.constructor as any;
	const hostOpts = { timeZone: refZdt.timeZoneId };
	const start = new Host(startZdt, hostOpts);
	const end = new Host(endZdt, hostOpts);

	return {
		key: meta.key,
		monthCode,
		year: heb.year,
		day: heb.day,
		isLeapYear,
		hebrew: meta.hebrew,
		group: 'hebrew-month',
		keys: HEBREW_MONTH_KEYS,
		span: defineSpan(t, start, end, refTempo),
	};
}

/**
 * ## HebrewTerm
 * Hebrew (Jewish) lunisolar calendar month term (`t.term.hebrew`, `t.term.hebrewMonth`).
 *
 * Uses `Temporal`'s built-in `'hebrew'` calendar engine with automatic 19-year Metonic
 * leap-year support (`Adar I` / `M05L` and `Adar II` / `M06` in leap years vs. `Adar` in common years).
 */
export const HebrewTerm = /*#__PURE__*/ defineTerm({
	key: 'hebrew',
	scope: 'hebrewMonth',
	description: 'Hebrew (Jewish) lunisolar calendar month and year',
	keys: HEBREW_MONTH_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getHebrewScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getHebrewScope(this, anchor);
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
		hebrew: HebrewMonthKey;
		hebrewMonth: HebrewScope;
	}
}
