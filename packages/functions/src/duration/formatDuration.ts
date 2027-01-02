import { getTemporal, toZdtChecked } from '../support/temporal.js';
import type { DateInput } from '../support/temporal.js';

type NativeUntilOptions = NonNullable<Parameters<Temporal.ZonedDateTime['until']>[1]>;

/** Options for `intervalToDuration()`. */
export interface IntervalToDurationOptions {
	/** Largest unit in the returned `Temporal.Duration` (defaults to `'years'`). */
	largestUnit?: NativeUntilOptions['largestUnit'];
	/** Optional smallest unit for rounding in `Temporal.ZonedDateTime.prototype.until()`. */
	smallestUnit?: NativeUntilOptions['smallestUnit'];
}

/** Options for `formatDuration()`. */
export interface FormatDurationOptions {
	/** BCP 47 locale identifier (defaults to `'en'`). */
	locale?: string;
	/** Formatting style passed to `Intl.DurationFormat` (defaults to `'long'`). */
	style?: 'long' | 'short' | 'narrow' | 'digital';
}

const RE_TRAILING_ZEROS = /0+$/;
const RE_DIGIT = /\d/g;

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
	const endZdt = toZdtChecked(end).withTimeZone(startZdt.timeZoneId);
	const untilOpts: NativeUntilOptions = {
		largestUnit: options.largestUnit ?? 'years',
		...(options.smallestUnit ? { smallestUnit: options.smallestUnit } : {}),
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

	const unitDisplay = style === 'long' || style === 'short' || style === 'narrow' ? style : 'narrow';
	const formatUnit = (value: number, singular: string, plural: string): string => {
		try {
			return new Intl.NumberFormat(locale, {
				style: 'unit',
				unit: singular,
				unitDisplay,
			}).format(value);
		} catch {
			return `${value} ${Math.abs(value) === 1 ? singular : plural}`;
		}
	};

	if (style === 'digital') {
		const dateParts: string[] = [];
		for (const [key, singular, plural] of FALLBACK_UNITS.slice(0, 4)) {
			const value = dur[key] as number;
			if (value !== 0)
				dateParts.push(formatUnit(value, singular, plural));
		}
		const h = dur.hours;
		const m = Math.abs(dur.minutes);
		const s = Math.abs(dur.seconds);
		const subNs =
			BigInt(Math.abs(dur.milliseconds)) * 1_000_000n
			+ BigInt(Math.abs(dur.microseconds)) * 1_000n
			+ BigInt(Math.abs(dur.nanoseconds));
		const wholeSec = s + Number(subNs / 1_000_000_000n);
		const remNs = subNs % 1_000_000_000n;
		const nf = new Intl.NumberFormat(locale, { useGrouping: false });
		const nf2 = new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 });
		const decimalSep = nf.formatToParts(1.1).find(p => p.type === 'decimal')?.value ?? '.';
		const digits = Array.from({ length: 10 }, (_, i) => nf.format(i));
		const frac = remNs > 0n
			? `${decimalSep}${remNs.toString().padStart(9, '0').replace(RE_TRAILING_ZEROS, '').replace(RE_DIGIT, d => digits[Number(d)])}`
			: '';
		const isNegTime =
			dur.hours < 0
			|| (h === 0 && (dur.minutes < 0 || dur.seconds < 0 || dur.milliseconds < 0 || dur.microseconds < 0 || dur.nanoseconds < 0));
		const sign = h === 0 && isNegTime ? '-' : '';
		const clock = `${sign}${nf.format(h)}:${nf2.format(m)}:${nf2.format(wholeSec)}${frac}`;
		return dateParts.length > 0 ? `${dateParts.join(', ')}, ${clock}` : clock;
	}

	const parts: string[] = [];
	for (const [key, singular, plural] of FALLBACK_UNITS) {
		const value = dur[key] as number;
		if (value !== 0)
			parts.push(formatUnit(value, singular, plural));
	}
	return parts.length > 0 ? parts.join(', ') : formatUnit(0, 'second', 'seconds');
}
