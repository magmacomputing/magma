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
	const firstPlain = zdt.toPlainDate().with({ day: 1 });
	const daysInMonth = firstPlain.daysInMonth;
	const targetMonth = firstPlain.month;
	const offset = (weekday - firstPlain.dayOfWeek + 7) % 7;

	const occurrences: Temporal.ZonedDateTime[] = [];
	for (let day = 1 + offset; day <= daysInMonth; day += 7) {
		const plain = firstPlain.with({ day });
		const candidate = plain.toZonedDateTime(zdt.timeZoneId).startOfDay();
		if (
			candidate.toPlainDate().equals(plain)
			&& candidate.month === targetMonth
			&& candidate.dayOfWeek === weekday
		) {
			occurrences.push(candidate);
			if (n > 0 && occurrences.length === n)
				return candidate;
		}
	}

	const index = n > 0 ? n - 1 : occurrences.length + n;
	return index >= 0 && index < occurrences.length ? occurrences[index] : null;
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
	if (delta === 0) return zdt;

	const time = zdt.toPlainTime();
	let plain = zdt.toPlainDate().add({ days: delta });
	for (let i = 0; i < 8; i++) {
		const candidate = plain.toZonedDateTime({ timeZone: zdt.timeZoneId, plainTime: time });
		if (candidate.dayOfWeek === weekday) return candidate;
		plain = plain.add({ days: 7 });
	}
	throw new RangeError('Unable to resolve next matching weekday');
}
