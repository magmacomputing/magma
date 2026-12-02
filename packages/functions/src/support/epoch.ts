import { isNumber, isObject, isString } from './assert.js';
import { coerceZonedDateTime, getTemporal, unwrapTemporal, type DateInput, type Temporal } from './temporal.js';

const NS_PER_MICROSECOND = 1_000n;
const NS_PER_MILLISECOND = 1_000_000n;
const NS_PER_SECOND = 1_000_000_000n;

function floorDivBigInt(a: bigint, b: bigint): bigint {
	const q = a / b;
	const r = a % b;
	return (r !== 0n && (r < 0n) !== (b < 0n)) ? q - 1n : q;
}

function extractEpochNanoseconds(input: DateInput): bigint {
	const unwrapped = unwrapTemporal(input);

	if (isObject(unwrapped) && typeof (unwrapped as any).epochNanoseconds === 'bigint')
		return (unwrapped as any).epochNanoseconds;

	if (input instanceof Date) {
		const ms = input.getTime();
		if (!Number.isFinite(ms))
			throw new RangeError('[functions] Invalid Date passed to epoch conversion.');
		return BigInt(ms) * NS_PER_MILLISECOND;
	}

	if (typeof input === 'number') {
		if (!Number.isFinite(input))
			throw new RangeError(`[functions] Epoch milliseconds must be a finite number, received ${input}.`);
		const whole = Math.trunc(input);
		const fracNs = Math.round((input - whole) * 1_000_000);
		return BigInt(whole) * NS_PER_MILLISECOND + BigInt(fracNs);
	}

	if (isString(input)) {
		const trimmed = input.trim();
		try {
			return getTemporal().Instant.from(trimmed).epochNanoseconds;
		} catch {
			// Fall through to ZonedDateTime / PlainDate coercion
		}
	}

	return coerceZonedDateTime(input, 'UTC').epochNanoseconds;
}

/**
 * ## toEpochSeconds
 * Returns the whole number of Unix epoch seconds for the given date/time input,
 * floored toward negative infinity (consistent with `Temporal.Instant.prototype.epochMilliseconds`).
 *
 * @param input - `Temporal.Instant`, `Temporal.ZonedDateTime`, `Tempo`, `Date`, ISO string, or epoch ms
 * @returns Integer seconds since `1970-01-01T00:00:00Z`
 */
export function toEpochSeconds(input: DateInput): number {
	return Number(floorDivBigInt(extractEpochNanoseconds(input), NS_PER_SECOND));
}

/**
 * ## fromEpochSeconds
 * Constructs a `Temporal.Instant` from Unix epoch seconds (integer, fractional `number`, or `bigint`).
 *
 * @param seconds - Seconds since `1970-01-01T00:00:00Z`
 * @returns Native `Temporal.Instant`
 */
export function fromEpochSeconds(seconds: number | bigint): Temporal.Instant {
	const Temporal = getTemporal();

	if (typeof seconds === 'bigint')
		return Temporal.Instant.fromEpochNanoseconds(seconds * NS_PER_SECOND);

	if (!isNumber(seconds) || !Number.isFinite(seconds))
		throw new RangeError(`[functions] fromEpochSeconds requires a finite number or bigint, received ${String(seconds)}.`);

	const whole = Math.trunc(seconds);
	const fracNs = Math.round((seconds - whole) * 1_000_000_000);
	return Temporal.Instant.fromEpochNanoseconds(BigInt(whole) * NS_PER_SECOND + BigInt(fracNs));
}

/**
 * ## toEpochMicroseconds
 * Returns the whole number of Unix epoch microseconds as a `bigint` for the given date/time input,
 * floored toward negative infinity — avoiding IEEE-754 safe-integer overflow beyond year 2255.
 *
 * @param input - `Temporal.Instant`, `Temporal.ZonedDateTime`, `Tempo`, `Date`, ISO string, or epoch ms
 * @returns `bigint` microseconds since `1970-01-01T00:00:00Z`
 */
export function toEpochMicroseconds(input: DateInput): bigint {
	return floorDivBigInt(extractEpochNanoseconds(input), NS_PER_MICROSECOND);
}

/**
 * ## fromEpochMicroseconds
 * Constructs a `Temporal.Instant` from Unix epoch microseconds (`bigint` or finite `number`).
 *
 * @param microseconds - Microseconds since `1970-01-01T00:00:00Z`
 * @returns Native `Temporal.Instant`
 */
export function fromEpochMicroseconds(microseconds: number | bigint): Temporal.Instant {
	const Temporal = getTemporal();

	if (typeof microseconds === 'bigint')
		return Temporal.Instant.fromEpochNanoseconds(microseconds * NS_PER_MICROSECOND);

	if (!isNumber(microseconds) || !Number.isFinite(microseconds))
		throw new RangeError(`[functions] fromEpochMicroseconds requires a finite number or bigint, received ${String(microseconds)}.`);

	const whole = Math.trunc(microseconds);
	const fracNs = Math.round((microseconds - whole) * 1_000);
	return Temporal.Instant.fromEpochNanoseconds(BigInt(whole) * NS_PER_MICROSECOND + BigInt(fracNs));
}
