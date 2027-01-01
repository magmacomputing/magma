import { min, max, clamp, closestTo, closestIndexTo } from '#functions/compare/index.js';

describe('tempo-fns compare bounds (min / max / clamp)', () => {
	const t1 = '2026-01-15T00:00:00Z';
	const t2 = '2026-06-15T00:00:00Z';
	const t3 = '2026-12-15T00:00:00Z';

	it('returns null on empty min() / max()', () => {
		expect(min()).toBeNull();
		expect(max()).toBeNull();
		expect(min([])).toBeNull();
		expect(max([])).toBeNull();
	});

	it('returns earliest and latest Temporal.ZonedDateTime', () => {
		expect(min(t2, t3, t1)?.toInstant().toString()).toBe(t1);
		expect(max(t2, t1, t3)?.toInstant().toString()).toBe(t3);
		expect(min([t2, t3, t1])?.toInstant().toString()).toBe(t1);
		expect(max([t2, t1, t3])?.toInstant().toString()).toBe(t3);
	});

	it('clamps inclusively, auto-swaps reversed bounds, and supports open bounds', () => {
		expect(clamp('2025-12-01T00:00:00Z', t1, t3).toInstant().toString()).toBe(t1);
		expect(clamp(t2, t1, t3).toInstant().toString()).toBe(t2);
		expect(clamp('2027-02-01T00:00:00Z', t1, t3).toInstant().toString()).toBe(t3);
		expect(clamp('2025-12-01T00:00:00Z', t3, t1).toInstant().toString()).toBe(t1);
		expect(clamp('2027-02-01T00:00:00Z', t3, t1).toInstant().toString()).toBe(t3);
		expect(clamp('2025-12-01T00:00:00Z', t1, null).toInstant().toString()).toBe(t1);
		expect(clamp('2027-02-01T00:00:00Z', null, t3).toInstant().toString()).toBe(t3);
	});

	it('finds closestTo and closestIndexTo with exact nanosecond distance', () => {
		const target = '2026-06-10T00:00:00Z';
		expect(closestTo(target, [])).toBeNull();
		expect(closestIndexTo(target, [])).toBe(-1);

		const candidates = [t1, t3, t2];
		expect(closestTo(target, candidates)?.toInstant().toString()).toBe(t2);
		expect(closestIndexTo(target, candidates)).toBe(2);

		// Ties resolve to the first matching candidate
		const tied = ['2026-06-09T00:00:00Z', '2026-06-11T00:00:00Z'];
		expect(closestTo(target, tied)?.toInstant().toString()).toBe('2026-06-09T00:00:00Z');
		expect(closestIndexTo(target, tied)).toBe(0);
	});

	it('throws RangeError for invalid Tempo-like input in closest helpers', () => {
		expect(() => closestTo({ isValid: false } as any, [t1])).toThrow(RangeError);
		expect(() => closestIndexTo(t1, [{ isValid: false } as any])).toThrow(RangeError);
	});
});
