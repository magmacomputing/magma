import type { Property, ValueOf } from '#library/type.library.js';
import type { Interval } from '#library/scheduling/interval.class.js';
import type { Tempo } from '../../tempo.class.js';
import type { Duration } from '../../tempo.type.js';
import { TermError, TermHook } from '#tempo/support';

/**
 * ## TempoTermType
 * Specialized Tempo class type including term resolution error handling.
 */
export type TempoTermType = typeof Tempo & {
	[TermError]?: (config: any, term: string) => void;
}

export type TermHookSymbol = ValueOf<typeof TermHook>;

/**
 * Context provided during onTermParse hook evaluation.
 */
export interface TermParseContext {
	anchor?: Tempo;
	timeZone?: string;
	calendar?: string;
	locale?: string;
	[key: string]: any;
}

/**
 * Protocol contract for Term Plugins implementing lifecycle hooks.
 */
export interface TermLifecycleHooks {
	/** Invoked when the lexer/parser encounters an explicit '#' term expression */
	[TermHook.parse]?: (input: string, context?: TermParseContext) => Tempo | Temporal.ZonedDateTime | undefined;

	/** Invoked for ordinal offsets anchored to terms (e.g. "3rd day of #qtr.2") */
	[TermHook.ordinal]?: (groups: Record<string, any>, anchor: Tempo, context?: TermParseContext) => Tempo | Temporal.ZonedDateTime | undefined;

	/** Stepping arithmetic for t.add({ '#term': n }) or t.sub({ '#term': n }) */
	[TermHook.step]?: (unit: string, count: number, tempo: Tempo) => Tempo | Temporal.ZonedDateTime | undefined;

	/** Difference arithmetic for t1.until(t2, '#term') or t1.since(t2, '#term') */
	[TermHook.diff]?: (other: Tempo, unit: string, tempo: Tempo) => number | undefined;

	/** Boundary snapping for t.set({ '#term': 'start' | 'mid' | 'end' }) */
	[TermHook.bound]?: (boundary: 'start' | 'mid' | 'end', unit: string, tempo: Tempo) => Tempo | Temporal.ZonedDateTime | undefined;

	/** Invoked when the format engine encounters a custom term token (e.g. '{#FQ}') */
	[TermHook.format]?: (token: string, tempo: Tempo) => string | undefined;
}

/**
 * ## TermPlugin
 * Interface for term-driven parsing and resolution.
 */
export interface TermPlugin extends TermLifecycleHooks {
	/** Unique identifier for the term */
	key: string;
	/** Optional secondary alias keys for the term */
	aliases?: readonly string[] | string[];
	/** Version of the term plugin */
	version?: string;
	/** Scope or category of the term */
	scope?: string;
	/** Human-readable description of the term */
	description?: string;
	/** Locale-specific term translations */
	locale?: Record<string, string | Function>;
	/** Grouping information for the term */
	groups?: any;
	/** Array of time ranges this term represents */
	ranges?: readonly any[] | any[];
	/** Colocated or runtime configuration options */
	options?: any;
	/** Resolves the term to concrete time ranges */
	resolve?: (this: Tempo, anchor?: any, alias?: string) => readonly (Range | ResolvedRange)[] | (Range | ResolvedRange)[];
	/** Defines the term's value or range */
	define: (this: Tempo, keyOnly?: boolean, anchor?: any, alias?: string) => string | Range | ResolvedRange | readonly (Range | ResolvedRange)[] | (Range | ResolvedRange)[] | undefined | null;
	[key: string]: any;
}

/**
 * ## TermFactory
 * Callable hybrid term definition that carries descriptor properties
 * and can also be invoked as a factory with call-site options.
 */
export type TermFactory<T extends TermPlugin = TermPlugin, Opts = any> = T & {
	(options?: Opts): T & { options?: Opts };
};

/** mapping of terms to their resolved values */
export type Terms = Property<any>;

/**
 * ## Range
 * Discrete time interval within a specific term.
 *
 * When Range.year is a number it is interpreted as a relative offset if |year| ≤ 10
 * and as an absolute year otherwise.
 */
export type Range = {
	/** Unique identifier for the range */
	key: string | null;
	/** Categorization marker (e.g. 'western', 'chinese', 'fiscal') */
	group?: string;
	[meta: string]: any;
} & (
		/** Year value or offset */ { year: number } |
		/** Month value (1-12) */ { month: number } |
		/** Week value */ { week: number } |
		/** Day value */ { day: number } |
		/** Hour value (0-23) */ { hour: number } |
		/** Minute value (0-59) */ { minute: number } |
		/** Second value (0-59) */ { second: number } |
		/** Millisecond value */ { millisecond: number } |
		/** Microsecond value */ { microsecond: number } |
		/** Nanosecond value */ { nanosecond: number } |
		/** Encapsulated temporal boundary span */ { span: TermSpan }
	) & {
		/** Optional year override */
		year?: number;
		/** Optional month override */
		month?: number;
		/** Optional week override */
		week?: number;
		/** Optional day override */
		day?: number;
		/** Optional hour override */
		hour?: number;
		/** Optional minute override */
		minute?: number;
		/** Optional second override */
		second?: number;
		/** Optional millisecond override */
		millisecond?: number;
		/** Optional microsecond override */
		microsecond?: number;
		/** Optional nanosecond override */
		nanosecond?: number;
	}

/**
 * ## TermSpan
 * Encapsulated temporal boundaries and duration progress metrics.
 */
export interface TermSpan {
	/** Start boundary of the term range (frozen Tempo instance) */
	start: Tempo;
	/** End boundary of the term range (frozen Tempo instance) */
	end: Tempo;
	/** Total duration of the range from start to end */
	total: Duration | Temporal.Duration;
	/** Duration elapsed from start to current instant */
	elapsed: Duration | Temporal.Duration;
	/** Duration remaining from current instant until end */
	remaining: Duration | Temporal.Duration;
	/** Normalized progress ratio through the range (0.0 .. 1.0) */
	progress: number;
	/** Lazily constructed `Interval` spanning half-open `[start, end)`. */
	readonly interval: Interval<Tempo>;
}

/**
 * ## ResolvedRange
 * Term range with encapsulated boundaries, duration metrics, and domain metadata.
 */
export type ResolvedRange = {
	/** Unique identifier for the matched range */
	key: string;
	/** Human-readable label for the range */
	label?: string;
	/** All available keys in this term's cycle */
	keys?: readonly string[];
	/** The temporal boundary and progress span */
	span: TermSpan;
	/** Optional resolved configuration used to compute this range */
	config?: Readonly<Record<string, any>>;
	/** Scope or category of the term */
	scope?: string;
	/** Locale-specific translations */
	locale?: Record<string, string | Function>;
	/** Primary unit for this range */
	unit?: string;
	/** Rollover behavior for the range */
	rollover?: string;
	[str: string]: any;
};
