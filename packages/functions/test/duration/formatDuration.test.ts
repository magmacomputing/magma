import { intervalToDuration, formatDuration } from '#functions/duration/index.js';

describe('tempo-fns intervalToDuration & formatDuration', () => {
	it('computes calendar-aware Temporal.Duration between two date-times', () => {
		const dur = intervalToDuration('2026-01-01T00:00:00Z', '2027-03-04T05:06:07Z');
		expect(dur.years).toBe(1);
		expect(dur.months).toBe(2);
		expect(dur.days).toBe(3);
		expect(dur.hours).toBe(5);
		expect(dur.minutes).toBe(6);
		expect(dur.seconds).toBe(7);
	});

	it('respects largestUnit and preserves negative sign for reversed endpoints', () => {
		const dur = intervalToDuration('2026-06-01T12:00:00Z', '2026-06-01T10:30:00Z', { largestUnit: 'hours' });
		expect(dur.sign).toBe(-1);
		expect(dur.hours).toBe(-1);
		expect(dur.minutes).toBe(-30);
	});

	it('throws RangeError for invalid Tempo-like inputs', () => {
		expect(() => intervalToDuration({ isValid: false } as any, '2026-06-01T00:00:00Z')).toThrow(RangeError);
		expect(() => intervalToDuration('2026-06-01T00:00:00Z', { isValid: false } as any)).toThrow(RangeError);
	});

	it('formats DurationLike objects and ISO duration strings with style options', () => {
		expect(formatDuration({ hours: 2, minutes: 15 })).toContain('2');
		expect(formatDuration({ hours: 2, minutes: 15 })).toContain('15');
		expect(formatDuration('PT1H30M', { style: 'short', locale: 'en' })).toMatch(/1.*h.*30.*m/i);
		expect(formatDuration({ seconds: 0 })).toMatch(/0.*s/i);
	});
});
