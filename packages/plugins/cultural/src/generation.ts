import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook } from 'tempo-kit/plugin/sdk';
import { isNull, isUndefined } from 'tempo-kit/library';
import { defineOpenSpan, resolveReferenceTempo, type OpenTermSpan } from './span.js';

export interface GenerationRange {
	readonly key: string;
	readonly startYear: number | null;
	readonly endYear: number | null;
}

export interface GenerationOptions {
	/** Custom demographic cohort ranges overriding the default Pew Research cohorts. */
	ranges?: readonly GenerationRange[];
}

export const GENERATION_KEYS = Object.freeze([
	'Greatest',
	'Silent',
	'Baby Boomer',
	'Gen X',
	'Millennial',
	'Gen Z',
	'Gen Alpha',
	'Gen Beta',
] as const);

export type GenerationKey = (typeof GENERATION_KEYS)[number];

export interface GenerationScope {
	readonly key: string;
	readonly startYear: number | null;
	readonly endYear: number | null;
	readonly group: 'generation';
	readonly keys: readonly string[];
	readonly span: OpenTermSpan;
}

/** Standard Pew Research demographic cohort definitions with open-ended latest cohort. */
export const DEFAULT_GENERATION_RANGES: readonly GenerationRange[] = Object.freeze([
	{ key: 'Greatest', startYear: 1901, endYear: 1927 },
	{ key: 'Silent', startYear: 1928, endYear: 1945 },
	{ key: 'Baby Boomer', startYear: 1946, endYear: 1964 },
	{ key: 'Gen X', startYear: 1965, endYear: 1980 },
	{ key: 'Millennial', startYear: 1981, endYear: 1996 },
	{ key: 'Gen Z', startYear: 1997, endYear: 2012 },
	{ key: 'Gen Alpha', startYear: 2013, endYear: 2024 },
	{ key: 'Gen Beta', startYear: 2025, endYear: null },
]);

function resolveRanges(t: Tempo, defaultRanges: readonly GenerationRange[]): readonly GenerationRange[] {
	const optRanges = (t as any).config?.pluginOptions?.generation?.ranges;
	return (Array.isArray(optRanges) && optRanges.length > 0)
		? optRanges
		: defaultRanges;
}

/**
 * Resolves the demographic generation cohort and `OpenTermSpan` for a Tempo instance's year.
 *
 * @param t - The source Tempo instance
 * @param defaultRanges - Default cohort range table
 * @param anchor - Optional reference time override
 * @returns Resolved `GenerationScope`
 * @internal
 */
function getGenerationScope(
	t: Tempo,
	defaultRanges: readonly GenerationRange[],
	anchor?: any,
): GenerationScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const year = refZdt.withCalendar('iso8601').year;
	const ranges = resolveRanges(refTempo, defaultRanges);
	const keys = ranges === DEFAULT_GENERATION_RANGES
		? GENERATION_KEYS
		: Object.freeze(ranges.map(r => r.key));
	const Host = t.constructor as any;
	const hostOpts = { timeZone };

	for (const range of ranges) {
		const meetsStart = isNull(range.startYear) || year >= range.startYear;
		const meetsEnd = isNull(range.endYear) || year <= range.endYear;
		if (meetsStart && meetsEnd) {
			const start = isNull(range.startYear)
				? null
				: new Host(`${String(range.startYear).padStart(4, '0')}-01-01T00:00:00`, hostOpts);
			const end = isNull(range.endYear)
				? null
				: new Host(`${String(range.endYear + 1).padStart(4, '0')}-01-01T00:00:00`, hostOpts);

			return {
				key: range.key,
				startYear: range.startYear,
				endYear: range.endYear,
				group: 'generation',
				keys,
				span: defineOpenSpan(t, start, end, refTempo),
			};
		}
	}

	// Handle dates outside or between configured cohort ranges
	let prevEnded: GenerationRange | undefined;
	let nextStarting: GenerationRange | undefined;
	for (const range of ranges) {
		if (!isNull(range.endYear) && range.endYear < year) {
			if (!prevEnded || isNull(prevEnded.endYear) || range.endYear > prevEnded.endYear)
				prevEnded = range;
		}
		if (!isNull(range.startYear) && range.startYear > year) {
			if (!nextStarting || isNull(nextStarting.startYear) || range.startYear < nextStarting.startYear)
				nextStarting = range;
		}
	}

	if (!prevEnded && nextStarting && !isNull(nextStarting.startYear)) {
		const end = new Host(`${String(nextStarting.startYear).padStart(4, '0')}-01-01T00:00:00`, hostOpts);
		return {
			key: `Pre-${nextStarting.key}`,
			startYear: null,
			endYear: nextStarting.startYear - 1,
			group: 'generation',
			keys,
			span: defineOpenSpan(t, null, end, refTempo),
		};
	}

	if (prevEnded && !isNull(prevEnded.endYear) && !nextStarting) {
		const startYear = prevEnded.endYear + 1;
		const start = new Host(`${String(startYear).padStart(4, '0')}-01-01T00:00:00`, hostOpts);
		return {
			key: `Post-${prevEnded.key}`,
			startYear,
			endYear: null,
			group: 'generation',
			keys,
			span: defineOpenSpan(t, start, null, refTempo),
		};
	}

	if (prevEnded && !isNull(prevEnded.endYear) && nextStarting && !isNull(nextStarting.startYear)) {
		const startYear = prevEnded.endYear + 1;
		const endYear = nextStarting.startYear - 1;
		const start = new Host(`${String(startYear).padStart(4, '0')}-01-01T00:00:00`, hostOpts);
		const end = new Host(`${String(nextStarting.startYear).padStart(4, '0')}-01-01T00:00:00`, hostOpts);
		return {
			key: 'Unassigned',
			startYear,
			endYear,
			group: 'generation',
			keys,
			span: defineOpenSpan(t, start, end, refTempo),
		};
	}

	return {
		key: 'Unassigned',
		startYear: null,
		endYear: null,
		group: 'generation',
		keys,
		span: defineOpenSpan(t, null, null, refTempo),
	};
}

/**
 * ## createGenerationTerm
 * Factory creating a demographic generation cohort term with optional custom range definitions.
 *
 * @param options - Optional custom cohort ranges
 * @returns Configured `GenerationTerm` definition ready for `Tempo.use(...)`
 */
export function createGenerationTerm(options: GenerationOptions = {}) {
	const defaultRanges = (Array.isArray(options.ranges) && options.ranges.length > 0)
		? options.ranges
		: DEFAULT_GENERATION_RANGES;
	const keys = defaultRanges === DEFAULT_GENERATION_RANGES
		? GENERATION_KEYS
		: Object.freeze(defaultRanges.map(r => r.key));

	return /*#__PURE__*/ defineTerm({
		key: 'gen',
		scope: 'generation',
		description: 'Demographic generation cohorts (Pew Research standard or custom ranges)',
		keys,

		resolve(this: Tempo, anchor?: any) {
			return [getGenerationScope(this, defaultRanges, anchor) as any];
		},

		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getGenerationScope(this, defaultRanges, anchor);
			return (keyOnly === true || isUndefined(keyOnly))
				? scopeObj.key
				: (scopeObj as any);
		},

		[TermHook.format](this: any, token: string, tempo: Tempo) {
			return resolveRangeFormat(this, token, tempo);
		},
	});
}

/**
 * ## GenerationTerm
 * Demographic generation cohort term (`t.term.gen`, `t.term.generation`).
 *
 * Ships with Pew Research standard ranges (`Greatest` through open-ended `Gen Beta`),
 * supporting custom ranges via `createGenerationTerm({ ranges })` or `pluginOptions.generation.ranges`.
 */
export const GenerationTerm = /*#__PURE__*/ createGenerationTerm();

export type { OpenTermSpan };

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		gen: string;
		generation: GenerationScope;
	}
}
