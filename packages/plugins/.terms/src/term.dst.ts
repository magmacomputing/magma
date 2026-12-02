import { defineTerm, getTermRange, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { asArray, isDST, isString } from 'tempo-lib';
import type { Tempo } from 'tempo-kit';

/**
 * Valid Daylight Saving Time regime identifiers.
 */
export const DST_KEYS = Object.freeze(['DST', 'Standard'] as const);
export type DstKey = (typeof DST_KEYS)[number];

/**
 * Open-ended span returned for non-DST / fixed-offset zones where one or both transitions are unbounded.
 */
export interface OpenDstSpan {
	start: Tempo | null;
	end: Tempo | null;
}

/**
 * Resolved Daylight Saving Time regime scope exposed via `t.term.daylight`.
 */
export interface DstScope {
	/** Current regime identifier (`'DST'` or `'Standard'`) */
	key: DstKey;
	/** `true` when the zone is currently observing Daylight Saving Time */
	isDst: boolean;
	/** Formatted UTC offset string for this regime (e.g. `'+11:00'`, `'-04:00'`, `'+00:00'`) */
	offset: string;
	/** UTC offset in signed seconds (e.g. `39600` for `+11:00`) */
	offsetSeconds: number;
	/** Short localized timezone abbreviation (e.g. `'AEDT'`, `'AEST'`, `'EDT'`, `'UTC'`) */
	abbreviation: string;
	/** Active IANA timezone identifier (e.g. `'Australia/Sydney'`) */
	timeZone: string;
	/** Standard immutable range-key discovery array */
	keys: readonly DstKey[];
	/** Bounded `TermSpan` for DST-observing zones or `OpenDstSpan` (`null` endpoints) when unbounded */
	span: TermSpan | OpenDstSpan;
}

function getZoneAbbreviation(zdt: Temporal.ZonedDateTime, locale?: string): string {
	try {
		const parts = new Intl.DateTimeFormat(locale || 'en-US', {
			timeZone: zdt.timeZoneId,
			timeZoneName: 'short',
		}).formatToParts(zdt.epochMilliseconds);
		const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
		if (tzPart)
			return tzPart;
	} catch {
		// Fall back to numeric offset string for fixed-offset or unsupported zones
	}
	return zdt.offset;
}

function isSeasonalDst(
	sampleZdt: Temporal.ZonedDateTime,
	start: Temporal.ZonedDateTime | null,
	end: Temporal.ZonedDateTime | null,
): boolean {
	// Permanent offset regimes with no upcoming transition are Standard time (e.g. Europe/Moscow post-Oct 2014)
	if (!end)
		return false;

	// If bounded on both sides, DST has a strictly larger UTC offset than the adjacent regime(s)
	const cur = sampleZdt.offsetNanoseconds;
	const nextOff = end.offsetNanoseconds;
	if (start) {
		const prevOff = start.subtract({ nanoseconds: 1 }).offsetNanoseconds;
		if (cur > prevOff && cur > nextOff)
			return true;
		if (cur <= prevOff && cur <= nextOff)
			return false;
	}

	return isDST(sampleZdt) && cur > nextOff;
}

function buildRegime(
	Host: any,
	sampleZdt: Temporal.ZonedDateTime,
	start: Temporal.ZonedDateTime | null,
	end: Temporal.ZonedDateTime | null,
	locale?: string,
) {
	const activeDst = isSeasonalDst(sampleZdt, start, end);
	const key: DstKey = activeDst ? 'DST' : 'Standard';
	const offsetSeconds = Math.trunc(sampleZdt.offsetNanoseconds / 1_000_000_000);
	const hostOpts = locale ? { locale } : undefined;
	return {
		key,
		isDst: activeDst,
		offset: sampleZdt.offset,
		offsetSeconds,
		abbreviation: getZoneAbbreviation(sampleZdt, locale),
		timeZone: sampleZdt.timeZoneId,
		span: {
			start: start ? new Host(start, hostOpts) : null,
			end: end ? new Host(end, hostOpts) : null,
		},
	};
}

function getTransition(zdt: Temporal.ZonedDateTime, direction: 'previous' | 'next'): Temporal.ZonedDateTime | null {
	try {
		return zdt.getTimeZoneTransition(direction) ?? null;
	} catch {
		return null;
	}
}

/**
 * Resolves contiguous DST / Standard Time regimes surrounding the anchor instant
 * using native `Temporal.ZonedDateTime.prototype.getTimeZoneTransition()`.
 *
 * @param t - Source Tempo instance
 * @param anchor - Optional reference time override
 * @returns Array of up to 3 contiguous regime range definitions (`[prev?, current, next?]`)
 * @internal
 */
function resolve(t: Tempo, anchor?: any): any[] {
	const ref: any = anchor ?? t;
	const zdt: Temporal.ZonedDateTime | undefined = typeof ref?.toDateTime === 'function'
		? ref.toDateTime()
		: (ref?.timeZoneId ? ref : undefined);

	if (!zdt)
		return [];

	const rawLocale = (t as any)?.config?.locale;
	const firstLocale = asArray<string>(rawLocale)[0];
	const locale = isString(firstLocale) ? firstLocale : undefined;

	// Use +1ns so an instant landing exactly on a transition belongs to the new regime starting there
	const startZdt = getTransition(zdt.add({ nanoseconds: 1 }), 'previous');
	const endZdt = getTransition(zdt, 'next');

	const Host = t.constructor as any;
	const ranges: any[] = [];

	if (startZdt) {
		const prevStart = getTransition(startZdt, 'previous');
		const prevSample = startZdt.subtract({ nanoseconds: 1 });
		ranges.push(buildRegime(Host, prevSample, prevStart, startZdt, locale));
	}

	ranges.push(buildRegime(Host, zdt, startZdt, endZdt, locale));

	if (endZdt) {
		const nextEnd = getTransition(endZdt, 'next');
		ranges.push(buildRegime(Host, endZdt, endZdt, nextEnd, locale));
	}

	return ranges;
}

/**
 * ## DstTerm
 * Opt-in Daylight Saving Time & UTC offset regime term (`tempo-kit/terms` / `tempo-kit/terms/daylight`).
 *
 * Models contiguous DST / Standard Time windows via native `zdt.getTimeZoneTransition()`,
 * exposing `key` (`'DST'` | `'Standard'`), `isDst`, `offset`, `offsetSeconds`, `abbreviation`,
 * `timeZone`, `keys`, and lazy `span` (`TermSpan` for DST-observing zones; `OpenTermSpan` for
 * fixed-offset zones such as `UTC` or `Asia/Tokyo`).
 */
export const DstTerm = defineTerm({
	key: 'dst',
	scope: 'daylight',
	description: 'Daylight Saving Time regime',
	keys: DST_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return resolve(this, anchor);
	},

	define(this: Tempo, keyOnly?: boolean | number | string, anchor?: any) {
		const res = resolve(this, anchor);
		if (res.length === 0)
			return undefined;

		const scope = getTermRange(this, res, keyOnly as any, anchor) as any;
		return (scope && typeof scope === 'object')
			? { ...scope, keys: DST_KEYS }
			: scope;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		dst: DstKey;
		daylight: DstScope;
	}
}
