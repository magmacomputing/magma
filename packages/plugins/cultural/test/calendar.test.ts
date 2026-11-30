import { Tempo } from 'tempo-kit';
import { createCalendarTerm } from '../src/calendar.js';

describe('createCalendarTerm (Generic Temporal Calendar Factory)', () => {
	beforeEach(() => {
		Tempo.init();
	});

	it('creates a Persian (Solar Hijri) calendar term with localized month names and exact span', () => {
		const PersianTerm = createCalendarTerm({
			calendar: 'persian',
			key: 'persian',
			scope: 'jalali',
			locale: 'en-US',
		});
		Tempo.use(PersianTerm);

		const t = new Tempo('2026-04-05T12:00:00Z');
		expect((t.term as any).persian).toBe('Farvardin');

		const scope = (t.term as any).jalali;
		expect(scope.calendar).toBe('persian');
		expect(scope.year).toBe(1405);
		expect(scope.month).toBe(1);
		expect(scope.day).toBe(16);
		expect(scope.span.start.format('{yyyy}-{mm}-{dd}')).toBe('2026-03-21');
		expect(scope.span.end.format('{yyyy}-{mm}-{dd}')).toBe('2026-04-21');
		expect(t.format('{#persian} {#persian.year}')).toBe('Farvardin 1405');

		// Respects instance locale for native script
		const fa = new Tempo('2026-04-05T12:00:00Z', { locale: 'fa-IR' });
		expect((fa.term as any).persian).toBe('فروردین');
	});

	it('supports Indian Saka, Ethiopian, Buddhist, and Chinese Temporal calendars', () => {
		const SakaTerm = createCalendarTerm({ calendar: 'indian', key: 'saka', scope: 'sakaMonth' });
		const EthiopicTerm = createCalendarTerm({ calendar: 'ethiopic', key: 'ethiopic', scope: 'ethiopicMonth' });
		const BuddhistTerm = createCalendarTerm({ calendar: 'buddhist', key: 'buddhist', scope: 'buddhistMonth', locale: 'th-TH' });
		const ChineseTerm = createCalendarTerm({ calendar: 'chinese', key: 'lunar', scope: 'lunarMonth', locale: 'zh-CN' });
		Tempo.use([SakaTerm, EthiopicTerm, BuddhistTerm, ChineseTerm]);

		const t = new Tempo('2026-04-05T12:00:00Z');
		expect((t.term as any).saka).toBe('Chaitra');
		expect((t.term as any).sakaMonth.year).toBe(1948);

		expect((t.term as any).ethiopic).toBe('Megabit');
		expect((t.term as any).ethiopicMonth.year).toBe(2018);

		expect((t.term as any).buddhist).toBe('เมษายน');
		expect((t.term as any).buddhistMonth.year).toBe(2569);

		expect((t.term as any).lunar).toBe('二月');
		expect((t.term as any).lunarMonth.monthCode).toBe('M02');
	});
});
