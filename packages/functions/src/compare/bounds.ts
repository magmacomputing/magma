import { isNotNullish } from '../support/assert.js';
import { toZdtChecked } from '../support/temporal.js';
import type { DateInput } from '../support/temporal.js';

function unwrapList(values: readonly (DateInput | readonly DateInput[])[]): readonly DateInput[] {
	return (values.length === 1 && Array.isArray(values[0]) ? values[0] : values) as readonly DateInput[];
}

/**
 * Returns the earliest `Temporal.ZonedDateTime` among the provided values (or single array), or `null` when empty.
 */
export function min(values: readonly DateInput[]): Temporal.ZonedDateTime | null;
export function min(...values: DateInput[]): Temporal.ZonedDateTime | null;
export function min(...values: (DateInput | readonly DateInput[])[]): Temporal.ZonedDateTime | null {
	const list = unwrapList(values);
	if (list.length === 0)
		return null;
	let best = toZdtChecked(list[0]);
	for (let i = 1; i < list.length; i++) {
		const curr = toZdtChecked(list[i]);
		if (curr.epochNanoseconds < best.epochNanoseconds)
			best = curr;
	}
	return best;
}

/**
 * Returns the latest `Temporal.ZonedDateTime` among the provided values (or single array), or `null` when empty.
 */
export function max(values: readonly DateInput[]): Temporal.ZonedDateTime | null;
export function max(...values: DateInput[]): Temporal.ZonedDateTime | null;
export function max(...values: (DateInput | readonly DateInput[])[]): Temporal.ZonedDateTime | null {
	const list = unwrapList(values);
	if (list.length === 0)
		return null;
	let best = toZdtChecked(list[0]);
	for (let i = 1; i < list.length; i++) {
		const curr = toZdtChecked(list[i]);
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

/**
 * Returns the index of the date-time in `dates` closest to `dateToCompare`
 * using exact nanosecond distance, or `-1` when `dates` is empty.
 * Ties resolve to the first matching element.
 */
export function closestIndexTo(
	dateToCompare: DateInput,
	dates: readonly DateInput[],
): number {
	const targetNs = toZdtChecked(dateToCompare).epochNanoseconds;
	if (dates.length === 0)
		return -1;
	let bestIdx = 0;
	let diff = toZdtChecked(dates[0]).epochNanoseconds - targetNs;
	let bestDist = diff < 0n ? -diff : diff;
	for (let i = 1; i < dates.length; i++) {
		diff = toZdtChecked(dates[i]).epochNanoseconds - targetNs;
		const dist = diff < 0n ? -diff : diff;
		if (dist < bestDist) {
			bestDist = dist;
			bestIdx = i;
		}
	}
	return bestIdx;
}

/**
 * Returns the date-time in `dates` closest to `dateToCompare`
 * using exact nanosecond distance, or `null` when `dates` is empty.
 * Ties resolve to the first matching element.
 */
export function closestTo(
	dateToCompare: DateInput,
	dates: readonly DateInput[],
): Temporal.ZonedDateTime | null {
	const targetNs = toZdtChecked(dateToCompare).epochNanoseconds;
	if (dates.length === 0)
		return null;
	let best = toZdtChecked(dates[0]);
	let diff = best.epochNanoseconds - targetNs;
	let bestDist = diff < 0n ? -diff : diff;
	for (let i = 1; i < dates.length; i++) {
		const curr = toZdtChecked(dates[i]);
		diff = curr.epochNanoseconds - targetNs;
		const dist = diff < 0n ? -diff : diff;
		if (dist < bestDist) {
			bestDist = dist;
			best = curr;
		}
	}
	return best;
}
