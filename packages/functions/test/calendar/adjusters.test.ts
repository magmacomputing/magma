import { nthWeekdayOfMonth, nextOrSameWeekday } from '#functions/calendar/index.js';

describe('tempo-fns calendar adjusters', () => {
	it('computes nthWeekdayOfMonth for positive and negative occurrences', () => {
		// 4th Thursday of November 2026 (US Thanksgiving = 2026-11-26)
		expect(nthWeekdayOfMonth('2026-11-01T00:00:00Z', 4, 4)?.toPlainDate().toString()).toBe('2026-11-26');
		// 3rd Friday of June 2026 = 2026-06-19
		expect(nthWeekdayOfMonth('2026-06-10T00:00:00Z', 5, 3)?.toPlainDate().toString()).toBe('2026-06-19');
		// Last Monday of May 2026 (Memorial Day = 2026-05-25)
		expect(nthWeekdayOfMonth('2026-05-01T00:00:00Z', 1, -1)?.toPlainDate().toString()).toBe('2026-05-25');
		// 5th Tuesday of February 2026 does not exist -> null
		expect(nthWeekdayOfMonth('2026-02-01T00:00:00Z', 2, 5)).toBeNull();
	});

	it('validates weekday and occurrence arguments', () => {
		expect(() => nthWeekdayOfMonth('2026-06-01T00:00:00Z', 0, 1)).toThrow(RangeError);
		expect(() => nthWeekdayOfMonth('2026-06-01T00:00:00Z', 8, 1)).toThrow(RangeError);
		expect(() => nthWeekdayOfMonth('2026-06-01T00:00:00Z', 1, 0)).toThrow(RangeError);
		expect(() => nextOrSameWeekday('2026-06-01T00:00:00Z', 0)).toThrow(RangeError);
	});

	it('computes nextOrSameWeekday accurately', () => {
		// 2026-06-15 is Monday (1)
		expect(nextOrSameWeekday('2026-06-15T12:00:00Z', 1).toPlainDate().toString()).toBe('2026-06-15');
		expect(nextOrSameWeekday('2026-06-15T12:00:00Z', 5).toPlainDate().toString()).toBe('2026-06-19');
		expect(nextOrSameWeekday('2026-06-19T12:00:00Z', 1).toPlainDate().toString()).toBe('2026-06-22');
	});

	it('skips nonexistent dates in Pacific/Apia (2011-12-30)', () => {
		expect(nthWeekdayOfMonth('2011-12-15T12:00:00-10:00[Pacific/Apia]', 5, 5)).toBeNull();
		expect(nthWeekdayOfMonth('2011-12-15T12:00:00-10:00[Pacific/Apia]', 5, -1)?.toPlainDate().toString()).toBe('2011-12-23');
		expect(nextOrSameWeekday('2011-12-29T12:00:00-10:00[Pacific/Apia]', 5).toPlainDate().toString()).toBe('2012-01-06');
	});
});
