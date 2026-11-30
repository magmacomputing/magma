import { Tempo } from 'tempo-kit';
import {
	PersianTerm,
	JalaliTerm,
	ShamsiTerm,
	PERSIAN_MONTH_KEYS,
} from '../src/persian.js';
import {
	IndianTerm,
	SakaTerm,
	INDIAN_MONTH_KEYS,
} from '../src/indian.js';
import {
	EthiopianTerm,
	EthiopicTerm,
	ETHIOPIAN_MONTH_KEYS,
} from '../src/ethiopian.js';
import {
	CopticTerm,
	COPTIC_MONTH_KEYS,
} from '../src/coptic.js';
import {
	BuddhistTerm,
	ThaiTerm,
	BUDDHIST_MONTH_KEYS,
} from '../src/buddhist.js';
import {
	ChineseLunarTerm,
	NongliTerm,
	createChineseLunarTerm,
	CHINESE_LUNAR_MONTH_KEYS,
} from '../src/chinese-lunar.js';
import {
	EasternTerm,
	createEasternTerm,
} from '../src/eastern.js';

describe('@tempo-kit/plugin-cultural — Global Calendars & Lunisolar Eastern Mode', () => {
	beforeEach(() => {
		Tempo.init();
		Tempo.use([
			PersianTerm,
			IndianTerm,
			EthiopianTerm,
			CopticTerm,
			BuddhistTerm,
			ChineseLunarTerm,
		]);
	});

	describe('PersianTerm (Solar Hijri / Jalali)', () => {
		it('resolves Nowruz / Farvardin with Persian script, season, and exact span', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(t.term.persian).toBe('Farvardin');
			expect(t.term.jalali).toBe('Farvardin');
			expect(t.term.shamsi).toBe('Farvardin');

			const scope = t.term.persianMonth;
			expect(scope.year).toBe(1405);
			expect(scope.month).toBe(1);
			expect(scope.day).toBe(16);
			expect(scope.persian).toBe('فروردین');
			expect(scope.season).toBe('Spring');
			expect(scope.keys).toBe(PERSIAN_MONTH_KEYS);
			expect(scope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-21');
			expect(scope.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-04-21');
		});

		it('supports formatting tokens and alias exports', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(JalaliTerm).toBe(PersianTerm);
			expect(ShamsiTerm).toBe(PersianTerm);
			expect(t.format('{#persian} ({#persian.persian}) {#persian.year}')).toBe('Farvardin (فروردین) 1405');
		});
	});

	describe('IndianTerm (Saka National Calendar)', () => {
		it('resolves Chaitra with Devanagari script, Saka year, and exact span', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(t.term.indian).toBe('Chaitra');
			expect(t.term.saka).toBe('Chaitra');

			const scope = t.term.indianMonth;
			expect(scope.year).toBe(1948);
			expect(scope.month).toBe(1);
			expect(scope.day).toBe(15);
			expect(scope.devanagari).toBe('चैत्र');
			expect(scope.keys).toBe(INDIAN_MONTH_KEYS);
			expect(scope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-22');
			expect(scope.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-04-21');
		});

		it('supports formatting tokens and alias export', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(SakaTerm).toBe(IndianTerm);
			expect(t.format('{#indian} ({#indian.devanagari}) {#indian.year}')).toBe('Chaitra (चैत्र) 1948');
		});
	});

	describe('EthiopianTerm & CopticTerm (13-Month Calendars)', () => {
		it('resolves standard Ethiopian and Coptic months', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(EthiopicTerm).toBe(EthiopianTerm);

			const eth = t.term.ethiopianMonth;
			expect(eth.key).toBe('Megabit');
			expect(eth.year).toBe(2018);
			expect(eth.month).toBe(7);
			expect(eth.day).toBe(27);
			expect(eth.amharic).toBe('መጋቢት');
			expect(eth.isEpagomenal).toBe(false);
			expect(eth.keys).toBe(ETHIOPIAN_MONTH_KEYS);

			const cop = t.term.copticMonth;
			expect(cop.key).toBe('Baramhat');
			expect(cop.year).toBe(1742);
			expect(cop.month).toBe(7);
			expect(cop.day).toBe(27);
			expect(cop.coptic).toBe('Ⲡⲁⲣⲉⲙϩⲁⲧ');
			expect(cop.isEpagomenal).toBe(false);
			expect(cop.keys).toBe(COPTIC_MONTH_KEYS);
		});

		it('resolves the 13th epagomenal month (Pagume / Pi Kogi Enavot)', () => {
			const t = new Tempo('2026-09-08T12:00:00Z');

			const eth = t.term.ethiopianMonth;
			expect(eth.key).toBe('Pagume');
			expect(eth.month).toBe(13);
			expect(eth.day).toBe(3);
			expect(eth.amharic).toBe('ጳጉሜን');
			expect(eth.isEpagomenal).toBe(true);
			expect(eth.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-09-06');
			expect(eth.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-09-11');

			const cop = t.term.copticMonth;
			expect(cop.key).toBe('Pi Kogi Enavot');
			expect(cop.month).toBe(13);
			expect(cop.day).toBe(3);
			expect(cop.coptic).toBe('Ⲡⲓⲕⲟⲩϫⲓ ⲛ̀ⲁ̀ⲃⲟⲧ');
			expect(cop.isEpagomenal).toBe(true);
			expect(cop.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-09-06');
			expect(cop.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-09-11');
		});
	});

	describe('BuddhistTerm (Thai Solar / B.E.)', () => {
		it('resolves Buddhist Era year (+543) with Thai month names and abbreviations', () => {
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(ThaiTerm).toBe(BuddhistTerm);
			expect(t.term.buddhist).toBe('April');
			expect(t.term.thai).toBe('April');

			const scope = t.term.buddhistMonth;
			expect(scope.year).toBe(2569);
			expect(scope.month).toBe(4);
			expect(scope.day).toBe(5);
			expect(scope.thai).toBe('เมษายน');
			expect(scope.thaiShort).toBe('เม.ย.');
			expect(scope.keys).toBe(BUDDHIST_MONTH_KEYS);
			expect(t.format('{#buddhist.thaiShort} {#buddhist.year}')).toBe('เม.ย. 2569');
		});
	});

	describe('ChineseLunarTerm (Nongli & Korean Dangi)', () => {
		it('resolves Chinese New Year 2026 and Sexagenary stem/branch (Bing-Wu)', () => {
			const cny = new Tempo('2026-02-17T12:00:00Z');
			expect(NongliTerm).toBe(ChineseLunarTerm);
			expect(cny.term.nongli).toBe('Month 1');

			const scope = cny.term.chineseLunar;
			expect(scope.year).toBe(2026);
			expect(scope.monthCode).toBe('M01');
			expect(scope.monthNumber).toBe(1);
			expect(scope.day).toBe(1);
			expect(scope.isLeapMonth).toBe(false);
			expect(scope.zh).toBe('正月');
			expect(scope.stem).toBe('Bing');
			expect(scope.stemChar).toBe('丙');
			expect(scope.branch).toBe('Wu');
			expect(scope.branchChar).toBe('午');
			expect(scope.ganzhi).toBe('Bing-Wu');
			expect(scope.ganzhiChar).toBe('丙午');
			expect(scope.calendar).toBe('chinese');
			expect(scope.keys).toBe(CHINESE_LUNAR_MONTH_KEYS);
			expect(scope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-02-17');
		});

		it('resolves intercalary leap month M06L in 2025 (Yi-Si)', () => {
			const leap = new Tempo('2025-07-30T12:00:00Z');
			const scope = leap.term.chineseLunar;

			expect(scope.key).toBe('Leap Month 6');
			expect(scope.monthCode).toBe('M06L');
			expect(scope.monthNumber).toBe(6);
			expect(scope.isLeapMonth).toBe(true);
			expect(scope.isLeapYear).toBe(true);
			expect(scope.zh).toBe('闰六月');
			expect(scope.ganzhi).toBe('Yi-Si');
			expect(scope.ganzhiChar).toBe('乙巳');
		});

		it('supports Korean Dangi calendar via createChineseLunarTerm', () => {
			Tempo.init();
			Tempo.use(createChineseLunarTerm({ calendar: 'dangi' }));
			const cny = new Tempo('2026-02-17T12:00:00Z');
			expect(cny.term.chineseLunar.calendar).toBe('dangi');
			expect(cny.term.chineseLunar.monthCode).toBe('M01');
		});
	});

	describe('createEasternTerm({ boundary: "lunisolar" })', () => {
		it('transitions on exact Chinese New Year rather than Jan 1', () => {
			// Default Gregorian boundary: both are 2026 → Horse
			Tempo.init();
			Tempo.use(EasternTerm);
			const beforeCnyGreg = new Tempo('2026-02-16T12:00:00Z');
			const onCnyGreg = new Tempo('2026-02-17T12:00:00Z');
			expect(beforeCnyGreg.term.shengxiao.boundary).toBe('gregorian');
			expect(beforeCnyGreg.term.sign).toBe('Horse');
			expect(onCnyGreg.term.sign).toBe('Horse');

			// Lunisolar boundary: Feb 16 is still 2025 Snake; Feb 17 begins 2026 Horse
			Tempo.init();
			Tempo.use(createEasternTerm({ boundary: 'lunisolar' }));
			const beforeCny = new Tempo('2026-02-16T12:00:00Z');
			const onCny = new Tempo('2026-02-17T12:00:00Z');

			const snakeScope = beforeCny.term.shengxiao;
			expect(snakeScope.boundary).toBe('lunisolar');
			expect(snakeScope.animal).toBe('Snake');
			expect(snakeScope.element).toBe('Wood');
			expect(snakeScope.yinYang).toBe('Yin');
			expect(snakeScope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2025-01-29');
			expect(snakeScope.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-02-17');

			const horseScope = onCny.term.shengxiao;
			expect(horseScope.boundary).toBe('lunisolar');
			expect(horseScope.animal).toBe('Horse');
			expect(horseScope.element).toBe('Fire');
			expect(horseScope.yinYang).toBe('Yang');
			expect(horseScope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-02-17');
			// 2027 new moon falls at 23:56 CST on Feb 6: ICU4X (native Temporal) yields 2027-02-06, ICU4C yields 2027-02-07
			expect(['2027-02-06', '2027-02-07']).toContain(horseScope.span.end.format('{yyyy}-{mm}-{dd}'));
		});
	});
});
