import { getTemporalIds } from '#library/temporal.library.js';
import { isString, isObject, isDefined, isNotNullish, isNullish, isFunction } from '#library/assertion.library.js';
import { hasKey, defineProp } from '#library/primitive.library.js';
import { singular } from '#library/string.library.js';
import { getAccessors } from '#library/reflection.library.js';
import { ifDefined } from '#library/object.library.js';
import { getRelativeTime, formatNumber, formatDuration, formatList } from '#library/international.library.js';
import { scaleDuration, divideDuration } from '#functions/duration/scaleDuration.js';

import { defineInterpreterModule, interpret, type TempoModule } from '../plugin/plugin.util.js';
import { findTermPlugin } from '../plugin/term/term.util.js';
import { enums, Enum, isTempo, TempoError, sym, TermHook } from '#tempo/support';
import { Tempo } from '../tempo.class.js';
import type * as t from '../tempo.type.js';

declare module '../tempo.class.js' {
	namespace Tempo {
		/** returns a full Tempo Duration object (EDO) for the given input */
		function duration(input: any): Tempo.Duration;
	}

	interface SinceOptions extends Tempo.Options {
		/** Compares calendar boundaries (`'day' | 'month' | 'year'`) instead of elapsed duration for `Intl.RelativeTimeFormat` phrasing (e.g. `'yesterday'`, `'last month'`, `'next year'`). */
		calendarUnit?: 'day' | 'month' | 'year';
	}

	interface Tempo {
		/** time duration until (returns Duration) */						until(dateTimeOrOpts?: Tempo.DateTime | Tempo.Options, opts?: Tempo.Options): Tempo.Duration;
		/** time duration until (with unit, returns number) */	until(unit: Tempo.Unit, opts?: Tempo.Options): number;
		/** time duration until another date-time (with unit) */until(dateTimeOrOpts: Tempo.DateTime | Tempo.Options, unit: Tempo.Unit): number;
		/** fallback: union of possible returns */							until(optsOrDate?: Tempo.DateTime | Tempo.Until | Tempo.Options, optsOrUntil?: Tempo.Options | Tempo.Until): number | Tempo.Duration;

		/**
		 * @deprecated In `v6.0.0`, `t.since()` will align with `Temporal` (returning `Tempo.Duration` or `number` with a unit).
		 * Use `t.until(other).relative()` / `dur.relative()` for elapsed relative prose, or `{relDay}` / `{relTime}` / `tempo-fns` `formatRelative()` for `{ calendarUnit }`.
		 */
		since(until: Tempo.Until, opts?: SinceOptions): string;
		/**
		 * @deprecated In `v6.0.0`, `t.since()` will align with `Temporal` (returning `Tempo.Duration` or `number` with a unit).
		 * Use `t.until(other).relative()` / `dur.relative()` for elapsed relative prose, or `{relDay}` / `{relTime}` / `tempo-fns` `formatRelative()` for `{ calendarUnit }`.
		 */
		since(dateTimeOrOpts: Tempo.DateTime | Tempo.Options, until: Tempo.Until): string;
		/**
		 * @deprecated In `v6.0.0`, `t.since()` will align with `Temporal` (returning `Tempo.Duration` or `number` with a unit).
		 * Use `t.until(other).relative()` / `dur.relative()` for elapsed relative prose, or `{relDay}` / `{relTime}` / `tempo-fns` `formatRelative()` for `{ calendarUnit }`.
		 */
		since(dateTimeOrOpts?: Tempo.DateTime | Tempo.Options, opts?: SinceOptions): string;
		/**
		 * @deprecated In `v6.0.0`, `t.since()` will align with `Temporal` (returning `Tempo.Duration` or `number` with a unit).
		 * Use `t.until(other).relative()` / `dur.relative()` for elapsed relative prose, or `{relDay}` / `{relTime}` / `tempo-fns` `formatRelative()` for `{ calendarUnit }`.
		 */
		since(optsOrDate?: any, optsOrUntil?: any): string;
	}
}

declare module '#library/type.library.js' {
	interface TypeValueMap<T> {
		'Tempo.Duration': { type: 'Tempo.Duration', value: Tempo.Duration };
	}
}

/**
 * Maps shorthand units (via enums.ELEMENT) to standard plural unit names.
 */
function resolveElementUnit(unit: string): string | undefined {
	return (Enum.has(enums.ELEMENT, unit))
		? `${enums.ELEMENT[unit as t.Element]}s`
		: undefined;
}

const RELATIVE_UNITS = ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds'] as const;

/**
 * Convert a Temporal.Duration to a full Tempo.Duration object (EDO).
 */
function toDuration(
	dur: Temporal.Duration,
	ctx: {
		relativeTo?: any;
		locale?: string;
		numberFormat?: any;
		durationFormat?: any;
		relativeTimeFormat?: any;
		rtfStyle?: string;
		rtfNumeric?: string;
		rtfFormat?: any;
		unit?: any;
	} = {},
): Tempo.Duration {
	const edo = getAccessors(dur)
		.reduce((acc, d) => Object.assign(acc, ifDefined({ [d]: (dur as any)[d] })),
			{
				iso: dur.toString(),
				sign: dur.sign,
				blank: dur.blank,
				unit: ctx.unit ?? undefined,
			} as Tempo.Duration);

	defineProp(edo, 'balance', function (opts: any = {}) {
			const { nominal, largestUnit = 'year', relativeTo: customAnchor } = opts;

			if (nominal) {
				// Mathematical mapping logic
				let { years, months, weeks, days, hours, minutes, seconds, milliseconds, microseconds, nanoseconds } = dur;
				let totalDays = days + weeks * 7 + months * 30 + years * 365;

				years = Math.trunc(totalDays / 365);
				totalDays -= years * 365;

				months = Math.trunc(totalDays / 30);
				totalDays -= months * 30;

				weeks = Math.trunc(totalDays / 7);
				totalDays -= weeks * 7;

				days = totalDays;

				const newDur = Temporal.Duration.from({
					years, months, weeks, days, hours, minutes, seconds, milliseconds, microseconds, nanoseconds,
					sign: dur.sign
				});

				return toDuration(newDur, { ...ctx, relativeTo: customAnchor || ctx.relativeTo });
			}

			// Strict Temporal balancing
			const rawAnchor = customAnchor || ctx.relativeTo;
			if (!rawAnchor)
				throw new TempoError("A relativeTo anchor is required for strict balancing. Pass an anchor or use { nominal: true } for mathematical balancing.");

			const anchor = isTempo(rawAnchor) ? rawAnchor.toDateTime() : rawAnchor;
			const temporalUnit = resolveElementUnit(largestUnit as string) ?? largestUnit;
			const balanced = dur.round({ largestUnit: temporalUnit, relativeTo: anchor });

			return toDuration(balanced, { ...ctx, relativeTo: anchor });
		}, 'sealed');

	defineProp(edo, 'format', function (this: any, opts: any = {}) {
			const { locales, ...intlOpts } = opts;
			const locale = locales || ctx.locale;

			if (isFunction(ctx.durationFormat))
				return ctx.durationFormat(this);

			// 1. Native Intl.DurationFormat
			if (hasKey(Intl, 'DurationFormat', 'function'))
				return formatDuration(this, locale, { ...(ctx.durationFormat || {}), ...intlOpts });

			// 2. Fallback Polyfill (combine all non-zero units)
			const units = ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds', 'milliseconds', 'microseconds', 'nanoseconds'] as const;
			const parts: string[] = [];

			for (const u of units) {
				const val = this[u];
				if (val) {
					const unitName = singular(u);											// singularize unit name (e.g., 'years' -> 'year')
					parts.push(
						formatNumber(val, locale, {
							style: 'unit',
							unit: unitName,
							unitDisplay: 'long',
							...(ctx.numberFormat || {}),
						})
					);
				}
			}

			if (parts.length === 0) return '0';										// fallback for completely empty duration

			return formatList(parts, locale, 'conjunction', 'long');
		}, 'sealed');

	defineProp(edo, 'relative', function (this: any, opts: t.RelativeDurationOptions = {}) {
		const rawLocale = opts.locale ?? ctx.locale;
		const locale = Array.isArray(rawLocale) ? rawLocale[0] : rawLocale;
		const rtConfig = ctx.relativeTimeFormat;
		const rtf = rtConfig instanceof Intl.RelativeTimeFormat
			? rtConfig
			: ((isFunction(rtConfig) ? rtConfig : rtConfig?.format) ?? ctx.rtfFormat);
		const style = (opts.style ?? rtConfig?.style ?? ctx.rtfStyle ?? 'narrow') as Intl.RelativeTimeFormatStyle;
		const numeric = (opts.numeric ?? rtConfig?.numeric ?? ctx.rtfNumeric ?? 'always') as Intl.RelativeTimeFormatNumeric;

		let chosenVal = dur.sign < 0 ? -0 : 0;
		let chosenUnit: Intl.RelativeTimeFormatUnit = 'second';
		for (const u of RELATIVE_UNITS) {
			const val = this[u] as number;
			if (val) {
				chosenVal = val;
				chosenUnit = singular(u) as Intl.RelativeTimeFormatUnit;
				break;
			}
		}

		if (isFunction(rtf)) return rtf(chosenVal, chosenUnit);
		if (rtf instanceof Intl.RelativeTimeFormat) return rtf.format(chosenVal, chosenUnit);
		return getRelativeTime(chosenVal, chosenUnit, locale, style, numeric);
	}, 'sealed');

	defineProp(edo, 'scale', function (factor: number, opts: { relativeTo?: any } = {}) {
		const rawAnchor = opts.relativeTo ?? ctx.relativeTo;
		const anchor = isTempo(rawAnchor) ? rawAnchor.toDateTime() : rawAnchor;
		const scaled = scaleDuration(dur as any, factor, isDefined(anchor) ? { relativeTo: anchor } : undefined);
		return toDuration(scaled as unknown as Temporal.Duration, { ...ctx, relativeTo: anchor });
	}, 'sealed');

	defineProp(edo, 'multiply', function (factor: number, opts: { relativeTo?: any } = {}) {
		return edo.scale(factor, opts);
	}, 'sealed');

	defineProp(edo, 'divide', function (divisor: number, opts: { relativeTo?: any } = {}) {
		const rawAnchor = opts.relativeTo ?? ctx.relativeTo;
		const anchor = isTempo(rawAnchor) ? rawAnchor.toDateTime() : rawAnchor;
		const divided = divideDuration(dur as any, divisor, isDefined(anchor) ? { relativeTo: anchor } : undefined);
		return toDuration(divided as unknown as Temporal.Duration, { ...ctx, relativeTo: anchor });
	}, 'sealed');

	return Object.freeze(edo);
}

/**
 * Internal implementation of Tempo.until and Tempo.since
 */
function duration(this: Tempo, type: 'until' | 'since', arg?: any, until?: any) {
	const since = type === 'since';
	let value, opts: any = {}, unit: any;

	switch (true) {
		case isString(arg) && (Enum.values(enums.ELEMENT).includes(singular(arg) as any) || Enum.has(enums.ELEMENT, arg)):
			unit = arg;
			({ value, ...opts } = until || {});
			break;
		case isString(arg):
			value = arg;
			if (isObject(until))
				({ unit, ...opts } = until as any)
			else unit = until;
			break;
		case isObject(arg) && isTempo(arg):
			value = (arg as any).toDateTime();
			if (isObject(until)) ({ unit, ...opts } = until as any);
			else unit = until;
			break;
		case isObject(arg) && isObject(until):
			({ value, unit, ...opts } = Object.assign({ value: arg }, until) as any);
			break;
		case isString(until):
			unit = until;
			value = arg;
			break;
		case isObject(until):
			({ unit, ...opts } = until as any);
			value = arg;
			break;
		case isObject(arg) && (isDefined((arg as any).unit) || isDefined((arg as any).calendarUnit)):
			({ unit, ...opts } = arg as any);
			value = (arg as any).value;
			break;
		default:
			value = arg;
	}

	const calendarUnit = opts.calendarUnit;
	const parseOpts = isDefined(calendarUnit) ? (() => { const { calendarUnit: _cu, ...rest } = opts; return rest; })() : opts;
	const selfZdt = this.toDateTime();
	const offset = new (this.constructor as any)(value, { ...parseOpts, anchor: this, mode: enums.MODE.Strict });
	const offsetZdt = offset.toDateTime();

	const [selfTz, selfCal] = getTemporalIds(selfZdt);
	const [offsetTz] = getTemporalIds(offsetZdt);

	// Term Lifecycle Hook: [TermHook.diff]
	if (isString(unit) && unit.startsWith('#')) {
		const [termPart] = unit.slice(1).split('.');
		const termObj = findTermPlugin(termPart, (this as any)[sym.$Internal]?.());
		if (termObj && isFunction((termObj as any)[TermHook.diff])) {
			const targetTempo = isTempo(arg) ? arg : (isTempo(offset) ? offset : new (this.constructor as any)(offsetZdt, (this as any).config));
			const diffRes = (termObj as any)[TermHook.diff](targetTempo, unit, this);
			if (isNotNullish(diffRes))
				return since ? `${diffRes} ${unit}` : diffRes;
		}
	}

	let temporalUnit = unit;
	if (isNotNullish(temporalUnit)) {
		temporalUnit = resolveElementUnit(temporalUnit as string) ?? `${singular(temporalUnit)}s`;
	}

	const diffZone = selfTz !== offsetTz;
	const dur = selfZdt.until(offsetZdt.withCalendar(selfCal), { largestUnit: diffZone ? 'hours' : (temporalUnit ?? 'years') });

	if (isNotNullish(unit))
		unit = temporalUnit;

	if (isNullish(unit) || since) {
		const locale = (this as any)?.config?.locale;
		const numberFormat = opts['intl']?.numberFormat || (this as any)?.config?.intl?.numberFormat;
		const durationFormat = opts['intl']?.durationFormat || (this as any)?.config?.intl?.durationFormat;
		const rtConfig = (this as any)?.config?.intl?.relativeTimeFormat;
		const rtOptions = opts['intl']?.relativeTimeFormat;
		const rtfFormat = (isFunction(rtOptions) ? rtOptions : rtOptions?.format)
			|| (isFunction(rtConfig) ? rtConfig : rtConfig?.format)
			|| opts['rtfFormat'] || (this as any)?.config?.['rtfFormat'];
		const rtfStyle = rtOptions?.style || rtConfig?.style || opts['rtfStyle'] || (this as any)?.config?.['rtfStyle'];
		const rtfNumeric = rtOptions?.numeric || rtConfig?.numeric || opts['rtfNumeric'] || (this as any)?.config?.['rtfNumeric'];
		const res = toDuration(dur, {
			relativeTo: selfZdt,
			locale,
			numberFormat,
			durationFormat,
			relativeTimeFormat: rtfFormat,
			rtfStyle,
			rtfNumeric,
			rtfFormat,
			unit,
		});

		if (!since) return res;

		// --- since logic ---
		const date = [dur.years, dur.months, dur.days] as const;
		const time = [dur.hours, dur.minutes, dur.seconds] as const;
		const fraction = [dur.milliseconds, dur.microseconds, dur.nanoseconds]
			.map(Math.abs)
			.map(nbr => nbr.toString().padStart(3, '0'))
			.join('')

		const rtf = rtfFormat;

		const getOpt = (key: string, legacy: string, def: string) =>
			rtOptions?.[key] || rtConfig?.[key] || opts[legacy] || (this as any).config[legacy] || def;

		const getFormatted = (val: number, u: any, defStyle = 'narrow', defNumeric = 'always') => {
			const su = singular(u);
			if (isFunction(rtf)) return rtf(val, su);
			if (rtf instanceof Intl.RelativeTimeFormat) return rtf.format(val, su);

			const style = getOpt('style', 'rtfStyle', defStyle);
			const numeric = getOpt('numeric', 'rtfNumeric', defNumeric);

			return getRelativeTime(val, su as Intl.RelativeTimeFormatUnit, locale, style, numeric);
		}

		if (isDefined(calendarUnit)) {
			const selfDate = selfZdt.toPlainDate();
			const offsetDate = offsetZdt.withTimeZone(selfTz).withCalendar(selfCal).toPlainDate();
			const delta = calendarUnit === 'year'
				? offsetDate.year - selfDate.year
				: calendarUnit === 'month'
					? selfDate.with({ day: 1 }).until(offsetDate.with({ day: 1 }), { largestUnit: 'months' }).months
					: selfDate.until(offsetDate, { largestUnit: 'days' }).days;
			return getFormatted(delta, calendarUnit, 'long', 'auto');
		}

		switch (res.unit) {
			case 'years': return getFormatted(date[0], res.unit);
			case 'months': return getFormatted(date[1], res.unit);
			case 'weeks': return getFormatted(res.weeks, res.unit);
			case 'days': return getFormatted(date[2], res.unit);
			case 'hours': return getFormatted(time[0], res.unit);
			case 'minutes': return getFormatted(time[1], res.unit);
			case 'seconds': return getFormatted(time[2], res.unit);
			case 'milliseconds':
			case 'microseconds':
			case 'nanoseconds':
				return Number(fraction) === 0 ? getFormatted(0, 'seconds') : `${fraction}`;
			default:
				return dur.toString();
		}
	}

	return dur.total({ relativeTo: selfZdt, unit });
}

/**
 * Bi-directional conversion utility for ISO Durations.
 * string -> EDO
 * DurationLikeObject -> EDO (with iso string)
 */
(duration as any).toDuration = (input: string | Temporal.DurationLikeObject, ctx?: any) => {
	let mappedInput: any = input;
	if (isObject(input)) {
		mappedInput = { ...input };
		for (const [k, v] of Object.entries(input)) {
			const resolved = resolveElementUnit(k);
			if (resolved) {
				mappedInput[resolved] = v;
				delete mappedInput[k];
			}
		}
	}
	const dur = Temporal.Duration.from(mappedInput);
	return toDuration(dur, ctx);
}

/**
 * Functional Module to attach duration methods to Tempo.
 */
export const DurationModule: TempoModule = defineInterpreterModule('DurationModule', duration, {
	duration(this: typeof Tempo, input: any) {
		const ctx = {
			locale: this.config?.locale,
			numberFormat: this.config?.intl?.numberFormat,
			durationFormat: this.config?.intl?.durationFormat,
		};
		return interpret(this, 'DurationModule', 'toDuration', false, input, ctx);
	}
});
