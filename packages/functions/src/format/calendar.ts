import { isObject } from '../support/assert.js';
import { coerceZonedDateTime, getTemporal } from '../support/temporal.js';
import type { DateInput } from '../support/temporal.js';

function toZdtChecked(input: DateInput): Temporal.ZonedDateTime {
	if (isObject(input) && 'isValid' in input && (input as any).isValid === false)
		throw new RangeError('Invalid Tempo date-time passed to formatCalendar().');
	return coerceZonedDateTime(input);
}

/** Options for `formatCalendar()`. */
export interface CalendarFormatOptions {
	/** BCP 47 locale identifier (defaults to `'en'`). */
	locale?: string;
	/** Whether to include the localized clock time when within ±6 days (defaults to `true`). */
	includeTime?: boolean;
	/** Time formatting style when `includeTime` is `true` (defaults to `'short'`). */
	timeStyle?: 'short' | 'medium';
}

function toTitleCase(value: string): string {
	return value.length > 0 ? value[0].toUpperCase() + value.slice(1) : value;
}

/**
 * Formats a date-time into a calendar-relative string such as
 * `"Today at 2:30 PM"`, `"Yesterday at 9:00 AM"`, `"Last Monday at 8:00 AM"`,
 * or a localized short date when 7 or more days away from `baseDate`.
 */
export function formatCalendar(
	date: DateInput,
	baseDate?: DateInput,
	options: CalendarFormatOptions = {},
): string {
	const target = toZdtChecked(date);
	const TemporalAPI = getTemporal();
	const base = baseDate !== undefined
		? toZdtChecked(baseDate)
		: TemporalAPI.Now.zonedDateTimeISO(target.timeZoneId);

	const locale = options.locale ?? 'en';
	const includeTime = options.includeTime ?? true;
	const timeStyle = options.timeStyle ?? 'short';

	const targetDay = target.toPlainDate();
	const baseDay = base.withTimeZone(target.timeZoneId).toPlainDate().withCalendar(target.calendarId);
	const delta = baseDay.until(targetDay, { largestUnit: 'days' }).days;

	if (Math.abs(delta) >= 7) {
		return new Intl.DateTimeFormat(locale, {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			timeZone: target.timeZoneId,
		}).format(target.epochMilliseconds);
	}

	const isEnglish = locale.toLowerCase().startsWith('en');
	let dayLabel: string;
	if (delta >= -1 && delta <= 1) {
		const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
		dayLabel = toTitleCase(rtf.format(delta, 'day'));
	} else if (delta < 0) {
		if (isEnglish) {
			const weekday = new Intl.DateTimeFormat(locale, {
				weekday: 'long',
				timeZone: target.timeZoneId,
			}).format(target.epochMilliseconds);
			dayLabel = `Last ${weekday}`;
		} else {
			const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
			dayLabel = rtf.format(delta, 'day');
		}
	} else {
		dayLabel = new Intl.DateTimeFormat(locale, {
			weekday: 'long',
			timeZone: target.timeZoneId,
		}).format(target.epochMilliseconds);
	}

	if (!includeTime)
		return dayLabel;

	const timeStr = new Intl.DateTimeFormat(locale, {
		timeStyle,
		timeZone: target.timeZoneId,
	}).format(target.epochMilliseconds);
	return isEnglish ? `${dayLabel} at ${timeStr}` : `${dayLabel}, ${timeStr}`;
}
