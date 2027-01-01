import { isDefined, isNotNullish, isString } from '../support/assert.js';
import { getTemporal } from '../support/temporal.js';

interface TokenSpec {
	regex: string;
	field: 'year' | 'year2' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'millisecond';
}

const TOKEN_SPECS: Record<string, TokenSpec> = {
	yyyy: { regex: '(\\d{4})', field: 'year' },
	yy: { regex: '(\\d{2})', field: 'year2' },
	mm: { regex: '(\\d{2})', field: 'month' },
	dd: { regex: '(\\d{2})', field: 'day' },
	hh: { regex: '(\\d{2})', field: 'hour' },
	mi: { regex: '(\\d{2})', field: 'minute' },
	ss: { regex: '(\\d{2})', field: 'second' },
	ms: { regex: '(\\d{3})', field: 'millisecond' },
};

const RE_TOKEN = /\{(yyyy|yy|mm|dd|hh|mi|ss|ms)\}|(yyyy|yy|mm|dd|hh|mi|ss|ms)/g;
const RE_REGEX_ESCAPE = /[.*+?^${}()|[\]\\]/g;

function escapeRegex(value: string): string {
	return value.replace(RE_REGEX_ESCAPE, '\\$&');
}

/**
 * Checks whether `value` strictly matches an ISO-style Tempo format `pattern`
 * (braced `{yyyy}-{mm}-{dd}` or unbraced `yyyy-mm-dd`) AND represents a valid
 * calendar date and clock time (e.g. rejects `'2026-02-31'` and `'25:00:00'`).
 *
 * Supported tokens: `yyyy`, `yy`, `mm`, `dd`, `hh`, `mi`, `ss`, `ms`.
 */
export function isMatch(value: string, pattern: string): boolean {
	if (!isString(value) || !isString(pattern) || pattern.length === 0)
		return false;

	const fields: TokenSpec['field'][] = [];
	let source = '^';
	let lastIndex = 0;

	RE_TOKEN.lastIndex = 0;
	let match: RegExpExecArray | null;
	while (isNotNullish(match = RE_TOKEN.exec(pattern))) {
		source += escapeRegex(pattern.slice(lastIndex, match.index));
		const key = match[1] ?? match[2];
		const spec = TOKEN_SPECS[key];
		source += spec.regex;
		fields.push(spec.field);
		lastIndex = match.index + match[0].length;
	}
	source += escapeRegex(pattern.slice(lastIndex)) + '$';

	if (fields.length === 0)
		return false;

	const result = new RegExp(source).exec(value);
	if (!result)
		return false;

	const parsed: Partial<Record<TokenSpec['field'], number>> = {};
	for (let i = 0; i < fields.length; i++) {
		const field = fields[i];
		const num = Number(result[i + 1]);
		if (isDefined(parsed[field]) && parsed[field] !== num)
			return false;
		parsed[field] = num;
	}

	const { year, year2, month, day, hour, minute, second, millisecond } = parsed;

	if (isDefined(hour) && (hour < 0 || hour > 23)) return false;
	if (isDefined(minute) && (minute < 0 || minute > 59)) return false;
	if (isDefined(second) && (second < 0 || second > 59)) return false;
	if (isDefined(millisecond) && (millisecond < 0 || millisecond > 999)) return false;
	if (isDefined(month) && (month < 1 || month > 12)) return false;
	if (isDefined(year) && isDefined(year2) && year % 100 !== year2) return false;

	if (isDefined(month) && isDefined(day)) {
		// Use leap year 2024 as fallback when no year token is present so '02-29' validates
		const checkYear = year ?? (isDefined(year2) ? 2000 + year2 : 2024);
		try {
			getTemporal().PlainDate.from({ year: checkYear, month, day }, { overflow: 'reject' });
		} catch {
			return false;
		}
	} else if (isDefined(day) && (day < 1 || day > 31)) {
		return false;
	}

	return true;
}
