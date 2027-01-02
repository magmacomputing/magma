import { toZdtChecked } from '../support/temporal.js';
import type { DateInput } from '../support/temporal.js';

function assertIsoWeekday(weekday: number): void {
	if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7)
		throw new RangeError(`Expected ISO weekday integer 1 (Mon) through 7 (Sun), received ${weekday}.`);
}

/**
 * Returns the `n`-th occurrence of ISO `weekday` (`1` = Mon .. `7` = Sun)
 * within the calendar month containing `date`, or `null` if that occurrence
 * does not exist in the month (e.g. 5th Friday in a 4-Friday month).
 *
 * Negative `n` counts backward from the end of the month (`-1` = last occurrence).
 */
export function nthWeekdayOfMonth(
	date: DateInput,
	weekday: number,
	n: number,
): Temporal.ZonedDateTime | null {
	assertIsoWeekday(weekday);
	if (!Number.isInteger(n) || n === 0)
		throw new RangeError(`Expected non-zero integer occurrence n, received ${n}.`);

	const zdt = toZdtChecked(date, 'nthWeekdayOfMonth()');
	const firstOfMonth = zdt.with({ day: 1 }).startOfDay();
	const daysInMonth = firstOfMonth.daysInMonth;

	if (n > 0) {
		const offset = (weekday - firstOfMonth.dayOfWeek + 7) % 7;
		const day = 1 + offset + (n - 1) * 7;
		return day <= daysInMonth ? firstOfMonth.with({ day }) : null;
	}

	const lastOfMonth = zdt.with({ day: daysInMonth }).startOfDay();
	const offset = (lastOfMonth.dayOfWeek - weekday + 7) % 7;
	const day = daysInMonth - offset + (n + 1) * 7;
	return day >= 1 ? lastOfMonth.with({ day }) : null;
}

/**
 * Returns `date` if it already falls on ISO `weekday` (`1` = Mon .. `7` = Sun),
 * otherwise advances to the next matching weekday.
 */
export function nextOrSameWeekday(
	date: DateInput,
	weekday: number,
): Temporal.ZonedDateTime {
	assertIsoWeekday(weekday);
	const zdt = toZdtChecked(date, 'nextOrSameWeekday()');
	const delta = (weekday - zdt.dayOfWeek + 7) % 7;
	return delta === 0 ? zdt : zdt.add({ days: delta });
}
