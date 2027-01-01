import { formatCalendar } from '#functions/format/index.js';

describe('tempo-fns formatCalendar', () => {
	const base = '2026-06-15T12:00:00Z';

	it('formats sameDay, nextDay, lastDay, nextWeek, lastWeek, and sameElse', () => {
		expect(formatCalendar('2026-06-15T14:30:00Z', base, { locale: 'en-US' })).toMatch(/^Today at 2:30\sPM$/);
		expect(formatCalendar('2026-06-16T09:00:00Z', base, { locale: 'en-US' })).toMatch(/^Tomorrow at 9:00\sAM$/);
		expect(formatCalendar('2026-06-14T17:15:00Z', base, { locale: 'en-US' })).toMatch(/^Yesterday at 5:15\sPM$/);
		expect(formatCalendar('2026-06-19T14:30:00Z', base, { locale: 'en-US' })).toMatch(/^Friday at 2:30\sPM$/);
		expect(formatCalendar('2026-06-12T08:00:00Z', base, { locale: 'en-US' })).toMatch(/^Last Friday at 8:00\sAM$/);
		expect(formatCalendar('2026-06-25T14:30:00Z', base, { locale: 'en-US' })).toBe('06/25/2026');
	});

	it('supports includeTime: false for day-only labels', () => {
		expect(formatCalendar('2026-06-15T14:30:00Z', base, { locale: 'en-US', includeTime: false })).toBe('Today');
		expect(formatCalendar('2026-06-14T09:00:00Z', base, { locale: 'en-US', includeTime: false })).toBe('Yesterday');
		expect(formatCalendar('2026-06-25T14:30:00Z', base, { locale: 'en-US', includeTime: false })).toBe('06/25/2026');
	});

	it('avoids English connectors for non-English locales', () => {
		const same = formatCalendar('2026-06-15T14:30:00Z', base, { locale: 'fr-FR' });
		expect(same).not.toContain(' at ');
		expect(same).toContain('14:30');

		const past = formatCalendar('2026-06-12T08:00:00Z', base, { locale: 'fr-FR' });
		expect(past).not.toContain('Last ');
		expect(past).not.toContain(' at ');
		expect(past).toContain('08:00');
	});

	it('throws RangeError for invalid Tempo-like input', () => {
		expect(() => formatCalendar({ isValid: false } as any, base)).toThrow(RangeError);
	});
});
