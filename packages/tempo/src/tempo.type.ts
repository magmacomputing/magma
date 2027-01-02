/**
 * Tempo type definitions — exported as flat top-level types.
 *
 * Consumers access these via the `Tempo` namespace which is reconstructed
 * by `tempo.index.ts` using `export * as Tempo from '#tempo/tempo.type.js'`.
 *
 * Inside `tempo.class.ts` these are accessed via `import * as t`.
 */
import type { DebugLevel } from '#library/logger.class.js';
import type { ScopedSet } from '#library/scopedset.class.js';
import type { IntRange, NonOptional, Property, Plural, TemporalObject, TypeValue, RegistryOption, Brand, LooseUnion, Evaluable, MutableObject, ValueOf } from '#library/type.library.js';
import type { GeoOptions, GeoConfig } from '#library/mapper.core.js';
import type { BoundedCache } from '#library/cache.class.js';
import type { WeakCache } from '#library/weakcache.class.js';
import type { Interval as TempoInterval } from '#library/scheduling/interval.class.js';

export type { GeoOptions, GeoConfig };
export type { ResolvedLocaleInfo, LocaleWeekInfo, TempoIntlNamespace } from '#library/international.library.js';

import { sym, type TempoBrand } from '#tempo/support/support.symbol.js';
import * as enums from '#tempo/support/support.enum.js';
import { SLICK_KEYS, type Snippet, type Layout, type Event, type Period, type Ignore } from '#tempo/support/support.default.js';
import type { Token } from '#tempo/support/support.symbol.js';

import type { AliasEngine } from './engine/engine.alias.js';
import type { PatternCompiler } from './engine/engine.pattern.js';

import type { TermPlugin, TermFactory } from '#tempo/plugin/term/term.type.js';
import type { TempoPlugin } from '#tempo/plugin/plugin.util.js';
import type { PluginFactory, PluginDescriptor, PluginTuple } from './plugin/plugin.type.js';
import type { Tempo } from '#tempo/tempo.class.js';

export type { PluginFactory, PluginDescriptor, PluginTuple } from './plugin/plugin.type.js';
export type { TermFactory } from '#tempo/plugin/term/term.type.js';
export type { TempoPlugin };

/**
 * Isolated `Tempo` subclass returned by `Tempo.extend()`, augmented with
 * deterministic disposal (`[Symbol.dispose]`, `[Symbol.asyncDispose]`, `isDisposed`).
 */
export type TempoSandbox = typeof Tempo & {
	readonly isDisposed: boolean;
	[Symbol.dispose](): void;
	[Symbol.asyncDispose](): Promise<void>;
};

/**
 * ## PluginEntry
 * Permissible plugin entry in Tempo configuration or use() calls.
 * Supports bare plugins, callable plugin factories, term plugins, or tuples [Plugin, Options].
 */
export type PluginEntry<T = any, Opts = any> =
	| TempoPlugin<Opts>
	| PluginFactory<any, Opts>
	| TermPlugin
	| TermFactory<any, Opts>
	| PluginTuple<any, Opts>
	| [any, Opts]
	| ((tempo: any, options?: any, ...args: any[]) => any);

declare global {
	interface globalThis {
		/**
		 * User-facing Global Discovery slot.
		 * Applications place a Discovery object here (keyed by the string returned by
		 * `Symbol.keyFor(sym.$Tempo)`, or by a custom symbol passed to `Tempo.init`).
		 * Internal machinery now lives inside the TempoRuntime — see `tempo.runtime.ts`.
		 */
		[sym.$Tempo]?: Internal.Discovery;
	}
}

/** A string representing a Temporal.ZonedDateTime in ISO 8601 format (e.g. 2026-05-10T10:26:04+10:00[Australia/Sydney]) */
export type ISOString = Brand<string, 'ISO8601'>;

/** the value that Tempo will attempt to interpret as a valid ISO date / time */
export type DateTime = ISOString | string | number | bigint | Date | Tempo | TempoBrand | TemporalObject | Temporal.ZonedDateTimeLike | Temporal.DurationLike | undefined | null;

export type Pattern = string | RegExp
/**
 * AliasContext: a lightweight, chainable host that mimics a Tempo instance.
 * Used as the 'this' context within Functional Aliases (Events and Periods).
 */
export interface AliasContext {
	/** add a duration or Term to the current state and return a new context */
	add(value: DateTime | string | Record<string, any>, options?: Options): AliasContext;
	/** @hidden */
	plus(value: DateTime | string | Record<string, any>, options?: Options): AliasContext;
	/** subtract a duration or Term from the current state and return a new context */
	subtract(value: DateTime | string | Record<string, any>, options?: Options): AliasContext;
	/** @hidden */
	sub(value: DateTime | string | Record<string, any>, options?: Options): AliasContext;
	/** @hidden */
	minus(value: DateTime | string | Record<string, any>, options?: Options): AliasContext;
	/** set the current state to a new value (alias, date, or Term) and return a new context */
	set(value: DateTime | string | (Partial<Temporal.ZonedDateTimeLike> & { mer?: Meridiem; meridiem?: Meridiem }), options?: Options): AliasContext;
	/** @hidden */
	with(value: DateTime | string | (Partial<Temporal.ZonedDateTimeLike> & { mer?: Meridiem; meridiem?: Meridiem }), options?: Options): AliasContext;
	/** reset the context to the current system time ('now') */
	toNow(): AliasContext;
	/** return the current state as a raw Temporal.ZonedDateTime */
	toDateTime(): Temporal.ZonedDateTime;
	/** return the current state as a raw Temporal.ZonedDateTime */
	readonly zdt: Temporal.ZonedDateTime;
	/** return the ISO string representation of the current state */
	toString(): ISOString;

	/** Year number */                      readonly yy: number;
	/** Month number (1-12) */              readonly mm: IntRange<1, 12>;
	/** Day of month (1-31) */              readonly dd: IntRange<1, 31>;
	/** Hour (0-23) */                      readonly hh: IntRange<0, 23>;
	/** Minute (0-59) */                    readonly mi: IntRange<0, 59>;
	/** Second (0-59) */                    readonly ss: IntRange<0, 59>;
	/** IANA TimeZone identifier */         readonly tz: string;
	/** Calendar identifier */              readonly cal: string;
	/** Resolved BCP 47 locale */           readonly locale: string;
	/** Resolved hemisphere */              readonly sphere: enums.COMPASS | undefined;
	/** Current configuration state */      readonly config: Internal.Config;
}

/** Function-based alias handler for Events and Periods */
export type AliasFunction = (this: AliasContext) => DateTime | AliasContext;

export type Logic = string | number | AliasFunction;
export type Pair = [string, string] | readonly [string, string]
export type LayoutPair = Pair | string[] | readonly string[]
export type Groups = Record<string, string>

/**
 * Configuration options for Tempo instances and operations.
 */
/**
 * Updated Options type to support new planner: { layoutOrder: string[] } structure.
 * Both top-level and grouped options are supported.
 */
export interface Options extends Partial<Internal.BaseOptions> {
	planner?: PlannerOptions | undefined;
	intl?: IntlOptions | undefined;
	[key: string]: any;
}

/**
 * # Plugin
 * extend the functionality of the Tempo class.
 * Every attempt to resolve an input to a Tempo should always be checked with .isValid before continuing.
 * Otherwise unpredictable behaviour is likely.
 */

/** Configuration to use for #until() and #since() argument */
export type DateTimeUnit = Temporal.DateUnit | Temporal.TimeUnit
export type Unit = DateTimeUnit | Plural<DateTimeUnit> | Element | `#${string}`
export type CompareUnit = DateTimeUnit | Plural<DateTimeUnit> | Element | 'date' | 'dates' | 'time' | 'times'
export interface CompareOptions {
	/** Unit granularity for comparison (if omitted, compares exact instants) */
	unit?: CompareUnit;
	/** Reference timezone used when coercing raw inputs and evaluating unit boundaries */
	timeZone?: Evaluable<Temporal.TimeZoneLike | undefined>;
	/** Reference calendar used when coercing raw inputs and evaluating unit boundaries */
	calendar?: Evaluable<Temporal.CalendarLike | undefined>;
	/** Reference Tempo or date-time value whose resolved timezone and calendar anchor the comparison */
	anchor?: DateTime | Options;
}
export type EqualOptions = CompareOptions
/** Interval and range boundary inclusivity modes (`'[)' | '[]' | '()' | '(]'`) */
export type Bounds = enums.BOUNDS
export type BOUNDS = enums.BOUNDS
/** Options for `t.is.between()` controlling unit granularity, anchor frame, and boundary inclusivity */
export interface BetweenOptions extends CompareOptions {
	/** Boundary inclusivity mode (defaults to `Tempo.enums.BOUNDS.halfOpen` / `'[)'`) */
	bounds?: Bounds;
}
/** Range-like input accepted by `t.is.between(range, options?)` */
export type BetweenRange = TempoInterval<any> | { start?: DateTime | null; end?: DateTime | null }
/** Custom predicate function registered via `config.registry.predicates` */
export type PredicateFn<Args extends any[] = any[]> = (tempo: Tempo, ...args: Args) => boolean

/**
 * Augment this interface in your plugin or app to register additional
 * custom predicates for compile-time autocomplete on `t.is`.
 *
 * @example
 * declare module 'tempo-kit' {
 *   interface TempoPredicateRegistry {
 *     businessDay(): boolean;
 *     olderThan(years: number): boolean;
 *   }
 * }
 */
export interface TempoPredicateRegistry {}

/** Built-in relational and calendar state predicates exposed on `t.is` */
export interface TempoBuiltinPredicates {
	/** checks whether this `Tempo` is strictly earlier than `now` at the requested unit, `#term` span, or options precision. */
	before(unitOrOptions: CompareUnit | CompareOptions | `#${string}`): boolean;
	/** checks whether this `Tempo` is strictly earlier than `other` (or `now` if omitted) at the requested unit or `#term` span. */
	before(other?: DateTime | Options, unit?: CompareUnit | CompareOptions | `#${string}`): boolean;

	/** checks whether this `Tempo` is strictly later than `now` at the requested unit, `#term` span, or options precision. */
	after(unitOrOptions: CompareUnit | CompareOptions | `#${string}`): boolean;
	/** checks whether this `Tempo` is strictly later than `other` (or `now` if omitted) at the requested unit or `#term` span. */
	after(other?: DateTime | Options, unit?: CompareUnit | CompareOptions | `#${string}`): boolean;

	/** checks whether this `Tempo` matches `now` at the requested unit, `#term` selector (span or `#term.<prop>`), or options precision. */
	same(unitOrOptions: CompareUnit | CompareOptions | `#${string}`): boolean;
	/** checks whether this `Tempo` matches `other` (or `now` if omitted) at the requested unit or `#term` selector. */
	same(other?: DateTime | Options, unit?: CompareUnit | CompareOptions | `#${string}`): boolean;

	/** checks whether this `Tempo` is earlier than or equal to `now` at the requested unit, `#term` span, or options precision. */
	sameOrBefore(unitOrOptions: CompareUnit | CompareOptions | `#${string}`): boolean;
	/** checks whether this `Tempo` is earlier than or equal to `other` (or `now` if omitted) at the requested unit or `#term` span. */
	sameOrBefore(other?: DateTime | Options, unit?: CompareUnit | CompareOptions | `#${string}`): boolean;

	/** checks whether this `Tempo` is later than or equal to `now` at the requested unit, `#term` span, or options precision. */
	sameOrAfter(unitOrOptions: CompareUnit | CompareOptions | `#${string}`): boolean;
	/** checks whether this `Tempo` is later than or equal to `other` (or `now` if omitted) at the requested unit or `#term` span. */
	sameOrAfter(other?: DateTime | Options, unit?: CompareUnit | CompareOptions | `#${string}`): boolean;

	/** checks whether this `Tempo` falls within an `Interval` or `{ start, end }` range. */
	between(range: BetweenRange, unitOrOptions?: CompareUnit | BetweenOptions): boolean;
	/** checks whether this `Tempo` falls between `start` and `end` (default bounds: `'[)'` half-open). */
	between(start: DateTime | Options | null | undefined, end: DateTime | Options | null | undefined, unitOrOptions?: CompareUnit | BetweenOptions): boolean;

	/** checks whether this `Tempo`'s year is a leap year in its active calendar. */
	leapYear(): boolean;
	/** checks whether this `Tempo` falls on a weekend day according to its active locale's `weekInfo.weekend` (default `[6, 7]`). */
	weekend(): boolean;
	/** checks whether this `Tempo` falls on a weekday (the logical inverse of `weekend()`). */
	weekday(): boolean;
	/** checks whether this `Tempo` is on the same calendar day as `now`. */
	today(): boolean;
	/** checks whether this `Tempo`'s instant is strictly before `now`. */
	past(): boolean;
	/** checks whether this `Tempo`'s instant is strictly after `now`. */
	future(): boolean;
	/** checks whether this `Tempo` is currently observing Daylight Saving Time in its timezone. */
	dst(): boolean;
}

/** Frozen predicate namespace exposed on `Tempo` instances via `t.is` */
export type TempoPredicates = Readonly<TempoBuiltinPredicates & TempoPredicateRegistry>
export type Units = Plural<DateTimeUnit>
export type BaseDuration = Record<Units, number>
/**
 * # FlexibleDuration
 * A distributive mapped type over {@link Units} which requires at least one duration key 
 * from {@link BaseDuration} (the mapped key K) while making all other BaseDuration 
 * properties optional.
 * 
 * @example
 * // Valid: at least one key is present
 * const a: FlexibleDuration = { hours: 1 };
 * const b: FlexibleDuration = { hours: 1, minutes: 30 };
 * 
 * // Invalid: empty object (no mandatory key)
 * const c: FlexibleDuration = {}; 
 */
export type FlexibleDuration = {
	[K in Units]: Pick<BaseDuration, K> & { [P in keyof Omit<BaseDuration, K>]?: number };
}[Units]
export type Until = (Options & { unit?: Unit }) | Unit

export type Mutate = 'start' | 'mid' | 'end'
export type TermOffset = { [K: `#${string}`]: number | string }
export type SetFields = {
	[K in Mutate]?: Unit | 'yow' | 'yw' | 'isoYear' | 'isoyear' | 'isoWeek' | 'isoweek' | `#${string}`;
} & {
	[K in 'date' | 'time' | 'event' | 'period']?: string;
} & {
	[K in 'year' | 'month' | 'week' | 'isoWeek' | 'isoweek' | 'isoYear' | 'isoyear' | 'yw' | 'yow' | 'day' | 'hour' | 'minute' | 'second' | 'millisecond' | 'microsecond' | 'nanosecond']?: number | Mutate | (string & {});
}
export type SlickKey = ValueOf<SLICK_KEYS>;
export type SlickOffset = { [K in SlickKey]?: string };

export type MutateShorthand = {
	yy?: LooseUnion<number | Mutate>;
	/** @internal */
	yw?: LooseUnion<number | Mutate>;
	yow?: LooseUnion<number | Mutate>;
	isoYear?: LooseUnion<number | Mutate>;
	isoyear?: LooseUnion<number | Mutate>;
	mm?: LooseUnion<mm | Mutate>;
	/** @internal */
	wy?: LooseUnion<wy | Mutate>;
	woy?: LooseUnion<woy | Mutate>;
	isoWeek?: LooseUnion<number | Mutate>;
	isoweek?: LooseUnion<number | Mutate>;
	dd?: LooseUnion<dd | Mutate>;
	hh?: LooseUnion<hh | Mutate>;
	mi?: LooseUnion<mi | Mutate>;
	ss?: LooseUnion<ss | Mutate>;
	ms?: LooseUnion<ms | Mutate>;
	us?: LooseUnion<us | Mutate>;
	ns?: LooseUnion<ns | Mutate>;
	wkd?: LooseUnion<wkd>;
}

export type Meridiem = LooseUnion<'am' | 'pm' | 'AM' | 'PM' | 'a' | 'p' | 'a.m.' | 'p.m.'>;
export type MutateSet = SetFields & MutateShorthand & {
	timeZone?: Temporal.TimeZoneLike;
	calendar?: Temporal.CalendarLike;
	mer?: Meridiem;
	meridiem?: Meridiem;
} & TermOffset | DateTime
export type AddUnits = { [K in Unit]?: number };
export type MutateAdd = AddUnits & { [K in Element | 'yow' | 'yw' | 'isoYear' | 'isoyear' | 'isoWeek' | 'isoweek']?: number } & TermOffset | DateTime

export type Modifier = '=' | '-' | '+' | '<' | '<=' | '-=' | '>' | '>=' | '+=' | 'this' | 'next' | 'prev' | 'last' | 'first' | undefined
export type Relative = 'ago' | 'hence' | 'prior' | 'from now'

export type mm = IntRange<1, 12>
export type dd = IntRange<1, 31>
export type hh = IntRange<0, 23>
export type mi = IntRange<0, 59>
export type ss = IntRange<0, 59>
export type ms = IntRange<0, 999>
export type us = IntRange<0, 999>
export type ns = IntRange<0, 999>
/** ISO 8601 week number (1-53) */
export type woy = IntRange<1, 53>
/** @internal alias for `woy` */
export type wy = woy;
export type wkd = IntRange<1, 7>

export interface RelativeDurationOptions {
	locale?: string;
	style?: Intl.RelativeTimeFormatStyle;
	numeric?: Intl.RelativeTimeFormatNumeric;
}

export type Duration = Readonly<NonOptional<Temporal.DurationLikeObject>> & {
	readonly iso: string;
	readonly sign: number;
	readonly blank: boolean;
	readonly unit: string | undefined;
	balance(opts?: { nominal?: boolean; relativeTo?: any; largestUnit?: Unit | string }): Duration;
	format(opts?: Intl.NumberFormatOptions & { locales?: string | string[] }): string;
	relative(opts?: RelativeDurationOptions): string;
	scale(factor: number, opts?: { relativeTo?: any }): Duration;
	multiply(factor: number, opts?: { relativeTo?: any }): Duration;
	divide(divisor: number, opts?: { relativeTo?: any }): Duration;
};

/** mapping of format names to instance-resolutions (string) */
export type Formats = enums.Formats;

/** Union of all known format strings */
export type Format = enums.Format;
/** Enum registry of format strings */
export type FormatRegistry = enums.FormatEnum;

/**
 * Augment this interface in your plugin or app to register additional
 * format tokens for compile-time validation via `ValidateFormat`.
 *
 * @example
 * // In a plugin's .d.ts:
 * declare module 'tempo-kit' {
 *   interface TempoFormatTokens {
 *     'fiscal.quarter': true;
 *   }
 * }
 */
export interface TempoFormatTokens {
	// ── year / week ───────────────────────────────────
	yyyy: true; yy: true; yow: true;
	// ── week-of-year ─────────────────────────────────
	woy: true;
	// ── era / eon ─────────────────────────────────────
	era: true; eon: true;
	// ── month ─────────────────────────────────────────
	mm: true; mon: true; mmm: true;
	// ── day ───────────────────────────────────────────
	dd: true; dow: true; doy: true; wkd: true; www: true;
	// ── hour / minute / second ────────────────────────
	hh: true; h12: true; mer: true;
	mi: true; ss: true;
	// ── sub-second ────────────────────────────────────
	ms: true; us: true; ns: true; ff: true;
	// ── composite date/time ───────────────────────────
	ymd: true; dmy: true; mdy: true; hms: true; time: true;
	// ── timestamp / zone / calendar ───────────────────
	ts: true; tz: true; cal: true; locale: true; sphere: true; iso: true;
	// ── specialized tokens & counters ─────────────────
	dim: true; diy: true; jj: true;
	// ── relative day/time tokens ──────────────────────
	relDay: true; relTime: true;
	// ── built-in FORMAT presets (composable in braces) ─
	display: true; weekDate: true; weekTime: true; weekStamp: true;
	dayMonth: true; dayDate: true; dayTime: true; logStamp: true;
	sortTime: true; yearWeek: true; yearMonth: true; yearMonthDay: true; date: true;
}

/** All statically-known base token names (derived from TempoFormatTokens). */
type _CoreToken = keyof TempoFormatTokens;

/**
 * Accepted token shapes inside a `{…}` brace pair:
 * - a core token alone: `{yyyy}`
 * - a core token with one or more modifiers: `{dd:ord}`, `{tz:zzzzz}`
 * - a term-plugin key (always accepted, cannot be statically known): `{#season.key}`
 * - a dynamic namespace or property path token: `{geo.city}`, `{finance.taxYear}`, `{term.quarter}`
 */
type _ValidToken = _CoreToken | `${_CoreToken}:${string}` | `#${string}` | `${string}.${string}`;

/**
 * Compile-time validator for Tempo format strings.
 *
 * - Recursively walks every `{token}` brace-pair in the string.
 * - Accepts any token in `TempoFormatTokens`, modifier suffixes (`{dd:ord}`),
 *   and term-plugin keys (`{#season.key}`).
 * - When `S` is a plain `string` variable (not a literal) validation is skipped
 *   to avoid false positives.
 * - Returns a descriptive error literal when an unknown token is found, which
 *   surfaces as a readable type error in the IDE.
 *
 * @example
 * // Valid — no IDE error
 * tempo.format('{www}, {dd} {mmm} {yyyy}');
 *
 * // Invalid — IDE highlights the bad token
 * tempo.format('{mon} {dy}');
 * //                    ^^ Type '"❌ '{dy}' is not a valid Tempo format token"'
 */
export type ValidateFormat<S extends string> =
	string extends S ? string																	// S widened to string (variable) — skip
	: S extends `${string}\\${string}` ? string								// escaped braces present — skip validation
	: S extends `${string}{${infer T}}${infer Rest}`
	? T extends _ValidToken
	? ValidateFormat<Rest>																		// valid token, recurse into tail
	: `❌ '{${T}}' is not a valid Tempo format token`		 		// bad token — surfaced as IDE error
	: string;																									// no more braces — valid

export type WEEKDAY = enums.WEEKDAY
export type WEEKDAYS = enums.WEEKDAYS
export type MONTH = enums.MONTH
export type MONTHS = enums.MONTHS
export type DURATION = enums.DURATION
export type DURATIONS = enums.DURATIONS
export type COMPASS = enums.COMPASS
export type SEASON = enums.SEASON
export type ELEMENT = enums.ELEMENT
export type TIMEZONE = enums.TIMEZONE
export type MODE = enums.MODE
export type NUMBER = enums.Number
export type ORDINAL = enums.ORDINAL

export type Weekday = enums.Weekday
export type Month = enums.Month
export type Element = enums.Element
export type Number = enums.Number
export type Ordinal = enums.Ordinal
export type Mode = enums.MODE

export interface RelativeTime {
	/** Pre-configured relative time formatter */							format?: Intl.RelativeTimeFormat;
	/** Default style for relative time */										style?: Intl.RelativeTimeFormatStyle;
}

export interface FormatOptions extends Intl.DateTimeFormatOptions {
	/** Timezone for formatting */
	timeZone?: string;
	/** Calendar system for formatting */
	calendar?: string;
	/** Locale or array of locales for formatting */
	locale?: string | readonly string[];
	/** Format mask or array of format masks */
	format?: string | readonly string[];
	/** Formatting dialect (e.g. 'ldml', 'strftime', 'moment') */
	dialect?: string;
}

export interface IntlOptions {
	/** relative time formatting configuration */							relativeTimeFormat?: RelativeTime | ((value: number, unit: any) => string);
	/** multi-unit duration formatting configuration */				durationFormat?: any | ((duration: any) => string);
	/** absolute unit duration formatting configuration */		numberFormat?: Intl.NumberFormatOptions | ((value: number, unit: any) => string);
}

export interface PlannerOptions {
	/** preferred parse-order of layouts */										layoutOrder?: readonly (string | symbol)[] | (string | symbol)[] | undefined;
	/** enable parse planner pre-filtering */									preFilter?: boolean | undefined;
}

export interface MonthDay {
	/** locale-names that prefer 'mm-dd-yy' date order */			locales?: string[] | readonly string[];
	/** swap parse-order of layouts */												layouts?: LayoutPair[] | readonly LayoutPair[];
	/** timezones to use for MDY fallback (per locale) */			timezones?: Record<string, string[] | readonly string[]>;
	/** indicates if MDY parsing order is currently active */ active?: boolean | undefined;
	/** @internal indicates if the active flag was explicitly set by the user */ isExplicit?: boolean | undefined;
	/** @internal resolved locale and timezone metadata */		resolvedLocales?: readonly { readonly locale: string; readonly timeZones: readonly string[]; }[] | { locale: string; timeZones: string[]; }[] | undefined;
}

/** Type for consistency in expected arguments for helper functions */
export interface Params<T> {
	(tempo?: DateTime, options?: Options): T;									// parse DateTime, default to Temporal.Instance.now()
	(options: Options): T;																		// provide just the Options (use {value:'XXX'} for specific DateTime)
}

export namespace Internal {
	export type Registry = Map<symbol, RegExp>
	export type TokenEvaluator = (zdt: Temporal.ZonedDateTime, context: { modifiers: string[], config: Config }) => string | number | bigint;

	/** the Options object found in a config-module, or passed to a call to Tempo.init({}) or 'new Tempo({})' */
	export interface BaseOptions {
		/** localStorage key */																	store?: string | undefined;
		/** globalThis Discovery Symbol */											discovery?: string | symbol | Discovery | undefined;
		/** additional console.log for tracking */							debug?: DebugLevel | undefined;
		/** catch or throw Errors */														catch?: boolean | undefined;
		/** suppress console output during catch */							silent?: boolean | undefined;
		/** convenience error handling policy preset */					error?: 'throw' | 'catch' | 'silent' | 'log' | undefined;
		/** Temporal timeZone */																timeZone?: Evaluable<Temporal.TimeZoneLike | undefined> | undefined;
		/** Temporal calendar */																calendar?: Evaluable<Temporal.CalendarLike | undefined> | undefined;
		/** locale (e.g. en-AU) */															locale?: Evaluable<string | readonly string[]> | undefined;
		/** pivot year for two-digit years */										pivot?: number | undefined;
		/** hemisphere for term.qtr or term.szn */							sphere?: Evaluable<enums.COMPASS | undefined> | undefined;
		/** Geolocation coordinates configuration for location-aware plugins */ geo?: GeoOptions | undefined;
		/** Latitude coordinate in degrees @internal */ 				latitude?: number | undefined;
		/** Latitude coordinate alias in degrees @internal */ 	lat?: number | undefined;
		/** Longitude coordinate in degrees @internal */ 				longitude?: number | undefined;
		/** Longitude coordinate alias in degrees @internal */ 	lng?: number | undefined;
		/** internationalization configuration (relativeTime, etc.) */ intl?: IntlOptions | undefined;
		/** parse planner configuration (layoutOrder, etc.) */  planner?: PlannerOptions | undefined;
		/** Precision to measure timestamps (ms | us) */				timeStamp?: TimeStamp | undefined;
		/** Precision to measure timestamps alias */						timestamp?: TimeStamp | undefined;
		/** initialization strategy ('auto'|'strict'|'defer') */mode?: enums.MODE | undefined;
		/** regional date-parsing configuration */							monthDay?: MonthDay | boolean | undefined;
		/** Format mask, array of format masks, or dynamic mask resolver */ format?: Evaluable<string | readonly string[]> | undefined;
		/** Format dialect or dynamic dialect resolver (e.g. 'ldml', 'strftime', 'moment') */ dialect?: Evaluable<string> | undefined;
		/** custom data augmentation registries */							registry?: {
		/** Format string templates */														formats?: Property<any>;
		/** Dialect formatting/parsing engines */									dialects?: Record<string, any>;
		/** Locale-specific configurations */											locales?: Record<string, Record<string, string | Function | Record<string, any>>>;
		/** Temporal modifiers for relative dates */							modifiers?: Record<string, string | readonly string[] | string[]>;
		/** Token evaluators for custom parsing patterns */				tokens?: Record<string, TokenEvaluator>;
		/** Custom predicate functions bound onto `t.is` */				predicates?: Record<string, PredicateFn>;
		/** Snippet registry for parsing shortcuts */							snippets?: Snippet | RegistryOption<Pattern>;
		/** Layout registry for date/time patterns */							layouts?: Layout | RegistryOption<Pattern>;
		/** Event registry for special dates */										events?: Event | RegistryOption<Logic>;
		/** Period registry for time-of-day aliases */						periods?: Period | RegistryOption<Logic>;
		/** Number name mappings */																numbers?: Record<string, number>;
		/** Ordinal name mappings */															ordinals?: Record<string, number>;
		/** Noise words to ignore during parsing */								ignores?: Ignore;
	};
		/** URLs or file paths to inherit configuration from */
		extends?: string | string[];
		/**
		 * Plugins or terms to extend onto Tempo.
		 * 
		 * @remarks
		 * To provide configuration options or defaults for plugins, use `pluginOptions` instead.
		 */
		plugins?: PluginEntry | (PluginEntry | any)[];
		/** Plugin configuration defaults and dictionaries keyed by plugin name */
		pluginOptions?: Record<string, any>;
		/** supplied value to parse */													value?: DateTime;
		/** @internal temporary anchor used during parsing */		anchor?: any;
		/** @internal accumulated parse results */							result?: Match[] | undefined;
	}

	/** high-precision precision to measure timestamps (ms | us) */
	export type TimeStamp = 'ss' | 'ms' | 'us' | 'ns'

	/** internal metadata for a plugin to track installation */
	export interface PluginContainer extends TempoPlugin {
		installed?: boolean;
	}

	/** the encapsulated state of a Tempo instance */
	export interface State {																	// 'global' and 'local' variables
		/** current defaults for all Tempo instances */					config: MutableObject<Config>;
		/** parsing rules */																		parse: Parse;
		/** @internal explicit options snapshot */							options?: Options;
		/** @internal current valid configuration options */		OPTION: Set<string>;
		/** @internal valid Temporal units for ZonedDateTime */	ZONED_DATE_TIME: Set<string>;
		/** @internal keys explicitly provided during init */		userProvidedKeys: Set<string>;

		/** @internal current recursion depth during parsing */	parseDepth?: number;
		/** @internal current matches during parsing */					matches?: Match[];
		/** @internal current anchor during parsing */					anchor?: Temporal.ZonedDateTime;
		/** @internal current ZonedDateTime during parsing */		zdt?: Temporal.ZonedDateTime;
		/** @internal has the parse operation errored? */				errored?: boolean;
		/** @internal Alias engine for this Tempo instance */		aliasEngine?: AliasEngine;
		/** @internal Pattern compiler for this Tempo instance */	patternCompiler?: PatternCompiler;
		/** @internal database of plugins scoped to this state */pluginsDb: { terms: TermPlugin[]; plugins: TempoPlugin[] };
		/** @internal internal cache engine for static terms and string parses */cache: BoundedCache<string, string>;
		/** @internal internal weak cache for objects and AST instances */weakCache: WeakCache<string, any>;
		/** @internal installed-plugin dedup tracker; a ScopedSet for sandboxes (delegates has() to global rt.installed), undefined for the global state */installed?: Set<any> | ScopedSet<any>;
	}

	/** debug a Tempo instantiation */
	export type MatchExtend = { type: 'Event' | 'Period', value: string | number | Function }
	export type MatchSource = 'default' | 'global' | 'local' | `plugin:${string}`
	export type Match = {
		/** pattern which matched the input */									match?: string | undefined;
		/** groups from the pattern match */										groups?: Groups;
		/** was this a nested/anchored parse? */								isAnchored?: boolean;
		/** anchor value used for this match */									anchor?: Temporal.ZonedDateTime;
		/** where this match came from: 'default', 'global', 'local', or `plugin:${string}` */ source?: MatchSource;
		/** the language/locale this term matched against */		locale?: string;
	} & (TypeValue<any> | MatchExtend)

	/** Debugging results of a parse operation. See `doc/tempo.api.md`. */
	export interface Parse {
		/** regional date-parsing configuration */							monthDay: MonthDay;
		/** preferred parse-order of layouts */									planner: PlannerOptions;
		/** Symbol registry */																	token: Token;
		/** Tempo snippets to aid in parsing */									snippet: Snippet;
		/** Tempo layout strings */															layout: Layout;
		/** Map of regex-patterns to match input-string */			pattern: Registry;
		/** configured Events */																event: Event;
		/** configured Periods */																period: Period;
		/** noise words to ignore during parsing */							ignore: Record<string, string>;
		/** pivot year for two-digit years */										pivot: number;
		/** parsing match result */															result: Match[];
		/** was this a nested/anchored parse? */								isAnchored?: boolean;
		/** anchor value used for this parse operation */				anchor?: Temporal.ZonedDateTime;
		/** initialization strategy ('auto'|'strict'|'defer') */mode: enums.MODE;
		/** @internal is parsing currently deferred? */					lazy: boolean;
		/** @internal lazy delegator for formats */							format?: any;
		/** @internal lazy delegator for terms */								term?: any;
		/** @internal localized Master Guard scanner */					guard?: { test(str: string): boolean };
		/** @internal localized Noise Word scanner */						ignorePattern?: RegExp;
		/** @internal reverse-lookup map for localized months */monthMap?: Record<string, { value: number; locale: string }>;
		/** @internal reverse-lookup map for localized weekdays */weekdayMap?: Record<string, { value: number; locale: string }>;
	}

	/** drop parse-only, internal, and one-time initialization Options when deriving Config */
	export type OptionsKeep = Omit<BaseOptions, "monthDay" | "planner" | "pivot" | "value" | "anchor" | "result" | "extends" | "error" | "timestamp">;

	/** Instance configuration derived from supply, storage, and discovery. */
	export interface Config extends Omit<OptionsKeep, "registry" | "timeZone" | "calendar" | "locale" | "sphere" | "intl" | "planner"> {
		/** Temporal timeZone */																readonly timeZone: Temporal.TimeZoneLike;
		/** Temporal calendar */																readonly calendar: Temporal.CalendarLike;
		/** locale (e.g. en-AU) */															readonly locale: string | readonly string[];
		/** hemisphere for term.qtr or term.szn */							readonly sphere: enums.COMPASS | undefined;
		/** Geolocation coordinates configuration */						readonly geo?: Readonly<GeoConfig> | undefined;
		/** internationalization configuration (relativeTime, etc.) */ readonly intl?: Readonly<IntlOptions> | undefined;
		/** parse planner configuration (layoutOrder, etc.) */  readonly planner?: Readonly<PlannerOptions> | undefined;
		/** scope for configuration mutations */								readonly scope: 'global' | 'local';
		/** custom data augmentation registries */
		readonly registry: Readonly<{
			formats: FormatRegistry;
			locales: Readonly<Record<string, Readonly<Record<string, any>>>>;
			modifiers?: Readonly<Record<string, string | readonly string[]>>;
			tokens?: Readonly<Record<string, TokenEvaluator>>;
			predicates?: Readonly<Record<string, PredicateFn>>;
			dialects?: Readonly<Record<string, any>>;
			numbers?: Readonly<Record<string, number>>;
			ordinals?: Readonly<Record<string, number>>;
		}>;
		/** index-signature */																	readonly [key: string]: any;
	}

	export type MutableConfig = MutableObject<Config>;

	/** structured configuration for Global Discovery via Symbol.for('$Tempo') */
	export interface Discovery {
		/** pre-defined config options for Tempo.#global */			options?: Options | (() => Options);
		/** aliases to merge in the TimeZone dictionary */			timeZones?: Record<string, string>;
		/** regional date-parsing configuration */							monthDay?: MonthDay;
		/** parse planner configuration (layoutOrder, etc.) */  planner?: PlannerOptions;
		/** term plugins to be registered via Tempo.addTerm() */terms?: TermPlugin | readonly TermPlugin[] | TermPlugin[];
		/** custom data augmentation registries */
		registry?: {
			formats?: Property<any>;
			dialects?: Record<string, any>;
			locales?: Record<string, Record<string, string | Function | Record<string, any>>>;
			modifiers?: Record<string, string | readonly string[] | string[]>;
			tokens?: Record<string, TokenEvaluator>;
			predicates?: Record<string, PredicateFn>;
			numbers?: Record<string, number>;
			ordinals?: Record<string, number>;
		};
		/** URLs or file paths to inherit configuration from */	extends?: string | readonly string[] | string[];
		/** internationalization configuration (relativeTime, etc.) */intl?: IntlOptions;
		/** noise words to ignore during parsing via Tempo.ignore() */ignore?: Ignore;
		/**
		 * Plugins or terms to extend onto Tempo.
		 * 
		 * @remarks
		 * To provide configuration options or defaults for plugins, use `pluginOptions` instead.
		 */
		plugins?: PluginEntry | readonly (PluginEntry | any)[] | (PluginEntry | any)[];
		/** Plugin configuration defaults and dictionaries keyed by plugin name */
		pluginOptions?: Record<string, any>;
	}

	/** Valid host names for Proxy-based delegator property resolution */
	export type DelegatorHost = 'term' | 'fmt';
}

export type Config = Internal.Config;
export type TimeStamp = Internal.TimeStamp;
export type MatchResult = Internal.Match;
export type Discovery = Internal.Discovery;
export type DelegatorHost = Internal.DelegatorHost;

/**
 * Interval representing a continuous temporal range between two points.
 */
export type Interval = TempoInterval<Tempo>;

/**
 * Constructor type for Tempo.Interval.
 */
export type IntervalConstructor = (new (start: DateTime | null, end: DateTime | null) => Interval) & {
	/** Creates an `Interval` from optional start and end boundaries (parity with `Tempo.from()` / `Temporal.*.from()`). */
	from(start: DateTime | null, end: DateTime | null): Interval;
	/** Type guard checking if a value is an authentic `Interval` instance. */
	isInterval(value: unknown): value is Interval;
};

/**
 * Machine-readable category describing why a `Tempo` instance failed to parse.
 */
export type InvalidReason = 'unparseable' | 'invalid-timezone' | 'invalid-calendar' | 'out-of-range';

/**
 * Structured error metadata exposed on `t.error` when `t.isValid === false`.
 */
export interface TempoErrorInfo {
	readonly reason: InvalidReason;
	readonly explanation: string;
	readonly input: unknown;
	readonly cause?: unknown;
}

