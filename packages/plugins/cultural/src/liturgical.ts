import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

export const LITURGICAL_KEYS = Object.freeze([
	'Advent',
	'Christmastide',
	'Epiphany',
	'Ordinary Time',
	'Lent',
	'Triduum',
	'Eastertide',
	'Pentecost',
] as const);

export type LiturgicalKey = (typeof LITURGICAL_KEYS)[number];
export type LiturgicalColor = 'purple' | 'white' | 'green' | 'red';
export type LiturgicalYearCycle = 'A' | 'B' | 'C';

export interface LiturgicalScope {
	readonly key: LiturgicalKey;
	readonly color: LiturgicalColor;
	readonly liturgicalYear: LiturgicalYearCycle;
	readonly group: 'liturgical-season';
	readonly keys: readonly LiturgicalKey[];
	readonly span: TermSpan;
}

interface SeasonBoundary {
	readonly key: LiturgicalKey;
	readonly color: LiturgicalColor;
	readonly start: Temporal.PlainDate;
	readonly end: Temporal.PlainDate;
}

const YEAR_CYCLES: readonly LiturgicalYearCycle[] = ['C', 'A', 'B'];

/** Anonymous Gregorian Computus returning Easter Sunday as a `Temporal.PlainDate`. */
function computeEasterSunday(year: number): Temporal.PlainDate {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return Temporal.PlainDate.from({ year, month, day });
}

/** First Sunday of Advent: 4th Sunday before December 25 (falls Nov 27 – Dec 3). */
function computeAdventSunday(year: number): Temporal.PlainDate {
	const christmas = Temporal.PlainDate.from({ year, month: 12, day: 25 });
	// dayOfWeek: 1 = Mon .. 7 = Sun; if Dec 25 is Sun (7), 4th Sunday before is Dec 25 - 28 days = Nov 27
	const daysBack = christmas.dayOfWeek === 7 ? 28 : christmas.dayOfWeek + 21;
	return christmas.subtract({ days: daysBack });
}

/** Baptism of the Lord: Sunday strictly after Epiphany (Jan 6), i.e., Jan 7 – Jan 13. */
function computeBaptismOfTheLord(year: number): Temporal.PlainDate {
	const epiphany = Temporal.PlainDate.from({ year, month: 1, day: 6 });
	const daysUntilSunday = 7 - epiphany.dayOfWeek;
	return epiphany.add({ days: daysUntilSunday === 0 ? 7 : daysUntilSunday });
}

/** Builds all liturgical season windows for the liturgical year whose Easter falls in `year`. */
function buildLiturgicalYearSeasons(year: number): readonly SeasonBoundary[] {
	const prevAdvent = computeAdventSunday(year - 1);
	const prevChristmas = Temporal.PlainDate.from({ year: year - 1, month: 12, day: 25 });
	const epiphany = Temporal.PlainDate.from({ year, month: 1, day: 6 });
	const afterBaptism = computeBaptismOfTheLord(year).add({ days: 1 });
	const easter = computeEasterSunday(year);
	const ashWednesday = easter.subtract({ days: 46 });
	const maundyThursday = easter.subtract({ days: 3 });
	const pentecost = easter.add({ days: 49 });
	const afterPentecost = pentecost.add({ days: 1 });
	const nextAdvent = computeAdventSunday(year);

	return [
		{ key: 'Advent', color: 'purple', start: prevAdvent, end: prevChristmas },
		{ key: 'Christmastide', color: 'white', start: prevChristmas, end: epiphany },
		{ key: 'Epiphany', color: 'white', start: epiphany, end: afterBaptism },
		{ key: 'Ordinary Time', color: 'green', start: afterBaptism, end: ashWednesday },
		{ key: 'Lent', color: 'purple', start: ashWednesday, end: maundyThursday },
		{ key: 'Triduum', color: 'red', start: maundyThursday, end: easter },
		{ key: 'Eastertide', color: 'white', start: easter, end: pentecost },
		{ key: 'Pentecost', color: 'red', start: pentecost, end: afterPentecost },
		{ key: 'Ordinary Time', color: 'green', start: afterPentecost, end: nextAdvent },
	];
}

/**
 * Resolves the Western Gregorian Liturgical Season, traditional color, 3-year lectionary cycle, and span.
 *
 * @param t - The source Tempo instance
 * @param anchor - Optional reference time override
 * @returns Resolved `LiturgicalScope`
 * @internal
 */
function getLiturgicalScope(t: Tempo, anchor?: any): LiturgicalScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const isoDate = refZdt.withCalendar('iso8601').toPlainDate();

	const adventThisYear = computeAdventSunday(isoDate.year);
	const isInNextLiturgicalYear = Temporal.PlainDate.compare(isoDate, adventThisYear) >= 0;
	const liturgicalYearNum = isInNextLiturgicalYear ? isoDate.year + 1 : isoDate.year;
	const liturgicalYear = YEAR_CYCLES[((liturgicalYearNum % 3) + 3) % 3]!;

	const seasons = buildLiturgicalYearSeasons(liturgicalYearNum);
	const matched = seasons.find(
		s => Temporal.PlainDate.compare(isoDate, s.start) >= 0 && Temporal.PlainDate.compare(isoDate, s.end) < 0,
	) ?? seasons[0]!;

	const color: LiturgicalColor = matched.key === 'Triduum'
		? (isoDate.dayOfWeek === 5 ? 'red' : 'white')
		: matched.color;

	const Host = t.constructor as any;
	const hostOpts = { timeZone };
	const start = new Host(`${matched.start.toString()}T00:00:00`, hostOpts);
	const end = new Host(`${matched.end.toString()}T00:00:00`, hostOpts);

	return {
		key: matched.key,
		color,
		liturgicalYear,
		group: 'liturgical-season',
		keys: LITURGICAL_KEYS,
		span: defineSpan(t, start, end, refTempo),
	};
}

/**
 * ## LiturgicalTerm
 * Western Gregorian Christian Liturgical Year season term (`t.term.liturgy`, `t.term.liturgical`, `t.term.ecclesiastical`).
 *
 * Uses the Anonymous Gregorian Computus for Easter Sunday and computes Advent, Christmastide,
 * Epiphany, Ordinary Time, Lent, Triduum, Eastertide, Pentecost, liturgical colors, and Sunday lectionary cycle (`A` / `B` / `C`).
 */
export const LiturgicalTerm = /*#__PURE__*/ defineTerm({
	key: 'liturgy',
	scope: 'liturgical',
	aliases: ['ecclesiastical'],
	description: 'Western Christian Liturgical Year season and lectionary cycle',
	keys: LITURGICAL_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getLiturgicalScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getLiturgicalScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const EcclesiasticalTerm = LiturgicalTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		liturgy: LiturgicalKey;
		ecclesiastical: LiturgicalKey;
		liturgical: LiturgicalScope;
	}
}
