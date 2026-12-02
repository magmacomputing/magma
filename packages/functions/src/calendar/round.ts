import { isString } from '../support/assert.js';
import { coerceZonedDateTime, type DateInput, type Temporal } from '../support/temporal.js';

/** Rounding direction mode for `roundToMonth()` and `roundToYear()`. */
export type CalendarRoundingMode = 'halfExpand' | 'floor' | 'ceil' | 'trunc';

/** Options for `roundToMonth()` and `roundToYear()`. */
export interface CalendarRoundOptions {
	/** Rounding mode (defaults to `'halfExpand'`, matching `Temporal` conventions). */
	mode?: CalendarRoundingMode;
	/** Fallback IANA timezone used when coercing plain inputs without timezone context (defaults to `'UTC'`). */
	timeZone?: string;
}

const VALID_MODES = new Set<string>(['halfExpand', 'floor', 'ceil', 'trunc']);

function resolveRoundOptions(modeOrOpts?: CalendarRoundingMode | CalendarRoundOptions): {
	mode: CalendarRoundingMode;
	timeZone: string;
} {
	const mode: CalendarRoundingMode = isString(modeOrOpts)
		? modeOrOpts
		: (modeOrOpts?.mode ?? 'halfExpand');
	const timeZone = isString(modeOrOpts)
		? 'UTC'
		: (modeOrOpts?.timeZone ?? 'UTC');

	if (!VALID_MODES.has(mode))
		throw new RangeError(`[functions] Invalid rounding mode "${String(mode)}". Expected one of 'halfExpand', 'floor', 'ceil', 'trunc'.`);

	return { mode, timeZone };
}

function roundToBoundary(
	zdt: Temporal.ZonedDateTime,
	start: Temporal.ZonedDateTime,
	getNext: () => Temporal.ZonedDateTime,
	mode: CalendarRoundingMode,
): Temporal.ZonedDateTime {
	const elapsed = zdt.epochNanoseconds - start.epochNanoseconds;
	if (mode === 'floor' || mode === 'trunc')
		return start;
	if (mode === 'ceil' && elapsed === 0n)
		return start;

	const next = getNext();
	if (mode === 'ceil')
		return next;

	const total = next.epochNanoseconds - start.epochNanoseconds;
	return (elapsed * 2n) >= total ? next : start;
}

/**
 * ## roundToMonth
 * Rounds a date-time to the nearest calendar month boundary (`00:00:00` on the 1st of the month)
 * using exact nanosecond midpoints — accounting for 28/29/30/31-day months and DST transitions.
 *
 * @param date - Date input (`Temporal.ZonedDateTime`, `Temporal.PlainDate`, `Tempo`, `Date`, ISO string, or epoch ms)
 * @param modeOrOpts - Rounding mode (`'halfExpand' | 'floor' | 'ceil' | 'trunc'`) or options object
 * @returns A `Temporal.ZonedDateTime` aligned to the rounded month boundary
 */
export function roundToMonth(
	date: DateInput,
	modeOrOpts?: CalendarRoundingMode | CalendarRoundOptions,
): Temporal.ZonedDateTime {
	const { mode, timeZone } = resolveRoundOptions(modeOrOpts);
	const zdt = coerceZonedDateTime(date, timeZone);
	const start = zdt.with({ day: 1 }).startOfDay();
	return roundToBoundary(zdt, start, () => start.add({ months: 1 }).startOfDay(), mode);
}

/**
 * ## roundToYear
 * Rounds a date-time to the nearest calendar year boundary (`00:00:00` on January 1st)
 * using exact nanosecond midpoints — accounting for leap years (365 vs 366 days) and DST transitions.
 *
 * @param date - Date input (`Temporal.ZonedDateTime`, `Temporal.PlainDate`, `Tempo`, `Date`, ISO string, or epoch ms)
 * @param modeOrOpts - Rounding mode (`'halfExpand' | 'floor' | 'ceil' | 'trunc'`) or options object
 * @returns A `Temporal.ZonedDateTime` aligned to the rounded year boundary
 */
export function roundToYear(
	date: DateInput,
	modeOrOpts?: CalendarRoundingMode | CalendarRoundOptions,
): Temporal.ZonedDateTime {
	const { mode, timeZone } = resolveRoundOptions(modeOrOpts);
	const zdt = coerceZonedDateTime(date, timeZone);
	const start = zdt.with({ month: 1, day: 1 }).startOfDay();
	return roundToBoundary(zdt, start, () => start.add({ years: 1 }).startOfDay(), mode);
}
