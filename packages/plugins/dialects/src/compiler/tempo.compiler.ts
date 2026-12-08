import type { ValueOf } from 'tempo-kit/plugin/sdk';
import { formatLdml, parseLdml } from './ldml.compiler.js';
import type { DialectOptions } from './shared.compiler.js';

/**
 * Unbraced simple Tempo mask tokens ordered longest-first for greedy matching.
 * Intended for simple masks (e.g. `'yyyy-mm-dd'`, `'dd/mm/yyyy hh:mi:ss'`)
 * where the developer wishes to avoid full `{token:modifier}` braced syntax.
 */
export const TEMPO_TOKENS = [
	'yyyy', 'wkd', 'www', 'mon', 'mmm', 'doy', 'woy', 'dow', 'era', 'h12', 'mer',
	'yy', 'mm', 'dd', 'hh', 'mi', 'ss', 'ms', 'tz',
] as const;

export type TempoToken = ValueOf<typeof TEMPO_TOKENS>;

/**
 * Maps unbraced simple Tempo mask tokens to Unicode LDML targets.
 */
export const TEMPO_TO_LDML_MAP: Readonly<Record<TempoToken, string>> = {
	yyyy: 'yyyy',
	yy: 'yy',
	mon: 'MMMM',
	mmm: 'MMM',
	mm: 'MM',
	dd: 'dd',
	doy: 'DDD',
	woy: 'ww',
	wkd: 'EEEE',
	www: 'EEE',
	dow: 'e',
	hh: 'HH',
	h12: 'hh',
	mi: 'mm',
	ss: 'ss',
	ms: 'SSS',
	mer: 'aaa',
	tz: 'zzzz',
	era: 'G',
};

/** @internal */
export const RE_TEMPO_TRANSLATE = new RegExp(`'(''|[^'])*'|(${TEMPO_TOKENS.join('|')})`, 'g');

/**
 * Translates an unbraced simple Tempo mask into an LDML format string.
 * Single-quoted literals (`'...'`) are preserved verbatim.
 */
export function translateTempoToLdml(mask: string, isoYearLiteral?: string): string {
	return mask.replace(RE_TEMPO_TRANSLATE, (match, _quoted, token: TempoToken | undefined) =>
		token
			? (token === 'yyyy' && isoYearLiteral !== undefined ? `'${isoYearLiteral}'` : TEMPO_TO_LDML_MAP[token])
			: match,
	);
}

/**
 * Formats a `Temporal.ZonedDateTime` using an unbraced simple Tempo mask.
 */
export function formatTempo(zdt: Temporal.ZonedDateTime, mask: string): string {
	const isoYearLiteral = zdt.year <= 0
		? (zdt.year < 0 ? `-${String(Math.abs(zdt.year)).padStart(4, '0')}` : '0000')
		: undefined;
	return formatLdml(zdt, translateTempoToLdml(mask, isoYearLiteral));
}

/**
 * Parses an input string using an unbraced simple Tempo mask.
 */
export function parseTempo(
	input: string,
	mask: string,
	options: DialectOptions = {},
): Temporal.ZonedDateTime | undefined {
	return parseLdml(input, translateTempoToLdml(mask), options);
}
