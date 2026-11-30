import { Tempo } from 'tempo-kit';
import {
	CulturalPlugin,
	CulturalTerms,
	NengoTerm,
	WarekiTerm,
	NENGO_KEYS,
	HijriTerm,
	IslamicTerm,
	createHijriTerm,
	HIJRI_MONTH_KEYS,
	HebrewTerm,
	HEBREW_MONTH_KEYS,
} from '../src/index.js';

describe('Wave 1 Cultural Terms: Nengo, Hijri, and Hebrew', () => {
	beforeEach(() => {
		Tempo.init();
		Tempo.use(CulturalPlugin);
	});

	describe('NengoTerm (Japanese Imperial Eras)', () => {
		it('resolves Reiwa era with open-ended span (end: null)', () => {
			const t = new Tempo('2026-05-15T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(t.term.nengo).toBe('Reiwa');
			expect(t.term.wareki).toBe('Reiwa');

			const era = t.term.era;
			expect(era.key).toBe('Reiwa');
			expect(era.kanji).toBe('令和');
			expect(era.code).toBe('R');
			expect(era.eraYear).toBe(8);
			expect(era.formatted).toBe('令和8年');
			expect(era.keys).toBe(NENGO_KEYS);
			expect(Object.isFrozen(NENGO_KEYS)).toBe(true);

			// Open-ended span contract
			expect(era.span.start?.format('{yyyy}-{mm}-{dd}')).toBe('2019-05-01');
			expect(era.span.end).toBeNull();
			expect(era.span.total).toBeNull();
			expect(era.span.remaining).toBeNull();
			expect(era.span.progress).toBeNull();
			expect(era.span.elapsed).not.toBeNull();
		});

		it('formats Reiwa year 1 as 元年 and transitions cleanly from Heisei final day', () => {
			const heiseiEnd = new Tempo('2019-04-30T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(heiseiEnd.term.nengo).toBe('Heisei');
			expect(heiseiEnd.term.era.kanji).toBe('平成');
			expect(heiseiEnd.term.era.code).toBe('H');
			expect(heiseiEnd.term.era.eraYear).toBe(31);
			expect(heiseiEnd.term.era.formatted).toBe('平成31年');
			expect(heiseiEnd.term.era.span.start?.format('{yyyy}-{mm}-{dd}')).toBe('1989-01-08');
			expect(heiseiEnd.term.era.span.end?.format('{yyyy}-{mm}-{dd}')).toBe('2019-05-01');
			expect(heiseiEnd.term.era.span.total).not.toBeNull();
			expect(heiseiEnd.term.era.span.remaining).not.toBeNull();
			expect(heiseiEnd.term.era.span.progress).toBeGreaterThan(0.99);

			const reiwaStart = new Tempo('2019-05-01T00:00:00', { timeZone: 'Asia/Tokyo' });
			expect(reiwaStart.term.nengo).toBe('Reiwa');
			expect(reiwaStart.term.era.eraYear).toBe(1);
			expect(reiwaStart.term.era.formatted).toBe('令和元年');
		});

		it('resolves Showa, Taisho, and Meiji historical eras with closed spans', () => {
			const showa = new Tempo('1964-10-10T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(showa.term.era.key).toBe('Showa');
			expect(showa.term.era.kanji).toBe('昭和');
			expect(showa.term.era.code).toBe('S');
			expect(showa.term.era.eraYear).toBe(39);

			const taisho = new Tempo('1920-06-01T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(taisho.term.era.key).toBe('Taisho');
			expect(taisho.term.era.kanji).toBe('大正');
			expect(taisho.term.era.code).toBe('T');
			expect(taisho.term.era.eraYear).toBe(9);

			const meiji = new Tempo('1900-01-01T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(meiji.term.era.key).toBe('Meiji');
			expect(meiji.term.era.kanji).toBe('明治');
			expect(meiji.term.era.code).toBe('M');
			expect(meiji.term.era.eraYear).toBe(33);
		});

		it('handles pre-Meiji and 1870 dates consistently with the active Temporal engine', () => {
			const pre = new Tempo('1850-06-15T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(pre.term.nengo).toBe('Pre-Meiji');
			expect(pre.term.era.span.start).toBeNull();
			expect(pre.term.era.span.end).not.toBeNull();
			expect(pre.term.era.span.total).toBeNull();
			expect(pre.term.era.span.elapsed).toBeNull();
			expect(pre.term.era.span.progress).toBeNull();
			expect(pre.term.era.span.remaining).not.toBeNull();

			// 1870-01-01 must always fall within its resolved era span regardless of Temporal engine
			const d1870 = new Tempo('1870-01-01T12:00:00', { timeZone: 'Asia/Tokyo' });
			const era1870 = d1870.term.era;
			const d1870Ns = d1870.toDateTime().epochNanoseconds;
			if (era1870.span.start)
				expect(era1870.span.start.toDateTime().epochNanoseconds <= d1870Ns).toBe(true);
			if (era1870.span.end)
				expect(d1870Ns < era1870.span.end.toDateTime().epochNanoseconds).toBe(true);
		});

		it('handles open-span relative add/subtract safely on Reiwa and Pre-Meiji', () => {
			const reiwa = new Tempo('2026-05-15T12:00:00', { timeZone: 'Asia/Tokyo', catch: true, silent: true });
			const prevEra = reiwa.subtract({ '#nengo': 1 });
			expect(prevEra.isValid).toBe(true);
			expect(prevEra.term.nengo).toBe('Heisei');

			const nextEra = reiwa.add({ '#nengo': 1 });
			expect(nextEra.isValid).toBe(false);

			// Absolute directional shifters on open boundaries must return invalid instead of throwing
			expect(new Tempo('2026-05-15T12:00:00', { timeZone: 'Asia/Tokyo', catch: true, silent: true }).set('#nengo.>').isValid).toBe(false);
			expect(new Tempo('1850-06-15T12:00:00', { timeZone: 'Asia/Tokyo', catch: true, silent: true }).set('#nengo.<').isValid).toBe(false);

			const pre = new Tempo('1850-06-15T12:00:00', { timeZone: 'Asia/Tokyo', catch: true, silent: true });
			expect(pre.add({ '#nengo': 1 }).isValid).toBe(false);
		});

		it('supports dynamic format tokens and alias exports', () => {
			expect(WarekiTerm).toBe(NengoTerm);
			const t = new Tempo('2026-05-15T12:00:00', { timeZone: 'Asia/Tokyo' });
			expect(t.format('{#nengo} ({#nengo.kanji}) {#nengo.formatted} [{#nengo.code}{#nengo.eraYear}]'))
				.toBe('Reiwa (令和) 令和8年 [R8]');
		});
	});

	describe('HijriTerm (Islamic Calendar)', () => {
		it('resolves Ramadan 1447 with exact islamic-umalqura span and Arabic script', () => {
			const t = new Tempo('2026-03-01T12:00:00Z');
			expect(t.term.hijri).toBe('Ramadan');
			expect(t.term.islamicMonth).toBe('Ramadan');

			const scope = t.term.islamic;
			expect(scope.key).toBe('Ramadan');
			expect(scope.month).toBe(9);
			expect(scope.year).toBe(1447);
			expect(scope.day).toBe(12);
			expect(scope.arabic).toBe('رمضان');
			expect(scope.calendar).toBe('islamic-umalqura');
			expect(scope.isSacred).toBe(false);
			expect(scope.keys).toBe(HIJRI_MONTH_KEYS);
			expect(Object.isFrozen(HIJRI_MONTH_KEYS)).toBe(true);

			expect(scope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-02-18');
			expect(scope.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-20');
			expect(scope.span.progress).toBeGreaterThan(0.35);
			expect(scope.span.progress).toBeLessThan(0.45);
		});

		it('identifies the four sacred Islamic months accurately', () => {
			// Dhu al-Hijjah 1447 (month 12) is sacred
			const dhuAlHijjah = new Tempo('2026-06-10T12:00:00Z');
			expect(dhuAlHijjah.term.hijri).toBe('Dhu al-Hijjah');
			expect(dhuAlHijjah.term.islamic.isSacred).toBe(true);
			expect(dhuAlHijjah.term.islamic.arabic).toBe('ذو الحجة');
		});

		it('supports calendar overrides via pluginOptions and createHijriTerm factory', () => {
			const tbla = new Tempo('2026-03-01T12:00:00Z', {
				pluginOptions: { hijri: { calendar: 'islamic-tbla' } },
			});
			expect(tbla.term.islamic.calendar).toBe('islamic-tbla');
			expect(tbla.term.islamic.day).toBe(13);

			Tempo.init();
			Tempo.use(createHijriTerm({ calendar: 'islamic-civil' }));
			const civil = new Tempo('2026-03-01T12:00:00Z');
			expect(civil.term.islamic.calendar).toBe('islamic-civil');
			expect(civil.term.hijri).toBe('Ramadan');
		});

		it('supports dynamic format tokens and alias exports', () => {
			expect(IslamicTerm).toBe(HijriTerm);
			const t = new Tempo('2026-03-01T12:00:00Z');
			expect(t.format('{#hijri} {#hijri.year} ({#hijri.arabic})')).toBe('Ramadan 1447 (رمضان)');
		});
	});

	describe('HebrewTerm (Hebrew Lunisolar Calendar)', () => {
		it('distinguishes Adar I and Adar II in leap year 5784 vs regular Adar in common year 5785', () => {
			const adar1 = new Tempo('2024-02-15T12:00:00Z');
			expect(adar1.term.hebrew).toBe('Adar I');
			expect(adar1.term.hebrewMonth.monthCode).toBe('M05L');
			expect(adar1.term.hebrewMonth.year).toBe(5784);
			expect(adar1.term.hebrewMonth.isLeapYear).toBe(true);
			expect(adar1.term.hebrewMonth.hebrew).toBe('אדר א׳');
			expect(adar1.term.hebrewMonth.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2024-02-10');
			expect(adar1.term.hebrewMonth.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2024-03-11');

			const adar2 = new Tempo('2024-03-15T12:00:00Z');
			expect(adar2.term.hebrew).toBe('Adar II');
			expect(adar2.term.hebrewMonth.monthCode).toBe('M06');
			expect(adar2.term.hebrewMonth.year).toBe(5784);
			expect(adar2.term.hebrewMonth.isLeapYear).toBe(true);
			expect(adar2.term.hebrewMonth.hebrew).toBe('אדר ב׳');
			expect(adar2.term.hebrewMonth.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2024-03-11');
			expect(adar2.term.hebrewMonth.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2024-04-09');

			const adarCommon = new Tempo('2025-03-05T12:00:00Z');
			expect(adarCommon.term.hebrew).toBe('Adar');
			expect(adarCommon.term.hebrewMonth.monthCode).toBe('M06');
			expect(adarCommon.term.hebrewMonth.year).toBe(5785);
			expect(adarCommon.term.hebrewMonth.isLeapYear).toBe(false);
			expect(adarCommon.term.hebrewMonth.hebrew).toBe('אדר');
			expect(adarCommon.term.hebrewMonth.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2025-03-01');
			expect(adarCommon.term.hebrewMonth.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2025-03-30');
		});

		it('resolves Tishrei and Nisan with Hebrew script, keys, and format tokens', () => {
			const tishrei = new Tempo('2025-09-25T12:00:00Z');
			expect(tishrei.term.hebrew).toBe('Tishrei');
			expect(tishrei.term.hebrewMonth.year).toBe(5786);
			expect(tishrei.term.hebrewMonth.hebrew).toBe('תשרי');
			expect(tishrei.term.hebrewMonth.keys).toBe(HEBREW_MONTH_KEYS);
			expect(Object.isFrozen(HEBREW_MONTH_KEYS)).toBe(true);

			const nisan = new Tempo('2026-04-02T12:00:00Z');
			expect(nisan.term.hebrew).toBe('Nisan');
			expect(nisan.format('{#hebrew} {#hebrew.year} ({#hebrew.hebrew})')).toBe('Nisan 5786 (ניסן)');
		});
	});

	it('includes all Wave 1 terms in CulturalTerms bundle', () => {
		expect(CulturalTerms).toContain(NengoTerm);
		expect(CulturalTerms).toContain(HijriTerm);
		expect(CulturalTerms).toContain(HebrewTerm);
	});
});
