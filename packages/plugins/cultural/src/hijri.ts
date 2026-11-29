import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isString, isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

export type HijriCalendar = 'islamic-umalqura' | 'islamic-civil' | 'islamic-tbla';

export interface HijriOptions {
	/** Temporal Islamic calendar variant. Defaults to `'islamic-umalqura'`. */
	calendar?: HijriCalendar;
}

export const HIJRI_MONTH_KEYS = Object.freeze([
	'Muharram',
	'Safar',
	"Rabi' al-Awwal",
	"Rabi' al-Thani",
	'Jumada al-Ula',
	'Jumada al-Akhirah',
	'Rajab',
	"Sha'ban",
	'Ramadan',
	'Shawwal',
	"Dhu al-Qi'dah",
	'Dhu al-Hijjah',
] as const);

export type HijriMonthKey = (typeof HIJRI_MONTH_KEYS)[number];

export interface HijriScope {
	readonly key: HijriMonthKey;
	readonly month: number;
	readonly year: number;
	readonly day: number;
	readonly arabic: string;
	readonly calendar: HijriCalendar;
	readonly isSacred: boolean;
	readonly group: 'hijri-month';
	readonly keys: readonly HijriMonthKey[];
	readonly span: TermSpan;
}

interface HijriMonthMeta {
	readonly key: HijriMonthKey;
	readonly arabic: string;
	readonly isSacred: boolean;
}

const VALID_HIJRI_CALENDARS = new Set<HijriCalendar>([
	'islamic-umalqura',
	'islamic-civil',
	'islamic-tbla',
]);

const HIJRI_MONTHS: readonly HijriMonthMeta[] = [
	{ key: 'Muharram', arabic: 'محرم', isSacred: true },
	{ key: 'Safar', arabic: 'صفر', isSacred: false },
	{ key: "Rabi' al-Awwal", arabic: 'ربيع الأول', isSacred: false },
	{ key: "Rabi' al-Thani", arabic: 'ربيع الآخر', isSacred: false },
	{ key: 'Jumada al-Ula', arabic: 'جمادى الأولى', isSacred: false },
	{ key: 'Jumada al-Akhirah', arabic: 'جمادى الآخرة', isSacred: false },
	{ key: 'Rajab', arabic: 'رجب', isSacred: true },
	{ key: "Sha'ban", arabic: 'شعبان', isSacred: false },
	{ key: 'Ramadan', arabic: 'رمضان', isSacred: false },
	{ key: 'Shawwal', arabic: 'شوال', isSacred: false },
	{ key: "Dhu al-Qi'dah", arabic: 'ذو القعدة', isSacred: true },
	{ key: 'Dhu al-Hijjah', arabic: 'ذو الحجة', isSacred: true },
];

function resolveHijriCalendar(t: Tempo, defaultCalendar: HijriCalendar): HijriCalendar {
	const optCal = (t as any).config?.pluginOptions?.hijri?.calendar;
	return (isString(optCal) && VALID_HIJRI_CALENDARS.has(optCal as HijriCalendar))
		? (optCal as HijriCalendar)
		: defaultCalendar;
}

/**
 * Resolves the Islamic (Hijri) calendar month scope using `Temporal`'s built-in Islamic calendar engines.
 *
 * @param t - The source Tempo instance
 * @param defaultCalendar - Default Islamic calendar variant
 * @param anchor - Optional reference time override
 * @returns Resolved Hijri month scope with Arabic script, sacred-month flag, and exact month span
 * @internal
 */
function getHijriScope(t: Tempo, defaultCalendar: HijriCalendar, anchor?: any): HijriScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const calendar = resolveHijriCalendar(refTempo, defaultCalendar);
	const hijri = refZdt.withCalendar(calendar);

	const monthIndex = Math.max(0, Math.min(11, hijri.month - 1));
	const meta = HIJRI_MONTHS[monthIndex]!;

	const startZdt = hijri.with({ day: 1 }).startOfDay().withCalendar(refZdt.calendarId);
	const endZdt = hijri.with({ day: 1 }).startOfDay().add({ months: 1 }).startOfDay().withCalendar(refZdt.calendarId);

	const Host = t.constructor as any;
	const hostOpts = { timeZone: refZdt.timeZoneId };
	const start = new Host(startZdt, hostOpts);
	const end = new Host(endZdt, hostOpts);

	return {
		key: meta.key,
		month: hijri.month,
		year: hijri.year,
		day: hijri.day,
		arabic: meta.arabic,
		calendar,
		isSacred: meta.isSacred,
		group: 'hijri-month',
		keys: HIJRI_MONTH_KEYS,
		span: defineSpan(t, start, end, refTempo),
	};
}

/**
 * ## createHijriTerm
 * Factory creating a configured Islamic (Hijri) calendar term with a custom Temporal calendar variant.
 *
 * @param options - Optional Hijri calendar configuration (`'islamic-umalqura'`, `'islamic-civil'`, or `'islamic-tbla'`)
 * @returns Configured `HijriTerm` definition ready for `Tempo.use(...)`
 */
export function createHijriTerm(options: HijriOptions = {}) {
	const defaultCalendar: HijriCalendar = (options.calendar && VALID_HIJRI_CALENDARS.has(options.calendar))
		? options.calendar
		: 'islamic-umalqura';

	return /*#__PURE__*/ defineTerm({
		key: 'hijri',
		scope: 'islamic',
		aliases: ['islamicMonth'],
		description: 'Islamic (Hijri) calendar month and year',
		keys: HIJRI_MONTH_KEYS,

		resolve(this: Tempo, anchor?: any) {
			return [getHijriScope(this, defaultCalendar, anchor)];
		},

		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getHijriScope(this, defaultCalendar, anchor);
			return (keyOnly === true || isUndefined(keyOnly))
				? scopeObj.key
				: scopeObj;
		},

		[TermHook.format](this: any, token: string, tempo: Tempo) {
			return resolveRangeFormat(this, token, tempo);
		},
	});
}

/**
 * ## HijriTerm
 * Default Islamic (Hijri) calendar term using `'islamic-umalqura'` (`t.term.hijri`, `t.term.islamic`, `t.term.islamicMonth`).
 */
export const HijriTerm = /*#__PURE__*/ createHijriTerm();

export const IslamicTerm = HijriTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		hijri: HijriMonthKey;
		islamicMonth: HijriMonthKey;
		islamic: HijriScope;
	}
}
