import type { ValueOf } from 'tempo-kit/plugin/sdk';
import { formatLdml, parseLdml, type LdmlSegment } from './ldml.compiler.js';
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

function formatLdmlLiteralRun(text: string, hadQuoted: boolean): string {
	if (text.length === 0)
		return '';
	if (text === "'")
		return "''";
	if (!hadQuoted && !RE_ASCII_ALPHA.test(text) && !text.includes("'"))
		return text;
	return `'${text.replace(RE_SINGLE_QUOTE, "''")}'`;
}

/**
 * Translates an unbraced simple Tempo mask into an LDML format string.
 * Adjacent literal runs (quoted and unquoted) are combined before LDML quoting,
 * and unmatched ASCII-letter literals are quoted so LDML does not interpret them as tokens.
 */
export function translateTempoToLdml(mask: string, isoYearLiteral?: string): string {
	let out = '';
	let lastIndex = 0;
	let pendingLiteral = '';
	let hadQuoted = false;

	const flushLiteral = () => {
		if (pendingLiteral.length > 0) {
			out += formatLdmlLiteralRun(pendingLiteral, hadQuoted);
			pendingLiteral = '';
			hadQuoted = false;
		}
	};

	const pushUnquoted = (slice: string) => {
		if (slice.length === 0) return;
		if (RE_ASCII_ALPHA.test(slice) || slice.includes("'")) {
			pendingLiteral += slice;
		} else {
			flushLiteral();
			out += slice;
		}
	};

	for (const match of mask.matchAll(RE_TEMPO_TRANSLATE)) {
		const index = match.index!;
		if (index > lastIndex)
			pushUnquoted(mask.slice(lastIndex, index));

		const raw = match[0];
		const token = match[2] as TempoToken | undefined;
		if (token) {
			flushLiteral();
			out += token === 'yyyy' && isoYearLiteral !== undefined ? `'${isoYearLiteral}'` : TEMPO_TO_LDML_MAP[token];
		} else {
			pendingLiteral += raw === "''" ? "'" : raw.slice(1, -1).replace(RE_ESCAPED_QUOTE, "'");
			hadQuoted = true;
		}
		lastIndex = index + raw.length;
	}
	if (lastIndex < mask.length)
		pushUnquoted(mask.slice(lastIndex));
	flushLiteral();
	return out;
}

function buildTempoLdmlSegments(mask: string): LdmlSegment[] {
	const segments: LdmlSegment[] = [];
	let lastIndex = 0;
	let pendingLiteral = '';

	const flushLiteral = () => {
		if (pendingLiteral.length > 0) {
			segments.push({ literal: pendingLiteral });
			pendingLiteral = '';
		}
	};

	for (const match of mask.matchAll(RE_TEMPO_TRANSLATE)) {
		const index = match.index!;
		if (index > lastIndex)
			pendingLiteral += mask.slice(lastIndex, index);

		const raw = match[0];
		const token = match[2] as TempoToken | undefined;
		if (token) {
			flushLiteral();
			segments.push({ token: TEMPO_TO_LDML_MAP[token] });
		} else {
			pendingLiteral += raw === "''" ? "'" : raw.slice(1, -1).replace(RE_ESCAPED_QUOTE, "'");
		}
		lastIndex = index + raw.length;
	}
	if (lastIndex < mask.length)
		pendingLiteral += mask.slice(lastIndex);
	flushLiteral();
	return segments;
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
	return parseLdml(input, mask, { ...options, isoEra: true, _ldmlSegments: buildTempoLdmlSegments(mask) });
}
