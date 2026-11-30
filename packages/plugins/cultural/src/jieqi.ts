import type { Tempo } from 'tempo-kit';
import { defineTerm, defineSpan, resolveRangeFormat, TermHook, type TermSpan } from 'tempo-kit/plugin/sdk';
import { isUndefined } from 'tempo-kit/library';
import { resolveReferenceTempo } from './span.js';

export interface JieqiVariant {
	readonly name: string;
	readonly romanized?: string;
}

export interface JieqiVariants {
	readonly cn: JieqiVariant;
	readonly jp: JieqiVariant;
	readonly kr: JieqiVariant;
	readonly vn: JieqiVariant;
}

export const JIEQI_KEYS = Object.freeze([
	'Chunfen',
	'Qingming',
	'Guyu',
	'Lixia',
	'Xiaoman',
	'Mangzhong',
	'Xiazhi',
	'Xiaoshu',
	'Dashu',
	'Liqiu',
	'Chushu',
	'Bailu',
	'Qiufen',
	'Hanlu',
	'Shuangjiang',
	'Lidong',
	'Xiaoxue',
	'Daxue',
	'Dongzhi',
	'Xiaohan',
	'Dahan',
	'Lichun',
	'Yushui',
	'Jingzhe',
] as const);

export type JieqiKey = (typeof JIEQI_KEYS)[number];

export interface JieqiScope {
	readonly key: JieqiKey;
	readonly longitude: number;
	readonly english: string;
	readonly variants: JieqiVariants;
	readonly group: 'solar-term';
	readonly keys: readonly JieqiKey[];
	readonly span: TermSpan;
}

interface JieqiEntry {
	readonly key: JieqiKey;
	readonly longitude: number;
	readonly english: string;
	readonly variants: JieqiVariants;
}

const DEG_TO_RAD = Math.PI / 180;
const MS_PER_DAY = 86_400_000;
const J2000_JD = 2_451_545.0;
const UNIX_EPOCH_JD = 2_440_587.5;
const MEAN_SOLAR_RATE_DEG_PER_DAY = 360 / 365.24219;

/** Ordered by apparent ecliptic solar longitude (index * 15°, 0° = Vernal Equinox Chunfen). */
const JIEQI_TABLE: readonly JieqiEntry[] = [
	{ key: 'Chunfen', longitude: 0, english: 'Vernal Equinox', variants: { cn: { name: '春分', romanized: 'Chūnfēn' }, jp: { name: '春分', romanized: 'Shunbun' }, kr: { name: '춘분', romanized: 'Chunbun' }, vn: { name: 'Xuân phân' } } },
	{ key: 'Qingming', longitude: 15, english: 'Clear and Bright', variants: { cn: { name: '清明', romanized: 'Qīngmíng' }, jp: { name: '清明', romanized: 'Seimei' }, kr: { name: '청명', romanized: 'Cheongmyeong' }, vn: { name: 'Thanh minh' } } },
	{ key: 'Guyu', longitude: 30, english: 'Grain Rain', variants: { cn: { name: '谷雨', romanized: 'Gǔyǔ' }, jp: { name: '穀雨', romanized: 'Kokuu' }, kr: { name: '곡우', romanized: 'Gogu' }, vn: { name: 'Cốc vũ' } } },
	{ key: 'Lixia', longitude: 45, english: 'Start of Summer', variants: { cn: { name: '立夏', romanized: 'Lìxià' }, jp: { name: '立夏', romanized: 'Rikka' }, kr: { name: '입하', romanized: 'Ipha' }, vn: { name: 'Lập hạ' } } },
	{ key: 'Xiaoman', longitude: 60, english: 'Grain Buds', variants: { cn: { name: '小满', romanized: 'Xiǎomǎn' }, jp: { name: '小満', romanized: 'Shōman' }, kr: { name: '소만', romanized: 'Soman' }, vn: { name: 'Tiểu mãn' } } },
	{ key: 'Mangzhong', longitude: 75, english: 'Grain in Ear', variants: { cn: { name: '芒种', romanized: 'Mángzhòng' }, jp: { name: '芒種', romanized: 'Bōshu' }, kr: { name: '망종', romanized: 'Mangjong' }, vn: { name: 'Mang chủng' } } },
	{ key: 'Xiazhi', longitude: 90, english: 'Summer Solstice', variants: { cn: { name: '夏至', romanized: 'Xiàzhì' }, jp: { name: '夏至', romanized: 'Geshi' }, kr: { name: '하지', romanized: 'Haji' }, vn: { name: 'Hạ chí' } } },
	{ key: 'Xiaoshu', longitude: 105, english: 'Minor Heat', variants: { cn: { name: '小暑', romanized: 'Xiǎoshǔ' }, jp: { name: '小暑', romanized: 'Shōsho' }, kr: { name: '소서', romanized: 'Soseo' }, vn: { name: 'Tiểu thử' } } },
	{ key: 'Dashu', longitude: 120, english: 'Major Heat', variants: { cn: { name: '大暑', romanized: 'Dàshǔ' }, jp: { name: '大暑', romanized: 'Taisho' }, kr: { name: '대서', romanized: 'Daeseo' }, vn: { name: 'Đại thử' } } },
	{ key: 'Liqiu', longitude: 135, english: 'Start of Autumn', variants: { cn: { name: '立秋', romanized: 'Lìqiū' }, jp: { name: '立秋', romanized: 'Risshū' }, kr: { name: '입추', romanized: 'Ipchu' }, vn: { name: 'Lập thu' } } },
	{ key: 'Chushu', longitude: 150, english: 'End of Heat', variants: { cn: { name: '处暑', romanized: 'Chǔshǔ' }, jp: { name: '処暑', romanized: 'Shosho' }, kr: { name: '처서', romanized: 'Cheoseo' }, vn: { name: 'Xử thử' } } },
	{ key: 'Bailu', longitude: 165, english: 'White Dew', variants: { cn: { name: '白露', romanized: 'Báilù' }, jp: { name: '白露', romanized: 'Hakuro' }, kr: { name: '백로', romanized: 'Baengno' }, vn: { name: 'Bạch lộ' } } },
	{ key: 'Qiufen', longitude: 180, english: 'Autumnal Equinox', variants: { cn: { name: '秋分', romanized: 'Qiūfēn' }, jp: { name: '秋分', romanized: 'Shūbun' }, kr: { name: '추분', romanized: 'Chubun' }, vn: { name: 'Thu phân' } } },
	{ key: 'Hanlu', longitude: 195, english: 'Cold Dew', variants: { cn: { name: '寒露', romanized: 'Hánlù' }, jp: { name: '寒露', romanized: 'Kanro' }, kr: { name: '한로', romanized: 'Hallo' }, vn: { name: 'Hàn lộ' } } },
	{ key: 'Shuangjiang', longitude: 210, english: 'Frost Descent', variants: { cn: { name: '霜降', romanized: 'Shuāngjiàng' }, jp: { name: '霜降', romanized: 'Sōkō' }, kr: { name: '상강', romanized: 'Sanggang' }, vn: { name: 'Sương giáng' } } },
	{ key: 'Lidong', longitude: 225, english: 'Start of Winter', variants: { cn: { name: '立冬', romanized: 'Lìdōng' }, jp: { name: '立冬', romanized: 'Rittō' }, kr: { name: '입동', romanized: 'Ipdong' }, vn: { name: 'Lập đông' } } },
	{ key: 'Xiaoxue', longitude: 240, english: 'Minor Snow', variants: { cn: { name: '小雪', romanized: 'Xiǎoxuě' }, jp: { name: '小雪', romanized: 'Shōsetsu' }, kr: { name: '소설', romanized: 'Soseol' }, vn: { name: 'Tiểu tuyết' } } },
	{ key: 'Daxue', longitude: 255, english: 'Major Snow', variants: { cn: { name: '大雪', romanized: 'Dàxuě' }, jp: { name: '大雪', romanized: 'Taisetsu' }, kr: { name: '대설', romanized: 'Daeseol' }, vn: { name: 'Đại tuyết' } } },
	{ key: 'Dongzhi', longitude: 270, english: 'Winter Solstice', variants: { cn: { name: '冬至', romanized: 'Dōngzhì' }, jp: { name: '冬至', romanized: 'Tōji' }, kr: { name: '동지', romanized: 'Dongji' }, vn: { name: 'Đông chí' } } },
	{ key: 'Xiaohan', longitude: 285, english: 'Minor Cold', variants: { cn: { name: '小寒', romanized: 'Xiǎohán' }, jp: { name: '小寒', romanized: 'Shōkan' }, kr: { name: '소한', romanized: 'Sohan' }, vn: { name: 'Tiểu hàn' } } },
	{ key: 'Dahan', longitude: 300, english: 'Major Cold', variants: { cn: { name: '大寒', romanized: 'Dàhán' }, jp: { name: '大寒', romanized: 'Daikan' }, kr: { name: '대한', romanized: 'Daehan' }, vn: { name: 'Đại hàn' } } },
	{ key: 'Lichun', longitude: 315, english: 'Start of Spring', variants: { cn: { name: '立春', romanized: 'Lìchūn' }, jp: { name: '立春', romanized: 'Risshun' }, kr: { name: '입춘', romanized: 'Ipchun' }, vn: { name: 'Lập xuân' } } },
	{ key: 'Yushui', longitude: 330, english: 'Rain Water', variants: { cn: { name: '雨水', romanized: 'Yǔshuǐ' }, jp: { name: '雨水', romanized: 'Usui' }, kr: { name: '우수', romanized: 'Usu' }, vn: { name: 'Vũ thủy' } } },
	{ key: 'Jingzhe', longitude: 345, english: 'Awakening of Insects', variants: { cn: { name: '惊蛰', romanized: 'Jīngzhé' }, jp: { name: '啓蟄', romanized: 'Keichitsu' }, kr: { name: '경칩', romanized: 'Gyeongchip' }, vn: { name: 'Kinh trập' } } },
];

/** Normalizes an angle in degrees to [0, 360). */
function normalizeDeg(deg: number): number {
	const m = deg % 360;
	return m < 0 ? m + 360 : m;
}

/** Signed angular difference (a - b) wrapped into (-180, 180]. */
function signedAngleDiff(a: number, b: number): number {
	let d = (a - b) % 360;
	if (d > 180) d -= 360;
	if (d <= -180) d += 360;
	return d;
}

/**
 * Self-contained Meeus Ch. 25 apparent ecliptic solar longitude (in degrees, [0, 360)).
 * Accurate to ~0.01° (~10–14 minutes of solar transit time) across modern centuries.
 */
function apparentSolarLongitude(epochMs: number): number {
	const jd = UNIX_EPOCH_JD + epochMs / MS_PER_DAY;
	const T = (jd - J2000_JD) / 36525;

	// Geometric mean longitude & mean anomaly of the Sun (Meeus Ch. 25)
	const L0 = normalizeDeg(280.46646 + T * (36000.76983 + T * 0.0003032));
	const M = normalizeDeg(357.52911 + T * (35999.05029 - T * 0.0001537));
	const mRad = M * DEG_TO_RAD;

	// Sun's equation of the center
	const C = (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(mRad)
		+ (0.019993 - 0.000101 * T) * Math.sin(2 * mRad)
		+ 0.000289 * Math.sin(3 * mRad);

	// True longitude corrected for nutation & aberration
	const trueLong = L0 + C;
	const omega = (125.04 - 1934.136 * T) * DEG_TO_RAD;
	const apparent = trueLong - 0.00569 - 0.00478 * Math.sin(omega);

	return normalizeDeg(apparent);
}

/** Finds the exact epoch millisecond when apparent solar longitude crosses `targetDeg` near `seedMs`. */
function findLongitudeCrossing(targetDeg: number, seedMs: number): number {
	let t = seedMs;
	// Newton-like fixed-rate refinement converges to < 1 second in 4 iterations
	for (let i = 0; i < 6; i++) {
		const diff = signedAngleDiff(targetDeg, apparentSolarLongitude(t));
		if (Math.abs(diff) < 1e-6)
			break;
		t += (diff / MEAN_SOLAR_RATE_DEG_PER_DAY) * MS_PER_DAY;
	}
	return Math.round(t);
}

/**
 * Resolves the active East Asian 24 Solar Term (Jiéqì / Sekki) scope and exact transition span.
 *
 * @param t - The source Tempo instance
 * @param anchor - Optional reference time override
 * @returns Resolved `JieqiScope` with solar longitude, English name, regional variants, and exact span
 * @internal
 */
function getJieqiScope(t: Tempo, anchor?: any): JieqiScope {
	const refTempo = resolveReferenceTempo(t, anchor);
	const refZdt = refTempo.toDateTime();
	const epochMs = refZdt.epochMilliseconds;
	const lon = apparentSolarLongitude(epochMs);

	const index = Math.floor(lon / 15) % 24;
	const entry = JIEQI_TABLE[index]!;
	const startDeg = entry.longitude;
	const endDeg = (startDeg + 15) % 360;
	let _span: TermSpan | undefined;

	return {
		key: entry.key,
		longitude: entry.longitude,
		english: entry.english,
		variants: entry.variants,
		group: 'solar-term',
		keys: JIEQI_KEYS,
		get span(): TermSpan {
			if (!isUndefined(_span))
				return _span;

			const startSeed = epochMs - ((lon - startDeg + 360) % 360) / MEAN_SOLAR_RATE_DEG_PER_DAY * MS_PER_DAY;
			const endSeed = epochMs + ((endDeg - lon + 360) % 360) / MEAN_SOLAR_RATE_DEG_PER_DAY * MS_PER_DAY;

			const startMs = findLongitudeCrossing(startDeg, startSeed);
			const endMs = findLongitudeCrossing(endDeg, endSeed);

			const timeZone = refZdt.timeZoneId;
			const Host = t.constructor as any;
			const hostOpts = { timeZone };
			const startZdt = Temporal.Instant.fromEpochMilliseconds(startMs).toZonedDateTimeISO(timeZone);
			const endZdt = Temporal.Instant.fromEpochMilliseconds(endMs).toZonedDateTimeISO(timeZone);
			const start = new Host(startZdt, hostOpts);
			const end = new Host(endZdt, hostOpts);

			return (_span = defineSpan(t, start, end, refTempo));
		},
	};
}

/**
 * ## JieqiTerm
 * East Asian 24 Solar Terms (`t.term.jieqi`, `t.term.sekki`, `t.term.solarTerm`).
 *
 * Computes exact 15° apparent ecliptic solar longitude windows via a self-contained Meeus solver
 * with localized names across Chinese (`cn`), Japanese (`jp`), Korean (`kr`), and Vietnamese (`vn`).
 */
export const JieqiTerm = /*#__PURE__*/ defineTerm({
	key: 'jieqi',
	scope: 'solarTerm',
	aliases: ['sekki'],
	description: 'East Asian 24 Solar Terms (Jiéqì / Sekki)',
	keys: JIEQI_KEYS,

	resolve(this: Tempo, anchor?: any) {
		return [getJieqiScope(this, anchor)];
	},

	define(this: Tempo, keyOnly?: boolean, anchor?: any) {
		const scopeObj = getJieqiScope(this, anchor);
		return (keyOnly === true || isUndefined(keyOnly))
			? scopeObj.key
			: scopeObj;
	},

	[TermHook.format](this: any, token: string, tempo: Tempo) {
		return resolveRangeFormat(this, token, tempo);
	},
});

export const SekkiTerm = JieqiTerm;

declare module 'tempo-kit' {
	interface TempoTermRegistry {
		jieqi: JieqiKey;
		sekki: JieqiKey;
		solarTerm: JieqiScope;
	}
}
