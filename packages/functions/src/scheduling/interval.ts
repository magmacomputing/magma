import { isFunction, isNotNullish, isNullish, isNumber, isObject, isUndefined } from '../support/assert.js';
import { coerceZonedDateTime, type DateInput, type Temporal } from '../support/temporal.js';

/** Calendar and clock duration fields accepted as a step in `eachInterval()` and `splitInterval()`. */
export type IntervalDurationLike = Partial<Record<
	'years' | 'months' | 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds',
	number
>>;

/** Step size accepted by `eachInterval()` and `splitInterval()` (duration object, `Temporal.Duration`, or milliseconds). */
export type IntervalStep = IntervalDurationLike | Temporal.Duration | number;

/** Range object accepted by `eachInterval(range, step)` and `splitInterval(range, step)`. */
export interface IntervalRange<T> {
	start: T | null;
	end: T | null;
}

/** Half-open `[start, end)` chunk yielded by `splitInterval()`. */
export interface IntervalChunk<T> {
	start: T;
	end: T;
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

function scaleStep(step: IntervalStep, count: number): IntervalDurationLike {
	if (isNumber(step)) {
		if (step <= 0)
			throw new RangeError('Interval iteration step must be strictly positive.');
		return { milliseconds: step * count };
	}

	if (!isObject(step))
		throw new TypeError('Interval iteration step must be a positive number or duration object.');

	const scaled: IntervalDurationLike = {};
	let hasField = false;

	for (const field of DURATION_FIELDS) {
		const value = (step as any)[field];
		if (isUndefined(value) || value === 0)
			continue;
		if (!isNumber(value))
			throw new TypeError(`Interval step field "${field}" must be a finite number.`);
		scaled[field] = value * count;
		hasField = true;
	}

	if (!hasField)
		throw new RangeError('Interval iteration step must be strictly positive.');

	return scaled;
}

function compareEndpoints<T>(a: T, b: T): number {
	if (isObject(a) && isObject(b)) {
		if (typeof (a as any).epochNanoseconds === 'bigint' && typeof (b as any).epochNanoseconds === 'bigint') {
			const diff = (a as any).epochNanoseconds - (b as any).epochNanoseconds;
			return diff < 0n ? -1 : (diff > 0n ? 1 : 0);
		}
		if (typeof (a as any).epoch?.ns === 'bigint' && typeof (b as any).epoch?.ns === 'bigint') {
			const diff = (a as any).epoch.ns - (b as any).epoch.ns;
			return diff < 0n ? -1 : (diff > 0n ? 1 : 0);
		}
		const ctorCompare = (a as any).constructor?.compare;
		if (isFunction(ctorCompare))
			return ctorCompare(a, b);
	}

	const z1 = coerceZonedDateTime(a as unknown as DateInput).epochNanoseconds;
	const z2 = coerceZonedDateTime(b as unknown as DateInput).epochNanoseconds;
	return z1 < z2 ? -1 : (z1 > z2 ? 1 : 0);
}

function resolveArgs<T>(
	startOrRange: IntervalRange<T> | T | null,
	endOrStep: T | null | IntervalStep,
	maybeStep?: IntervalStep,
): { start: T; end: T | null; step: IntervalStep } {
	const isRangeObj = isObject(startOrRange)
		&& ('start' in startOrRange || 'end' in startOrRange)
		&& !isFunction((startOrRange as any).add);

	const start = isRangeObj ? (startOrRange as IntervalRange<T>).start : (startOrRange as T | null);
	const end = isRangeObj ? (startOrRange as IntervalRange<T>).end : (endOrStep as T | null);
	const step = isRangeObj ? (endOrStep as IntervalStep) : (maybeStep as IntervalStep);

	if (isNullish(start))
		throw new RangeError('Cannot iterate an interval with an unbounded start.');

	if ((start as any)[Symbol.toStringTag] === 'Temporal.PlainTime')
		throw new TypeError('Cannot iterate cyclic Temporal.PlainTime endpoints without a date component.');

	if (!isFunction((start as any).add))
		throw new TypeError('Interval start endpoint must support .add(duration) (e.g. Temporal.ZonedDateTime, Temporal.PlainDate, or Tempo).');

	return { start, end: isNullish(end) ? null : end, step };
}

function advanceNext<T>(start: T, prev: T, step: IntervalStep, index: number): { next: T; index: number } | null {
	let nextIndex = index + 1;
	let candidate: T = (start as any).add(scaleStep(step, nextIndex));
	let cmp = compareEndpoints(candidate, prev);

	// Skip duplicate points caused by skipped calendar dates (e.g. Pacific/Apia 2011-12-30)
	let guard = 0;
	while (cmp === 0 && guard < 16) {
		nextIndex += 1;
		candidate = (start as any).add(scaleStep(step, nextIndex));
		cmp = compareEndpoints(candidate, prev);
		guard += 1;
	}

	return cmp > 0 ? { next: candidate, index: nextIndex } : null;
}

/**
 * Lazily yields points across a half-open `[start, end)` interval advancing by `step`.
 *
 * Scales calendar steps cumulatively from `start` (`start.add(step * n)`) to prevent
 * month-end drift (`Jan 31 → Feb 28 → Mar 31 → Apr 30`) while preserving DST wall-clock time.
 * Supports open-ended intervals (`end: null`) as lazy infinite streams.
 */
export function eachInterval<T>(range: IntervalRange<T>, step: IntervalStep): IterableIterator<T>;
export function eachInterval<T>(start: T | null, end: T | null, step: IntervalStep): IterableIterator<T>;
export function* eachInterval<T>(
	startOrRange: IntervalRange<T> | T | null,
	endOrStep: T | null | IntervalStep,
	maybeStep?: IntervalStep,
): IterableIterator<T> {
	const { start, end, step } = resolveArgs(startOrRange, endOrStep, maybeStep);

	// Validate step is strictly positive on step 1
	const firstStep: T = (start as any).add(scaleStep(step, 1));
	if (compareEndpoints(firstStep, start) <= 0)
		throw new RangeError('Interval iteration step must be strictly positive.');

	if (isNotNullish(end) && compareEndpoints(start, end) >= 0)
		return;

	yield start;
	let current = firstStep;
	let index = 1;

	while (isNullish(end) || compareEndpoints(current, end) < 0) {
		yield current;
		const advanced = advanceNext(start, current, step, index);
		if (!advanced)
			return;
		current = advanced.next;
		index = advanced.index;
	}
}

/**
 * Lazily splits a half-open `[start, end)` interval into contiguous `{ start, end }` chunks
 * of size `step`, clamping the final chunk's `end` to the interval's `end` when bounded.
 * Supports open-ended intervals (`end: null`) as lazy infinite streams.
 */
export function splitInterval<T>(range: IntervalRange<T>, step: IntervalStep): IterableIterator<IntervalChunk<T>>;
export function splitInterval<T>(start: T | null, end: T | null, step: IntervalStep): IterableIterator<IntervalChunk<T>>;
export function* splitInterval<T>(
	startOrRange: IntervalRange<T> | T | null,
	endOrStep: T | null | IntervalStep,
	maybeStep?: IntervalStep,
): IterableIterator<IntervalChunk<T>> {
	const { start, end, step } = resolveArgs(startOrRange, endOrStep, maybeStep);

	const firstStep: T = (start as any).add(scaleStep(step, 1));
	if (compareEndpoints(firstStep, start) <= 0)
		throw new RangeError('Interval iteration step must be strictly positive.');

	if (isNotNullish(end) && compareEndpoints(start, end) >= 0)
		return;

	let chunkStart = start;
	let next = firstStep;
	let index = 1;

	while (isNullish(end) || compareEndpoints(chunkStart, end) < 0) {
		const chunkEnd = (isNotNullish(end) && compareEndpoints(next, end) > 0) ? end : next;
		yield { start: chunkStart, end: chunkEnd };
		if (isNotNullish(end) && compareEndpoints(chunkEnd, end) >= 0)
			return;
		const advanced = advanceNext(start, next, step, index);
		if (!advanced)
			return;
		chunkStart = next;
		next = advanced.next;
		index = advanced.index;
	}
}
