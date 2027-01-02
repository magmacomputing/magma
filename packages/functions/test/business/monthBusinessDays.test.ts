import { firstBusinessDayOfMonth, lastBusinessDayOfMonth } from '#functions/business/index.js';

describe('tempo-fns firstBusinessDayOfMonth & lastBusinessDayOfMonth', () => {
	it('skips weekends at the start and end of a month', () => {
		// 2026-08-01 is Saturday -> first business day is Monday 2026-08-03
		expect(firstBusinessDayOfMonth('2026-08-15T12:00:00Z').toPlainDate().toString()).toBe('2026-08-03');
		// 2026-05-31 is Sunday -> last business day is Friday 2026-05-29
		expect(lastBusinessDayOfMonth('2026-05-10T12:00:00Z').toPlainDate().toString()).toBe('2026-05-29');
	});

	it('respects explicit holiday lists', () => {
		// Skip 2026-01-01 (Thu) and 2026-01-02 (Fri) -> lands on Monday 2026-01-05
		expect(
			firstBusinessDayOfMonth('2026-01-15T00:00:00Z', { holidays: ['2026-01-01', '2026-01-02'] })
				.toPlainDate()
				.toString(),
		).toBe('2026-01-05');

		// Skip 2026-12-31 (Thu) -> lands on Wednesday 2026-12-30
		expect(
			lastBusinessDayOfMonth('2026-12-01T00:00:00Z', { holidays: ['2026-12-31'] })
				.toPlainDate()
				.toString(),
		).toBe('2026-12-30');
	});

	it('handles non-ISO calendars when matching ISO holiday keys', () => {
		const buddhistJan = Temporal.ZonedDateTime.from('2026-01-15T12:00:00+07:00[Asia/Bangkok]').withCalendar('buddhist');
		const first = firstBusinessDayOfMonth(buddhistJan, { holidays: ['2026-01-01'] });
		expect(first.calendarId).toBe('buddhist');
		expect(first.withCalendar('iso8601').toPlainDate().toString()).toBe('2026-01-02');
	});

	it('handles skipped calendar days in IDL-crossing timezones', () => {
		// Pacific/Kiritimati skipped 1994-12-31
		expect(
			lastBusinessDayOfMonth('1994-12-15T12:00:00-10:00[Pacific/Kiritimati]', { weekendDays: [] })
				.toPlainDate()
				.toString(),
		).toBe('1994-12-30');
		// Pacific/Apia skipped 2011-12-30
		expect(
			lastBusinessDayOfMonth('2011-12-15T12:00:00-10:00[Pacific/Apia]')
				.toPlainDate()
				.toString(),
		).toBe('2011-12-29');
	});
});
