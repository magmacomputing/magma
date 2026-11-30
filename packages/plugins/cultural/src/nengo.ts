import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook } from 'tempo-kit/plugin/sdk';
import { isNull, isUndefined } from 'tempo-kit/library';
import { defineOpenSpan, resolveReferenceTempo, type OpenTermSpan } from './span.js';

export const NENGO_KEYS = Object.freeze([
	'Meiji',
	'Taisho',
	'Showa',
	'Heisei',
	'Reiwa',
] as const);

export type NengoKey = (typeof NENGO_KEYS)[number];

export interface NengoScope {
	readonly key: NengoKey | 'Pre-Meiji';
	readonly kanji: string;
	readonly code: 'M' | 'T' | 'S' | 'H' | 'R' | '';
	readonly eraYear: number;
	readonly formatted: string;
	readonly group: 'japanese-era';
	readonly keys: readonly NengoKey[];
	readonly span: OpenTermSpan;
}

interface EraMeta {
	readonly key: NengoKey;
	readonly kanji: string;
	readonly code: 'M' | 'T' | 'S' | 'H' | 'R';
	readonly startIso: string;
	readonly endIso: string | null;
}

/**
 * Modern Japanese era metadata aligned with ICU / Temporal `'japanese'` calendar boundaries.
 * Note: CLDR/ICU starts `meiji` on `1873-01-01` (Meiji 6, Gregorian adoption in Japan).
 */
const ERA_TABLE: Record<string, EraMeta> = {
	meiji: {
		key: 'Meiji',
		kanji: '明治',
		code: 'M',
		startIso: '1873-01-01T00:00:00',
		endIso: '1912-07-30T00:00:00',
	},
	taisho: {
		key: 'Taisho',
		kanji: '大正',
		code: 'T',
		startIso: '1912-07-30T00:00:00',
		endIso: '1926-12-25T00:00:00',
	},
	showa: {
		key: 'Showa',
		kanji: '昭和',
		code: 'S',
		startIso: '1926-12-25T00:00:00',
		endIso: '1989-01-08T00:00:00',
	},
	heisei: {
		key: 'Heisei',
		kanji: '平成',
		code: 'H',
		startIso: '1989-01-08T00:00:00',
		endIso: '2019-05-01T00:00:00',
	},
	reiwa: {
		key: 'Reiwa',
		kanji: '令和',
		code: 'R',
		startIso: '2019-05-01T00:00:00',
		endIso: null,
	},
};

let _meijiStartIso: string | undefined;

/**
 * Resolves the active Temporal engine's Meiji era start date (`1868-09-08` on
 * `@js-temporal/polyfill` vs. `1873-01-01` on ICU4X / native V8 Temporal).
 */
function getMeijiStartIso(): string {
	if (!isUndefined(_meijiStartIso))
		return _meijiStartIso;

	const probe = Temporal.PlainDate.from('1868-09-08').withCalendar('japanese');
	return (_meijiStartIso = String(probe.era ?? '').toLowerCase() === 'meiji'
		? '1868-09-08T00:00:00'
		: '1873-01-01T00:00:00');
}

/**
 * Resolves the Japanese Imperial Era (Nengō / Wareki) scope for the supplied Tempo instance.
 *
 * @param t - The source Tempo instance
 * @param anchor - Optional reference time override
 * @returns Resolved Nengō scope with kanji, ASCII code, era year, formatted Wareki string, and span
 * @internal
 */
function getNengoScope(t: Tempo, anchor?: any): NengoScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const timeZone = refZdt.timeZoneId;
	const jp = refZdt.withCalendar('japanese');
	const Host = t.constructor as any;

	const eraId = String(jp.era ?? '').toLowerCase();
	const eraYear = jp.eraYear ?? jp.year;
	const meta = ERA_TABLE[eraId];

	if (meta) {
		const yearLabel = eraYear === 1 ? '元年' : `${eraYear}年`;
		const startIso = eraId === 'meiji' ? getMeijiStartIso() : meta.startIso;
		const start = new Host(startIso, { timeZone });
		const end = isNull(meta.endIso) ? null : new Host(meta.endIso, { timeZone });

		return {
			key: meta.key,
			kanji: meta.kanji,
			code: meta.code,
			eraYear,
			formatted: `${meta.kanji}${yearLabel}`,
			group: 'japanese-era',
			keys: NENGO_KEYS,
			span: defineOpenSpan(t, start, end, refTempo),
		};
	}

	// Pre-Meiji (prior to the active Temporal engine's Meiji era start)
	const end = new Host(getMeijiStartIso(), { timeZone });
	return {
		key: 'Pre-Meiji',
		kanji: '明治以前',
		code: '',
		eraYear,
		formatted: `${jp.year}年`,
		group: 'japanese-era',
		keys: NENGO_KEYS,
		span: defineOpenSpan(t, null, end, refTempo),
	};
}

/**
 * ## NengoTerm
 * Japanese Imperial Era (Nengō / Wareki) term (`t.term.nengo`, `t.term.era`, `t.term.wareki`).
 *
 * Uses `Temporal`'s built-in `'japanese'` calendar engine. Historical eras return a closed
 * `TermSpan`, while the active *Reiwa* era returns an open-ended `OpenTermSpan` (`end: null`).
 */
export const NengoTerm = /*#__PURE__*/ defineTerm({
	key: 'nengo',
	scope: 'era',
	aliases: ['wareki'],
	description: 'Japanese Imperial Era (Nengō / Wareki)',
	keys: NENGO_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getNengoScope(this, anchor) as any];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getNengoScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: (scopeObj as any);
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const WarekiTerm = NengoTerm;

export type { OpenTermSpan };

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		nengo: NengoKey | 'Pre-Meiji';
		wareki: NengoKey | 'Pre-Meiji';
		era: NengoScope;
	}
}
