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
const RE_ESCAPED_QUOTE = /''/g;
const RE_SINGLE_QUOTE = /'/g;
const RE_ASCII_ALPHA = /[A-Za-z]/;

function escapeUnmatchedLdmlLiteral(text: string): string {
	if (!RE_ASCII_ALPHA.test(text))
		return text;
	return `'${text.replace(RE_SINGLE_QUOTE, "''")}'`;
}

/**
 * Translates an unbraced simple Tempo mask into an LDML format string.
 * Single-quoted literals (`'...'`) are preserved verbatim, and unmatched
 * ASCII-letter literals are quoted so LDML does not interpret them as tokens.
 */
export function translateTempoToLdml(mask: string, isoYearLiteral?: string): string {
	let out = '';
	let lastIndex = 0;
	for (const match of mask.matchAll(RE_TEMPO_TRANSLATE)) {
		const index = match.index!;
		if (index > lastIndex)
			out += escapeUnmatchedLdmlLiteral(mask.slice(lastIndex, index));

		const raw = match[0];
		const token = match[2] as TempoToken | undefined;
		out += token
			? (token === 'yyyy' && isoYearLiteral !== undefined ? `'${isoYearLiteral}'` : TEMPO_TO_LDML_MAP[token])
			: raw;
		lastIndex = index + raw.length;
	}
	if (lastIndex < mask.length)
		out += escapeUnmatchedLdmlLiteral(mask.slice(lastIndex));
	return out;
}

/**
 * Formats a `Temporal.ZonedDateTime` using an unbraced simple Tempo mask.
 * Evaluates each token individually to preserve boundaries (e.g. `msms`, `mmmmon`)
 * and ISO calendar-year semantics (`0000`, `-0001`).
 */
export function formatTempo(zdt: Temporal.ZonedDateTime, mask: string): string {
	let out = '';
	let lastIndex = 0;
	for (const match of mask.matchAll(RE_TEMPO_TRANSLATE)) {
		const index = match.index!;
		if (index > lastIndex)
			out += mask.slice(lastIndex, index);

		const raw = match[0];
		const token = match[2] as TempoToken | undefined;
		if (token) {
			if (token === 'yyyy' && zdt.year <= 0) {
				out += zdt.year < 0 ? `-${String(Math.abs(zdt.year)).padStart(4, '0')}` : '0000';
			} else {
				out += formatLdml(zdt, TEMPO_TO_LDML_MAP[token]);
			}
		} else {
			out += raw === "''" ? "'" : raw.slice(1, -1).replace(RE_ESCAPED_QUOTE, "'");
		}
		lastIndex = index + raw.length;
	}
	if (lastIndex < mask.length)
		out += mask.slice(lastIndex);
	return out;
}

/**
 * Parses an input string using an unbraced simple Tempo mask.
 */
export function parseTempo(
	input: string,
	mask: string,
	options: DialectOptions = {},
): Temporal.ZonedDateTime | undefined {
	return parseLdml(input, translateTempoToLdml(mask), { ...options, isoEra: true });
}
