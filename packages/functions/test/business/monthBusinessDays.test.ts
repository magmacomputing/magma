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
});
