import { Tempo } from 'tempo-kit';
import {
	CulturalPlugin,
	CulturalTerms,
	JieqiTerm,
	SekkiTerm,
	JIEQI_KEYS,
	LiturgicalTerm,
	EcclesiasticalTerm,
	LITURGICAL_KEYS,
	QuarterDaysTerm,
	CrossQuarterTerm,
	createQuarterDaysTerm,
	ENGLISH_QUARTER_DAY_KEYS,
	SCOTTISH_QUARTER_DAY_KEYS,
	CELTIC_QUARTER_DAY_KEYS,
	GenerationTerm,
	createGenerationTerm,
	GENERATION_KEYS,
} from '../src/index.js';

describe('Wave 2 Cultural Terms: Jieqi, Liturgical, Quarter Days, and Generations', () => {
	beforeEach(() => {
		Tempo.init();
		Tempo.use(CulturalPlugin);
	});

	describe('JieqiTerm (East Asian 24 Solar Terms)', () => {
		it('resolves 2026 Vernal Equinox (Chunfen), Qingming, Summer Solstice (Xiazhi), Winter Solstice (Dongzhi), and Lichun accurately', () => {
			// 2026 Vernal Equinox is 2026-03-20T14:46Z (USNO)
			const chunfen = new Tempo('2026-03-25T12:00:00Z');
			expect(chunfen.term.jieqi).toBe('Chunfen');
			expect(chunfen.term.sekki).toBe('Chunfen');
			expect(chunfen.term.solarTerm.longitude).toBe(0);
			expect(chunfen.term.solarTerm.english).toBe('Vernal Equinox');
			expect(chunfen.term.solarTerm.variants.cn.name).toBe('春分');
			expect(chunfen.term.solarTerm.variants.jp.romanized).toBe('Shunbun');
			expect(chunfen.term.solarTerm.variants.kr.name).toBe('춘분');
			expect(chunfen.term.solarTerm.variants.vn.name).toBe('Xuân phân');

			// Verify Chunfen transition timestamp is within Meeus Ch. 25's 0.01° (~15 min) tolerance of 2026-03-20T14:46:00Z
			const expectedChunfenMs = Date.parse('2026-03-20T14:46:00Z');
			const computedStartMs = chunfen.term.solarTerm.span.start.toDateTime().epochMilliseconds;
			expect(Math.abs(computedStartMs - expectedChunfenMs)).toBeLessThan(15 * 60_000);

			// Qingming (15°), Xiazhi (90°), Dongzhi (270°), Lichun (315°)
			expect(new Tempo('2026-04-06T00:00:00Z').term.jieqi).toBe('Qingming');
			expect(new Tempo('2026-06-22T00:00:00Z').term.jieqi).toBe('Xiazhi');
			expect(new Tempo('2026-12-22T00:00:00Z').term.jieqi).toBe('Dongzhi');
			expect(new Tempo('2026-02-05T00:00:00Z').term.jieqi).toBe('Lichun');
			expect(new Tempo('2026-02-05T00:00:00Z').term.solarTerm.longitude).toBe(315);
		});

		it('exposes frozen 24-entry JIEQI_KEYS, alias SekkiTerm, and format tokens', () => {
			expect(SekkiTerm).toBe(JieqiTerm);
			expect(JIEQI_KEYS).toHaveLength(24);
			expect(Object.isFrozen(JIEQI_KEYS)).toBe(true);

			const t = new Tempo('2026-04-06T00:00:00Z');
			expect(t.term.solarTerm.keys).toBe(JIEQI_KEYS);
			expect(t.format('{#jieqi} ({#jieqi.english}, {#jieqi.longitude}°)')).toBe('Qingming (Clear and Bright, 15°)');
		});
	});

	describe('LiturgicalTerm (Western Christian Liturgical Year)', () => {
		it('computes early and late Easter Sundays accurately (2024 Mar 31, 2025 Apr 20, 2026 Apr 5)', () => {
			const e2024 = new Tempo('2024-03-31T12:00:00Z');
			expect(e2024.term.liturgy).toBe('Eastertide');
			expect(e2024.term.liturgical.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2024-03-31');

			const e2025 = new Tempo('2025-04-20T12:00:00Z');
			expect(e2025.term.liturgy).toBe('Eastertide');
			expect(e2025.term.liturgical.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2025-04-20');

			const e2026 = new Tempo('2026-04-05T12:00:00Z');
			expect(e2026.term.liturgy).toBe('Eastertide');
			expect(e2026.term.liturgical.color).toBe('white');
			expect(e2026.term.liturgical.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-04-05');
			expect(e2026.term.liturgical.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-05-24');
		});

		it('resolves all liturgical seasons, colors, and Advent lectionary year rollover', () => {
			// Advent 2025 starts Nov 30, 2025 -> begins Year A (for 2026)
			const beforeAdvent = new Tempo('2025-11-29T12:00:00Z');
			expect(beforeAdvent.term.liturgy).toBe('Ordinary Time');
			expect(beforeAdvent.term.liturgical.color).toBe('green');
			expect(beforeAdvent.term.liturgical.liturgicalYear).toBe('C');

			const advent2025 = new Tempo('2025-11-30T12:00:00Z');
			expect(advent2025.term.liturgy).toBe('Advent');
			expect(advent2025.term.liturgical.color).toBe('purple');
			expect(advent2025.term.liturgical.liturgicalYear).toBe('A');

			// Christmastide & Epiphany
			expect(new Tempo('2025-12-25T12:00:00Z').term.liturgy).toBe('Christmastide');
			expect(new Tempo('2026-01-06T12:00:00Z').term.liturgy).toBe('Epiphany');

			// Lent (Ash Wednesday 2026-02-18), Triduum (2026-04-02..04), Pentecost (2026-05-24)
			const ashWed = new Tempo('2026-02-18T12:00:00Z');
			expect(ashWed.term.liturgy).toBe('Lent');
			expect(ashWed.term.liturgical.color).toBe('purple');

			const holyThu = new Tempo('2026-04-02T12:00:00Z');
			expect(holyThu.term.liturgy).toBe('Triduum');
			expect(holyThu.term.liturgical.color).toBe('white');

			const goodFri = new Tempo('2026-04-03T12:00:00Z');
			expect(goodFri.term.liturgy).toBe('Triduum');
			expect(goodFri.term.liturgical.color).toBe('red');

			const holySat = new Tempo('2026-04-04T12:00:00Z');
			expect(holySat.term.liturgy).toBe('Triduum');
			expect(holySat.term.liturgical.color).toBe('white');

			const pentecost = new Tempo('2026-05-24T12:00:00Z');
			expect(pentecost.term.liturgy).toBe('Pentecost');
			expect(pentecost.term.liturgical.color).toBe('red');

			// Advent 2026 starts Nov 29, 2026 -> begins Year B (for 2027)
			const advent2026 = new Tempo('2026-11-29T12:00:00Z');
			expect(advent2026.term.liturgy).toBe('Advent');
			expect(advent2026.term.liturgical.liturgicalYear).toBe('B');
		});

		it('supports aliases, frozen keys, and format tokens', () => {
			expect(EcclesiasticalTerm).toBe(LiturgicalTerm);
			expect(Object.isFrozen(LITURGICAL_KEYS)).toBe(true);
			const t = new Tempo('2026-04-05T12:00:00Z');
			expect(t.term.ecclesiastical).toBe('Eastertide');
			expect(t.format('{#liturgy} (Year {#liturgy.liturgicalYear}, {#liturgy.color})'))
				.toBe('Eastertide (Year A, white)');
		});
	});

	describe('QuarterDaysTerm (English, Scottish, and Celtic Traditions)', () => {
		it('resolves English Quarter Days including year rollover', () => {
			const jan = new Tempo('2026-01-15T12:00:00Z');
			expect(jan.term.qday).toBe('Christmas');
			expect(jan.term.crossQuarter).toBe('Christmas');
			expect(jan.term.quarterDay.tradition).toBe('english');
			expect(jan.term.quarterDay.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2025-12-25');
			expect(jan.term.quarterDay.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-25');
			expect(jan.term.quarterDay.keys).toBe(ENGLISH_QUARTER_DAY_KEYS);

			expect(new Tempo('2026-03-25T00:00:00Z').term.qday).toBe('Lady Day');
			expect(new Tempo('2026-07-01T00:00:00Z').term.qday).toBe('Midsummer');
			expect(new Tempo('2026-10-15T00:00:00Z').term.qday).toBe('Michaelmas');

			// Forward and backward #qday shifts (preserving offset into target window, crossing year boundary)
			const apr = new Tempo('2026-04-01T12:00:00Z');
			const nextQday = apr.add({ '#qday': 1 });
			expect(nextQday.term.qday).toBe('Midsummer');
			expect(nextQday.term.quarterDay.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-06-24');

			const prevQday = apr.subtract({ '#qday': 1 });
			expect(prevQday.term.qday).toBe('Christmas');
			expect(prevQday.term.quarterDay.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2025-12-25');

			// Forward shift crossing year boundary from Christmas (Dec 2026 -> Lady Day Mar 2027)
			const dec = new Tempo('2026-12-28T12:00:00Z');
			const nextYearQday = dec.add({ '#qday': 1 });
			expect(nextYearQday.term.qday).toBe('Lady Day');
			expect(nextYearQday.term.quarterDay.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2027-03-25');

			// Named selector via ordinal (3rd day of #qday.Christmas from July 2026 -> Dec 27, 2026)
			const xmas3rd = Tempo.from('3rd day of #qday.Christmas', {
				anchor: new Tempo('2026-07-01T12:00:00Z'),
				timeZone: 'UTC',
			});
			expect(xmas3rd.isValid).toBe(true);
			expect(xmas3rd.format('{yyyy}-{mm}-{dd}')).toBe('2026-12-27');

			// Numeric cycle selectors (#qday.1 -> Lady Day Mar 25, #qday.2 -> Midsummer Jun 24)
			const q1 = Tempo.from('1st day of #qday.1', { anchor: apr, timeZone: 'UTC' });
			const q2 = Tempo.from('1st day of #qday.2', { anchor: apr, timeZone: 'UTC' });
			expect(q1.isValid).toBe(true);
			expect(q1.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-25');
			expect(q2.isValid).toBe(true);
			expect(q2.format('{yyyy}-{mm}-{dd}')).toBe('2026-06-24');
		});

		it('supports Scottish and Celtic traditions via pluginOptions and factory', () => {
			const scottish = new Tempo('2026-05-20T12:00:00Z', {
				pluginOptions: { quarterDays: { tradition: 'scottish' } },
			});
			expect(scottish.term.qday).toBe('Whitsunday');
			expect(scottish.term.quarterDay.dateLabel).toBe('May 15');
			expect(scottish.term.quarterDay.keys).toBe(SCOTTISH_QUARTER_DAY_KEYS);

			Tempo.init();
			Tempo.use(createQuarterDaysTerm({ tradition: 'celtic' }));
			const beltane = new Tempo('2026-05-10T12:00:00Z');
			expect(beltane.term.qday).toBe('Beltane');
			expect(beltane.term.quarterDay.tradition).toBe('celtic');
			expect(beltane.term.quarterDay.keys).toBe(CELTIC_QUARTER_DAY_KEYS);
			expect(beltane.term.quarterDay.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-05-01');
			expect(beltane.term.quarterDay.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-08-01');
			expect(CrossQuarterTerm).toBe(QuarterDaysTerm);
		});
	});

	describe('GenerationTerm (Demographic Cohorts)', () => {
		it('resolves Pew Research cohort boundaries and open-ended Gen Beta span', () => {
			expect(new Tempo('1920-06-01T00:00:00Z').term.gen).toBe('Greatest');
			expect(new Tempo('1940-06-01T00:00:00Z').term.gen).toBe('Silent');
			expect(new Tempo('1960-06-01T00:00:00Z').term.gen).toBe('Baby Boomer');
			expect(new Tempo('1975-06-01T00:00:00Z').term.gen).toBe('Gen X');
			expect(new Tempo('1990-06-01T00:00:00Z').term.gen).toBe('Millennial');
			expect(new Tempo('2005-06-01T00:00:00Z').term.gen).toBe('Gen Z');
			expect(new Tempo('2020-06-01T00:00:00Z').term.gen).toBe('Gen Alpha');

			// Closed cohort span check (Millennial: 1981..1996 -> [1981-01-01, 1997-01-01))
			const mill = new Tempo('1990-06-01T00:00:00Z').term.generation;
			expect(mill.startYear).toBe(1981);
			expect(mill.endYear).toBe(1996);
			expect(mill.span.start?.format('{yyyy}-{mm}-{dd}')).toBe('1981-01-01');
			expect(mill.span.end?.format('{yyyy}-{mm}-{dd}')).toBe('1997-01-01');
			expect(mill.span.total).not.toBeNull();
			expect(mill.keys).toBe(GENERATION_KEYS);
			expect(Object.isFrozen(GENERATION_KEYS)).toBe(true);

			// Open-ended latest cohort (Gen Beta: 2025..null)
			const betaTempo = new Tempo('2026-06-01T00:00:00Z', { catch: true, silent: true });
			const beta = betaTempo.term.generation;
			expect(beta.key).toBe('Gen Beta');
			expect(beta.startYear).toBe(2025);
			expect(beta.endYear).toBeNull();
			expect(beta.span.start?.format('{yyyy}-{mm}-{dd}')).toBe('2025-01-01');
			expect(beta.span.end).toBeNull();
			expect(beta.span.total).toBeNull();
			expect(beta.span.remaining).toBeNull();
			expect(beta.span.progress).toBeNull();
			expect(beta.span.elapsed).not.toBeNull();
			// Open-ended boundary mutations (#gen.end and { end: '#gen' }) must return invalid instead of start - 1ns
			expect(betaTempo.set('#gen.start').format('{yyyy}-{mm}-{dd}')).toBe('2025-01-01');
			expect(new Tempo('2026-06-01T00:00:00Z', { catch: true, silent: true }).set('#gen.end').isValid).toBe(false);
			expect(new Tempo('2026-06-01T00:00:00Z', { catch: true, silent: true }).set({ end: '#gen' }).isValid).toBe(false);

			// Closed cohort boundary mutations (#gen.end and { end: '#gen' }) resolve to end - 1ns
			const millTempo = new Tempo('1985-06-01T00:00:00Z');
			expect(millTempo.set('#gen.end').format('{yyyy}-{mm}-{dd}')).toBe('1996-12-31');
			expect(millTempo.set({ end: '#gen' }).format('{yyyy}-{mm}-{dd}')).toBe('1996-12-31');
			expect(millTempo.set('#gen.start').format('{yyyy}-{mm}-{dd}')).toBe('1981-01-01');

			// Open-start pre-cohort (before 1901)
			const preTempo = new Tempo('1895-06-01T00:00:00Z', { catch: true, silent: true });
			const pre = preTempo.term.generation;
			expect(pre.key).toBe('Pre-Greatest');
			expect(pre.span.start).toBeNull();
			expect(pre.span.end?.format('{yyyy}-{mm}-{dd}')).toBe('1901-01-01');
			expect(pre.span.elapsed).toBeNull();
			expect(pre.span.remaining).not.toBeNull();
			expect(preTempo.set('#gen.end').format('{yyyy}-{mm}-{dd}')).toBe('1900-12-31');
			expect(new Tempo('1895-06-01T00:00:00Z', { catch: true, silent: true }).set('#gen.start').isValid).toBe(false);
		});

		it('supports custom cohort range overrides via pluginOptions and factory', () => {
			const customRanges = [
				{ key: 'Legacy', startYear: 1950, endYear: 1999 },
				{ key: 'Modern', startYear: 2000, endYear: null },
			] as const;

			const viaOpt = new Tempo('2015-01-01T00:00:00Z', {
				pluginOptions: { generation: { ranges: customRanges } },
			});
			expect(viaOpt.term.gen).toBe('Modern');
			expect(viaOpt.term.generation.span.end).toBeNull();

			Tempo.init();
			Tempo.use(createGenerationTerm({ ranges: customRanges }));
			expect(new Tempo('1985-01-01T00:00:00Z').term.gen).toBe('Legacy');

			// Gaps and post-last dates in bounded custom ranges must not be labeled Pre-*
			const gappedRanges = [
				{ key: 'A', startYear: 1980, endYear: 1989 },
				{ key: 'B', startYear: 2000, endYear: 2009 },
			] as const;
			Tempo.init();
			Tempo.use(createGenerationTerm({ ranges: gappedRanges }));

			const gap = new Tempo('1995-06-01T00:00:00Z').term.generation;
			expect(gap.key).toBe('Unassigned');
			expect(gap.startYear).toBe(1990);
			expect(gap.endYear).toBe(1999);

			const post = new Tempo('2020-06-01T00:00:00Z').term.generation;
			expect(post.key).toBe('Post-B');
			expect(post.startYear).toBe(2010);
			expect(post.endYear).toBeNull();
			expect(post.span.end).toBeNull();
		});
	});

	it('includes all 9 cultural terms in CulturalTerms bundle', () => {
		expect(CulturalTerms).toHaveLength(9);
		expect(CulturalTerms).toContain(JieqiTerm);
		expect(CulturalTerms).toContain(LiturgicalTerm);
		expect(CulturalTerms).toContain(QuarterDaysTerm);
		expect(CulturalTerms).toContain(GenerationTerm);
	});
});
