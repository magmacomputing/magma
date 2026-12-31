import { formatRelative, formatDistanceToNow } from '#functions/format/index.js';

describe('tempo-fns formatRelative & formatDistanceToNow', () => {
	it('formats elapsed relative durations with Intl.RelativeTimeFormat', () => {
		const base = '2026-06-15T12:00:00Z';
		expect(formatRelative('2026-06-15T14:00:00Z', base)).toBe('in 2 hours');
		expect(formatRelative('2026-06-15T09:00:00Z', base)).toBe('3 hours ago');
		expect(formatRelative('2026-06-14T12:00:00Z', base)).toBe('yesterday');
		expect(formatRelative('2026-06-16T12:00:00Z', base)).toBe('tomorrow');
	});

	it('supports calendarUnit for PlainDate boundary comparison (day / month / year)', () => {
		expect(formatRelative('2026-06-14T23:00:00Z', '2026-06-15T01:00:00Z', { calendarUnit: 'day' })).toBe('yesterday');
		expect(formatRelative('2026-06-16T01:00:00Z', '2026-06-15T23:00:00Z', { calendarUnit: 'day' })).toBe('tomorrow');
		expect(formatRelative('2026-01-31T23:00:00Z', '2026-02-01T00:00:00Z', { calendarUnit: 'month' })).toBe('last month');
		expect(formatRelative('2026-12-31T23:00:00Z', '2027-01-01T00:00:00Z', { calendarUnit: 'year' })).toBe('last year');
	});

	it('supports explicit unit override (singular, plural, quarter) and style options', () => {
		const res = formatRelative('2026-06-15T14:00:00Z', '2026-06-15T12:00:00Z', { unit: 'minute', style: 'short' });
		expect(res).toBe('in 120 min.');

		// Singular and plural units produce equivalent output
		const singular = formatRelative('2026-06-15T12:01:00Z', '2026-06-15T12:00:00Z', { unit: 'minute', numeric: 'always' });
		const plural = formatRelative('2026-06-15T12:01:00Z', '2026-06-15T12:00:00Z', { unit: 'minutes', numeric: 'always' });
		expect(plural).toBe(singular);
		expect(plural).toBe('in 1 minute');

		// Quarter unit scaling (90 days ≈ 1 quarter)
		const qtr = formatRelative('2026-09-13T12:00:00Z', '2026-06-15T12:00:00Z', { unit: 'quarter', numeric: 'always' });
		expect(qtr).toBe('in 1 quarter');
	});

	it('formatDistanceToNow returns a non-empty relative string', () => {
		const future = new Date(Date.now() + 3 * 3600 * 1000).toISOString();
		expect(formatDistanceToNow(future)).toMatch(/in 3 hours/i);
	});

	it('promotes unit when rounding crosses the next threshold boundary', () => {
		const base = '2026-06-15T12:00:00Z';
		expect(formatRelative('2026-06-15T12:00:59.700Z', base)).toBe('in 1 minute');
		expect(formatRelative('2026-06-15T12:59:59Z', base)).toBe('in 1 hour');
		expect(formatRelative('2026-06-15T11:00:01Z', base)).toBe('1 hour ago');
		expect(formatRelative('2026-06-16T11:59:59Z', base)).toBe('tomorrow');
		expect(formatRelative('2026-07-15T12:00:00Z', base)).toBe('next month');
		expect(formatRelative('2027-06-15T12:00:00Z', base)).toBe('next year');
	});
});
