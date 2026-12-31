import { isObject } from '../support/assert.js';
import { coerceZonedDateTime, getTemporal, type DateInput } from '../support/temporal.js';

function toZdtChecked(input: DateInput): Temporal.ZonedDateTime {
	if (isObject(input) && 'isValid' in input && (input as any).isValid === false)
		throw new RangeError('Invalid Tempo date-time passed to relative formatter.');
	return coerceZonedDateTime(input);
}

/** Options for `formatRelative()` and `formatDistanceToNow()`. */
export interface RelativeFormatOptions {
	/** BCP 47 locale identifier (defaults to `'en'`). */
	locale?: string;
	/** Formatting style passed to `Intl.RelativeTimeFormat` (defaults to `'long'`). */
	style?: Intl.RelativeTimeFormatStyle;
	/** Numeric phrasing passed to `Intl.RelativeTimeFormat` (defaults to `'auto'`). */
	numeric?: Intl.RelativeTimeFormatNumeric;
	/** Compares calendar boundaries (`'day' | 'month' | 'year'`) instead of elapsed duration. */
	calendarUnit?: 'day' | 'month' | 'year';
	/** Explicit unit override (otherwise selects the largest meaningful unit). */
	unit?: Intl.RelativeTimeFormatUnit;
}

const THRESHOLDS: readonly { unit: Intl.RelativeTimeFormatUnit; seconds: number }[] = [
	{ unit: 'second', seconds: 1 },
	{ unit: 'minute', seconds: 60 },
	{ unit: 'hour', seconds: 3_600 },
	{ unit: 'day', seconds: 86_400 },
	{ unit: 'week', seconds: 604_800 },
	{ unit: 'month', seconds: 2_592_000 },
	{ unit: 'year', seconds: 31_536_000 },
];

const EXPLICIT_UNIT_SECONDS: Record<string, number> = {
	year: 31_536_000,
	quarter: 7_776_000,
	month: 2_592_000,
	week: 604_800,
	day: 86_400,
	hour: 3_600,
	minute: 60,
	second: 1,
};

/**
 * Formats the relative distance from `baseDate` to `date` using native `Intl.RelativeTimeFormat`.
 */
export function formatRelative(
	date: DateInput,
	baseDate?: DateInput,
	options: RelativeFormatOptions = {},
): string {
	const target = toZdtChecked(date);
	const TemporalAPI = getTemporal();
	const base = baseDate !== undefined
		? toZdtChecked(baseDate)
		: TemporalAPI.Now.zonedDateTimeISO(target.timeZoneId);

	const locale = options.locale ?? 'en';
	const style = options.style ?? 'long';
	const numeric = options.numeric ?? 'auto';
	const rtf = new Intl.RelativeTimeFormat(locale, { style, numeric });

	if (options.calendarUnit) {
		const baseDatePlain = base.toPlainDate();
		const targetDatePlain = target.withTimeZone(base.timeZoneId).toPlainDate().withCalendar(base.calendarId);
		const delta = options.calendarUnit === 'year'
			? targetDatePlain.year - baseDatePlain.year
			: options.calendarUnit === 'month'
				? baseDatePlain.with({ day: 1 }).until(targetDatePlain.with({ day: 1 }), { largestUnit: 'months' }).months
				: baseDatePlain.until(targetDatePlain, { largestUnit: 'days' }).days;
		return rtf.format(delta, options.calendarUnit);
	}

	const diffSeconds = Number(target.epochNanoseconds - base.epochNanoseconds) / 1e9;
	if (options.unit) {
		const normalized = options.unit.endsWith('s') ? options.unit.slice(0, -1) : options.unit;
		const divisor = EXPLICIT_UNIT_SECONDS[normalized] ?? 1;
		return rtf.format(Math.round(diffSeconds / divisor), options.unit);
	}

	const absSeconds = Math.abs(diffSeconds);
	for (let i = 0; i < THRESHOLDS.length - 1; i++) {
		const { unit, seconds } = THRESHOLDS[i];
		const nextSeconds = THRESHOLDS[i + 1].seconds;
		const rounded = Math.round(diffSeconds / seconds);
		if (absSeconds < nextSeconds && Math.abs(rounded) * seconds < nextSeconds)
			return rtf.format(rounded, unit);
	}
	const { unit, seconds } = THRESHOLDS[THRESHOLDS.length - 1];
	return rtf.format(Math.round(diffSeconds / seconds), unit);
}

/**
 * Formats the relative distance from the current time to `date` using native `Intl.RelativeTimeFormat`.
 */
export function formatDistanceToNow(
	date: DateInput,
	options: RelativeFormatOptions = {},
): string {
	return formatRelative(date, undefined, options);
}
