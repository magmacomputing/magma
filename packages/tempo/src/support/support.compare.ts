import { hasOwn, ownKeys } from '#library/primitive.library.js';
import { omit } from '#library/reflection.library.js';
import { compare as compareValues } from '#library/number.library.js';
import { evaluate } from '#library/evaluation.library.js';
import { compareByUnit, getTemporalIds } from '#library/temporal.library.js';
import { isDate, isNonFinite, isNotNullish, isNull, isPlainObject, isUndefined, isZonedDateTime } from '#library/assertion.library.js';
import { Enum, enums } from './support.enum.js';
import { getRuntime } from './support.runtime.js';
import { $Internal } from './support.symbol.js';
import { resolveCompareUnit } from './support.util.js';
import type { Tempo } from '../tempo.class.js';
import type * as t from '../tempo.type.js';

type TimeZoneResolver = (host: typeof Tempo, state: any, tz: Temporal.TimeZoneLike) => string;

/** @internal Checks whether `arg` is a `Tempo.Options` object rather than a date/time or duration value. */
export function isOptionsObject(arg: unknown): arg is t.Options {
	if (!isPlainObject(arg)) return false;
	const keys = ownKeys(arg);
	if (keys.some(key => Enum.has(enums.MUTATION, key)))
		return false;
	if (keys.some(key => (Enum.has(enums.ZONED_DATE_TIME, key) && !Enum.has(enums.CONFIG, key)) || Enum.has(enums.DURATIONS, key)))
		return false;
	if (keys.some(key => Enum.has(enums.CONFIG, key) || Enum.has(enums.PARSE, key)))
		return true;
	return true;
}

function resolveCompareFrame(
	host: typeof Tempo,
	resolveTimeZone: TimeZoneResolver,
	unitOrOptions?: t.CompareUnit | t.CompareOptions,
	catchParse = false,
) {
	const unit = resolveCompareUnit(unitOrOptions);
	if (!isPlainObject(unitOrOptions))
		return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: false };

	const opts = unitOrOptions as t.CompareOptions & Record<string, any>;
	let anchor: Tempo | undefined;
	if (isNotNullish(opts.anchor)) {
		if (host.isTempo(opts.anchor)) {
			anchor = opts.anchor;
		} else if (catchParse) {
			try {
				anchor = new host(opts.anchor as t.DateTime);
			} catch {
				return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
			}
		} else {
			anchor = new host(opts.anchor as t.DateTime);
		}
	}

	let anchorTz: string | undefined;
	let anchorCal: string | undefined;
	if (anchor) {
		let valid = false;
		try {
			valid = Boolean(anchor.isValid);
		} catch (err) {
			if (catchParse)
				return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
			throw err;
		}
		if (valid) {
			[anchorTz, anchorCal] = getTemporalIds(anchor.toDateTime());
		} else if (catchParse) {
			return { unit, timeZone: undefined as string | undefined, calendar: undefined as string | undefined, anchor: undefined as Tempo | undefined, anchorInvalid: true };
		}
	}

	const evalTz = evaluate<Temporal.TimeZoneLike>(opts.timeZone ?? opts.timezone ?? opts.TimeZone);
	const evalCal = evaluate<Temporal.CalendarLike>(opts.calendar ?? opts.Calendar);
	const timeZone = isNotNullish(evalTz) ? resolveTimeZone(host, (host as any)[$Internal](), evalTz) : anchorTz;
	const calendar = isNotNullish(evalCal) ? String(evalCal) : anchorCal;

	return { unit, timeZone, calendar, anchor, anchorInvalid: false };
}

function coerceCompareOperand(
	host: typeof Tempo,
	input: t.DateTime | t.Options | undefined,
	frameZone?: string,
	frameCal?: string,
	targetZone?: string,
	targetCal?: string,
): Tempo {
	if (isNull(input)) throw new RangeError('Invalid date-time: null');
	if (host.isTempo(input)) return input;
	if ((!frameZone && !frameCal && !targetZone && !targetCal) || isZonedDateTime(input)) return new host(input as t.DateTime);

	const plain = isPlainObject(input);
	const explicitZone = plain ? evaluate((input as any).timeZone ?? (input as any).timezone ?? (input as any).TimeZone) : undefined;
	const explicitCal = plain ? evaluate((input as any).calendar ?? (input as any).Calendar) : undefined;
	const hasExplicitZone = isNotNullish(explicitZone);
	const hasExplicitCal = isNotNullish(explicitCal);
	const fallbackZone = frameZone ?? targetZone;
	const fallbackCal = frameCal ?? (hasExplicitZone ? undefined : targetCal);

	if (isOptionsObject(input)) {
		const tz = hasExplicitZone ? explicitZone : fallbackZone;
		const cal = hasExplicitCal ? explicitCal : fallbackCal;
		return new host({
			...omit(input as Record<string, any>, 'timeZone', 'timezone', 'TimeZone', 'calendar', 'Calendar'),
			...(isNotNullish(tz) ? { timeZone: tz } : {}),
			...(isNotNullish(cal) ? { calendar: cal } : {}),
		} as t.DateTime);
	}

	const inheritCal = !hasExplicitCal ? fallbackCal : undefined;
	if ((!hasExplicitZone && fallbackZone) || inheritCal) {
		const cleaned = (!hasExplicitZone && plain) ? omit(input as Record<string, any>, 'timeZone', 'timezone', 'TimeZone') : input;
		return new host(cleaned as t.DateTime, {
			...(!hasExplicitZone && fallbackZone ? { timeZone: fallbackZone } : {}),
			...(inheritCal ? { calendar: inheritCal } : {}),
		});
	}

	return new host(input as t.DateTime);
}

function coerceComparePair(
	host: typeof Tempo,
	tempo1?: t.DateTime | t.Options,
	tempo2?: t.DateTime | t.Options,
	inheritTargetZone = false,
	frameZone?: string,
	frameCal?: string,
): [Tempo, Tempo] {
	const one = coerceCompareOperand(host, tempo1, frameZone, frameCal);
	if (host.isTempo(tempo2)) return [one, tempo2];

	const z1 = (inheritTargetZone && !isZonedDateTime(tempo2) && one.isValid) ? one.toDateTime() : undefined;
	const two = coerceCompareOperand(host, tempo2, frameZone, frameCal, z1?.timeZoneId, z1?.calendarId);
	return [one, two];
}

function compareWithFrame(
	one: Tempo,
	two: Tempo,
	frame: { unit: ReturnType<typeof resolveCompareUnit>; timeZone?: string | undefined; calendar?: string | undefined; anchor?: Tempo | undefined },
): -1 | 0 | 1 {
	if (!frame.unit) return compareValues(one.epoch.ns, two.epoch.ns);

	let z1 = one.toDateTime();
	if (frame.timeZone) z1 = z1.withTimeZone(frame.timeZone);
	if (frame.calendar) z1 = z1.withCalendar(frame.calendar);

	return compareByUnit(z1, two.toDateTime(), frame.unit);
}

/** @internal Throwing three-way comparison (`-1 | 0 | 1`) for `Tempo.compare()`. */
export function compareTempo(
	host: typeof Tempo,
	resolveTimeZone: TimeZoneResolver,
	tempo1?: t.DateTime | t.Options,
	tempo2?: t.DateTime | t.Options,
	unit?: t.CompareUnit | t.CompareOptions,
): -1 | 0 | 1 {
	const frame = resolveCompareFrame(host, resolveTimeZone, unit);
	if (frame.anchor && !frame.anchor.isValid)
		throw new RangeError('Invalid anchor date-time for Tempo.compare().');

	const [one, two] = coerceComparePair(host, tempo1, tempo2, isNotNullish(frame.unit), frame.timeZone, frame.calendar);
	if (!one.isValid || !two.isValid)
		throw new RangeError('Cannot compare an invalid Tempo date-time.');

	return compareWithFrame(one, two, frame);
}

/** @internal Non-throwing comparison returning `-1 | 0 | 1`, or `null` if any operand/anchor/frame is invalid. */
export function safeCompareTempo(
	host: typeof Tempo,
	resolveTimeZone: TimeZoneResolver,
	tempo1?: t.DateTime | t.Options,
	tempo2?: t.DateTime | t.Options,
	unit?: t.CompareUnit | t.CompareOptions,
): -1 | 0 | 1 | null {
	if (isUndefined(unit) && host.isTempo(tempo1) && host.isTempo(tempo2)) {
		try {
			if (!tempo1.isValid || !tempo2.isValid)
				return null;
			return compareValues(tempo1.epoch.ns, tempo2.epoch.ns);
		} catch {
			return null;
		}
	}

	try {
		const frame = resolveCompareFrame(host, resolveTimeZone, unit, true);
		if (frame.anchorInvalid)
			return null;

		const [one, two] = coerceComparePair(host, tempo1, tempo2, isNotNullish(frame.unit), frame.timeZone, frame.calendar);
		if (!one.isValid || !two.isValid)
			return null;

		return compareWithFrame(one, two, frame);
	} catch {
		return null;
	}
}

function resolveValidatedBound(
	host: typeof Tempo,
	raw: unknown,
	operand: unknown,
	errorPrefix: string,
	allowNull: boolean,
): Tempo | null {
	if (allowNull && isNull(raw))
		return null;
	if (isNull(operand) || isNonFinite(operand) || (isDate(operand) && isNonFinite(operand.getTime())))
		throw new RangeError(errorPrefix);
	if (allowNull && !isNotNullish(raw))
		return null;
	try {
		if (host.isTempo(operand) && !operand.isValid)
			throw new RangeError(errorPrefix);
		const inst = host.isTempo(raw) ? raw : new host(raw as any);
		if (!inst.isValid)
			throw new RangeError(errorPrefix);
		return inst;
	} catch (err) {
		if (err instanceof RangeError) throw err;
		throw new RangeError(errorPrefix, { cause: err });
	}
}

/**
 * @internal Selects the earliest (`direction = -1`) or latest (`direction = 1`)
 * `Tempo` instance from variadic or single-array date-time inputs.
 */
export function pickExtreme(
	host: typeof Tempo,
	direction: -1 | 1,
	values: readonly (t.DateTime | t.Options | readonly (t.DateTime | t.Options)[])[],
): Tempo | null {
	const list = (values.length === 1 && Array.isArray(values[0]) ? values[0] : values) as readonly (t.DateTime | t.Options)[];
	if (list.length === 0)
		return null;
	const errorMsg = `Invalid date-time passed to Tempo.${direction < 0 ? 'min' : 'max'}().`;
	const coerce = (val: t.DateTime | t.Options): Tempo => {
		const operand = isOptionsObject(val) && hasOwn(val, 'value') ? val.value : val;
		return resolveValidatedBound(host, val, operand, errorMsg, false)!;
	};
	let best = coerce(list[0]);
	let bestNs = best.epoch.ns;
	for (let i = 1; i < list.length; i++) {
		const curr = coerce(list[i]);
		const currNs = curr.epoch.ns;
		if (compareValues(currNs, bestNs) === direction) {
			best = curr;
			bestNs = currNs;
		}
	}
	return best;
}

/**
 * @internal Clamps `self` inclusively to `[min, max]` or an `Interval`,
 * auto-swapping reversed bounds. Direct `null` leaves a side unbounded.
 */
export function clampTempo(
	self: Tempo,
	host: typeof Tempo,
	minOrInterval: t.Interval | t.DateTime | t.Options | null | undefined,
	max?: t.DateTime | t.Options | null | undefined,
): Tempo {
	const IntervalCtor = getRuntime().modules['Interval'];
	let rawMin = minOrInterval as t.DateTime | t.Options | null | undefined;
	let rawMax = max;
	if (IntervalCtor?.isInterval?.(minOrInterval)) {
		rawMin = (minOrInterval as t.Interval).start;
		rawMax = (minOrInterval as t.Interval).end;
	}
	try {
		if (!self.isValid)
			throw new RangeError('Cannot clamp an invalid Tempo date-time.');
	} catch (err) {
		if (err instanceof RangeError) throw err;
		throw new RangeError('Cannot clamp an invalid Tempo date-time.', { cause: err });
	}
	const minIsWrapped = isOptionsObject(rawMin) && hasOwn(rawMin, 'value');
	const maxIsWrapped = isOptionsObject(rawMax) && hasOwn(rawMax, 'value');
	const minOperand = minIsWrapped ? (rawMin as t.Options).value : rawMin;
	const maxOperand = maxIsWrapped ? (rawMax as t.Options).value : rawMax;
	let minT = resolveValidatedBound(host, rawMin, minOperand, 'Invalid minimum bound for Tempo.clamp().', !minIsWrapped);
	let maxT = resolveValidatedBound(host, rawMax, maxOperand, 'Invalid maximum bound for Tempo.clamp().', !maxIsWrapped);
	if (minT && maxT && minT.epoch.ns > maxT.epoch.ns)
		[minT, maxT] = [maxT, minT];
	const selfNs = self.epoch.ns;
	if (minT && selfNs < minT.epoch.ns) return minT;
	if (maxT && selfNs > maxT.epoch.ns) return maxT;
	return self;
}
