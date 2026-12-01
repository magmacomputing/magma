import { isObject, isString } from '../support/assert.js';
import { getTemporal, type Temporal } from '../support/temporal.js';

/** Accepted wall-clock date-time input for `inspectWallTime()`. */
export type WallTimeInput = Temporal.PlainDateTime | Temporal.PlainDate | string;

/** Result returned when a local wall-clock time maps unambiguously to a single instant. */
export interface UniqueWallTime {
	readonly state: 'unique';
	readonly zdt: Temporal.ZonedDateTime;
	readonly offset: string;
}

/** Result returned when a local wall-clock time occurs twice during a DST fall-back overlap. */
export interface AmbiguousWallTime {
	readonly state: 'ambiguous';
	readonly earlier: Temporal.ZonedDateTime;
	readonly later: Temporal.ZonedDateTime;
	readonly offsets: readonly [string, string];
}

/** Result returned when a local wall-clock time falls inside a DST spring-forward gap. */
export interface NonexistentWallTime {
	readonly state: 'nonexistent';
	readonly before: Temporal.ZonedDateTime;
	readonly after: Temporal.ZonedDateTime;
	readonly gapMinutes: number;
}

/** Discriminated union describing how a local wall-clock time resolves in a target IANA timezone. */
export type WallTimeInspection = UniqueWallTime | AmbiguousWallTime | NonexistentWallTime;

function coercePlainDateTime(input: WallTimeInput): Temporal.PlainDateTime {
	const TemporalAPI = getTemporal();
	if (isString(input))
		return TemporalAPI.PlainDateTime.from(input.trim());
	if (isObject(input)) {
		const tag = (input as any)[Symbol.toStringTag];
		if (tag === 'Temporal.PlainDateTime')
			return input as Temporal.PlainDateTime;
		if (tag === 'Temporal.PlainDate')
			return (input as Temporal.PlainDate).toPlainDateTime();
	}
	throw new TypeError(`[functions] inspectWallTime requires a Temporal.PlainDateTime, Temporal.PlainDate, or ISO wall-time string.`);
}

/**
 * ## inspectWallTime
 * Inspects how a local wall-clock time resolves in a given IANA timezone, diagnosing whether
 * it is `'unique'`, `'ambiguous'` (DST fall-back overlap with both candidate instants/offsets),
 * or `'nonexistent'` (DST spring-forward gap with the shifted instants and gap size in minutes).
 *
 * @param wallTime - Local wall-clock time (`Temporal.PlainDateTime`, `Temporal.PlainDate`, or ISO string)
 * @param timeZone - Target IANA timezone identifier (e.g. `'Australia/Sydney'`, `'America/New_York'`)
 * @returns Discriminated `WallTimeInspection` result
 */
export function inspectWallTime(
	wallTime: WallTimeInput,
	timeZone: string,
): WallTimeInspection {
	const pdt = coercePlainDateTime(wallTime);

	try {
		const zdt = pdt.toZonedDateTime(timeZone, { disambiguation: 'reject' });
		return Object.freeze({
			state: 'unique',
			zdt,
			offset: zdt.offset,
		});
	} catch {
		// Fall through to disambiguate between ambiguous overlap, nonexistent gap, or invalid timezone
	}

	const earlier = pdt.toZonedDateTime(timeZone, { disambiguation: 'earlier' });
	const later = pdt.toZonedDateTime(timeZone, { disambiguation: 'later' });

	if (earlier.toPlainDateTime().equals(pdt)) {
		return Object.freeze({
			state: 'ambiguous',
			earlier,
			later,
			offsets: Object.freeze([earlier.offset, later.offset] as const),
		});
	}

	const gapMinutes = Math.round(Math.abs(later.offsetNanoseconds - earlier.offsetNanoseconds) / 60_000_000_000);
	return Object.freeze({
		state: 'nonexistent',
		before: earlier,
		after: later,
		gapMinutes,
	});
}
