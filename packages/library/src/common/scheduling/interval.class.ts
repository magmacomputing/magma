import { isBigInt, isFunction, isNull, isNumber, isReference } from '../primitives/assertion.library.js';
import { Immutable, Branded } from '../runtime/decorator.library.js';

export type TemporalPoint = { epoch?: { ns: bigint } } | { epochNanoseconds: bigint } | any;

/** Duration-like object accepted by `Interval.each()` and `Interval.splitBy()`. */
export interface IntervalDurationLike {
	years?: number;
	months?: number;
	weeks?: number;
	days?: number;
	hours?: number;
	minutes?: number;
	seconds?: number;
	milliseconds?: number;
	microseconds?: number;
	nanoseconds?: number;
}

/** Step size accepted by `Interval.each()` and `Interval.splitBy()`: a positive millisecond count or duration object. */
export type IntervalStep = IntervalDurationLike | number;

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

declare module '#library/type.library.js' {
	interface TypeValueMap<T> {
		Interval: { type: 'Interval'; value: Interval<any> };
	}
}

/** Type guard predicate checking if a value is an authentic Interval instance */
type IntervalTypeGuard = <P extends TemporalPoint = TemporalPoint>(val: unknown) => val is Interval<P>;

/**
 * Extracts epoch nanoseconds from a temporal point.
 *
 * @internal
 * @param point - The value containing epoch nanoseconds.
 * @returns The epoch nanoseconds.
 * @throws `TypeError` if the value does not contain a bigint epoch nanosecond value.
 */
function getNs(point: TemporalPoint | unknown): bigint {
	const ns = (point as any)?.epoch?.ns ?? (point as any)?.epochNanoseconds;
	if (isBigInt(ns)) return ns;
	throw new TypeError('Invalid TemporalPoint: missing epoch.ns or epochNanoseconds');
}

function scaleStep(step: IntervalStep, factor: number): IntervalDurationLike {
	if (isNumber(step)) {
		if (step <= 0)
			throw new RangeError('Interval iteration step must be strictly positive.');
		return { milliseconds: step * factor };
	}

	if (!isReference(step) || isFunction(step))
		throw new TypeError('Interval iteration step must be a positive number or duration object.');

	const scaled: IntervalDurationLike = {};
	let hasNonZero = false;
	for (const field of DURATION_FIELDS) {
		const raw = (step as IntervalDurationLike)[field];
		if (isNumber(raw) && raw !== 0) {
			scaled[field] = raw * factor;
			hasNonZero = true;
		}
	}

	if (!hasNonZero)
		throw new RangeError('Interval iteration step must be strictly positive.');

	return scaled;
}

function prepareIteration<T>(start: T | null, startNs: bigint | number, step: IntervalStep): { start: T; firstNext: T; firstNextNs: bigint } {
	if (isNull(start))
		throw new RangeError('Cannot iterate an Interval with an unbounded start.');

	if (!isFunction((start as any).add))
		throw new TypeError('Interval start must implement .add() to support stepped iteration.');

	const firstNext = (start as any).add(scaleStep(step, 1)) as T;
	const firstNextNs = getNs(firstNext);
	if (firstNextNs <= startNs)
		throw new RangeError('Interval iteration step must be strictly positive.');

	return { start, firstNext, firstNextNs };
}

/** Represents a continuous span of time with optional start and end boundaries, supporting set operations. */
@Immutable
@Branded('Interval')
export class Interval<T = any> {
	/** Type guard to check if a value is an authentic Interval instance */
	declare static isInterval: IntervalTypeGuard;

	/** Creates an `Interval` from optional start and end boundaries (parity with `Tempo.from()` / `Temporal.*.from()`). */
	static from<T = any>(start: T | null, end: T | null): Interval<T> {
		return new Interval<T>(start, end);
	}

	readonly #start: T | null;
	readonly #end: T | null;
	readonly #startNs: bigint | number;
	readonly #endNs: bigint | number;

	constructor(start: T | null, end: T | null) {
		const startNs = start === null ? -Infinity : getNs(start);
		const endNs = end === null ? Infinity : getNs(end);

		if (endNs < startNs) {
			this.#start = end;
			this.#end = start;
			this.#startNs = endNs;
			this.#endNs = startNs;
		} else {
			this.#start = start;
			this.#end = end;
			this.#startNs = startNs;
			this.#endNs = endNs;
		}

		return Object.freeze(this) as this;
	}

	/** The start point of the interval, or null for unbounded start */
	get start(): T | null {
		return this.#start;
	}

	/** The end point of the interval, or null for unbounded end */
	get end(): T | null {
		return this.#end;
	}

	/** The start time in nanoseconds since epoch, or -Infinity for unbounded start */
	get startNs(): bigint | number {
		return this.#startNs;
	}

	/** The end time in nanoseconds since epoch, or Infinity for unbounded end */
	get endNs(): bigint | number {
		return this.#endNs;
	}

	/** Returns true if the specified temporal point is within this interval */
	contains(point: TemporalPoint): boolean {
		const t = getNs(point);
		return t >= this.#startNs && t < this.#endNs;
	}

	/** Clamps `point` inclusively to `[start, end]`, respecting open-ended `null` bounds. */
	clamp(point: T): T {
		const t = getNs(point);
		if (!isNull(this.#start) && t < this.#startNs) return this.#start;
		if (!isNull(this.#end) && t > this.#endNs) return this.#end;
		return point;
	}

	/** Returns true if this interval overlaps with another interval */
	overlaps(other: Interval<any>): boolean {
		return this.#startNs < other.#endNs && this.#endNs > other.#startNs;
	}

	/** Returns true if this interval starts exactly when the other ends, or vice versa */
	abuts(other: Interval<any>): boolean {
		return this.#endNs === other.#startNs || this.#startNs === other.#endNs;
	}

	/** Returns the intersection of this interval and another, or null if they do not overlap */
	intersection<U extends TemporalPoint = T>(other: Interval<U>): Interval<T | U> | null {
		if (!this.overlaps(other)) return null;
		const maxStart = this.#startNs > other.#startNs ? this.#start : other.#start;
		const minEnd = this.#endNs < other.#endNs ? this.#end : other.#end;
		return new Interval<T | U>(maxStart, minEnd);
	}

	/** Returns the union of this interval and another, or null if they do not overlap/abut */
	union<U extends TemporalPoint = T>(other: Interval<U>): Interval<T | U> | null {
		if (!this.overlaps(other) && !this.abuts(other)) return null;
		const minStart = this.#startNs < other.#startNs ? this.#start : other.#start;
		const maxEnd = this.#endNs > other.#endNs ? this.#end : other.#end;
		return new Interval<T | U>(minStart, maxEnd);
	}

	/** Returns true if this interval fully encloses `other` under half-open `[start, end)` semantics. */
	engulfs(other: Interval<any>): boolean {
		return this.#startNs <= other.#startNs && this.#endNs >= other.#endNs;
	}

	/** Returns the interval strictly between two disjoint, non-abutting intervals, or `null` if they overlap or abut. */
	gap<U extends TemporalPoint = T>(other: Interval<U>): Interval<T | U> | null {
		if (this.overlaps(other) || this.abuts(other)) return null;
		return this.#endNs < other.#startNs
			? new Interval<T | U>(this.#end, other.#start)
			: new Interval<T | U>(other.#end, this.#start);
	}

	/**
	 * Subtracts `other` from this interval under half-open `[start, end)` semantics.
	 * Returns `0`, `1`, or `2` remaining intervals (empty array when `other` engulfs `this`).
	 */
	difference<U extends TemporalPoint = T>(other: Interval<U>): Interval<T | U>[] {
		if (this.#startNs >= this.#endNs) return [];
		if (other.#startNs >= other.#endNs) return [this];
		if (!this.overlaps(other)) return [this];
		const out: Interval<T | U>[] = [];
		if (this.#startNs < other.#startNs)
			out.push(new Interval<T | U>(this.#start, other.#start));
		if (this.#endNs > other.#endNs)
			out.push(new Interval<T | U>(other.#end, this.#end));
		return out;
	}

	/**
	 * Lazily yields points across this half-open `[start, end)` interval advancing by `step`.
	 * Scales calendar steps from `start` to avoid month-end drift (`Jan 31 → Feb 28 → Mar 31`).
	 * Supports open-ended intervals (`end === null`) as an infinite lazy stream.
	 */
	*each(step: IntervalStep): IterableIterator<T> {
		const { start, firstNext, firstNextNs } = prepareIteration(this.#start, this.#startNs, step);
		if (this.#startNs >= this.#endNs)
			return;

		yield start;

		let n = 1;
		let curr = firstNext;
		let currNs = firstNextNs;
		let prevNs = this.#startNs;

		while (currNs < this.#endNs) {
			if (currNs <= prevNs)
				throw new RangeError('Interval iteration step must be strictly positive.');
			yield curr;
			prevNs = currNs;
			n++;
			curr = (start as any).add(scaleStep(step, n)) as T;
			currNs = getNs(curr);
		}
	}

	/**
	 * Lazily splits this interval into contiguous half-open sub-intervals of size `step`.
	 * The final chunk is clamped to `this.end` when bounded.
	 * Supports open-ended intervals (`end === null`) as an infinite lazy stream of chunks.
	 */
	*splitBy(step: IntervalStep): IterableIterator<Interval<T>> {
		const { start, firstNext, firstNextNs } = prepareIteration(this.#start, this.#startNs, step);
		if (this.#startNs >= this.#endNs)
			return;

		let n = 1;
		let chunkStart = start;
		let chunkStartNs = this.#startNs;
		let next = firstNext;
		let nextNs = firstNextNs;

		while (chunkStartNs < this.#endNs) {
			if (nextNs <= chunkStartNs)
				throw new RangeError('Interval iteration step must be strictly positive.');

			const clampedEnd = (!isNull(this.#end) && nextNs > this.#endNs)
				? this.#end
				: next;
			yield new Interval<T>(chunkStart, clampedEnd);

			if (nextNs >= this.#endNs)
				break;

			chunkStart = next;
			chunkStartNs = nextNs;
			n++;
			next = (start as any).add(scaleStep(step, n)) as T;
			nextNs = getNs(next);
		}
	}
}

/** Type guard to check if a value is an authentic Interval instance */
export const isInterval = Interval.isInterval;

