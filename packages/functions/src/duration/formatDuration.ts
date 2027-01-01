import { getTemporal, toZdtChecked } from '../support/temporal.js';
import type { DateInput } from '../support/temporal.js';

/** Options for `intervalToDuration()`. */
export interface IntervalToDurationOptions {
	/** Largest unit in the returned `Temporal.Duration` (defaults to `'years'`). */
	largestUnit?: Temporal.DateUnit | Temporal.TimeUnit | 'auto';
	/** Optional smallest unit for rounding in `Temporal.ZonedDateTime.prototype.until()`. */
	smallestUnit?: Temporal.DateUnit | Temporal.TimeUnit;
}

/** Options for `formatDuration()`. */
export interface FormatDurationOptions {
	/** BCP 47 locale identifier (defaults to `'en'`). */
	locale?: string;
	/** Formatting style passed to `Intl.DurationFormat` (defaults to `'long'`). */
	style?: 'long' | 'short' | 'narrow' | 'digital';
}

const FALLBACK_UNITS: readonly (readonly [keyof Temporal.Duration, string, string])[] = [
	['years', 'year', 'years'],
	['months', 'month', 'months'],
	['weeks', 'week', 'weeks'],
	['days', 'day', 'days'],
	['hours', 'hour', 'hours'],
	['minutes', 'minute', 'minutes'],
	['seconds', 'second', 'seconds'],
	['milliseconds', 'millisecond', 'milliseconds'],
	['microseconds', 'microsecond', 'microseconds'],
	['nanoseconds', 'nanosecond', 'nanoseconds'],
];

/**
 * Computes a `Temporal.Duration` between `start` and `end`.
 * Preserves sign when `end` precedes `start` (matching `Temporal.ZonedDateTime.prototype.until()`).
 */
export function intervalToDuration(
	start: DateInput,
	end: DateInput,
	options: IntervalToDurationOptions = {},
): Temporal.Duration {
	const startZdt = toZdtChecked(start);
	const endZdt = toZdtChecked(end);
	const untilOpts: NonNullable<Parameters<Temporal.ZonedDateTime['until']>[1]> = {
		largestUnit: (options.largestUnit ?? 'years') as any,
		...(options.smallestUnit ? { smallestUnit: options.smallestUnit as any } : {}),
	};
	return startZdt.until(endZdt, untilOpts);
}

/**
 * Formats a `Temporal.DurationLike` or ISO 8601 duration string into a human-readable string
 * using native `Intl.DurationFormat` when available.
 */
export function formatDuration(
	duration: Temporal.DurationLike | string,
	options: FormatDurationOptions = {},
): string {
	const TemporalAPI = getTemporal();
	const dur = TemporalAPI.Duration.from(duration);
	const locale = options.locale ?? 'en';
	const style = options.style ?? 'long';

	const DurationFormatCtor = (Intl as any).DurationFormat;
	if (typeof DurationFormatCtor === 'function') {
		const fmtOpts = dur.blank ? { style, secondsDisplay: 'always' } : { style };
		return new DurationFormatCtor(locale, fmtOpts).format(dur);
	}

	const parts: string[] = [];
	for (const [key, singular, plural] of FALLBACK_UNITS) {
		const value = dur[key] as number;
		if (value !== 0)
			parts.push(`${value} ${Math.abs(value) === 1 ? singular : plural}`);
	}
	return parts.length > 0 ? parts.join(', ') : '0 seconds';
}
