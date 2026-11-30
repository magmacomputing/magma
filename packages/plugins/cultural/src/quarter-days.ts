import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isString, isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

export type QuarterDayTradition = 'english' | 'scottish' | 'celtic';

export interface QuarterDaysOptions {
	/** Quarter-day tradition. Defaults to `'english'`. */
	tradition?: QuarterDayTradition;
}

export const ENGLISH_QUARTER_DAY_KEYS = Object.freeze([
	'Lady Day',
	'Midsummer',
	'Michaelmas',
	'Christmas',
] as const);

export const SCOTTISH_QUARTER_DAY_KEYS = Object.freeze([
	'Candlemas',
	'Whitsunday',
	'Lammas',
	'Martinmas',
] as const);

export const CELTIC_QUARTER_DAY_KEYS = Object.freeze([
	'Imbolc',
	'Beltane',
	'Lughnasadh',
	'Samhain',
] as const);

export const QUARTER_DAY_KEYS = Object.freeze([
	...ENGLISH_QUARTER_DAY_KEYS,
	...SCOTTISH_QUARTER_DAY_KEYS,
	...CELTIC_QUARTER_DAY_KEYS,
] as const);

export type QuarterDayKey = (typeof QUARTER_DAY_KEYS)[number];

export interface QuarterDayScope {
	readonly key: QuarterDayKey;
	readonly tradition: QuarterDayTradition;
	readonly dateLabel: string;
	readonly group: 'quarter-day';
	readonly keys: readonly QuarterDayKey[];
	readonly span: TermSpan;
}

interface QuarterDayDef {
	readonly key: QuarterDayKey;
	readonly month: number;
	readonly day: number;
	readonly dateLabel: string;
}

const VALID_TRADITIONS = new Set<QuarterDayTradition>(['english', 'scottish', 'celtic']);

const TRADITION_DEFS: Record<QuarterDayTradition, readonly QuarterDayDef[]> = {
	english: [
		{ key: 'Lady Day', month: 3, day: 25, dateLabel: 'Mar 25' },
		{ key: 'Midsummer', month: 6, day: 24, dateLabel: 'Jun 24' },
		{ key: 'Michaelmas', month: 9, day: 29, dateLabel: 'Sep 29' },
		{ key: 'Christmas', month: 12, day: 25, dateLabel: 'Dec 25' },
	],
	scottish: [
		{ key: 'Candlemas', month: 2, day: 2, dateLabel: 'Feb 2' },
		{ key: 'Whitsunday', month: 5, day: 15, dateLabel: 'May 15' },
		{ key: 'Lammas', month: 8, day: 1, dateLabel: 'Aug 1' },
		{ key: 'Martinmas', month: 11, day: 11, dateLabel: 'Nov 11' },
	],
	celtic: [
		{ key: 'Imbolc', month: 2, day: 1, dateLabel: 'Feb 1' },
		{ key: 'Beltane', month: 5, day: 1, dateLabel: 'May 1' },
		{ key: 'Lughnasadh', month: 8, day: 1, dateLabel: 'Aug 1' },
		{ key: 'Samhain', month: 11, day: 1, dateLabel: 'Nov 1' },
	],
};

const TRADITION_KEYS: Record<QuarterDayTradition, readonly QuarterDayKey[]> = {
	english: ENGLISH_QUARTER_DAY_KEYS,
	scottish: SCOTTISH_QUARTER_DAY_KEYS,
	celtic: CELTIC_QUARTER_DAY_KEYS,
};

function resolveTradition(t: Tempo, defaultTradition: QuarterDayTradition): QuarterDayTradition {
	const opt = (t as any).config?.pluginOptions?.quarterDays?.tradition;
	return (isString(opt) && VALID_TRADITIONS.has(opt as QuarterDayTradition))
		? (opt as QuarterDayTradition)
		: defaultTradition;
}

/**
 * Resolves the active traditional quarter / cross-quarter day period and exact `[start, end)` span.
 *
 * @param t - The source Tempo instance
 * @param defaultTradition - Default tradition (`'english'`, `'scottish'`, or `'celtic'`)
 * @param anchor - Optional reference time override
 * @returns Resolved `QuarterDayScope`
 * @internal
 */
function getQuarterDayScope(
	t: Tempo,
	defaultTradition: QuarterDayTradition,
	anchor?: any,
): QuarterDayScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const isoDate = refZdt.withCalendar('iso8601').toPlainDate();
	const tradition = resolveTradition(refTempo, defaultTradition);
	const defs = TRADITION_DEFS[tradition];

	const year = isoDate.year;
	// Build contiguous windows spanning [last of prevYear, ..., first of nextYear]
	const candidates = [
		{ def: defs[defs.length - 1]!, date: Temporal.PlainDate.from({ year: year - 1, month: defs[defs.length - 1]!.month, day: defs[defs.length - 1]!.day }) },
		...defs.map(def => ({ def, date: Temporal.PlainDate.from({ year, month: def.month, day: def.day }) })),
		{ def: defs[0]!, date: Temporal.PlainDate.from({ year: year + 1, month: defs[0]!.month, day: defs[0]!.day }) },
	];

	let activeIndex = 0;
	for (let i = 0; i < candidates.length - 1; i++) {
		if (Temporal.PlainDate.compare(isoDate, candidates[i]!.date) >= 0
			&& Temporal.PlainDate.compare(isoDate, candidates[i + 1]!.date) < 0) {
			activeIndex = i;
			break;
		}
	}

	const active = candidates[activeIndex]!;
	const next = candidates[activeIndex + 1]!;
	const Host = t.constructor as any;
	const hostOpts = { timeZone };
	const start = new Host(`${active.date.toString()}T00:00:00`, hostOpts);
	const end = new Host(`${next.date.toString()}T00:00:00`, hostOpts);

	return {
		key: active.def.key,
		tradition,
		dateLabel: active.def.dateLabel,
		group: 'quarter-day',
		keys: TRADITION_KEYS[tradition],
		span: defineSpan(t, start, end, refTempo),
	};
}

/**
 * ## createQuarterDaysTerm
 * Factory creating a Quarter Days term configured for `'english'`, `'scottish'`, or `'celtic'` traditions.
 *
 * @param options - Optional tradition configuration (defaults to `'english'`)
 * @returns Configured `QuarterDaysTerm` definition ready for `Tempo.use(...)`
 */
export function createQuarterDaysTerm(options: QuarterDaysOptions = {}) {
	const defaultTradition: QuarterDayTradition = (options.tradition && VALID_TRADITIONS.has(options.tradition))
		? options.tradition
		: 'english';

	return /*#__PURE__*/ defineTerm({
		key: 'qday',
		scope: 'quarterDay',
		aliases: ['crossQuarter'],
		description: 'Traditional English, Scottish, and Celtic Quarter / Cross-Quarter Days',
		keys: TRADITION_KEYS[defaultTradition],

		resolve(this: Tempo, anchor?: any) {
			return [getQuarterDayScope(this, defaultTradition, anchor)];
		},

		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getQuarterDayScope(this, defaultTradition, anchor);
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
 * ## QuarterDaysTerm
 * Default English Quarter Days term (`t.term.qday`, `t.term.quarterDay`, `t.term.crossQuarter`).
 */
export const QuarterDaysTerm = /*#__PURE__*/ createQuarterDaysTerm();

export const CrossQuarterTerm = QuarterDaysTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		qday: QuarterDayKey;
		crossQuarter: QuarterDayKey;
		quarterDay: QuarterDayScope;
	}
}
