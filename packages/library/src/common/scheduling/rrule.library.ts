import { isNotNullish, isNumber, isString } from '#library/assertion.library.js';
import {
	DAYS_IN_WEEK,
	DAY_MAP,
	MONTH_MAP,
	getDaysInMonth,
	fromUtcParts,
	isValidDate,
	withUtcParts,
	civilToDays,
	isoWeekdayFromDays,
	epochMsFromParts,
	partsFromEpochMs,
	shiftDateByDays,
	MS_PER_DAY,
	type DayKey,
	type MonthKey,
} from '#library/calendar.library.js';

const RE_RRULE_FREQ = /^(RRULE:)?FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;|$)/i;
const RE_FINITE_RRULE = /(?:^|;)(?:RRULE:)?(UNTIL|COUNT)=/i;
const RE_RRULE_PREFIX = /^RRULE:/i;
const RE_DATE_8DIGIT = /^\d{8}$/;
const RE_UNTIL_TIMESTAMP = /^(\d{4})(\d{2})(\d{2})T?(\d{2})?(\d{2})?(\d{2})?Z?$/;
const RE_BYDAY_PART = /^([+-]?\d+)?([A-Z]+)$/i;

/**
 * Tests whether a value is a valid RFC 5545 Recurrence Rule (RRULE) string.
 *
 * @param input - The candidate value to inspect
 * @returns `true` if the value is a string matching an RRULE pattern starting with FREQ=, otherwise `false`.
 */
export function isRRuleString(input: unknown): input is string {
	if (!isString(input)) return false;
	const trimmed = input.trim();
	return RE_RRULE_FREQ.test(trimmed);
}

/**
 * Checks whether an RRULE string represents a finite (bounded) series.
 *
 * @param rrule - The RFC 5545 RRULE string
 * @returns `true` if the rule contains an UNTIL or COUNT boundary clause, otherwise `false`.
 */
export function isFiniteRRule(rrule: string): boolean {
	return RE_FINITE_RRULE.test(rrule);
}

/**
 * Parsed structure of an RFC 5545 Recurrence Rule string.
 */
export interface ParsedRRule {
	/** Frequency unit: DAILY, WEEKLY, MONTHLY, or YEARLY */
	freq: string;
	/** Inter-occurrence interval count (default: 1) */
	interval: number;
	/** Maximum number of occurrences to generate, if bounded by COUNT */
	count?: number | undefined;
	/** Bounded end timestamp in epoch milliseconds, if bounded by UNTIL */
	untilMs?: number | undefined;
	/** Filter months (1..12) from BYMONTH */
	byMonth?: number[] | undefined;
	/** Day-of-week specifications from BYDAY with optional nth occurrences */
	byDay?: Array<{ nth?: number | undefined; day: string }> | undefined;
	/** Day-of-month filters (1..31 or -31..-1) from BYMONTHDAY */
	byMonthDay?: number[] | undefined;
	/** Hour filters (0..23) from BYHOUR */
	byHour?: number[] | undefined;
	/** Minute filters (0..59) from BYMINUTE */
	byMinute?: number[] | undefined;
	/** Set position selectors from BYSETPOS */
	bySetPos?: number[] | undefined;
	/** Week start day code (default: MO) from WKST */
	wkst?: string | undefined;
}

/**
 * Parses an RFC 5545 RRULE string into a structured {@link ParsedRRule} object.
 *
 * @param rrule - The raw RFC 5545 RRULE string to parse
 * @returns Structured representation of the recurrence parameters
 */
export function parseRRule(rrule: string): ParsedRRule {
	const cleanRRule = rrule.trim().replace(RE_RRULE_PREFIX, '');
	const parts = cleanRRule.split(';');
	let freq = 'DAILY';
	let interval = 1;
	let count: number | undefined;
	let untilMs: number | undefined;
	let byMonth: number[] | undefined;
	let byDay: Array<{ nth?: number | undefined; day: string }> | undefined;
	let byMonthDay: number[] | undefined;
	let byHour: number[] | undefined;
	let byMinute: number[] | undefined;
	let bySetPos: number[] | undefined;
	let wkst: string | undefined;

	for (const part of parts) {
		const [key, val] = part.split('=');
		if (!key || !val) continue;
		const k = key.toUpperCase();
		const trimmedVal = val.trim();
		const trimmedArr = trimmedVal.split(',').map(v => v.trim());

		switch (k) {
			case 'FREQ':
				freq = trimmedVal.toUpperCase();
				break;
			case 'INTERVAL': {
				const parsed = parseInt(trimmedVal, 10);
				interval = isNumber(parsed) && parsed > 0 ? parsed : 1;
				break;
			}
			case 'COUNT': {
				const parsed = parseInt(trimmedVal, 10);
				count = isNumber(parsed) && parsed > 0 ? parsed : undefined;
				break;
			}
			case 'UNTIL': {
				if (RE_DATE_8DIGIT.test(trimmedVal)) {
					const year = parseInt(trimmedVal.slice(0, 4), 10);
					const month = parseInt(trimmedVal.slice(4, 6), 10);
					const day = parseInt(trimmedVal.slice(6, 8), 10);
					if (isValidDate(year, month, day))
						untilMs = epochMsFromParts(year, month, day, 23, 59, 59, 999);
				} else {
					const m = trimmedVal.match(RE_UNTIL_TIMESTAMP);
					if (m) {
						const year = parseInt(m[1], 10);
						const month = parseInt(m[2], 10);
						const day = parseInt(m[3], 10);
						const hours = isNotNullish(m[4]) ? parseInt(m[4], 10) : 0;
						const minutes = isNotNullish(m[5]) ? parseInt(m[5], 10) : 0;
						const seconds = isNotNullish(m[6]) ? parseInt(m[6], 10) : 0;
						if (isValidDate(year, month, day))
							untilMs = epochMsFromParts(year, month, day, hours, minutes, seconds, 0);
					}
					if (!isNumber(untilMs)) {
						const uStr = trimmedVal.replace(RE_UNTIL_TIMESTAMP, '$1-$2-$3T$4:$5:$6Z');
						const parsedDate = new Date(uStr);
						untilMs = isNumber(parsedDate.getTime()) ? parsedDate.getTime() : undefined;
					}
				}
				break;
			}
			case 'BYMONTH': {
				const items = trimmedArr.map(v => {
					const num = parseInt(v, 10);
					if (isNumber(num) && num >= 1 && num <= 12) return num;
					const prefix = v.slice(0, 3).toUpperCase();
					return prefix in MONTH_MAP ? MONTH_MAP[prefix as MonthKey] : undefined;
				}).filter((v): v is number => isNotNullish(v));
				if (items.length > 0) byMonth = items;
				break;
			}
			case 'BYDAY': {
				const items = trimmedArr.map(item => {
					const m = item.match(RE_BYDAY_PART);
					const nthVal = m && m[1] ? parseInt(m[1], 10) : undefined;
					const rawDay = m ? m[2] : item;
					const canonicalDay = rawDay.slice(0, 2).toUpperCase();
					return { nth: isNumber(nthVal) ? nthVal : undefined, day: canonicalDay };
				}).filter(d => d.day in DAY_MAP);
				if (items.length > 0) byDay = items;
				break;
			}
			case 'BYMONTHDAY': {
				const items = trimmedArr
					.map(v => parseInt(v, 10))
					.filter(v => isNumber(v) && v !== 0 && v >= -31 && v <= 31);
				if (items.length > 0) byMonthDay = items;
				break;
			}
			case 'BYHOUR': {
				const items = trimmedArr.map(v => parseInt(v, 10)).filter(v => isNumber(v) && v >= 0 && v <= 23);
				if (items.length > 0) byHour = items;
				break;
			}
			case 'BYMINUTE': {
				const items = trimmedArr.map(v => parseInt(v, 10)).filter(v => isNumber(v) && v >= 0 && v <= 59);
				if (items.length > 0) byMinute = items;
				break;
			}
			case 'BYSETPOS': {
				const items = trimmedArr.map(v => parseInt(v, 10)).filter(isNumber);
				if (items.length > 0) bySetPos = items;
				break;
			}
			case 'WKST': {
				const code = trimmedVal.slice(0, 2).toUpperCase();
				if (code in DAY_MAP) wkst = code;
				break;
			}
			default:
				// Safely ignore unrecognized or extra RRULE parameters (e.g. EXDATE)
				break;
		}
	}

	return { freq, interval, count, untilMs, byMonth, byDay, byMonthDay, byHour, byMinute, bySetPos, wkst };
}

/**
 * Expands occurrences of an RFC 5545 RRULE string into epoch millisecond numbers.
 * Pure function operating strictly on primitive timestamps and UTC Date calculations.
 * At most 1,000 periods are examined; without a rule or option count, up to 100 results are returned.
 *
 * @param rruleStr - The RFC 5545 recurrence rule string to expand
 * @param anchorEpochMs - Anchor timestamp in epoch milliseconds to evaluate occurrences from
 * @param options - Optional count and epoch-millisecond bounds; afterMs is exclusive and beforeMs is inclusive
 * @returns Array of occurrence timestamps in epoch milliseconds
 * @throws Error if the frequency is unsupported (DAILY, WEEKLY, MONTHLY, and YEARLY are supported).
 */
export function expandRRuleEpochs(
	rruleStr: string,
	anchorEpochMs: number,
	options?: { count?: number | undefined; afterMs?: number | undefined; beforeMs?: number | undefined }
): number[] {
	const rule = parseRRule(rruleStr);
	const anchorDate = new Date(anchorEpochMs);
	const results: number[] = [];
	const maxToFetch = isNotNullish(rule.count) && isNotNullish(options?.count)
		? Math.min(rule.count, options.count)
		: (rule.count ?? options?.count ?? 100);

	let totalGeneratedFromAnchor = 0;
	let resultsCount = 0;
	let step = 0;
	const MAX_STEPS = 1000;

	const {
		year: anchorYear,
		month: anchorMonth,
		day: anchorDay,
		hours: anchorHours,
		minutes: anchorMinutes,
		seconds: anchorSeconds,
		milliseconds: anchorMs,
	} = partsFromEpochMs(anchorEpochMs);

	while (resultsCount < maxToFetch && step < MAX_STEPS) {
		let periodBases: Date[] = [];

		switch (rule.freq) {
			case 'WEEKLY': {
				if (rule.byDay && rule.byDay.length > 0) {
					const wkstDow = rule.wkst && rule.wkst in DAY_MAP ? DAY_MAP[rule.wkst as DayKey] : 1;
					const anchorDays = Math.floor(anchorEpochMs / MS_PER_DAY);
					const anchorDow = isoWeekdayFromDays(anchorDays);
					const offsetFromWkst = (anchorDow - wkstDow + DAYS_IN_WEEK) % DAYS_IN_WEEK;
					const weekStart = shiftDateByDays(anchorDate, -offsetFromWkst + step * rule.interval * DAYS_IN_WEEK);
					periodBases = rule.byDay.map(bd => {
						const targetDay = bd.day in DAY_MAP ? DAY_MAP[bd.day as DayKey] : 1;
						const diff = (targetDay - wkstDow + DAYS_IN_WEEK) % DAYS_IN_WEEK;
						return shiftDateByDays(weekStart, diff);
					});
				} else {
					periodBases = [shiftDateByDays(anchorDate, step * rule.interval * DAYS_IN_WEEK)];
				}
				break;
			}

			case 'MONTHLY': {
				const totalMonths = (anchorYear * 12 + (anchorMonth - 1)) + step * rule.interval;
				const targetYear = Math.floor(totalMonths / 12);
				const targetMonth = (totalMonths % 12) + 1;
				const daysInMonth = getDaysInMonth(targetYear, targetMonth);

				const resolvedMonthDays = rule.byMonthDay && rule.byMonthDay.length > 0
					? new Set(
						rule.byMonthDay
							.map(md => (md > 0 ? md : daysInMonth + md + 1))
							.filter(d => d >= 1 && d <= daysInMonth)
					)
					: undefined;

				if (rule.byDay && rule.byDay.length > 0) {
					const candidateDays: Date[] = [];
					const monthStartDays = civilToDays(targetYear, targetMonth, 1);
					for (const bd of rule.byDay) {
						const targetDow = bd.day in DAY_MAP ? DAY_MAP[bd.day as DayKey] : 1;
						const matchingDates: Date[] = [];
						for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
							const dow = isoWeekdayFromDays(monthStartDays + dayNum - 1);
							if (dow === targetDow) {
								matchingDates.push(fromUtcParts({
									year: targetYear,
									month: targetMonth,
									day: dayNum,
									hours: anchorHours,
									minutes: anchorMinutes,
									seconds: anchorSeconds,
									milliseconds: anchorMs,
								}));
							}
						}

						if (isNotNullish(bd.nth)) {
							if (bd.nth > 0 && bd.nth <= matchingDates.length) {
								candidateDays.push(matchingDates[bd.nth - 1]);
							} else if (bd.nth < 0 && Math.abs(bd.nth) <= matchingDates.length) {
								candidateDays.push(matchingDates[matchingDates.length + bd.nth]);
							}
						} else {
							candidateDays.push(...matchingDates);
						}
					}
					periodBases = resolvedMonthDays
						? candidateDays.filter(d => resolvedMonthDays.has(d.getUTCDate()))
						: candidateDays;
				} else if (resolvedMonthDays) {
					periodBases = [...resolvedMonthDays]
						.sort((a, b) => a - b)
						.map(dayNum => fromUtcParts({
							year: targetYear,
							month: targetMonth,
							day: dayNum,
							hours: anchorHours,
							minutes: anchorMinutes,
							seconds: anchorSeconds,
							milliseconds: anchorMs,
						}));
				} else {
					if (isValidDate(targetYear, targetMonth, anchorDay)) {
						periodBases = [fromUtcParts({
							year: targetYear,
							month: targetMonth,
							day: anchorDay,
							hours: anchorHours,
							minutes: anchorMinutes,
							seconds: anchorSeconds,
							milliseconds: anchorMs,
						})];
					}
				}
				break;
			}

			case 'YEARLY': {
				const targetYear = anchorYear + step * rule.interval;
				const months = rule.byMonth && rule.byMonth.length > 0 ? rule.byMonth : [anchorMonth];
				const candidateDays: Date[] = [];

				for (const m of months) {
					if (rule.byDay && rule.byDay.length > 0) {
						const daysInMonth = getDaysInMonth(targetYear, m);
						const monthStartDays = civilToDays(targetYear, m, 1);
						for (const bd of rule.byDay) {
							const targetDow = bd.day in DAY_MAP ? DAY_MAP[bd.day as DayKey] : 1;
							const matchingDates: Date[] = [];
							for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
								const dow = isoWeekdayFromDays(monthStartDays + dayNum - 1);
								if (dow === targetDow) {
									matchingDates.push(fromUtcParts({
										year: targetYear,
										month: m,
										day: dayNum,
										hours: anchorHours,
										minutes: anchorMinutes,
										seconds: anchorSeconds,
										milliseconds: anchorMs,
									}));
								}
							}

							if (isNotNullish(bd.nth)) {
								if (bd.nth > 0 && bd.nth <= matchingDates.length) {
									candidateDays.push(matchingDates[bd.nth - 1]);
								} else if (bd.nth < 0 && Math.abs(bd.nth) <= matchingDates.length) {
									candidateDays.push(matchingDates[matchingDates.length + bd.nth]);
								}
							} else {
								candidateDays.push(...matchingDates);
							}
						}
					} else {
						if (isValidDate(targetYear, m, anchorDay)) {
							candidateDays.push(fromUtcParts({
								year: targetYear,
								month: m,
								day: anchorDay,
								hours: anchorHours,
								minutes: anchorMinutes,
								seconds: anchorSeconds,
								milliseconds: anchorMs,
							}));
						}
					}
				}
				periodBases = candidateDays;
				break;
			}

			case 'DAILY': {
				periodBases = [shiftDateByDays(anchorDate, step * rule.interval)];
				break;
			}

			default:
				throw new Error(`Unsupported RRULE frequency: ${rule.freq}`);
		}

		if (rule.byMonth && rule.byMonth.length > 0 && rule.freq !== 'YEARLY')
			periodBases = periodBases.filter(b => rule.byMonth!.includes(b.getUTCMonth() + 1));

		const periodCandidates: Date[] = [];
		for (const base of periodBases) {
			const { hours: baseHours, minutes: baseMinutes } = partsFromEpochMs(base.getTime());
			const hours = rule.byHour && rule.byHour.length > 0 ? rule.byHour : [baseHours];
			const minutes = rule.byMinute && rule.byMinute.length > 0 ? rule.byMinute : [baseMinutes];

			for (const h of hours) {
				for (const m of minutes) {
					periodCandidates.push(withUtcParts(base, {
						hours: h,
						minutes: m,
						seconds: anchorSeconds,
						milliseconds: anchorMs,
					}));
				}
			}
		}

		periodCandidates.sort((a, b) => a.getTime() - b.getTime());

		let finalPeriodCandidates = periodCandidates;
		if (rule.bySetPos && rule.bySetPos.length > 0 && periodCandidates.length > 0) {
			const selectedIndices = new Set<number>();
			for (const pos of rule.bySetPos) {
				if (pos > 0 && pos <= periodCandidates.length) {
					selectedIndices.add(pos - 1);
				} else if (pos < 0 && Math.abs(pos) <= periodCandidates.length) {
					selectedIndices.add(periodCandidates.length + pos);
				}
			}
			finalPeriodCandidates = [...selectedIndices]
				.sort((a, b) => a - b)
				.map(idx => periodCandidates[idx]);
		}

		step++;

		let stopSeries = false;
		for (const cand of finalPeriodCandidates) {
			const candMs = cand.getTime();
			if (candMs < anchorEpochMs) continue;
			totalGeneratedFromAnchor++;

			if (isNotNullish(rule.untilMs) && candMs > rule.untilMs) {
				stopSeries = true;
				break;
			}
			if (isNotNullish(rule.count) && totalGeneratedFromAnchor > rule.count) {
				stopSeries = true;
				break;
			}
			if (isNotNullish(options?.beforeMs) && candMs > options.beforeMs) {
				stopSeries = true;
				break;
			}
			if (isNotNullish(options?.afterMs) && candMs <= options.afterMs) {
				continue;
			}

			results.push(candMs);
			resultsCount++;

			if (resultsCount >= maxToFetch) {
				stopSeries = true;
				break;
			}
		}

		if (stopSeries) break;
	}

	return results;
}

/**
 * Computes the single next RRULE occurrence epoch millisecond timestamp after `fromEpochMs`.
 * Note: RRULE evaluation is performed in UTC.
 *
 * @param rruleStr - The RFC 5545 recurrence rule string
 * @param fromEpochMs - The baseline timestamp in epoch milliseconds
 * @returns Epoch millisecond timestamp of the next occurrence, or null if no further occurrences exist
 */
export function getNextRRuleEpoch(rruleStr: string, fromEpochMs: number): number | null {
	const expanded = expandRRuleEpochs(rruleStr, fromEpochMs, { count: 1, afterMs: fromEpochMs });
	return expanded.length > 0 ? expanded[0] : null;
}

const WEEKDAY_NAMES: Readonly<Record<string, string>> = {
	MO: 'Monday',
	TU: 'Tuesday',
	WE: 'Wednesday',
	TH: 'Thursday',
	FR: 'Friday',
	SA: 'Saturday',
	SU: 'Sunday',
};

const MONTH_NAMES = [
	'January', 'February', 'March', 'April', 'May', 'June',
	'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const FREQ_PLURALS: Readonly<Record<string, string>> = {
	DAILY: 'days',
	WEEKLY: 'weeks',
	MONTHLY: 'months',
	YEARLY: 'years',
};

const FREQ_ADVERBS: Readonly<Record<string, string>> = {
	DAILY: 'every day',
	WEEKLY: 'every week',
	MONTHLY: 'every month',
	YEARLY: 'every year',
};

function formatOrdinal(n: number): string {
	const abs = Math.abs(n);
	const mod100 = abs % 100;
	const suffix = mod100 >= 11 && mod100 <= 13
		? 'th'
		: (['th', 'st', 'nd', 'rd'][abs % 10] ?? 'th');
	return `${abs}${suffix}`;
}

function formatList(items: string[]): string {
	if (items.length <= 1) return items[0] ?? '';
	if (items.length === 2) return `${items[0]} and ${items[1]}`;
	return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * Formats an RFC 5545 RRULE string or {@link ParsedRRule} as a concise English description.
 *
 * @param input - Raw RRULE string or pre-parsed rule object
 * @param options - Optional formatting context (e.g. `anchorMinute` when `BYMINUTE` is omitted)
 * @returns Human-readable description (e.g. `"every 2 weeks on Monday and Friday"`)
 */
export function rruleToText(input: string | ParsedRRule, options?: { anchorMinute?: number | undefined }): string {
	const rule = isString(input) ? parseRRule(input) : input;
	const parts: string[] = [];

	if (rule.interval > 1) {
		const unit = FREQ_PLURALS[rule.freq] ?? rule.freq.toLowerCase();
		parts.push(`every ${rule.interval} ${unit}`);
		if (rule.freq === 'WEEKLY' && rule.wkst && rule.wkst !== 'MO')
			parts.push(`(week starts on ${WEEKDAY_NAMES[rule.wkst] ?? rule.wkst})`);
	} else {
		parts.push(FREQ_ADVERBS[rule.freq] ?? `every ${rule.freq.toLowerCase()}`);
	}

	if (rule.byMonth && rule.byMonth.length > 0) {
		const months = rule.byMonth
			.filter(m => m >= 1 && m <= 12)
			.map(m => MONTH_NAMES[m - 1]);
		if (months.length > 0) parts.push(`in ${formatList(months)}`);
	}

	if (rule.byMonthDay && rule.byMonthDay.length > 0) {
		const days = rule.byMonthDay.map(d => (d === -1 ? 'the last day' : d < 0 ? `the ${formatOrdinal(d)} to last day` : `the ${formatOrdinal(d)}`));
		parts.push(`on ${formatList(days)}`);
	}

	if (rule.byDay && rule.byDay.length > 0) {
		const days = rule.byDay.map(bd => {
			const name = WEEKDAY_NAMES[bd.day] ?? bd.day;
			if (!isNotNullish(bd.nth)) return name;
			if (bd.nth === -1) return `the last ${name}`;
			if (bd.nth < 0) return `the ${formatOrdinal(bd.nth)} to last ${name}`;
			return `the ${formatOrdinal(bd.nth)} ${name}`;
		});
		parts.push(`on ${formatList(days)}`);
	}

	if (rule.byHour && rule.byHour.length > 0) {
		const hasExplicitMinute = Boolean(rule.byMinute && rule.byMinute.length > 0);
		if (hasExplicitMinute || isNumber(options?.anchorMinute)) {
			const minutes = hasExplicitMinute ? rule.byMinute! : [options!.anchorMinute!];
			const times: string[] = [];
			for (const h of rule.byHour) {
				for (const m of minutes) {
					times.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
				}
			}
			parts.push(`at ${formatList(times)}`);
		} else {
			const label = rule.byHour.length === 1 ? 'hour' : 'hours';
			parts.push(`at ${label} ${formatList(rule.byHour.map(String))}`);
		}
	} else if (rule.byMinute && rule.byMinute.length > 0) {
		parts.push(`at minute ${formatList(rule.byMinute.map(String))}`);
	}

	if (rule.bySetPos && rule.bySetPos.length > 0) {
		const positions = rule.bySetPos.map(p => (p === -1 ? 'last' : p < 0 ? `${formatOrdinal(p)} to last` : formatOrdinal(p)));
		parts.push(`(${formatList(positions)} occurrence)`);
	}

	if (isNotNullish(rule.count)) {
		parts.push(`for ${rule.count} ${rule.count === 1 ? 'occurrence' : 'occurrences'}`);
	} else if (isNotNullish(rule.untilMs)) {
		const { year, month, day, hours, minutes, seconds, milliseconds } = partsFromEpochMs(rule.untilMs);
		const datePart = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
		if (hours === 23 && minutes === 59 && seconds === 59 && milliseconds === 999) {
			parts.push(`until ${datePart}`);
		} else {
			const hh = String(hours).padStart(2, '0');
			const mi = String(minutes).padStart(2, '0');
			const timePart = seconds === 0 ? `${hh}:${mi}Z` : `${hh}:${mi}:${String(seconds).padStart(2, '0')}Z`;
			parts.push(`until ${datePart} ${timePart}`);
		}
	}

	return parts.join(' ');
}
