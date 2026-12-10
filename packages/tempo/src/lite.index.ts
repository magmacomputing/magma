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
import { getRuntime, onRegistryReset } from '#tempo/support';
import './support/support.startup.js';

getRuntime().modules['Tempo'] = BaseTempo;
onRegistryReset(() => { getRuntime().modules['Tempo'] = BaseTempo; });
getRuntime().modules['$startupHydrating'] = false;

const pending = getRuntime().modules['$pendingAutoInstalls'];
if (Array.isArray(pending) && pending.length > 0) {
	BaseTempo.use(pending);
	pending.length = 0;
}

type TempoLiteConstructor = {
	new (options?: t.Options): BaseTempo;
	new (tempo: t.DateTime, options?: t.Options): BaseTempo;
} & Omit<typeof BaseTempo, 'Interval'> & {
	readonly Interval?: t.IntervalConstructor;
};

type Tempo = BaseTempo;
// Keep in sync with `namespace Tempo` in `./tempo.class.ts`.
namespace Tempo {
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

const Tempo: TempoLiteConstructor = BaseTempo as any;

export { enums, Token, Snippet, Match, Default, Guard } from '#tempo/support';
export type { TempoFormatTokens, TempoPredicateRegistry } from './tempo.type.js';

export { Tempo, fmtTempo, getStamp, getTempo };
export default Tempo;
