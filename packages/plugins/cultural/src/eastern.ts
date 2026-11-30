import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { getChineseZodiac as getChineseZodiacFn } from 'tempo-fns';
import type { Tempo } from 'tempo-kit';
import { resolveReferenceTempo } from './span.js';

export type EasternBoundary = 'gregorian' | 'lunisolar';

export interface EasternOptions {
	/**
	 * Year boundary system used to determine the active zodiac sign and `.span`.
	 * - `'gregorian'` (default): Jan 1 – Dec 31 Gregorian calendar year (`t.yy`).
	 * - `'lunisolar'`: Exact Chinese New Year (`M01` day 1) boundaries via `Temporal`'s `'chinese'` calendar.
	 */
	boundary?: EasternBoundary;
}

export interface RegionalVariant {
	animal: string;
	emoji: string;
	character?: string;
	romanized?: string;
}

export interface LunarZodiacVariants {
	cn: RegionalVariant;
	jp: RegionalVariant;
	kr: RegionalVariant;
	vn: RegionalVariant;
}

export const EASTERN_ANIMAL_KEYS = Object.freeze([
	'Rat',
	'Ox',
	'Water Buffalo',
	'Tiger',
	'Rabbit',
	'Cat',
	'Dragon',
	'Snake',
	'Horse',
	'Goat',
	'Sheep',
	'Monkey',
	'Rooster',
	'Dog',
	'Pig',
	'Wild Boar',
] as const);

export type EasternAnimalKey = (typeof EASTERN_ANIMAL_KEYS)[number];

export interface EasternZodiacScope {
	key: string;
	animal: string;
	emoji: string;
	element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
	yinYang: 'Yin' | 'Yang';
	boundary: EasternBoundary;
	variants: LunarZodiacVariants;
	group: 'lunar-zodiac';
	keys: readonly EasternAnimalKey[];
	span: TermSpan;
}

/** Regional variant data mapping for East Asian Lunar Zodiac systems */
const VARIANT_MAP: Record<string, LunarZodiacVariants> = {
	Rat: {
		cn: { animal: 'Rat', emoji: '🐀', character: '鼠', romanized: 'Shǔ' },
		jp: { animal: 'Rat', emoji: '🐀', character: '子', romanized: 'Ne' },
		kr: { animal: 'Rat', emoji: '🐀', character: '쥐', romanized: 'Jwi' },
		vn: { animal: 'Rat', emoji: '🐀', character: 'Tý / Chuột' },
	},
	Ox: {
		cn: { animal: 'Ox', emoji: '🐂', character: '牛', romanized: 'Niú' },
		jp: { animal: 'Ox', emoji: '🐂', character: '丑', romanized: 'Ushi' },
		kr: { animal: 'Ox', emoji: '🐂', character: '소', romanized: 'So' },
		vn: { animal: 'Water Buffalo', emoji: '🐃', character: 'Sửu / Trâu' },
	},
	Tiger: {
		cn: { animal: 'Tiger', emoji: '🐅', character: '虎', romanized: 'Hǔ' },
		jp: { animal: 'Tiger', emoji: '🐅', character: '寅', romanized: 'Tora' },
		kr: { animal: 'Tiger', emoji: '🐅', character: '호랑이', romanized: 'Horangi' },
		vn: { animal: 'Tiger', emoji: '🐅', character: 'Dần / Hổ' },
	},
	Rabbit: {
		cn: { animal: 'Rabbit', emoji: '🐇', character: '兔', romanized: 'Tù' },
		jp: { animal: 'Rabbit', emoji: '🐇', character: '卯', romanized: 'Usagi' },
		kr: { animal: 'Rabbit', emoji: '🐇', character: '토끼', romanized: 'Tokki' },
		vn: { animal: 'Cat', emoji: '🐈', character: 'Mão / Mèo' },
	},
	Dragon: {
		cn: { animal: 'Dragon', emoji: '🐉', character: '龙', romanized: 'Lóng' },
		jp: { animal: 'Dragon', emoji: '🐉', character: '辰', romanized: 'Tatsu' },
		kr: { animal: 'Dragon', emoji: '🐉', character: '용', romanized: 'Yong' },
		vn: { animal: 'Dragon', emoji: '🐉', character: 'Thìn / Rồng' },
	},
	Snake: {
		cn: { animal: 'Snake', emoji: '🐍', character: '蛇', romanized: 'Shé' },
		jp: { animal: 'Snake', emoji: '🐍', character: '巳', romanized: 'Mi' },
		kr: { animal: 'Snake', emoji: '🐍', character: '뱀', romanized: 'Baem' },
		vn: { animal: 'Snake', emoji: '🐍', character: 'Tỵ / Rắn' },
	},
	Horse: {
		cn: { animal: 'Horse', emoji: '🐎', character: '马', romanized: 'Mǎ' },
		jp: { animal: 'Horse', emoji: '🐎', character: '午', romanized: 'Uma' },
		kr: { animal: 'Horse', emoji: '🐎', character: '말', romanized: 'Mal' },
		vn: { animal: 'Horse', emoji: '🐎', character: 'Ngọ / Ngựa' },
	},
	Goat: {
		cn: { animal: 'Goat', emoji: '🐐', character: '羊', romanized: 'Yáng' },
		jp: { animal: 'Sheep', emoji: '🐑', character: '未', romanized: 'Hitsuji' },
		kr: { animal: 'Sheep', emoji: '🐑', character: '양', romanized: 'Yang' },
		vn: { animal: 'Goat', emoji: '🐐', character: 'Mùi / Dê' },
	},
	Monkey: {
		cn: { animal: 'Monkey', emoji: '🐒', character: '猴', romanized: 'Hóu' },
		jp: { animal: 'Monkey', emoji: '🐒', character: '申', romanized: 'Saru' },
		kr: { animal: 'Monkey', emoji: '🐒', character: '원숭이', romanized: 'Wonsungi' },
		vn: { animal: 'Monkey', emoji: '🐒', character: 'Thân / Khỉ' },
	},
	Rooster: {
		cn: { animal: 'Rooster', emoji: '🐓', character: '鸡', romanized: 'Jī' },
		jp: { animal: 'Rooster', emoji: '🐓', character: '酉', romanized: 'Tori' },
		kr: { animal: 'Rooster', emoji: '🐓', character: '닭', romanized: 'Dak' },
		vn: { animal: 'Rooster', emoji: '🐓', character: 'Dậu / Gà' },
	},
	Dog: {
		cn: { animal: 'Dog', emoji: '🐕', character: '狗', romanized: 'Gǒu' },
		jp: { animal: 'Dog', emoji: '🐕', character: '戌', romanized: 'Inu' },
		kr: { animal: 'Dog', emoji: '🐕', character: '개', romanized: 'Gae' },
		vn: { animal: 'Dog', emoji: '🐕', character: 'Tuất / Chó' },
	},
	Pig: {
		cn: { animal: 'Pig', emoji: '🐖', character: '猪', romanized: 'Zhū' },
		jp: { animal: 'Wild Boar', emoji: '🐗', character: '亥', romanized: 'Inoshishi' },
		kr: { animal: 'Pig', emoji: '🐖', character: '돼지', romanized: 'Dwaeji' },
		vn: { animal: 'Pig', emoji: '🐖', character: 'Hợi / Heo' },
	},
};

/** Base default emojis for canonical animal names */
const BASE_EMOJI_MAP: Record<string, string> = {
	Rat: '🐀', Ox: '🐂', Tiger: '🐅', Rabbit: '🐇', Dragon: '🐉',
	Snake: '🐍', Horse: '🐎', Goat: '🐐', Monkey: '🐒', Rooster: '🐓',
	Dog: '🐕', Pig: '🐖',
};

/**
 * Resolves complete Lunar Zodiac scope including animal, element, Yin/Yang state, and regional variants.
 *
 * @param t - The source Tempo instance
 * @param anchor - Optional reference time or year override
 * @returns Complete Eastern Zodiac scope with localized emoji, animal names, and temporal boundaries
 * @internal
 */
function getEasternScope(
	t: Tempo,
	anchor?: any,
	boundary: EasternBoundary = 'gregorian',
): EasternZodiacScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const chZdt = (boundary === 'lunisolar') ? refZdt.withCalendar('chinese') : undefined;
	const year = chZdt ? chZdt.year : refTempo.yy;
	const res = getChineseZodiacFn(year);

	const animal = res.animal;
	const baseEmoji = BASE_EMOJI_MAP[animal] ?? '🐉';

	const variants = VARIANT_MAP[animal] ?? {
		cn: { animal, emoji: baseEmoji },
		jp: { animal, emoji: baseEmoji },
		kr: { animal, emoji: baseEmoji },
		vn: { animal, emoji: baseEmoji },
	};

	// Determine key string based on optional locale config
	const locale = (refTempo as any)?.config?.locale ?? (refTempo as any)?.locale ?? (t as any).config?.locale ?? (t as any).locale;
	let key = animal;
	let emoji = baseEmoji;

	if (locale) {
		const loc = String(locale).toLowerCase();
		if (loc.startsWith('ja') || loc === 'jp') { key = variants.jp.animal; emoji = variants.jp.emoji; }
		else if (loc.startsWith('vi') || loc === 'vn') { key = variants.vn.animal; emoji = variants.vn.emoji; }
		else if (loc.startsWith('ko') || loc === 'kr') { key = variants.kr.animal; emoji = variants.kr.emoji; }
		else if (loc.startsWith('zh') || loc === 'cn') { key = variants.cn.animal; emoji = variants.cn.emoji; }
	}

	let _span: TermSpan | undefined;

	return {
		key,
		animal,
		emoji,
		element: res.element as EasternZodiacScope['element'],
		yinYang: res.yinYang as EasternZodiacScope['yinYang'],
		boundary,
		variants,
		group: 'lunar-zodiac',
		keys: EASTERN_ANIMAL_KEYS,
		get span(): TermSpan {
			return (_span ??= (() => {
				const Host = t.constructor as any;
				if (chZdt) {
					const cnyStart = chZdt.with({ monthCode: 'M01', day: 1 }).startOfDay();
					const startZdt = cnyStart.withCalendar(refZdt.calendarId);
					const endZdt = cnyStart.add({ years: 1 }).startOfDay().withCalendar(refZdt.calendarId);
					const hostOpts = { timeZone: chZdt.timeZoneId };
					return defineSpan(t, new Host(startZdt, hostOpts), new Host(endZdt, hostOpts), refTempo);
				}
				const timeZone = refZdt.timeZoneId ?? t.tz ?? 'UTC';
				const start = new Host(`${year}-01-01T00:00:00`, { timeZone });
				const end = new Host(`${year + 1}-01-01T00:00:00`, { timeZone });
				return defineSpan(t, start, end, refTempo);
			})());
		},
	};
}

/**
 * Factory creating a configured Eastern Lunar Zodiac Term with either `'gregorian'`
 * (Jan 1 – Dec 31, default) or `'lunisolar'` (exact Chinese New Year) year boundaries.
 *
 * @param options - Optional boundary mode (`'gregorian'` | `'lunisolar'`)
 * @returns Configured Term definition ready for `Tempo.use(...)`
 */
export function createEasternTerm(options?: EasternOptions) {
	const boundary: EasternBoundary = options?.boundary ?? 'gregorian';

	return /*#__PURE__*/ defineTerm({
		key: 'sign',
		scope: 'shengxiao',
		aliases: ['lunarSign', 'eastern'],
		description: `Eastern Lunar Zodiac cycle and regional variants (${boundary} boundaries)`,
		keys: EASTERN_ANIMAL_KEYS,
		resolve(this: Tempo, anchor?: any) {
			return [getEasternScope(this, anchor, boundary)];
		},
		define(this: Tempo, keyOnly?: boolean, anchor?: any) {
			const scopeObj = getEasternScope(this, anchor, boundary);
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
 * ## EasternTerm
 * Primary Eastern Lunar Zodiac term definition (`t.term.sign`, `t.term.shengxiao`).
 */
export const EasternTerm = /*#__PURE__*/ createEasternTerm();

export const LunarSignTerm = EasternTerm;
export const EasternZodiacTerm = EasternTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		sign: string;
		lunarSign: string;
		eastern: string;
		shengxiao: EasternZodiacScope;
	}
}
