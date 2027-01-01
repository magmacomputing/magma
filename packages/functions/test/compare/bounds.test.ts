import { min, max, clamp } from '#functions/compare/index.js';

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
});
