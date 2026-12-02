import { scaleDuration, multiplyDuration, divideDuration } from '../../src/duration/scaleDuration.js';

describe('tempo-fns: duration/scaleDuration', () => {
	it('scales and balances sub-day clock durations cleanly', () => {
		expect(scaleDuration({ hours: 1, minutes: 30 }, 2).toString()).toBe('PT3H');
		expect(scaleDuration({ hours: 1 }, 1.5).toString()).toBe('PT1H30M');
		expect(scaleDuration({ minutes: 45 }, 2).toString()).toBe('PT1H30M');
		expect(scaleDuration('PT1H30M', 0.5).toString()).toBe('PT45M');
		expect(scaleDuration({ hours: 1 }, 1e-10).nanoseconds).toBe(360);
		expect(multiplyDuration(Temporal.Duration.from({ seconds: 30 }), 4).toString()).toBe('PT2M');
	});

	it('handles negative and zero factors', () => {
		expect(scaleDuration({ hours: 2, minutes: 15 }, -2).toString()).toBe('-PT4H30M');
		expect(scaleDuration({ hours: -1, minutes: -30 }, -2).toString()).toBe('PT3H');
		expect(scaleDuration({ hours: 5, days: 2 }, 0).toString()).toBe('PT0S');
		expect(scaleDuration({ nanoseconds: 0 }, 3).toString()).toBe('PT0S');
	});

	it('scales calendar units with exact integer factors and clean fractional cascades', () => {
		expect(scaleDuration({ months: 1 }, 3).toString()).toBe('P3M');
		expect(scaleDuration({ months: 2 }, 0.5).toString()).toBe('P1M');
		expect(divideDuration({ months: 3 }, 3).toString()).toBe('P1M');
		expect(scaleDuration({ years: 1 }, 1.5).toString()).toBe('P1Y6M');
		expect(scaleDuration({ weeks: 1 }, 0.5).toString()).toBe('P3DT12H');
		expect(scaleDuration({ days: 1 }, 1.5).toString()).toBe('P1DT12H');
	});

	it('handles fractional calendar months with relativeTo and rejects without relativeTo', () => {
		expect(() => scaleDuration({ months: 1 }, 1.5)).toThrow(RangeError);

		// Jan 2026 has 31 days; 1.5x of Jan (31 days) = 46.5 days = 1 month (31d) + 15 days + 12 hours
		const scaled = scaleDuration({ months: 1 }, 1.5, { relativeTo: '2026-01-01' });
		expect(scaled.months).toBe(1);
		expect(scaled.days).toBe(15);
		expect(scaled.hours).toBe(12);
	});

	it('guards NaN, Infinity, overflow, and division by zero', () => {
		expect(() => scaleDuration({ hours: 1 }, NaN)).toThrow(RangeError);
		expect(() => scaleDuration({ hours: 1 }, Infinity)).toThrow(RangeError);
		expect(() => scaleDuration({ hours: 1 }, -Infinity)).toThrow(RangeError);
		expect(() => scaleDuration({ hours: 2 }, Number.MAX_VALUE)).toThrow(RangeError);
		expect(() => scaleDuration({ hours: 1, minutes: NaN }, 1)).toThrow(RangeError);
		expect(() => divideDuration({ hours: 1 }, 0)).toThrow(RangeError);
		expect(() => divideDuration({ hours: 1 }, NaN)).toThrow(RangeError);
		expect(() => divideDuration({ hours: 1 }, Infinity)).toThrow(RangeError);
	});

	it('scales equivalent sub-second durations symmetrically across positive and negative factors', () => {
		expect(scaleDuration({ microseconds: 1 }, 0.0005).nanoseconds).toBe(1);
		expect(scaleDuration({ microseconds: 1 }, -0.0005).nanoseconds).toBe(-1);
		expect(scaleDuration({ nanoseconds: 1000 }, -0.0005).nanoseconds).toBe(-1);
	});
});
