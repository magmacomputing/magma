import { isDefined, isFunction, isNotNullish, isNull, isNullish, isPlainObject, isSafeKey, isString, isUndefined } from '#library/assertion.library.js';
import { ownEntries, ownKeys } from '#library/primitive.library.js';
import { Interval } from '#library/scheduling/interval.class.js';

import { BOUNDS } from './support.enum.js';
import { getRuntime } from './support.runtime.js';
import { $Internal } from './support.symbol.js';
import { isCompareUnit } from './support.util.js';

import type * as t from '../tempo.type.js';
import type { Tempo } from '../tempo.class.js';

/** valid interval / range boundary inclusivity strings */
const VALID_BOUNDS = new Set<string>(Object.values(BOUNDS));

/** core relational operators locked against overwrite by `config.registry.predicates` */
const RELATIONAL_PREDICATES = new Set([
	'before',
	'after',
	'same',
	'sameOrBefore',
	'sameOrAfter',
	'between',
]);

const RE_EXPLICIT_TZ = /\[(?!u-ca=)[^\]]+\]/i;
const RE_EXPLICIT_CAL = /\[u-ca=[^\]]+\]/i;
const RE_EXPLICIT_OFFSET = /(?:[zZ]|[+-]\d{2}:?\d{2})(?:\[[^\]]*\])*$/;

/** keys valid exclusively on `CompareOptions` bags */
const COMPARE_OPTION_KEYS = new Set(['unit', 'timeZone', 'calendar', 'anchor']);

/** keys valid exclusively on `BetweenOptions` bags */
const BETWEEN_OPTION_KEYS = new Set(['unit', 'timeZone', 'calendar', 'anchor', 'bounds']);

/** returns `true` only when `val` is a non-empty plain object whose keys all belong to `allowed` */
const isOptionOnlyBag = (val: unknown, allowed: Set<string>): boolean => {
	if (!isPlainObject(val))
		return false;
	const keys = ownKeys(val);
	return keys.length > 0 && keys.every((k) => isString(k) && allowed.has(k));
};

const isTermSelector = (val: unknown): val is string =>
	isString(val) && val.length > 1 && val.startsWith('#');

/** @internal Comparator callback signature injected from `Tempo.#safeCompare`. */
export type SafeCompareFn = (
	host: typeof Tempo,
	tempo1?: t.DateTime | t.Options,
	tempo2?: t.DateTime | t.Options,
	unit?: t.CompareUnit | t.CompareOptions,
) => -1 | 0 | 1 | null;

/**
 * Builds the frozen, lazy-memoized `t.is` predicate namespace for a `Tempo` instance.
 *
 * - Attaches the 6 core relational operators (`before`, `after`, `same`, `sameOrBefore`, `sameOrAfter`, `between`),
 *   which are locked against overwrite.
 * - Binds all predicates from `config.registry.predicates` (seeded by `Default.registry.predicates` with the 7 pure
 *   calendar/state checks, and overridable or extensible per sandbox via `Tempo.extend({ registry: { predicates } })`).
 *
 * @internal
 */
export function createPredicates(
	tempo: Tempo,
	host: typeof Tempo,
	config: t.Internal.Config,
	safeCompare: SafeCompareFn,
): t.TempoPredicates {
	const isValid = (): boolean => {
		try {
			return Boolean(tempo.isValid);
		} catch {
			return false;
		}
	};

	const cmp = (
		otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions,
		unit?: t.CompareUnit | t.CompareOptions,
	): -1 | 0 | 1 | null => {
		if (!isValid())
			return null;
		if (isUndefined(unit) && (isCompareUnit(otherOrUnit) || isOptionOnlyBag(otherOrUnit, COMPARE_OPTION_KEYS)))
			return safeCompare(host, tempo, undefined, otherOrUnit as t.CompareUnit | t.CompareOptions);
		return safeCompare(host, tempo, otherOrUnit as t.DateTime | t.Options, unit);
	};

	const resolveTermObj = (inst: Tempo, termName: string): any => {
		const instCtor = inst?.constructor as any;
		const terms = instCtor?.[$Internal]?.()?.pluginsDb?.terms
			?? (host as any)[$Internal]?.()?.pluginsDb?.terms
			?? getRuntime().state?.pluginsDb?.terms;
		if (Array.isArray(terms)) {
			const lower = termName.toLowerCase();
			const plugin = terms.find((p: any) =>
				p.key === termName
				|| p.scope === termName
				|| (Array.isArray(p.aliases) && p.aliases.includes(termName)),
			) ?? terms.find((p: any) =>
				p.key?.toLowerCase() === lower
				|| p.scope?.toLowerCase() === lower
				|| (Array.isArray(p.aliases) && p.aliases.some((a: string) => a.toLowerCase() === lower)),
			);
			const scopeKey = plugin?.scope ?? plugin?.key;
			if (scopeKey && isSafeKey(scopeKey))
				return (inst as any).term?.[scopeKey];
		}
		return (inst as any).term?.[termName];
	};

	const readSpanBounds = (span: any): [bigint | null, bigint | null] => [
		isNullish(span.start) ? null : (span.start.epoch.ns as bigint),
		isNullish(span.end) ? null : (span.end.epoch.ns as bigint),
	];

	const compareTermSame = (other: Tempo, selector: string): boolean => {
		try {
			const [termName, prop, ...rest] = selector.slice(1).split('.');
			if (rest.length > 0 || !isSafeKey(termName) || (isDefined(prop) && !isSafeKey(prop)))
				return false;
			if (!isValid() || !other.isValid)
				return false;
			const termA = resolveTermObj(tempo, termName);
			const termB = resolveTermObj(other, termName);
			if (isNullish(termA) || isNullish(termB))
				return false;
			if (isDefined(prop)) {
				const aVal = termA[prop];
				const bVal = termB[prop];
				if (isUndefined(aVal) || isUndefined(bVal) || isFunction(aVal) || isFunction(bVal))
					return false;
				if (host.isTempo(aVal) && host.isTempo(bVal))
					return aVal.epoch.ns === bVal.epoch.ns;
				return Object.is(aVal, bVal);
			}
			if (termA.span && termB.span) {
				const [aStart, aEnd] = readSpanBounds(termA.span);
				const [bStart, bEnd] = readSpanBounds(termB.span);
				return aStart === bStart && aEnd === bEnd;
			}
			if (isDefined(termA.key) && isDefined(termB.key))
				return termA.key === termB.key;
			return false;
		} catch {
			return false;
		}
	};

	const receiverCtx = (): { timeZone?: string; calendar?: string } => ({
		...(isDefined(tempo.tz) ? { timeZone: tempo.tz } : {}),
		...(isDefined(tempo.cal) ? { calendar: tempo.cal } : {}),
	});

	const coerceTermOperand = (value: unknown, isSingle: boolean): Tempo => {
		if (isSingle)
			return new host(undefined, receiverCtx());
		if (host.isTempo(value))
			return value;
		if (isPlainObject(value)) {
			const opts = value as Record<string, any>;
			const cleanOpts = Object.fromEntries(
				ownEntries(opts).filter(([k, v]) => {
					const lk = isString(k) ? k.toLowerCase() : '';
					if (lk === 'timezone' || lk === 'calendar') return isNotNullish(v);
					return !isUndefined(v);
				}),
			);
			const nonNullishKeys = Object.keys(cleanOpts).map(k => k.toLowerCase());
			const hasTz = nonNullishKeys.includes('timezone') || (isString(cleanOpts.value) && (RE_EXPLICIT_TZ.test(cleanOpts.value) || RE_EXPLICIT_OFFSET.test(cleanOpts.value)));
			const hasCal = nonNullishKeys.includes('calendar') || (isString(cleanOpts.value) && RE_EXPLICIT_CAL.test(cleanOpts.value));
			return new host({
				...(!hasTz && isDefined(tempo.tz) ? { timeZone: tempo.tz } : {}),
				...(!hasCal && isDefined(tempo.cal) ? { calendar: tempo.cal } : {}),
				...cleanOpts,
			});
		}
		if (isString(value) && (RE_EXPLICIT_TZ.test(value) || RE_EXPLICIT_OFFSET.test(value)))
			return new host(value as any);
		return new host(value as any, receiverCtx());
	};

	const compareTermSpanOrder = (otherOrUnit: unknown, unit: unknown): -1 | 0 | 1 | null => {
		const isSingle = isUndefined(unit) && isTermSelector(otherOrUnit);
		const selector = isSingle ? (otherOrUnit as string) : (isTermSelector(unit) ? unit : undefined);
		if (!selector)
			return null;
		const termName = selector.slice(1);
		// Ordering only applies to whole `#term` spans (reject `#term.<prop>` to avoid alphabetical traps)
		if (termName.includes('.') || !isSafeKey(termName))
			return null;
		try {
			const other = coerceTermOperand(otherOrUnit, isSingle);
			if (!isValid() || !other.isValid)
				return null;
			const spanA = resolveTermObj(tempo, termName)?.span;
			const spanB = resolveTermObj(other, termName)?.span;
			if (!spanA || !spanB)
				return null;
			const [aStart, aEnd] = readSpanBounds(spanA);
			const [bStart, bEnd] = readSpanBounds(spanB);
			if (aStart === bStart && aEnd === bEnd) return 0;
			if (!isNull(aEnd) && !isNull(bStart) && aEnd <= bStart) return -1;
			if (!isNull(aStart) && !isNull(bEnd) && aStart >= bEnd) return 1;
			return null;
		} catch {
			return null;
		}
	};

	const cmpTermOrUnit = (otherOrUnit: unknown, unit: unknown): -1 | 0 | 1 | null => {
		if ((isUndefined(unit) && isTermSelector(otherOrUnit)) || isTermSelector(unit))
			return compareTermSpanOrder(otherOrUnit, unit);
		return cmp(otherOrUnit as any, unit as any);
	};

	const api: Record<string, any> = {
		before(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions | `#${string}`, unit?: t.CompareUnit | t.CompareOptions | `#${string}`): boolean {
			return cmpTermOrUnit(otherOrUnit, unit) === -1;
		},
		after(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions | `#${string}`, unit?: t.CompareUnit | t.CompareOptions | `#${string}`): boolean {
			return cmpTermOrUnit(otherOrUnit, unit) === 1;
		},
		same(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions | `#${string}`, unit?: t.CompareUnit | t.CompareOptions | `#${string}`): boolean {
			if (isUndefined(unit) && isTermSelector(otherOrUnit)) {
				try {
					return compareTermSame(coerceTermOperand(undefined, true), otherOrUnit);
				} catch {
					return false;
				}
			}
			if (isTermSelector(unit)) {
				try {
					const other = coerceTermOperand(otherOrUnit, false);
					return compareTermSame(other, unit);
				} catch {
					return false;
				}
			}
			return cmp(otherOrUnit as any, unit as any) === 0;
		},
		sameOrBefore(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions | `#${string}`, unit?: t.CompareUnit | t.CompareOptions | `#${string}`): boolean {
			const res = cmpTermOrUnit(otherOrUnit, unit);
			return res === -1 || res === 0;
		},
		sameOrAfter(otherOrUnit?: t.DateTime | t.Options | t.CompareUnit | t.CompareOptions | `#${string}`, unit?: t.CompareUnit | t.CompareOptions | `#${string}`): boolean {
			const res = cmpTermOrUnit(otherOrUnit, unit);
			return res === 1 || res === 0;
		},
		between(
			startOrRange: t.BetweenRange | t.DateTime | t.Options | null | undefined,
			endOrOpts?: t.DateTime | t.Options | t.CompareUnit | t.BetweenOptions | null | undefined,
			unitOrOpts?: t.CompareUnit | t.BetweenOptions,
		): boolean {
			if (!isValid())
				return false;

			const isSecondArgOpts = isUndefined(endOrOpts)
				|| isCompareUnit(endOrOpts)
				|| isOptionOnlyBag(endOrOpts, BETWEEN_OPTION_KEYS);

			const isRange = startOrRange instanceof Interval
				|| (isPlainObject(startOrRange) && ('start' in startOrRange || 'end' in startOrRange) && !('value' in startOrRange))
				|| (isPlainObject(startOrRange) && ownKeys(startOrRange).length === 0 && isSecondArgOpts && isUndefined(unitOrOpts));

			const start = isRange ? (startOrRange as t.BetweenRange).start : startOrRange;
			const end = isRange ? (startOrRange as t.BetweenRange).end : endOrOpts;
			const rawOpts = isRange ? (endOrOpts as t.CompareUnit | t.BetweenOptions | undefined) : unitOrOpts;

			const bounds: t.Bounds = (isPlainObject(rawOpts) && isNotNullish(rawOpts.bounds))
				? rawOpts.bounds
				: BOUNDS.halfOpen;

			if (!VALID_BOUNDS.has(bounds))
				throw new RangeError(`Invalid bounds "${String(bounds)}" for .is.between(). Expected one of '[)', '[]', '()', '(]'.`);

			const compareOpt: t.CompareUnit | t.CompareOptions | undefined = isPlainObject(rawOpts)
				&& isUndefined(rawOpts.unit)
				&& isUndefined(rawOpts.timeZone)
				&& isUndefined(rawOpts.calendar)
				&& isUndefined(rawOpts.anchor)
				? undefined
				: rawOpts;

			if (!isNullish(start)) {
				const cmpStart = safeCompare(host, tempo, start as t.DateTime | t.Options, compareOpt);
				if (isNull(cmpStart))
					return false;
				if (bounds[0] === '[' ? cmpStart < 0 : cmpStart <= 0)
					return false;
			}

			if (!isNullish(end)) {
				const cmpEnd = safeCompare(host, tempo, end as t.DateTime | t.Options, compareOpt);
				if (isNull(cmpEnd))
					return false;
				if (bounds[1] === ']' ? cmpEnd > 0 : cmpEnd >= 0)
					return false;
			}

			return true;
		},
	};

	const registered = config.registry?.predicates;
	if (registered) {
		for (const [name, fn] of ownEntries(registered)) {
			if (!isSafeKey(name) || RELATIONAL_PREDICATES.has(name) || !isFunction(fn))
				continue;
			api[name] = (...args: any[]) => isValid() && Boolean(fn(tempo, ...args));
		}
	}

	return Object.freeze(api) as t.TempoPredicates;
}
