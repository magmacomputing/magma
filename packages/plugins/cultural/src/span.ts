import type { Tempo } from 'tempo-kit';
import { defineSpan, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isFunction, isNull, isNumber, isUndefined } from 'tempo-kit/library';

export type SpanDuration = TermSpan['total'];

/**
 * ## OpenTermSpan
 * Temporal span supporting open-ended boundaries (`null` on `start`, `end`, or both),
 * mirroring `Tempo.Interval`'s unbounded-endpoint convention.
 *
 * - Closed ranges return a full `TermSpan` with live `total`, `elapsed`, `remaining`, and `progress`.
 * - Open-ended ranges (`end: null`) return `total: null`, `remaining: null`, `progress: null`, while `start` and `elapsed` remain live.
 * - Open-start ranges (`start: null`) return `total: null`, `elapsed: null`, `progress: null`, while `end` and `remaining` remain live.
 */
export interface OpenTermSpan {
	readonly start: Tempo | null;
	readonly end: Tempo | null;
	readonly total: SpanDuration | null;
	readonly elapsed: SpanDuration | null;
	readonly remaining: SpanDuration | null;
	readonly progress: number | null;
}

/** @internal Resolves an optional term anchor into a reference Tempo instance. */
export function resolveReferenceTempo(t: Tempo, anchor?: any): Tempo {
	if (isUndefined(anchor))
		return t;

	if (isNumber(anchor)) {
		const Host = t.constructor as any;
		const timeZone = t.tz ?? (t as any).config?.timeZone ?? 'UTC';
		const zdt = Temporal.Instant.fromEpochMilliseconds(anchor).toZonedDateTimeISO(timeZone);
		return new Host(zdt, { ...(t as any).config, timeZone });
	}

	if (isFunction(anchor?.toDateTime))
		return anchor as Tempo;

	return t;
}

/** @internal Builds a closed `TermSpan` or a lazy-memoized `OpenTermSpan` when either boundary is `null`. */
export function defineOpenSpan(
	tempo: Tempo,
	start: Tempo | null,
	end: Tempo | null,
	anchor?: any,
): OpenTermSpan {
	if (!isNull(start) && !isNull(end))
		return defineSpan(tempo, start, end, anchor);

	const hostTempo = tempo;
	let _refTempo: Tempo | undefined;
	const getRefTempo = (): Tempo => (_refTempo ??= resolveReferenceTempo(hostTempo, anchor));

	const computeDuration = (from: Tempo, to: Tempo): SpanDuration => {
		const hasDurationModule = isFunction((hostTempo as any).hasModule)
			? (hostTempo as any).hasModule('DurationModule')
			: isFunction((from as any).until);
		if (hasDurationModule && isFunction((from as any).until))
			return (from as any).until(to);

		const Host = hostTempo.constructor as any;
		const fromZdt = from.toDateTime();
		const raw = fromZdt.until(to.toDateTime().withCalendar(fromZdt.calendarId));
		return isFunction(Host?.duration)
			? Host.duration(raw)
			: (raw as unknown as SpanDuration);
	};

	let _elapsed: SpanDuration | undefined;
	let _remaining: SpanDuration | undefined;

	return {
		start,
		end,
		total: null,
		progress: null,
		get elapsed() {
			return isNull(start)
				? null
				: (_elapsed ??= computeDuration(start, getRefTempo()));
		},
		get remaining() {
			return isNull(end)
				? null
				: (_remaining ??= computeDuration(getRefTempo(), end));
		},
	};
}
