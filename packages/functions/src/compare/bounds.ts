import { isNotNullish, isObject } from '../support/assert.js';
import { coerceZonedDateTime, type DateInput } from '../support/temporal.js';

function toZdtChecked(input: DateInput): Temporal.ZonedDateTime {
	if (isObject(input) && 'isValid' in input && (input as any).isValid === false)
		throw new RangeError('Invalid Tempo date-time passed to comparison bounds helper.');
	return coerceZonedDateTime(input);
}

/**
 * Returns the earliest `Temporal.ZonedDateTime` among the provided values, or `null` when empty.
 */
export function min(...values: DateInput[]): Temporal.ZonedDateTime | null {
	if (values.length === 0)
		return null;
	let best = toZdtChecked(values[0]);
	for (let i = 1; i < values.length; i++) {
		const curr = toZdtChecked(values[i]);
		if (curr.epochNanoseconds < best.epochNanoseconds)
			best = curr;
	}
	return best;
}

/**
 * Returns the latest `Temporal.ZonedDateTime` among the provided values, or `null` when empty.
 */
export function max(...values: DateInput[]): Temporal.ZonedDateTime | null {
	if (values.length === 0)
		return null;
	let best = toZdtChecked(values[0]);
	for (let i = 1; i < values.length; i++) {
		const curr = toZdtChecked(values[i]);
		if (curr.epochNanoseconds > best.epochNanoseconds)
			best = curr;
	}
	return best;
}

/**
 * Clamps a date-time inclusively to `[minBound, maxBound]`, auto-swapping reversed bounds.
 * Pass `null` or `undefined` on either side for an open-ended bound.
 */
export function clamp(
	value: DateInput,
	minBound: DateInput | null | undefined,
	maxBound?: DateInput | null | undefined,
): Temporal.ZonedDateTime {
	const target = toZdtChecked(value);
	let lo = isNotNullish(minBound) ? toZdtChecked(minBound) : null;
	let hi = isNotNullish(maxBound) ? toZdtChecked(maxBound) : null;
	if (lo && hi && lo.epochNanoseconds > hi.epochNanoseconds)
		[lo, hi] = [hi, lo];
	const targetNs = target.epochNanoseconds;
	if (lo && targetNs < lo.epochNanoseconds) return lo;
	if (hi && targetNs > hi.epochNanoseconds) return hi;
	return target;
}
