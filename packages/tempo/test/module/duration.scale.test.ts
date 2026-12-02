			import { Tempo } from '#tempo';

describe('Tempo.Duration scaling (.scale, .multiply, .divide)', () => {
	it('scales, multiplies, and divides Tempo.duration() objects', () => {
		const dur = Tempo.duration({ hours: 1, minutes: 30 });

		expect(dur.scale(2).iso).toBe('PT3H');
		expect(dur.multiply(1.5).iso).toBe('PT2H15M');
		expect(dur.divide(3).iso).toBe('PT30M');
		expect(dur.scale(-1).iso).toBe('-PT1H30M');
		expect(dur.scale(0).iso).toBe('PT0S');
	});

	it('chains cleanly with .format() and .balance()', () => {
		const dur = Tempo.duration({ minutes: 45 }).scale(2);
		expect(dur.hours).toBe(1);
		expect(dur.minutes).toBe(30);
		expect(dur.format({ locales: 'en-US' })).toContain('1');
	});

	it('inherits relativeTo from t1.until(t2) for fractional calendar month scaling', () => {
		const t1 = new Tempo('2026-01-01T00:00:00Z');
		const t2 = new Tempo('2026-02-01T00:00:00Z');
		const oneMonth = t1.until(t2).balance({ largestUnit: 'month' });

		const scaled = oneMonth.scale(1.5);
		expect(scaled.months).toBe(1);
		expect(scaled.days).toBe(15);
		expect(scaled.hours).toBe(12);
	});

	it('normalizes Tempo anchors in scale() so subsequent balance() calls succeed', () => {
		const anchor = new Tempo('2026-01-01T00:00:00Z');
		const balanced = Tempo.duration({ months: 1 })
			.scale(1.5, { relativeTo: anchor })
			.balance({ largestUnit: 'month' });

		expect(balanced.months).toBe(1);
		expect(balanced.days).toBe(15);
		expect(balanced.hours).toBe(12);
	});

	it('throws RangeError on non-finite factors, division by zero, or unanchored fractional months', () => {
		const dur = Tempo.duration({ months: 1 });
		expect(() => dur.scale(1.5)).toThrow(RangeError);
		expect(() => dur.scale(NaN)).toThrow(RangeError);
		expect(() => dur.divide(0)).toThrow(RangeError);
	});
});
