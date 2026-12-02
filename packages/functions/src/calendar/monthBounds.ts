import { isFunction, isObject, isString } from '../support/assert.js';
import { coerceZonedDateTime, getTemporal, unwrapTemporal, type DateInput, type Temporal } from '../support/temporal.js';

const RE_PLAIN_YEAR_MONTH = /^(?:[+-]\d{4,6}|\d{4})-\d{2}$/;

function isPlainYearMonth(value: unknown): value is Temporal.PlainYearMonth {
	return isObject(value)
		&& !('day' in value)
		&& !('timeZoneId' in value)
		&& isFunction((value as any).toPlainDate)
		&& 'daysInMonth' in value;
}

function isPlainDate(value: unknown): value is Temporal.PlainDate {
	return isObject(value)
		&& 'day' in value
		&& !('hour' in value)
		&& !('timeZoneId' in value)
		&& isFunction((value as any).with)
		&& 'daysInMonth' in value;
}

function isPlainDateTime(value: unknown): value is Temporal.PlainDateTime {
	return isObject(value)
		&& 'day' in value
		&& 'hour' in value
		&& !('timeZoneId' in value)
		&& isFunction((value as any).with)
		&& 'daysInMonth' in value;
}

/**
 * ## startOfMonth
 * Returns the start of the calendar month for the given input, preserving its Temporal type:
 * - `Temporal.PlainYearMonth` → `Temporal.PlainDate` (1st of the month)
 * - `Temporal.PlainDate` → `Temporal.PlainDate` (1st of the month)
 * - `Temporal.PlainDateTime` → `Temporal.PlainDateTime` (`00:00:00` on the 1st)
 * - `Temporal.ZonedDateTime`, `Tempo`, `Date`, ISO string, or epoch ms → `Temporal.ZonedDateTime` (DST-safe `startOfDay()` on the 1st)
 * - `'YYYY-MM'` string → `Temporal.PlainDate` (1st of the month)
 *
 * @param input - Date or year-month input
 * @param timeZone - Fallback IANA timezone for coercing plain/epoch inputs without timezone context (defaults to `'UTC'`)
 * @returns Start of the month in the corresponding Temporal representation
 */
export function startOfMonth(input: Temporal.PlainYearMonth): Temporal.PlainDate;
export function startOfMonth(input: Temporal.PlainDate): Temporal.PlainDate;
export function startOfMonth(input: Temporal.PlainDateTime): Temporal.PlainDateTime;
export function startOfMonth(input: Temporal.ZonedDateTime): Temporal.ZonedDateTime;
export function startOfMonth(input: DateInput, timeZone?: string): Temporal.ZonedDateTime | Temporal.PlainDateTime | Temporal.PlainDate;
export function startOfMonth(
	input: DateInput | Temporal.PlainYearMonth,
	timeZone = 'UTC',
): Temporal.ZonedDateTime | Temporal.PlainDateTime | Temporal.PlainDate {
	const unwrapped = unwrapTemporal(input);

	if (isPlainYearMonth(unwrapped))
		return unwrapped.toPlainDate({ day: 1 });

	if (isPlainDate(unwrapped))
		return unwrapped.with({ day: 1 });

	if (isPlainDateTime(unwrapped))
		return unwrapped.with({ day: 1, hour: 0, minute: 0, second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 });

	if (isString(unwrapped) && RE_PLAIN_YEAR_MONTH.test(unwrapped.trim()))
		return getTemporal().PlainYearMonth.from(unwrapped.trim()).toPlainDate({ day: 1 });

	return coerceZonedDateTime(input as DateInput, timeZone).with({ day: 1 }).startOfDay();
}

/**
 * ## endOfMonth
 * Returns the end of the calendar month for the given input, preserving its Temporal type:
 * - `Temporal.PlainYearMonth` → `Temporal.PlainDate` (last day of the month, leap-year and calendar aware)
 * - `Temporal.PlainDate` → `Temporal.PlainDate` (last day of the month)
 * - `Temporal.PlainDateTime` → `Temporal.PlainDateTime` (`23:59:59.999999999` on the last day)
 * - `Temporal.ZonedDateTime`, `Tempo`, `Date`, ISO string, or epoch ms → `Temporal.ZonedDateTime` (exact last nanosecond of the month, DST-safe)
 * - `'YYYY-MM'` string → `Temporal.PlainDate` (last day of the month)
 *
 * @param input - Date or year-month input
 * @param timeZone - Fallback IANA timezone for coercing plain/epoch inputs without timezone context (defaults to `'UTC'`)
 * @returns End of the month in the corresponding Temporal representation
 */
export function endOfMonth(input: Temporal.PlainYearMonth): Temporal.PlainDate;
export function endOfMonth(input: Temporal.PlainDate): Temporal.PlainDate;
export function endOfMonth(input: Temporal.PlainDateTime): Temporal.PlainDateTime;
export function endOfMonth(input: Temporal.ZonedDateTime): Temporal.ZonedDateTime;
export function endOfMonth(input: DateInput, timeZone?: string): Temporal.ZonedDateTime | Temporal.PlainDateTime | Temporal.PlainDate;
export function endOfMonth(
	input: DateInput | Temporal.PlainYearMonth,
	timeZone = 'UTC',
): Temporal.ZonedDateTime | Temporal.PlainDateTime | Temporal.PlainDate {
	const unwrapped = unwrapTemporal(input);

	if (isPlainYearMonth(unwrapped))
		return unwrapped.toPlainDate({ day: unwrapped.daysInMonth });

	if (isPlainDate(unwrapped))
		return unwrapped.with({ day: unwrapped.daysInMonth });

	if (isPlainDateTime(unwrapped))
		return unwrapped.with({ day: unwrapped.daysInMonth, hour: 23, minute: 59, second: 59, millisecond: 999, microsecond: 999, nanosecond: 999 });

	if (isString(unwrapped) && RE_PLAIN_YEAR_MONTH.test(unwrapped.trim())) {
		const ym = getTemporal().PlainYearMonth.from(unwrapped.trim());
		return ym.toPlainDate({ day: ym.daysInMonth });
	}

	const zdt = coerceZonedDateTime(input as DateInput, timeZone);
	return zdt.with({ day: 1 }).startOfDay().add({ months: 1 }).startOfDay().subtract({ nanoseconds: 1 });
}
