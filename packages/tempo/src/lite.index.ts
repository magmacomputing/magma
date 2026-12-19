/**
 * Tempo Lite (Zero-Default-Module Entry)
 *
 * Exports the bare `Tempo` class and fundamental primitives (`enums`, guards)
 * with NO optional modules pre-registered. Consumers opt into capabilities explicitly
 * via `Tempo.use(...)` (e.g., `ParseModule`, `FormatModule`, `MutateModule`, `DurationModule`,
 * `TermModule`, `ConfigModule`, `GeoModule`, `SandboxModule`).
 */
import { Tempo as BaseTempo, fmtTempo, getStamp, getTempo } from './tempo.class.js';
import type * as t from './tempo.type.js';
import { getRuntime, onRegistryReset, drainPendingAutoInstalls } from '#tempo/support';
import './support/support.startup.js';

getRuntime().modules['Tempo'] = BaseTempo;
onRegistryReset(() => { getRuntime().modules['Tempo'] = BaseTempo; });
getRuntime().modules['$startupHydrating'] = false;

drainPendingAutoInstalls(BaseTempo, { deferTerms: true });

type TempoLiteConstructor = {
	new (options?: t.Options): Tempo;
	new (tempo: t.DateTime, options?: t.Options): Tempo;
	use(discovery: t.Discovery, symbol?: symbol): TempoLiteConstructor;
	use(plugins: (t.PluginEntry | any)[], options?: t.Options): TempoLiteConstructor;
	use(...args: any[]): TempoLiteConstructor;
	init(options?: t.Options): TempoLiteConstructor;
} & Omit<typeof BaseTempo, 'Interval' | 'format' | 'use' | 'init'> & {
	readonly Interval?: t.IntervalConstructor;
	readonly format?: typeof BaseTempo.format;
};

export interface Tempo extends BaseTempo {}
// Keep in sync with `namespace Tempo` in `./tempo.class.ts`.
export namespace Tempo {
	export type DateTime = t.DateTime;
	export type Pattern = t.Pattern;
	export type Logic = t.Logic;
	export type Pair = t.Pair;
	export type Groups = t.Groups;

	export type BaseOptions = t.Internal.BaseOptions;
	export type Options = t.Options;
	export type FormatOptions = t.FormatOptions;

	export type Unit = t.Unit;
	export type CompareUnit = t.CompareUnit;
	export type CompareOptions = t.CompareOptions;
	export type EqualOptions = t.EqualOptions;
	export type Bounds = t.Bounds;
	export type BOUNDS = t.BOUNDS;
	export type BetweenOptions = t.BetweenOptions;
	export type BetweenRange = t.BetweenRange;
	export type PredicateFn<Args extends any[] = any[]> = t.PredicateFn<Args>;
	export type Predicates = t.TempoPredicates;
	export type Until = t.Until;
	export type Mutate = t.Mutate;
	export type Set = t.MutateSet;
	export type Add = t.MutateAdd;

	export type Formats = t.Formats;
	export type Format = t.Format;
	export type FormatRegistry = t.FormatRegistry;

	export type Modifier = t.Modifier;
	export type Relative = t.Relative;

	export type mm = t.mm;
	export type hh = t.hh;
	export type mi = t.mi;
	export type ss = t.ss;
	export type ms = t.ms;
	export type us = t.us;
	export type ns = t.ns;

	export type TimeStamp = t.Internal.TimeStamp;
	export type Duration = t.Duration;

	export type WEEKDAY = t.WEEKDAY;
	export type WEEKDAYS = t.WEEKDAYS;
	export type MONTH = t.MONTH;
	export type MONTHS = t.MONTHS;
	export type DURATION = t.DURATION;
	export type DURATIONS = t.DURATIONS;
	export type COMPASS = t.COMPASS;
	export type SEASON = t.SEASON;
	export type ELEMENT = t.ELEMENT;

	export type Weekday = t.Weekday;
	export type Month = t.Month;
	export type Element = t.Element;

	export type Params<T> = t.Params<T>;
}

export const Tempo: TempoLiteConstructor = BaseTempo as any;

export { enums, Token, Snippet, Match, Default, Guard } from '#tempo/support';
export type { TempoFormatTokens, TempoPredicateRegistry } from './tempo.type.js';

export { fmtTempo, getStamp, getTempo };
export default Tempo;
