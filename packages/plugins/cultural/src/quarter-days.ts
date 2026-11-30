import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeOrdinal, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isNumber, isString, isUndefined } from 'tempo-kit/library';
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
 * Builds all contiguous quarter / cross-quarter day windows spanning `[last of prevYear, ..., first of nextYear]`
 * so term navigation and shifts (`#qday` +1 / -1) can step across adjacent windows and year boundaries.
 *
 * @param t - The source Tempo instance
 * @param defaultTradition - Default tradition (`'english'`, `'scottish'`, or `'celtic'`)
 * @param anchor - Optional reference time override
 * @returns Contiguous array of `QuarterDayScope` windows and the active index
 * @internal
 */
function resolveQuarterDayWindows(
	t: Tempo,
	defaultTradition: QuarterDayTradition,
	anchor?: any,
): { windows: QuarterDayScope[]; activeIndex: number } {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const isoDate = refZdt.withCalendar('iso8601').toPlainDate();
	const tradition = resolveTradition(refTempo, defaultTradition);
	const defs = TRADITION_DEFS[tradition];
	const keys = TRADITION_KEYS[tradition];

	const year = isoDate.year;
	const candidates = [
		{ def: defs[defs.length - 1]!, date: Temporal.PlainDate.from({ year: year - 1, month: defs[defs.length - 1]!.month, day: defs[defs.length - 1]!.day }) },
		...defs.map(def => ({ def, date: Temporal.PlainDate.from({ year, month: def.month, day: def.day }) })),
		{ def: defs[0]!, date: Temporal.PlainDate.from({ year: year + 1, month: defs[0]!.month, day: defs[0]!.day }) },
	];

	const Host = t.constructor as any;
	const hostOpts = { timeZone };
	const windows: QuarterDayScope[] = [];
	let activeIndex = 0;

	for (let i = 0; i < candidates.length - 1; i++) {
		const curr = candidates[i]!;
		const next = candidates[i + 1]!;
		if (Temporal.PlainDate.compare(isoDate, curr.date) >= 0
			&& Temporal.PlainDate.compare(isoDate, next.date) < 0)
			activeIndex = i;

		const start = new Host(`${curr.date.toString()}T00:00:00`, hostOpts);
		const end = new Host(`${next.date.toString()}T00:00:00`, hostOpts);
		windows.push({
			key: curr.def.key,
			tradition,
			dateLabel: curr.def.dateLabel,
			group: 'quarter-day',
			keys,
			span: defineSpan(t, start, end, refTempo),
		});
	}

	return { windows, activeIndex };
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
			return resolveQuarterDayWindows(this, defaultTradition, anchor).windows;
		},

		define(this: Tempo, keyOnly?: boolean | string | number, anchor?: any) {
			const { windows, activeIndex } = resolveQuarterDayWindows(this, defaultTradition, anchor);
			if (isNumber(keyOnly)) {
				return (Number.isInteger(keyOnly) && keyOnly >= 1 && keyOnly <= 4)
					? windows[keyOnly]
					: undefined;
			}
			if (isString(keyOnly)) {
				const target = keyOnly.toLowerCase();
				const matched = windows.find((w, i) => i >= activeIndex && w.key.toLowerCase() === target)
					?? windows.find(w => w.key.toLowerCase() === target);
				return matched;
			}
			const scopeObj = windows[activeIndex]!;
			return (keyOnly === true || isUndefined(keyOnly))
				? scopeObj.key
				: scopeObj;
		},

		[TermHook.ordinal](this: any, groups: Record<string, any>, anchor: Tempo) {
			return resolveRangeOrdinal(this, groups, anchor);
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
