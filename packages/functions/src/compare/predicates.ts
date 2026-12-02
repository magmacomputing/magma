import { isNotNullish, isNullish, isObject, isString, isUndefined } from '../support/assert.js';
import { coerceZonedDateTime, getTemporal, type DateInput, type Temporal } from '../support/temporal.js';

/** Interval and range boundary inclusivity modes. */
export const BOUNDS = Object.freeze({
	/** `start <= t < end` (default half-open) */							halfOpen: '[)',
	/** `start <= t <= end` (closed / inclusive) */						inclusive: '[]',
	/** `start < t < end` (open / exclusive) */								exclusive: '()',
	/** `start < t <= end` (left-open / right-closed) */			leftOpen: '(]',
} as const);

/** Boundary inclusivity mode union (`'[)' | '[]' | '()' | '(]'`). */
export type Bounds = (typeof BOUNDS)[keyof typeof BOUNDS];

/** Supported unit granularity for comparison predicates. */
export type CompareUnit =
	| 'year' | 'years'
	| 'month' | 'months'
	| 'week' | 'weeks'
	| 'day' | 'days' | 'date' | 'dates'
	| 'hour' | 'hours'
	| 'minute' | 'minutes'
	| 'second' | 'seconds'
	| 'millisecond' | 'milliseconds'
	| 'microsecond' | 'microseconds'
	| 'nanosecond' | 'nanoseconds'
	| 'time' | 'times';

/** Options controlling unit granularity and evaluation frame for comparison predicates. */
export interface CompareOptions {
	unit?: CompareUnit;
	timeZone?: string;
	calendar?: string;
}

/** Options for `isBetween()` controlling unit granularity, frame, and boundary inclusivity. */
export interface BetweenOptions extends CompareOptions {
	bounds?: Bounds;
}

/** Range object accepted by `isBetween(target, range, options?)`. */
export interface BetweenRange {
	start?: DateInput | null;
	end?: DateInput | null;
}

type NormalizedUnit =
	| 'year' | 'month' | 'week' | 'day' | 'time'
	| 'hour' | 'minute' | 'second' | 'millisecond' | 'microsecond' | 'nanosecond';

const UNIT_MAP: Record<string, NormalizedUnit> = {
	year: 'year', years: 'year',
	month: 'month', months: 'month',
	week: 'week', weeks: 'week',
	day: 'day', days: 'day', date: 'day', dates: 'day',
	time: 'time', times: 'time',
	hour: 'hour', hours: 'hour',
	minute: 'minute', minutes: 'minute',
	second: 'second', seconds: 'second',
	millisecond: 'millisecond', milliseconds: 'millisecond',
	microsecond: 'microsecond', microseconds: 'microsecond',
	nanosecond: 'nanosecond', nanoseconds: 'nanosecond',
};

const VALID_BOUNDS = new Set<string>(Object.values(BOUNDS));

const cmpNum = (a: number, b: number): -1 | 0 | 1 => (a < b ? -1 : (a > b ? 1 : 0));
const cmpBig = (a: bigint, b: bigint): -1 | 0 | 1 => (a < b ? -1 : (a > b ? 1 : 0));

function resolveUnit(unit?: CompareUnit): NormalizedUnit | undefined {
	if (isUndefined(unit))
		return undefined;
	if (!isString(unit))
		throw new TypeError(`[functions] Invalid comparison unit: ${String(unit)}`);
	const normalized = UNIT_MAP[unit.toLowerCase()];
	if (!normalized)
		throw new TypeError(`[functions] Invalid comparison unit: "${unit}"`);
	return normalized;
}

function resolveFrame(unitOrOpts?: CompareUnit | CompareOptions): {
	unit?: NormalizedUnit | undefined;
	timeZone?: string | undefined;
	calendar?: string | undefined;
} {
	if (isUndefined(unitOrOpts))
		return {};
	if (isString(unitOrOpts))
		return { unit: resolveUnit(unitOrOpts) };
	if (isObject(unitOrOpts))
		return {
			unit: resolveUnit(unitOrOpts.unit),
			timeZone: unitOrOpts.timeZone,
			calendar: unitOrOpts.calendar,
		};
	throw new TypeError(`[functions] Invalid comparison options: ${String(unitOrOpts)}`);
}

function compareZdtByUnit(
	z1: Temporal.ZonedDateTime,
	z2: Temporal.ZonedDateTime,
	unit: NormalizedUnit,
): -1 | 0 | 1 {
	const TemporalAPI = getTemporal();
	if (unit === 'nanosecond')
		return cmpBig(z1.epochNanoseconds, z2.epochNanoseconds);

	const aligned2 = z2.withTimeZone(z1.timeZoneId).withCalendar(z1.calendarId);

	if (unit === 'time')
		return TemporalAPI.PlainTime.compare(z1.toPlainTime(), aligned2.toPlainTime()) as -1 | 0 | 1;

	if (unit === 'week') {
		const w1 = isUndefined(z1.weekOfYear) ? z1.withCalendar('iso8601') : z1;
		const w2 = isUndefined(aligned2.weekOfYear) ? aligned2.withCalendar('iso8601') : aligned2;
		const wy = cmpNum(w1.yearOfWeek ?? w1.year, w2.yearOfWeek ?? w2.year);
		return wy !== 0 ? wy : cmpNum(w1.weekOfYear!, w2.weekOfYear!);
	}

	const fields: Array<[number, number]> = [
		[z1.year, aligned2.year],
	];
	if (unit !== 'year') fields.push([z1.month, aligned2.month]);
	if (unit !== 'year' && unit !== 'month') fields.push([z1.day, aligned2.day]);
	if (unit === 'hour' || unit === 'minute' || unit === 'second' || unit === 'millisecond' || unit === 'microsecond')
		fields.push([z1.hour, aligned2.hour]);
	if (unit === 'minute' || unit === 'second' || unit === 'millisecond' || unit === 'microsecond')
		fields.push([z1.minute, aligned2.minute]);
	if (unit === 'second' || unit === 'millisecond' || unit === 'microsecond')
		fields.push([z1.second, aligned2.second]);
	if (unit === 'millisecond' || unit === 'microsecond')
		fields.push([z1.millisecond, aligned2.millisecond]);
	if (unit === 'microsecond')
		fields.push([z1.microsecond, aligned2.microsecond]);

	for (const [a, b] of fields) {
		const d = cmpNum(a, b);
		if (d !== 0)
			return d;
	}
	return 0;
}

function safeCompare(
	a: DateInput,
	b: DateInput,
	unitOrOpts?: CompareUnit | CompareOptions,
): -1 | 0 | 1 | null {
	const frame = resolveFrame(unitOrOpts);
	const fallbackTz = frame.timeZone ?? 'UTC';
	try {
		let z1 = coerceZonedDateTime(a, fallbackTz);
		if (frame.timeZone) z1 = z1.withTimeZone(frame.timeZone);
		if (frame.calendar) z1 = z1.withCalendar(frame.calendar);

		const z2 = coerceZonedDateTime(b, fallbackTz);
		if (!frame.unit)
			return cmpBig(z1.epochNanoseconds, z2.epochNanoseconds);

		return compareZdtByUnit(z1, z2, frame.unit);
	} catch {
		return null;
	}
}

/** Checks whether `a` is strictly earlier than `b` (at exact instant or optional unit precision). */
export function isBefore(a: DateInput, b: DateInput, unitOrOpts?: CompareUnit | CompareOptions): boolean {
	return safeCompare(a, b, unitOrOpts) === -1;
}

/** Checks whether `a` is strictly later than `b` (at exact instant or optional unit precision). */
export function isAfter(a: DateInput, b: DateInput, unitOrOpts?: CompareUnit | CompareOptions): boolean {
	return safeCompare(a, b, unitOrOpts) === 1;
}

/** Checks whether `a` matches `b` (at exact instant or optional unit precision). */
export function isSame(a: DateInput, b: DateInput, unitOrOpts?: CompareUnit | CompareOptions): boolean {
	return safeCompare(a, b, unitOrOpts) === 0;
}

/** Checks whether `a` is earlier than or equal to `b` (at exact instant or optional unit precision). */
export function isSameOrBefore(a: DateInput, b: DateInput, unitOrOpts?: CompareUnit | CompareOptions): boolean {
	const res = safeCompare(a, b, unitOrOpts);
	return res === -1 || res === 0;
}

/** Checks whether `a` is later than or equal to `b` (at exact instant or optional unit precision). */
export function isSameOrAfter(a: DateInput, b: DateInput, unitOrOpts?: CompareUnit | CompareOptions): boolean {
	const res = safeCompare(a, b, unitOrOpts);
	return res === 1 || res === 0;
}

/**
 * Checks whether `target` falls within a bounded or open-ended range.
 * Defaults to half-open `'[)'` (`BOUNDS.halfOpen`: `start <= target < end`).
 */
export function isBetween(target: DateInput, range: BetweenRange, unitOrOpts?: CompareUnit | BetweenOptions): boolean;
export function isBetween(target: DateInput, start: DateInput | null | undefined, end: DateInput | null | undefined, unitOrOpts?: CompareUnit | BetweenOptions): boolean;
export function isBetween(
	target: DateInput,
	startOrRange: BetweenRange | DateInput | null | undefined,
	endOrOpts?: DateInput | CompareUnit | BetweenOptions | null | undefined,
	unitOrOpts?: CompareUnit | BetweenOptions,
): boolean {
	const isPlainDict = (v: unknown): v is Record<string, unknown> => {
		if (!isObject(v))
			return false;
		const proto = Object.getPrototypeOf(v);
		return proto === Object.prototype || proto === null;
	};

	const isSecondArgOpts = isUndefined(endOrOpts)
		|| (isString(endOrOpts) && endOrOpts.toLowerCase() in UNIT_MAP)
		|| (isPlainDict(endOrOpts)
			&& (Object.keys(endOrOpts).length === 0 || 'bounds' in endOrOpts || 'unit' in endOrOpts || 'timeZone' in endOrOpts || 'calendar' in endOrOpts));

	const isRange = isObject(startOrRange)
		&& !('epochNanoseconds' in startOrRange)
		&& !('zdt' in startOrRange)
		&& !(startOrRange instanceof Date)
		&& (
			('start' in startOrRange || 'end' in startOrRange)
			|| (isPlainDict(startOrRange) && Object.keys(startOrRange).length === 0 && isSecondArgOpts && isUndefined(unitOrOpts))
		);

	const start = isRange ? (startOrRange as BetweenRange).start : (startOrRange as DateInput | null | undefined);
	const end = isRange ? (startOrRange as BetweenRange).end : (endOrOpts as DateInput | null | undefined);
	const rawOpts = isRange ? (endOrOpts as CompareUnit | BetweenOptions | undefined) : unitOrOpts;

	const bounds: Bounds = (isObject(rawOpts) && isNotNullish(rawOpts.bounds))
		? rawOpts.bounds
		: BOUNDS.halfOpen;

	if (!VALID_BOUNDS.has(bounds))
		throw new RangeError(`Invalid bounds "${String(bounds)}" for isBetween(). Expected one of '[)', '[]', '()', '(]'.`);

	// Validate target is coercible even when both bounds are open-ended
	try {
		coerceZonedDateTime(target);
	} catch {
		return false;
	}

	if (!isNullish(start)) {
		const cmpStart = safeCompare(target, start, rawOpts);
		if (cmpStart === null)
			return false;
		if (bounds[0] === '[' ? cmpStart < 0 : cmpStart <= 0)
			return false;
	}

	if (!isNullish(end)) {
		const cmpEnd = safeCompare(target, end, rawOpts);
		if (cmpEnd === null)
			return false;
		if (bounds[1] === ']' ? cmpEnd > 0 : cmpEnd >= 0)
			return false;
	}

	return true;
}

/** Checks whether `date` falls on today's calendar day (in `timeZone`, `date`'s own zone, or system local zone). */
export function isToday(date: DateInput, timeZone?: string): boolean {
	try {
		const TemporalAPI = getTemporal();
		const fallbackTz = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
		let zdt = coerceZonedDateTime(date, fallbackTz);
		if (timeZone) zdt = zdt.withTimeZone(timeZone);
		const now = TemporalAPI.Now.zonedDateTimeISO(zdt.timeZoneId).withCalendar(zdt.calendarId);
		return zdt.year === now.year && zdt.month === now.month && zdt.day === now.day;
	} catch {
		return false;
	}
}

/** Checks whether `date`'s instant is strictly before the current system instant. */
export function isPast(date: DateInput): boolean {
	try {
		const TemporalAPI = getTemporal();
		return coerceZonedDateTime(date).epochNanoseconds < TemporalAPI.Now.instant().epochNanoseconds;
	} catch {
		return false;
	}
}

/** Checks whether `date`'s instant is strictly after the current system instant. */
export function isFuture(date: DateInput): boolean {
	try {
		const TemporalAPI = getTemporal();
		return coerceZonedDateTime(date).epochNanoseconds > TemporalAPI.Now.instant().epochNanoseconds;
	} catch {
		return false;
	}
}
