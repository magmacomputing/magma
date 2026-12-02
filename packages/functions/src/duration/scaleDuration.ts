import { isNotNullish, isNumber, isObject, isString, isTempo } from '../support/assert.js';
import { getTemporal, type Temporal } from '../support/temporal.js';

const CLOCK_CASCADE: ReadonlyArray<readonly [string, string, number]> = [
	['hours', 'minutes', 60],
	['minutes', 'seconds', 60],
	['seconds', 'milliseconds', 1000],
	['milliseconds', 'microseconds', 1000],
	['microseconds', 'nanoseconds', 1000],
];

/** Accepted duration input for `scaleDuration()`, `multiplyDuration()`, and `divideDuration()`. */
export type DurationInput = Temporal.Duration | Temporal.DurationLike | string;

/** Options for scaling a duration, including an optional `relativeTo` anchor for fractional calendar months. */
export interface ScaleDurationOptions {
	/** Reference date-time (ISO string, `Temporal.PlainDate`, `Temporal.ZonedDateTime`, or `Tempo`) for resolving fractional calendar months. */
	relativeTo?: any;
}

const DURATION_FIELDS = [
	'years',
	'months',
	'weeks',
	'days',
	'hours',
	'minutes',
	'seconds',
	'milliseconds',
	'microseconds',
	'nanoseconds',
] as const;

const CLOCK_FIELDS = [
	'hours',
	'minutes',
	'seconds',
	'milliseconds',
	'microseconds',
	'nanoseconds',
] as const;

const FLOAT_EPSILON = 1e-9;

const snapInt = (v: number): number => {
	const rounded = Math.round(v);
	return (rounded !== 0 && Math.abs(v - rounded) < FLOAT_EPSILON) ? rounded : v;
};

function coerceDuration(input: DurationInput): Temporal.Duration {
	const TemporalAPI = getTemporal();
	if (isString(input))
		return TemporalAPI.Duration.from(input);
	if (isObject(input)) {
		if ((input as any)[Symbol.toStringTag] === 'Temporal.Duration')
			return input as Temporal.Duration;
		const fields: Record<string, number> = {};
		for (const f of DURATION_FIELDS) {
			const val = (input as any)[f];
			if (val !== undefined)
				fields[f] = val;
		}
		return TemporalAPI.Duration.from(fields);
	}
	throw new TypeError(`[functions] Invalid duration input: ${String(input)}`);
}

function unwrapRelativeTo(relativeTo: any): any {
	if (isTempo(relativeTo))
		return (relativeTo as any).toDateTime();
	return relativeTo;
}

/**
 * Scales all non-zero fields of a duration by a finite numeric `factor`.
 *
 * - **Clock units (`hours`..`nanoseconds`)**: Scaled exactly and balanced upward to `hours`
 *   (e.g. `{ hours: 1, minutes: 30 } × 2 → { hours: 3 }`, `{ hours: 1 } × 1.5 → { hours: 1, minutes: 30 }`).
 * - **Calendar units (`years`, `months`, `weeks`, `days`)**:
 *   - Integer scaled values are preserved exactly.
 *   - Fractional `years` cascade to `months` (`× 12`), fractional `weeks` to `days` (`× 7`),
 *     and fractional `days` to `hours` (`× 24`).
 *   - Fractional `months` have no fixed day length: if `options.relativeTo` is provided, the
 *     duration is scaled in exact nanoseconds relative to that anchor; otherwise a `RangeError` is thrown.
 * - **Negative factors**: Flip the sign of all non-zero fields.
 * - **Zero factor**: Returns a zero duration (`PT0S`).
 */
export function scaleDuration(
	duration: DurationInput,
	factor: number,
	options?: ScaleDurationOptions,
): Temporal.Duration {
	if (!isNumber(factor))
		throw new RangeError('Duration scale factor must be a finite number.');

	const TemporalAPI = getTemporal();
	const dur = coerceDuration(duration);

	if (factor === 0 || dur.blank)
		return TemporalAPI.Duration.from({ nanoseconds: 0 });

	const raw: Record<string, number> = {};
	for (const f of DURATION_FIELDS) {
		const v = dur[f];
		if (v !== 0) {
			const scaled = snapInt(v * factor);
			if (!isNumber(scaled))
				throw new RangeError(`Duration field "${f}" overflowed when scaled by ${factor}.`);
			raw[f] = scaled;
		}
	}

	// Cascade fractional years -> months (12), weeks -> days (7), days -> hours (24)
	if (isNumber(raw.years) && raw.years !== Math.trunc(raw.years)) {
		const whole = Math.trunc(raw.years);
		const frac = raw.years - whole;
		if (whole !== 0) raw.years = whole; else delete raw.years;
		raw.months = snapInt((raw.months ?? 0) + frac * 12);
	}

	if (isNumber(raw.months) && raw.months !== Math.trunc(raw.months)) {
		const anchor = unwrapRelativeTo(options?.relativeTo);
		if (!isNotNullish(anchor))
			throw new RangeError('Cannot scale calendar months to a fractional value without a relativeTo anchor (or use an integer factor).');

		const totalNs = dur.total({ unit: 'nanoseconds', relativeTo: anchor });
		const scaledNs = Math.round(totalNs * factor);
		return TemporalAPI.Duration.from({ nanoseconds: scaledNs }).round({ largestUnit: 'years', relativeTo: anchor });
	}

	if (isNumber(raw.weeks) && raw.weeks !== Math.trunc(raw.weeks)) {
		const whole = Math.trunc(raw.weeks);
		const frac = raw.weeks - whole;
		if (whole !== 0) raw.weeks = whole; else delete raw.weeks;
		raw.days = snapInt((raw.days ?? 0) + frac * 7);
	}

	if (isNumber(raw.days) && raw.days !== Math.trunc(raw.days)) {
		const whole = Math.trunc(raw.days);
		const frac = raw.days - whole;
		if (whole !== 0) raw.days = whole; else delete raw.days;
		raw.hours = snapInt((raw.hours ?? 0) + frac * 24);
	}

	// Cascade fractional clock units (hours -> minutes -> seconds -> ms -> us -> ns) without premature rounding
	for (const [field, nextField, mult] of CLOCK_CASCADE) {
		const val = raw[field];
		if (isNumber(val) && val !== Math.trunc(val)) {
			const whole = Math.trunc(val);
			const frac = val - whole;
			if (whole !== 0) raw[field] = whole; else delete raw[field];
			raw[nextField] = (raw[nextField] ?? 0) + frac * mult;
		}
	}
	if (isNumber(raw.nanoseconds)) {
		const ns = raw.nanoseconds;
		raw.nanoseconds = ns < 0 ? -Math.round(-ns) : Math.round(ns);
	}

	// Balance clock units cleanly up to hours without touching calendar fields
	const clockPayload: Record<string, number> = {};
	let hasClock = false;
	for (const f of CLOCK_FIELDS) {
		if (isNumber(raw[f]) && raw[f] !== 0) {
			clockPayload[f] = raw[f];
			hasClock = true;
		}
	}

	const finalFields: Record<string, number> = {};
	for (const f of ['years', 'months', 'weeks', 'days'] as const) {
		if (isNumber(raw[f]) && raw[f] !== 0)
			finalFields[f] = raw[f];
	}

	if (hasClock) {
		const balancedClock = TemporalAPI.Duration.from(clockPayload).round({ largestUnit: 'hours' });
		for (const f of CLOCK_FIELDS) {
			if (balancedClock[f] !== 0)
				finalFields[f] = balancedClock[f];
		}
	}

	return Object.keys(finalFields).length === 0
		? TemporalAPI.Duration.from({ nanoseconds: 0 })
		: TemporalAPI.Duration.from(finalFields);
}

/** Convenience alias for `scaleDuration(duration, factor, options)`. */
export function multiplyDuration(
	duration: DurationInput,
	factor: number,
	options?: ScaleDurationOptions,
): Temporal.Duration {
	return scaleDuration(duration, factor, options);
}

/**
 * Divides a duration by a finite non-zero `divisor`.
 * Throws `RangeError` if `divisor` is `0`, `NaN`, or non-finite.
 */
export function divideDuration(
	duration: DurationInput,
	divisor: number,
	options?: ScaleDurationOptions,
): Temporal.Duration {
	if (!isNumber(divisor) || divisor === 0)
		throw new RangeError('Duration divisor must be a finite non-zero number.');
	return scaleDuration(duration, 1 / divisor, options);
}
