import type { Tempo } from 'tempo-kit';
import { defineTerm, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';
import { resolveCalendarDate, resolveCalendarMonthSpan } from './calendar.js';

export type ChineseLunarCalendar = 'chinese' | 'dangi';

export interface ChineseLunarOptions {
	/** `Temporal` lunisolar calendar variant (`'chinese'` or Korean `'dangi'`). Defaults to `'chinese'`. */
	calendar?: ChineseLunarCalendar;
}

export const CHINESE_LUNAR_MONTH_KEYS = Object.freeze([
	'Month 1',
	'Month 2',
	'Month 3',
	'Month 4',
	'Month 5',
	'Month 6',
	'Month 7',
	'Month 8',
	'Month 9',
	'Month 10',
	'Month 11',
	'Month 12',
	'Leap Month 1',
	'Leap Month 2',
	'Leap Month 3',
	'Leap Month 4',
	'Leap Month 5',
	'Leap Month 6',
	'Leap Month 7',
	'Leap Month 8',
	'Leap Month 9',
	'Leap Month 10',
	'Leap Month 11',
	'Leap Month 12',
] as const);

export type ChineseLunarMonthKey = (typeof CHINESE_LUNAR_MONTH_KEYS)[number];

export const HEAVENLY_STEMS = Object.freeze([
	{ name: 'Jia', char: '甲' },
	{ name: 'Yi', char: '乙' },
	{ name: 'Bing', char: '丙' },
	{ name: 'Ding', char: '丁' },
	{ name: 'Wu', char: '戊' },
	{ name: 'Ji', char: '己' },
	{ name: 'Geng', char: '庚' },
	{ name: 'Xin', char: '辛' },
	{ name: 'Ren', char: '壬' },
	{ name: 'Gui', char: '癸' },
] as const);

export const EARTHLY_BRANCHES = Object.freeze([
	{ name: 'Zi', char: '子' },
	{ name: 'Chou', char: '丑' },
	{ name: 'Yin', char: '寅' },
	{ name: 'Mao', char: '卯' },
	{ name: 'Chen', char: '辰' },
	{ name: 'Si', char: '巳' },
	{ name: 'Wu', char: '午' },
	{ name: 'Wei', char: '未' },
	{ name: 'Shen', char: '申' },
	{ name: 'You', char: '酉' },
	{ name: 'Xu', char: '戌' },
	{ name: 'Hai', char: '亥' },
] as const);

const ZH_MONTH_NAMES = Object.freeze([
	'正月',
	'二月',
	'三月',
	'四月',
	'五月',
	'六月',
	'七月',
	'八月',
	'九月',
	'十月',
	'十一月',
	'腊月',
] as const);

export interface ChineseLunarScope {
	readonly key: ChineseLunarMonthKey;
	readonly monthCode: string;
	readonly month: number;
	readonly monthNumber: number;
	readonly year: number;
	readonly day: number;
	readonly isLeapMonth: boolean;
	readonly isLeapYear: boolean;
	readonly zh: string;
	readonly stem: string;
	readonly stemChar: string;
	readonly branch: string;
	readonly branchChar: string;
	readonly ganzhi: string;
	readonly ganzhiChar: string;
	readonly calendar: ChineseLunarCalendar;
	readonly group: 'chinese-lunar-month';
	readonly keys: readonly ChineseLunarMonthKey[];
	readonly span: TermSpan;
}

function getChineseLunarScope(
	t: Tempo,
	anchor?: any,
	calendar: ChineseLunarCalendar = 'chinese',
): ChineseLunarScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const cal = resolveCalendarDate(refZdt, calendar);

	const monthCode = cal.monthCode;
	const isLeapMonth = monthCode.endsWith('L');
	const parsedMonth = Number.parseInt(monthCode.slice(1, 3), 10);
	const monthNumber = (parsedMonth >= 1 && parsedMonth <= 12) ? parsedMonth : 1;
	const key = (isLeapMonth ? `Leap Month ${monthNumber}` : `Month ${monthNumber}`) as ChineseLunarMonthKey;
	const baseZh = ZH_MONTH_NAMES[monthNumber - 1] ?? ZH_MONTH_NAMES[0];
	const zh = isLeapMonth ? `闰${baseZh}` : baseZh;

	const stemIdx = (((cal.year - 4) % 10) + 10) % 10;
	const branchIdx = (((cal.year - 4) % 12) + 12) % 12;
	const stemEntry = HEAVENLY_STEMS[stemIdx]!;
	const branchEntry = EARTHLY_BRANCHES[branchIdx]!;
	let _span: TermSpan | undefined;

	return {
		key,
		monthCode,
		month: cal.month,
		monthNumber,
		year: cal.year,
		day: cal.day,
		isLeapMonth,
		isLeapYear: cal.isLeapYear,
		zh,
		stem: stemEntry.name,
		stemChar: stemEntry.char,
		branch: branchEntry.name,
		branchChar: branchEntry.char,
		ganzhi: `${stemEntry.name}-${branchEntry.name}`,
		ganzhiChar: `${stemEntry.char}${branchEntry.char}`,
		calendar,
		group: 'chinese-lunar-month',
		keys: CHINESE_LUNAR_MONTH_KEYS,
		get span(): TermSpan {
			return (_span ??= resolveCalendarMonthSpan(t, cal, refZdt.calendarId, refTempo, calendar));
		},
	};
}

/**
 * Factory creating a configured Chinese (`'chinese'`) or Korean (`'dangi'`) lunisolar month Term.
 *
 * @param options - Optional lunisolar calendar variant (`'chinese'` | `'dangi'`)
 * @returns Configured Term definition ready for `Tempo.use(...)`
 */
export function createChineseLunarTerm(options?: ChineseLunarOptions) {
	const calendar: ChineseLunarCalendar = options?.calendar ?? 'chinese';

	return /*#__PURE__*/ defineTerm({
		key: 'nongli',
		scope: 'chineseLunar',
		aliases: ['chineseMonth'],
		description: `East Asian lunisolar calendar month and sexagenary year (${calendar})`,
		keys: CHINESE_LUNAR_MONTH_KEYS,

		resolve(this: Tempo, anchor?: any) {
			return [getChineseLunarScope(this, anchor, calendar)];
		},

		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getChineseLunarScope(this, anchor, calendar);
			return (keyOnly === true || isUndefined(keyOnly))
				? scopeObj.key
				: scopeObj;
		},

		[TermHook.format](this: any, token: string, tempo: Tempo) {
			return resolveRangeFormat(this, token, tempo);
		},
	});
}

/**
 * ## ChineseLunarTerm
 * Default Chinese lunisolar calendar month term (`t.term.nongli`, `t.term.chineseLunar`)
 * using `Temporal`'s built-in `'chinese'` calendar engine with intercalary leap-month
 * (`M01L`–`M12L`) and 60-year Heavenly Stem / Earthly Branch (`ganzhi`) metadata.
 */
export const ChineseLunarTerm = /*#__PURE__*/ createChineseLunarTerm();

export const NongliTerm = ChineseLunarTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		nongli: ChineseLunarMonthKey;
		chineseMonth: ChineseLunarMonthKey;
		chineseLunar: ChineseLunarScope;
	}
}
