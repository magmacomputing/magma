import { toZonedDateTime, toInstant, getTemporalIds } from '#library/temporal.library.js';
import { isNotNullish, isString, isZonedDateTime, isNumeric, isFunction } from '#library/assertion.library.js';
import { asArray } from '#library/coercion.library.js';
import type { LooseUnion, ValueOf } from '#library/type.library.js';

import { sym, TermError, getLargestUnit, SCHEMA, Match, isTempo } from '#tempo/support';
import { getRange, getTermRange, resolveTermShift, findTermPlugin } from '../plugin/term/term.util.js';
import { getHost } from '../plugin/plugin.util.js';
import { parseModifier, normalizeModifier } from './engine.lexer.js';

import type { Tempo } from '../tempo.class.js';
import { TermHook } from '#tempo/support';
import type { TempoTermType } from '../plugin/term/term.type.js';

const SHIFTER_MODIFIERS = new Set(['>', '<', '>=', '<=', '+', '-'] as const);
const ALL_MODIFIER_SYMBOLS = [...SHIFTER_MODIFIERS, '='] as const;
const ABSOLUTE_MUTATIONS = new Set(['start', 'mid', 'end'] as const);
const BOUNDARY_MUTATIONS = new Set(['mid', 'end'] as const);
const FUTURE_MODIFIERS = new Set(['>', 'next', '+'] as const);
const PAST_MODIFIERS = new Set(['<', 'last', 'prev', '-'] as const);

const ADD_MUTATIONS = new Set(['add', 'plus'] as const);
const SUB_MUTATIONS = new Set(['subtract', 'minus', 'sub'] as const);
const RELATIVE_MUTATIONS = new Set([...ADD_MUTATIONS, ...SUB_MUTATIONS] as const);
const API_MUTATIONS = new Set(['add', 'subtract', 'set'] as const);

type ShifterModifier = typeof SHIFTER_MODIFIERS extends Set<infer T> ? T : string;
type FutureModifier = typeof FUTURE_MODIFIERS extends Set<infer T> ? T : string;
type PastModifier = typeof PAST_MODIFIERS extends Set<infer T> ? T : string;
type AbsoluteMutation = typeof ABSOLUTE_MUTATIONS extends Set<infer T> ? T : string;
type BoundaryMutation = typeof BOUNDARY_MUTATIONS extends Set<infer T> ? T : string;
type ApiMutation = typeof API_MUTATIONS extends Set<infer T> ? T : string;

type AddMutation = typeof ADD_MUTATIONS extends Set<infer T> ? T : string;
type SubMutation = typeof SUB_MUTATIONS extends Set<infer T> ? T : string;
type RelativeMutation = typeof RELATIVE_MUTATIONS extends Set<infer T> ? T : string;

type ModifierSymbol = LooseUnion<ShifterModifier | FutureModifier | PastModifier>;
type MutationSymbol = LooseUnion<ApiMutation | AbsoluteMutation | BoundaryMutation>;

const isBackwardShift = (mod?: ModifierSymbol): boolean => isNotNullish(mod) && (mod.includes('<') || mod.includes('-') || PAST_MODIFIERS.has(mod as any));

const DAYS_IN_WEEK = 7;

/**
 * Calculates the net day difference to shift from currentDow to targetDow based on modifier and repeat count.
 */
function calculateWeekdayShift(currentDow: number, targetDow: number, mod: ModifierSymbol, nbr: number): number | null {
	let diff = 0;

	if (FUTURE_MODIFIERS.has(mod as FutureModifier)) {
		diff = (targetDow - currentDow + DAYS_IN_WEEK) % DAYS_IN_WEEK || DAYS_IN_WEEK;
	} else if (PAST_MODIFIERS.has(mod as PastModifier)) {
		diff = -((currentDow - targetDow + DAYS_IN_WEEK) % DAYS_IN_WEEK || DAYS_IN_WEEK);
	} else if (mod === '>=' || mod === '=') {
		diff = (targetDow - currentDow + DAYS_IN_WEEK) % DAYS_IN_WEEK;
	} else if (mod === '<=') {
		diff = -((currentDow - targetDow + DAYS_IN_WEEK) % DAYS_IN_WEEK);
	} else {
		return null;
	}

	// Handle multi-week repeat counts (e.g. '2mon.>', '-2mon.<')
	if (nbr > 1 || nbr < -1) {
		const count = nbr > 0 ? nbr - 1 : nbr;
		if (diff > 0) {
			diff += count * DAYS_IN_WEEK;
		} else if (diff < 0) {
			diff -= count * DAYS_IN_WEEK;
		} else if (diff === 0 && (mod === '>=' || mod === '<=')) {
			const zeroCount = mod === '>=' ? (nbr > 0 ? nbr - 1 : nbr + 1) : -(nbr > 0 ? nbr - 1 : nbr + 1);
			diff = zeroCount * DAYS_IN_WEEK;
		}
	}

	return diff;
}

/**
 * Internal helper to safely get the ZonedDateTime from a Tempo instance or raw object
 */
const toZdt = (v: any): Temporal.ZonedDateTime => isTempo(v) ? v.toDateTime() : v;

/**
 * Internal helper to construct a ZonedDateTime from a raw term item
 */
const toZdtItem = (item: any, defaultYear: number, tz: string, cal: string): Temporal.ZonedDateTime => {
	if (item?.span?.start) {
		const startZdt = typeof item.span.start.toDateTime === 'function'
			? item.span.start.toDateTime()
			: item.span.start;
		return startZdt.withTimeZone(tz).withCalendar(cal);
	}

	return toZonedDateTime({
		year: item.year ?? defaultYear,
		month: item.month ?? 1,
		day: item.day ?? 1,
		hour: item.hour ?? 0,
		minute: item.minute ?? 0,
		second: item.second ?? 0,
		millisecond: item.millisecond ?? 0,
		microsecond: item.microsecond ?? 0,
		nanosecond: item.nanosecond ?? 0,
		timeZone: tz,
		calendar: cal
	});
};

/**
 * Resolves a mutation (start/mid/end/add) against a Tempo Term.
 *
 * @param Tempo - The Tempo constructor (for static access)
 * @param instance - The calling Tempo instance
 * @param mutate - The mutation type: 'set' | 'add' | 'start' | 'mid' | 'end'
 * @param unit - The term identifier (e.g. '#quarter')
 * @param offset - The mutation value (e.g. 1, -2, 'next', 'previous')
 * @param zdt - The current ZonedDateTime state
 * @returns The mutated ZonedDateTime
 */
export function resolveTermMutation(Tempo: TempoTermType, instance: Tempo, mutate: MutationSymbol, unit: string, offset: any, zdt: Temporal.ZonedDateTime): Temporal.ZonedDateTime | null {
	if (!isZonedDateTime(zdt)) return zdt;

	let termPart = unit;
	let rangePart: string | undefined;
	if (unit.startsWith('#')) {
		const parts = unit.slice(1).split('.');
		termPart = parts[0];
		if (parts.length > 1) rangePart = parts.slice(1).join('.');
	} else if (unit.includes('.')) {
		const parts = unit.split('.');
		termPart = parts[0];
		if (parts.length > 1) rangePart = parts.slice(1).join('.');
	}

	const state = isTempo(instance)
		? (instance as any)[sym.$Internal]?.()
		: (instance as any);
	const termObj = findTermPlugin(termPart, state);
	const [tz, cal] = getTemporalIds(zdt);

	// Slick Shorthand Parsing (e.g. #qtr.>2, #zodiac.<)
	let mod: string | undefined;
	let nbr = 1;
	let hasNbr = false;
	let rKey = rangePart;
	let numericOnly = false;

	const slickStr = (rangePart ? unit : (isString(offset) ? offset : undefined));
	if (slickStr) {
		let matchSlick = Match.slick;
		let matchSlickValue = Match.slickValue;
		if (state.config.registry?.modifiers) {
			const words = new Set<string>();
			ALL_MODIFIER_SYMBOLS.forEach(sym => {
				const mapped = state.config.registry!.modifiers![sym];
				if (mapped) asArray(mapped).forEach(w => words.add(w));
			});
			if (words.size > 0) {
				const escapedWords = Array.from(words).map(Match.escape);
				escapedWords.sort((a, b) => b.length - a.length);
				const wordPattern = escapedWords.join('|');
				// Preserve the original term group (including # prefix) from Match.slick; only extend mod alternation
				matchSlick = new RegExp(`^(?<sh_term>#[\\w]+|[\\w]+)\\.(?<sh_mod>[\\+\\-\\<\\>\\=]=?|${wordPattern})?(?<sh_nbr>-?[0-9]+)?(?<sh_unit>[\\w]*)$`);
				matchSlickValue = new RegExp(`^(?<sh_mod>[\\+\\-\\<\\>\\=]=?|${wordPattern})?(?<sh_nbr>-?[0-9]+)?(?<sh_unit>[\\w]*)$`);
			}
		}

		const slick = slickStr.match(matchSlick) || (isString(offset) ? offset.match(matchSlickValue) : null);
		const { groups } = (slick || {}) as any;
		if (groups) {
			const hasMod = isNotNullish(groups.sh_mod);
			hasNbr = isNumeric(groups.sh_nbr);
			mod = hasMod ? groups.sh_mod : undefined;

			if (mod && state.config.registry?.modifiers)
				mod = normalizeModifier(mod, state.config);

			nbr = hasNbr ? Number(groups.sh_nbr) : 1;
			rKey = (groups.sh_unit && groups.sh_unit.length > 0) ? groups.sh_unit : (hasMod ? undefined : rKey);
			numericOnly = hasNbr && !hasMod;
		}
	}

	if (!termObj) {
		const termNorm = termPart.toLowerCase();
		const mappedWkd = state.parse?.weekdayMap?.[termNorm];
		let wkdValue = mappedWkd?.value;

		if (wkdValue === undefined) {
			const engWkd = ['xxx', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
			const idx = engWkd.findIndex(w => termNorm.startsWith(w));
			if (idx !== -1) wkdValue = idx;
		}

		if (wkdValue !== undefined && mod) {
			const diff = calculateWeekdayShift(zdt.dayOfWeek, wkdValue, mod, nbr);
			if (diff === null) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}
			return zdt.add({ days: diff }).withTimeZone(tz).withCalendar(cal);
		}

		Tempo?.[TermError]?.(instance.config, unit);
		return null;
	}

	// Separate boundary suffixes (.start / .mid / .end) from range keys when not a literal key of the term
	if (!RELATIVE_MUTATIONS.has(mutate as RelativeMutation) && !mod && (rKey === 'start' || rKey === 'mid' || rKey === 'end')) {
		const isLiteralKey = Array.isArray((termObj as any)?.keys)
			&& (termObj as any).keys.some((k: any) => isString(k) && k.toLowerCase() === rKey!.toLowerCase());
		if (!isLiteralKey) {
			mutate = rKey as MutationSymbol;
			rKey = undefined;
		}
	}

	// 0a. Term Lifecycle Hook: [TermHook.step]
	if (RELATIVE_MUTATIONS.has(mutate as RelativeMutation) && isFunction((termObj as any)[TermHook.step])) {
		const baseCount = (mod && !['this', '=', '>=', '<='].includes(mod))
			? (isBackwardShift(mod) ? -nbr : nbr)
			: (isNumeric(offset) ? Number(offset) : 1);
		const stepCount = (SUB_MUTATIONS.has(mutate as SubMutation) ? -1 : 1) * baseCount;
		const hookRes = (termObj as any)[TermHook.step](unit, stepCount, instance);
		if (isNotNullish(hookRes)) {
			const hookZdt = isTempo(hookRes) ? (hookRes as any).toDateTime() : (isZonedDateTime(hookRes) ? hookRes : undefined);
			if (hookZdt) return hookZdt.withTimeZone(tz).withCalendar(cal);
		}
	}

	// 0b. Term Lifecycle Hook: [TermHook.bound]
	if (!RELATIVE_MUTATIONS.has(mutate as RelativeMutation)) {
		const boundTarget = (rangePart === 'start' || rangePart === 'mid' || rangePart === 'end')
			? rangePart
			: (ABSOLUTE_MUTATIONS.has(mutate as AbsoluteMutation) ? mutate : undefined);
		if (boundTarget && isFunction((termObj as any)[TermHook.bound])) {
			const hookRes = (termObj as any)[TermHook.bound](boundTarget as 'start' | 'mid' | 'end', unit, instance);
			if (isNotNullish(hookRes)) {
				const hookZdt = isTempo(hookRes) ? (hookRes as any).toDateTime() : (isZonedDateTime(hookRes) ? hookRes : undefined);
				if (hookZdt) return hookZdt.withTimeZone(tz).withCalendar(cal);
			}
		}
	}

	// 0. Handle relative .add() or .subtract() — preserving position within the target range
	if (RELATIVE_MUTATIONS.has(mutate as RelativeMutation)) {
		const slickParsed = isNotNullish(slickStr);
		const directional = mod && !['this', '>=', '<='].includes(mod);
		const numericOffset = !directional && isNumeric(offset);

		if (directional || numericOffset || (slickParsed && !mod)) {
			let shiftDir = directional
				? (isBackwardShift(mod) ? -1 : 1)
				: (numericOffset ? Math.sign(Number(offset) || 1) : 1);
			if (SUB_MUTATIONS.has(mutate as SubMutation)) shiftDir *= -1;
			const addCount = directional
				? nbr
				: (numericOffset ? Math.abs(Number(offset) || 1) : nbr);

			// Find current containing range
			const rawList = getRange(termObj, instance, zdt);
			const currentRange = getTermRange(instance, rawList, false, zdt) as any;
			if (!currentRange) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}

			// Calculate cursor's offset within current range (nanoseconds)
			const curStart = currentRange.span.start;
			if (!curStart) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}
			const startNs = toZdt(curStart).epochNanoseconds as bigint;
			const cursorNs = zdt.epochNanoseconds as bigint;
			const positionNs = cursorNs - startNs;

			// Step through adjacent ranges to reach the target
			let jump = zdt;
			let remaining = addCount;
			let target: any = null;
			let iters = 0;

			while (remaining > 0 && iters < 200) {
				iters++;
				const jumpList = getRange(termObj, instance, jump);
				const range = getTermRange(instance, jumpList, false, jump) as any;
				if (!range) break;

				const rStart = range.span.start;
				const rEnd = range.span.end;

				const matchKey = !rKey || range.key?.toLowerCase() === rKey.toLowerCase();
				const hasMoved = (shiftDir > 0)
					? Boolean(rStart && (toZdt(rStart).epochNanoseconds as bigint) > (zdt.epochNanoseconds as bigint))
					: Boolean(rEnd && (toZdt(rEnd).epochNanoseconds as bigint) < (zdt.epochNanoseconds as bigint));

				if (matchKey && (iters > 1 || hasMoved)) {
					target = range;
					remaining--;
				}

				if (remaining > 0) {
					if ((shiftDir > 0 && !rEnd) || (shiftDir < 0 && !rStart))
						break;
					jump = (shiftDir > 0)
						? toZdt(rEnd)
						: toZdt(rStart).subtract({ nanoseconds: 1 });
				}
			}

			if (!target || remaining > 0) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}

			// Apply same position-offset, clamped to target range bounds
			const tStart = target.span.start;
			const tEnd = target.span.end;
			if (!tStart) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}
			const tStartNs = toZdt(tStart).epochNanoseconds as bigint;
			let tNs = tStartNs + positionNs;
			if (tEnd) {
				const tEndNs = toZdt(tEnd).epochNanoseconds as bigint;
				if (tNs >= tEndNs) tNs = tEndNs - 1n;	// clamp to range end
			}
			if (tNs < tStartNs) tNs = tStartNs;		// clamp to range start

			return toInstant(tNs).toZonedDateTimeISO(tz).withCalendar(cal);
		}
	}

	// 1. Handle Absolute Mutations (start | mid | end) OR Slick Mutations
	if (ABSOLUTE_MUTATIONS.has(mutate as AbsoluteMutation) || mod) {
		let jump = zdt;

		// Fast-path for simple absolute `.set('#term.key')` (no shifter/modifier):
		// choose the current containing range, or the most-recent past instance
		// of the requested key (or the nearest future if none in the past).
		if (mutate === 'start' && !mod && nbr === 1) {
			const rawList = getRange(termObj, instance, jump);
			let candidates = rawList;
			if (rKey) {
				const found = rawList.some(r => r.key?.toLowerCase() === rKey.toLowerCase());
				if (!found) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}
				candidates = rawList.filter(r => r.key?.toLowerCase() === rKey.toLowerCase());
			}

			const boundedCandidates = candidates.filter(c => !(c?.span && c.span.start === null));
			const starts = boundedCandidates.map(c => ({ range: c, start: toZdtItem(c, jump.year, tz, cal) }));

			// prefer the latest start that is <= cursor
			const prev = starts
				.filter(it => (it.start.epochNanoseconds as bigint) <= (jump.epochNanoseconds as bigint))
				.sort((a, b) => {
					const sa = a.start.epochNanoseconds as bigint;
					const sb = b.start.epochNanoseconds as bigint;
					return sa === sb ? 0 : (sa > sb ? -1 : 1);
				})[0];

			if (prev) return prev.start.withTimeZone(tz).withCalendar(cal);

			// otherwise pick the nearest future start
			const next = starts
				.sort((a, b) => {
					const sa = a.start.epochNanoseconds as bigint;
					const sb = b.start.epochNanoseconds as bigint;
					return sa === sb ? 0 : (sa < sb ? -1 : 1);
				})[0];

			if (next) return next.start.withTimeZone(tz).withCalendar(cal);

			Tempo?.[TermError]?.(instance.config, unit);
			return null;
		}

		// 1. Core resolving loop: handle shifters and absolute searching with repeat counts
		const direction = isBackwardShift(mod) ? -1 : 1;
		// Track the exact nanosecond boundary separately from `jump`: backward probes step 1ns
		// before `start` so `getRange` resolves the preceding range, while half-open comparisons
		// (`end <= boundNs`) must still compare against the exact boundary.
		let boundNs = zdt.epochNanoseconds as bigint;
		// Simple active-range boundary mutation (e.g. .set('#gen.end') or .set({ end: '#gen' })) resolves directly against jump
		let remaining = (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation) && !mod && !rKey && nbr === 1) ? 0 : nbr;
		let iterations = 0;
		while (remaining > 0 && iterations < 200) {
			iterations++;

			const rawList = getRange(termObj, instance, jump);
			let list = rawList;
			// If a specific range key was requested (e.g. #qtr.q99) but the
			// candidate list contains no such key, fail fast and emit a term error.
			if (rKey) {
				const found = rawList.some(r => r.key?.toLowerCase() === rKey.toLowerCase());
				if (!found) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}
				list = list.filter(r => r.key?.toLowerCase() === rKey.toLowerCase());
			}

			const resolveRangeZdt = (item: ValueOf<typeof rawList>): Temporal.ZonedDateTime =>
				toZdtItem(item, jump.year, tz, cal);

			const toEpochNs = (item: ValueOf<typeof rawList>): bigint =>
				resolveRangeZdt(item).epochNanoseconds as bigint;

			const chronological = [...rawList].sort((a, b) => {
				const sa = toEpochNs(a);
				const sb = toEpochNs(b);
				return sa === sb ? 0 : (sa < sb ? -1 : 1);
			});

			const resolved = chronological.map((c, idx) => {
				if (c.start && c.end) return c;
				const start = c.start ?? resolveRangeZdt(c);
				const nextC = chronological[idx + 1];
				const end = c.end
					?? (c.span?.end ? (typeof c.span.end.toDateTime === 'function' ? c.span.end.toDateTime().withTimeZone(tz).withCalendar(cal) : c.span.end) : undefined)
					?? (nextC ? resolveRangeZdt(nextC) : start.add({ years: 1 }));
				return { ...c, start, end };
			});

			// Special handling for numeric-only repeat counts (e.g. `2q2`):
			// - First iteration should prefer the containing or most-recent past
			//   instance (similar to the single `.set()` fast-path).
			// - Subsequent iterations should pick the next future instance
			//   strictly after the previous matched range.
			if (numericOnly && iterations === 1 && nbr > 1) {
				const candidates = resolved.filter(c => rKey ? c.key?.toLowerCase() === rKey.toLowerCase() : true);
				// prefer latest start <= cursor (zdt)
				const prev = candidates
					.filter(it => (toZdt(it.start).epochNanoseconds) <= (zdt.epochNanoseconds))
					.sort((a, b) => {
						const sa = toZdt(a.start).epochNanoseconds;
						const sb = toZdt(b.start).epochNanoseconds;
						return sa === sb ? 0 : (sa > sb ? -1 : 1);
					})[0];

				if (prev) {
					const target = prev;
					const found = toZdt(target.start).withTimeZone(tz).withCalendar(cal);
					remaining--;
					if (remaining === 0) {
						if (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation)) { jump = found; break; }
						return found;
					}
					jump = toZdt(target.end);
					continue;
				}

				// otherwise pick the nearest future start
				const next = candidates
					.filter(it => toZdt(it.start).epochNanoseconds > zdt.epochNanoseconds)
					.sort((a, b) => {
						const sa = toZdt(a.start).epochNanoseconds;
						const sb = toZdt(b.start).epochNanoseconds;
						return sa === sb ? 0 : (sa < sb ? -1 : 1);
					})[0];

				if (next) {
					const target = next;
					const found = toZdt(target.start).withTimeZone(tz).withCalendar(cal);
					remaining--;
					if (remaining === 0) {
						if (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation)) { jump = found; break; }
						return found;
					}
					jump = toZdt(target.end);
					continue;
				}
			}

			// If numeric-only and past the first iteration, pick the next
			// future instance strictly after the current jump.
			if (numericOnly && iterations > 1) {
				const candidates = resolved
					.filter(c => rKey ? c.key?.toLowerCase() === rKey.toLowerCase() : true)
					.filter(it => toZdt(it.start).epochNanoseconds > jump.epochNanoseconds)
					.sort((a, b) => {
						const sa = toZdt(a.start).epochNanoseconds;
						const sb = toZdt(b.start).epochNanoseconds;
						return sa === sb ? 0 : (sa < sb ? -1 : 1);
					});

				if (candidates.length > 0) {
					const target = candidates[0];
					const found = toZdt(target.start).withTimeZone(tz).withCalendar(cal);
					remaining--;
					if (remaining === 0) {
						if (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation)) { jump = found; break; }
						return found;
					}
					jump = toZdt(target.end);
					continue;
				}
			}

			// Treat explicit modifiers and + / - as shifters. Numeric repeat counts
			// without an explicit modifier (e.g. `2q2`) are handled as inclusive
			// searches and should not be treated as shifters.
			const isShifter = isNotNullish(mod) && SHIFTER_MODIFIERS.has(mod as ShifterModifier);

			const compare = (r: any) => {
				const startZdt = isZonedDateTime(r.start) ? r.start : toZdt(r.start);
				const endZdt = isZonedDateTime(r.end) ? r.end : toZdt(r.end);
				const start = startZdt.epochNanoseconds as bigint;
				const end = endZdt.epochNanoseconds as bigint;
				const cursor = (isShifter && iterations > 1)
					? boundNs
					: (zdt.epochNanoseconds as bigint);

				let match = false;
				if (FUTURE_MODIFIERS.has(mod as FutureModifier))
					match = (iterations > 1) ? (start >= cursor) : (start > cursor);
				else if (PAST_MODIFIERS.has(mod as PastModifier))
					match = end <= cursor;
				else if (mod === '>=')
					match = (iterations > 1) ? (start >= cursor) : (end > cursor);
				else if (mod === '<=')
					match = (iterations > 1) ? (end <= cursor) : (start <= cursor);
				else {																						// Absolute Search or Inclusive mod
					const offset = Number(cursor / 1000000n);
					if (mod === void 0) {
						match = true;
					} else {
						const res = parseModifier({
							mod: mod as any,
							adjust: 1,
							offset,
							period: Number(start / 1000000n),
						}, state.config);
						match = res === 0;
					}
				}
				return match;
			};

			const matches = resolved
				.filter(c => rKey ? c.key?.toLowerCase() === rKey.toLowerCase() : true)
				.filter(compare)
				.sort((a, b) => {
					const startA = toZdt(a.start).epochNanoseconds;
					const startB = toZdt(b.start).epochNanoseconds;
					const cursor = jump.epochNanoseconds;

					if (isShifter)
						return direction > 0 ? (startA < startB ? -1 : 1) : (startA > startB ? -1 : 1);

					const diffA = startA > cursor ? startA - cursor : cursor - startA;
					const diffB = startB > cursor ? startB - cursor : cursor - startB;
					return diffA < diffB ? -1 : (diffA > diffB ? 1 : 0);
				});

			if (matches.length > 0) {
				const target = matches[0];
				const found = toZdt(target.start).withTimeZone(tz).withCalendar(cal);
				remaining--;
				if (remaining === 0) {
					if (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation)) {
						jump = found;
						break;
					}
					return found;
				}
				if ((direction > 0 && !target.end) || (direction < 0 && !target.start)) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}
				if (direction > 0) {
					jump = toZdt(target.end);
					boundNs = jump.epochNanoseconds as bigint;
				} else {
					const targetStart = toZdt(target.start);
					boundNs = targetStart.epochNanoseconds as bigint;
					jump = targetStart.subtract({ nanoseconds: 1 });
				}
			} else {
				const currentRes = (getTermRange(instance, rawList, false, jump) as any);
				if (!currentRes?.span) {
					jump = (direction > 0) ? jump.add({ days: 30 }) : jump.subtract({ days: 30 });
					boundNs = jump.epochNanoseconds as bigint;
					continue;
				}
				if ((direction > 0 && !currentRes.span.end) || (direction < 0 && !currentRes.span.start)) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}
				if (direction > 0) {
					jump = toZdt(currentRes.span.end);
					boundNs = jump.epochNanoseconds as bigint;
				} else {
					const curStart = toZdt(currentRes.span.start);
					boundNs = curStart.epochNanoseconds as bigint;
					jump = curStart.subtract({ nanoseconds: 1 });
				}
			}
		}

		if (remaining > 0) {
			Tempo?.[TermError]?.(instance.config, unit);
			return null;
		}

		// Final range resolution for mid/end
		if (BOUNDARY_MUTATIONS.has(mutate as BoundaryMutation)) {
			const finalRange = (getTermRange(instance, getRange(termObj, instance, jump), false, jump) as any);
			if (!finalRange) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}
			const finalStart = finalRange.span.start;
			const finalEnd = finalRange.span.end;
			if (!finalEnd || (mutate === 'mid' && !finalStart)) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}
			if (mutate === 'mid') {
				const startNs = toZdt(finalStart).epochNanoseconds as bigint;
				const endNs = toZdt(finalEnd).epochNanoseconds as bigint;
				const midNs = startNs + (endNs - startNs) / 2n;
				return toInstant(midNs).toZonedDateTimeISO(tz).withCalendar(cal);
			}
			return toZdt(finalEnd).subtract({ nanoseconds: 1 }).withTimeZone(tz).withCalendar(cal);
		}
		return jump;
	}

	// 2. Handle Relative Mutations (add | set)
	const isNumericString = isString(offset) && Match.numeric.test(String(offset));
	if (isString(offset) && !offset.startsWith('#') && !isNumericString) {
		let jump = zdt;

		const getStep = (currentRange: any) => {
			if (currentRange) {
				const items = asArray(currentRange);
				const largestUnit = getLargestUnit(items);
				const unitIndex = SCHEMA.findIndex(([u]) => u === largestUnit);
				if (unitIndex !== -1) {
					const rolloverIndex = Math.max(0, unitIndex - 1);
					const stepUnit = SCHEMA[rolloverIndex][0];
					return { [`${stepUnit}s`]: 1 } as any;
				}
			}

			// Fallback if range doesn't define units
			const fallbackUnit = termObj.scope ?? 'year';
			const stepUnit = fallbackUnit === 'period' ? 'day' : fallbackUnit;
			return { [`${stepUnit}s`]: 1 } as any;
		};

		const range = termObj.define.call(new (getHost(instance))(jump, { ...instance.config, mode: 'strict' }), false);
		let next = jump.add(getStep(range));

		let iterations = 0;
		while (next.epochNanoseconds <= zdt.epochNanoseconds) {
			if (++iterations > 50) {													// Safety-Valve: prevent infinite look-ahead
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			} else {
				const currentRange = termObj.define.call(new (getHost(instance))(jump, { ...instance.config, mode: 'strict' }), false);
				jump = jump.add(getStep(currentRange));
				next = jump;
			}
		}
		const res = new (getHost(instance))(offset, { ...instance.config, anchor: next, mode: 'strict' }).toDateTime();
		return isZonedDateTime(res) ? res : next;
	}

	// 3. Handle Absolute Numeric Set (e.g. .set({ '#quarter': 2 }))
	if (mutate === 'set' && !mod && isNumeric(offset)) {
		const rawList = getRange(termObj, instance, zdt);
		const target = getTermRange(instance, rawList, Number(offset), zdt) as any;
		const targetStart = target?.span?.start;
		if (targetStart) return toZdt(targetStart).withTimeZone(tz).withCalendar(cal);

		Tempo?.[TermError]?.(instance.config, unit);
		return null;
	}

	// 4. Handle Numeric Shifts or Term Shifting
	if (isNumeric(offset) || (isString(offset) && offset.startsWith('#'))) {
		const shiftValue = isNumeric(offset) ? Number(offset) : 1;
		let jump = zdt;
		let remaining = Math.abs(shiftValue);
		const direction = shiftValue > 0 ? 1 : -1;

		let iterations = 0;
		while (remaining > 0) {
			if (++iterations > 100) {												// Safety-Valve: prevent infinite shift
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}

			let list = getRange(termObj, instance, jump);

			// If a range part was specified, filter the list
			if (rangePart) {
				list = list.filter(r => r.key?.toLowerCase() === rangePart.toLowerCase());
			}

			if (list.length === 0) {
				Tempo?.[TermError]?.(instance.config, unit);
				return null;
			}

			const res = resolveTermShift(new (getHost(instance))(jump, instance.config), list, unit, direction);
			if (isNotNullish(res)) {
				jump = toZdt(res);
				remaining--;
			} else {
				// if we hit the edge of the current list, jump to the end of the current cycle and try again
				const current = (getTermRange(instance, list, false, jump) as any);
				if (!current) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}

				const curEnd = current.span.end;
				const curStart = current.span.start;
				if ((direction > 0 && !curEnd) || (direction < 0 && !curStart)) {
					Tempo?.[TermError]?.(instance.config, unit);
					return null;
				}
				const nextJump = (direction > 0) ? toZdt(curEnd) : toZdt(curStart).subtract({ nanoseconds: 1 });
				if (nextJump.epochNanoseconds === jump.epochNanoseconds) {			// detect zero-progress stall
					jump = (direction > 0) ? jump.add({ days: 1 }) : jump.subtract({ days: 1 });
				} else {
					jump = nextJump;
				}
			}
		}

		return jump.withTimeZone(tz).withCalendar(cal);
	}

	return zdt;
}

/**
 * Resolves a term identifier (e.g. '#quarter') to its current value (start of cycle).
 */
export function resolveTermValue(Tempo: TempoTermType, instance: Tempo, term: string, zdt: Temporal.ZonedDateTime): Temporal.ZonedDateTime | null {
	return resolveTermMutation(Tempo, instance, 'start', term, term, zdt);
}

