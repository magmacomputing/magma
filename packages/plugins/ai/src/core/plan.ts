import { Tempo } from 'tempo-kit';
import { isNumber, isPlainObject, isString } from 'tempo-kit/library';

const MAX_PLAN_STEPS = 16;
const RE_OFFSET_ZDT = /[+-]\d{2}:\d{2}(?::\d{2})?\[[^\]]+\]$/;
const VALID_DIRECTIONS = new Set(['<', '<=', '>', '>=', 'this'] as const);
const CLOCK_ADD_FIELDS = ['hours', 'minutes', 'seconds'] as const;
const ALL_ADD_FIELDS = ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds'] as const;
const DATE_GRANULARITIES = new Set(['year', 'month', 'day']);

type WeekdayDirection = '<' | '<=' | '>' | '>=' | 'this';

function isIntInRange(value: unknown, min: number, max: number): value is number {
	return isNumber(value) && Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Anonymous Gregorian Computus for Easter Sunday (valid for Gregorian years 1583..4099).
 */
function computeGregorianEaster(year: number): { month: number; day: number } {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return { month, day };
}

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

function padYear(y: number): string {
	if (y < 0) return `-${String(Math.abs(y)).padStart(6, '0')}`;
	if (y > 9999) return `+${String(y).padStart(6, '0')}`;
	return String(y).padStart(4, '0');
}

function resolveBaseZdt(base: Record<string, unknown>, anchorZdt: any): { zdt: any; fromNow: boolean } | null {
	const TemporalAPI = (globalThis as any).Temporal;
	if (!TemporalAPI)
		return null;

	const tz = anchorZdt.timeZoneId;
	const cal = anchorZdt.calendarId;

	if (base.anchor === 'now')
		return { zdt: anchorZdt, fromNow: true };

	if (!isIntInRange(base.year, 1, 9999))
		return null;

	const year = base.year;

	// Holiday anchor (e.g. Gregorian Easter Sunday)
	if (isString(base.holiday) && base.holiday.toLowerCase() === 'easter') {
		if (year < 1583 || year > 4099)
			return null;
		const { month, day } = computeGregorianEaster(year);
		const zdt = TemporalAPI.PlainDateTime.from({ year, month, day, hour: 0, minute: 0, second: 0 })
			.toZonedDateTime(tz)
			.withCalendar(cal);
		return { zdt, fromNow: false };
	}

	if (!isIntInRange(base.month, 1, 12))
		return null;

	const month = base.month;

	// Nth weekday of month (e.g. 1st Tuesday of November, last Monday of May)
	if (isIntInRange(base.weekday, 1, 7) && isIntInRange(base.nth, -5, 5) && base.nth !== 0) {
		const firstOfMonth = TemporalAPI.PlainDate.from({ year, month, day: 1 });
		let targetDate: any;

		if (base.nth > 0) {
			const offset = (base.weekday - firstOfMonth.dayOfWeek + 7) % 7;
			targetDate = firstOfMonth.add({ days: offset + (base.nth - 1) * 7 });
		} else {
			const lastOfMonth = TemporalAPI.PlainDate.from({ year, month, day: firstOfMonth.daysInMonth });
			const offset = (lastOfMonth.dayOfWeek - base.weekday + 7) % 7;
			targetDate = lastOfMonth.subtract({ days: offset + (Math.abs(base.nth) - 1) * 7 });
		}

		if (targetDate.month !== month)
			return null;

		const zdt = targetDate.toPlainDateTime({ hour: 0, minute: 0, second: 0 })
			.toZonedDateTime(tz)
			.withCalendar(cal);
		return { zdt, fromNow: false };
	}

	// Fixed calendar date (year, month, day)
	if (isIntInRange(base.day, 1, 31)) {
		const pd = TemporalAPI.PlainDate.from({ year, month, day: base.day }, { overflow: 'reject' });
		const zdt = pd.toPlainDateTime({ hour: 0, minute: 0, second: 0 })
			.toZonedDateTime(tz)
			.withCalendar(cal);
		return { zdt, fromNow: false };
	}

	return null;
}

function applyWeekdayStep(zdt: any, targetDow: number, direction: WeekdayDirection, firstDay: number): any {
	const currentDow = zdt.dayOfWeek as number;
	let diff = 0;

	if (direction === '<') {
		diff = -((currentDow - targetDow + 7) % 7 || 7);
	} else if (direction === '<=') {
		diff = -((currentDow - targetDow + 7) % 7);
	} else if (direction === '>') {
		diff = (targetDow - currentDow + 7) % 7 || 7;
	} else if (direction === '>=') {
		diff = (targetDow - currentDow + 7) % 7;
	} else {
		// 'this': align within the calendar week starting on `firstDay` (1=Mon .. 7=Sun)
		const curPos = (currentDow - firstDay + 7) % 7;
		const targetPos = (targetDow - firstDay + 7) % 7;
		diff = targetPos - curPos;
	}

	return diff === 0 ? zdt : zdt.add({ days: diff });
}

/**
 * Deterministically evaluates a structured AI date-resolution `plan` using Temporal arithmetic.
 *
 * Eliminates LLM mental-calendar hallucinations (wrong weekday of date, off-by-one day subtraction,
 * leap-year errors, Easter date errors) by letting the LLM emit semantic rules while Tempo performs
 * the exact calendar math.
 *
 * @param plan - Untrusted `plan` object parsed from LLM JSON output
 * @param anchorTempo - Resolved anchor `Tempo` instance supplying timezone, calendar, and locale week-start
 * @param granularity - Optional granularity hint (`'year' | 'month' | 'day' | ...`)
 * @returns Local ISO 8601 string (`YYYY-MM-DDThh:mm:ss`) without offset/Z, or `null` if the plan is absent/invalid
 * @internal
 */
export function evaluateDatePlan(
	plan: unknown,
	anchorTempo: Tempo,
	granularity?: string,
): string | null {
	if (!isPlainObject(plan) || !isPlainObject(plan.base))
		return null;

	try {
		const anchorZdt = anchorTempo.toDateTime();
		const resolvedBase = resolveBaseZdt(plan.base, anchorZdt);
		if (!resolvedBase)
			return null;

		let zdt = resolvedBase.zdt;
		let hasClockAdd = false;

		if (plan.steps !== undefined) {
			if (!Array.isArray(plan.steps) || plan.steps.length > MAX_PLAN_STEPS)
				return null;

			const firstDay = anchorTempo.intl.info.firstDay || 1;

			for (const step of plan.steps) {
				if (!isPlainObject(step) || !isString(step.op))
					return null;

				if (step.op === 'add') {
					const dur: Record<string, number> = {};
					let hasField = false;
					for (const field of ALL_ADD_FIELDS) {
						const val = step[field];
						if (val !== undefined) {
							if (!isNumber(val) || !Number.isInteger(val))
								return null;
							dur[field] = val;
							hasField = true;
							if (val !== 0 && (CLOCK_ADD_FIELDS as readonly string[]).includes(field))
								hasClockAdd = true;
						}
					}
					if (!hasField)
						return null;
					zdt = zdt.add(dur);
				} else if (step.op === 'weekday') {
					if (!isIntInRange(step.weekday, 1, 7) || !isString(step.direction) || !VALID_DIRECTIONS.has(step.direction as WeekdayDirection))
						return null;
					zdt = applyWeekdayStep(zdt, step.weekday, step.direction as WeekdayDirection, firstDay);
				} else if (step.op === 'monthBoundary') {
					if (step.edge === 'start') zdt = zdt.with({ day: 1 });
					else if (step.edge === 'end') zdt = zdt.with({ day: zdt.daysInMonth });
					else return null;
				} else if (step.op === 'yearBoundary') {
					if (step.edge === 'start') zdt = zdt.with({ month: 1, day: 1 });
					else if (step.edge === 'end') zdt = zdt.with({ month: 1, day: 1 }).add({ years: 1 }).subtract({ days: 1 });
					else return null;
				} else {
					return null;
				}
			}
		}

		if (plan.time !== undefined && plan.time !== null) {
			if (!isPlainObject(plan.time))
				return null;
			const hour = plan.time.hour ?? 0;
			const minute = plan.time.minute ?? 0;
			const second = plan.time.second ?? 0;
			if (!isIntInRange(hour, 0, 23) || !isIntInRange(minute, 0, 59) || !isIntInRange(second, 0, 59))
				return null;
			zdt = zdt.with({ hour, minute, second, millisecond: 0, microsecond: 0, nanosecond: 0 });
		} else if (!hasClockAdd && (!resolvedBase.fromNow || (granularity !== undefined && DATE_GRANULARITIES.has(granularity)))) {
			zdt = zdt.with({ hour: 0, minute: 0, second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 });
		}

		const isoZdt = zdt.withCalendar('iso8601');
		return `${padYear(isoZdt.year)}-${pad2(isoZdt.month)}-${pad2(isoZdt.day)}T${pad2(isoZdt.hour)}:${pad2(isoZdt.minute)}:${pad2(isoZdt.second)}${isoZdt.offset}`;
	} catch {
		return null;
	}
}

/**
 * Instantiates a `Tempo` from an ISO/RFC-9557 string while preserving explicit UTC offsets
 * across repeated DST fall-back hours via `Temporal.ZonedDateTime.from()`.
 *
 * @internal
 */
export function toTempoFromIso(iso: string, tempoConfig: any): Tempo {
	const TemporalAPI = (globalThis as any).Temporal;
	if (TemporalAPI && RE_OFFSET_ZDT.test(iso)) {
		try {
			const zdt = TemporalAPI.ZonedDateTime.from(iso);
			return new Tempo(tempoConfig?.calendar ? zdt.withCalendar(tempoConfig.calendar) : zdt, tempoConfig);
		} catch {
			// Fall back to standard Tempo string parsing
		}
	}
	return new Tempo(iso, tempoConfig);
}
