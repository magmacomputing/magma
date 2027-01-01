import { Tempo, Interval } from '#tempo';

describe('Interval.from & interval.clamp', () => {
	it('creates an Interval via Interval.from() matching new Interval()', () => {
		const a = new Tempo('2026-01-01T00:00:00Z');
		const b = new Tempo('2026-12-31T23:59:59Z');
		const iv = Interval.from(a, b);
		expect(Interval.isInterval(iv)).toBe(true);
		expect(iv.start).toBe(a);
		expect(iv.end).toBe(b);
	});

	it('clamps points inclusively and respects open-ended null bounds', () => {
		const start = new Tempo('2026-03-01T00:00:00Z');
		const end = new Tempo('2026-03-31T23:59:59Z');
		const iv = Interval.from(start, end);

		expect(iv.clamp(new Tempo('2026-02-15T00:00:00Z'))).toBe(start);
		const inside = new Tempo('2026-03-15T12:00:00Z');
		expect(iv.clamp(inside)).toBe(inside);
		expect(iv.clamp(end)).toBe(end);
		expect(iv.clamp(new Tempo('2026-04-05T00:00:00Z'))).toBe(end);

		const minOnly = Interval.from(start, null);
		expect(minOnly.clamp(new Tempo('2026-01-01T00:00:00Z'))).toBe(start);
		expect(minOnly.clamp(inside)).toBe(inside);

		const maxOnly = Interval.from(null, end);
		expect(maxOnly.clamp(new Tempo('2026-05-01T00:00:00Z'))).toBe(end);
		expect(maxOnly.clamp(inside)).toBe(inside);
	});
});

describe('Tempo.min / Tempo.max / t.clamp', () => {
	const t1 = new Tempo('2026-01-15T00:00:00Z');
	const t2 = new Tempo('2026-06-15T00:00:00Z');
	const t3 = new Tempo('2026-12-15T00:00:00Z');

	it('returns null on empty Tempo.min() / Tempo.max()', () => {
		expect(Tempo.min()).toBeNull();
		expect(Tempo.max()).toBeNull();
		expect(Tempo.min([])).toBeNull();
		expect(Tempo.max([])).toBeNull();
	});

	it('picks earliest and latest values across polymorphic inputs', () => {
		expect(Tempo.min(t2, t3, t1)).toBe(t1);
		expect(Tempo.max(t2, t1, t3)).toBe(t3);
		expect(Tempo.min([t2, t3, t1])).toBe(t1);
		expect(Tempo.max([t2, t1, t3])).toBe(t3);
		expect(Tempo.min('2026-06-15T00:00:00Z', '2026-01-15T00:00:00Z')?.epoch.ns).toBe(t1.epoch.ns);
		expect(Tempo.max('2026-06-15T00:00:00Z', '2026-12-15T00:00:00Z')?.epoch.ns).toBe(t3.epoch.ns);
	});

	it('clamps instances to [min, max], auto-swaps reversed bounds, and supports open bounds', () => {
		expect(new Tempo('2025-12-01T00:00:00Z').clamp(t1, t3)).toBe(t1);
		expect(t2.clamp(t1, t3)).toBe(t2);
		expect(new Tempo('2027-02-01T00:00:00Z').clamp(t1, t3)).toBe(t3);

		// Reversed bounds auto-swap to match Interval contract
		expect(new Tempo('2025-12-01T00:00:00Z').clamp(t3, t1)).toBe(t1);
		expect(new Tempo('2027-02-01T00:00:00Z').clamp(t3, t1)).toBe(t3);

		// Open-ended bounds
		expect(new Tempo('2025-12-01T00:00:00Z').clamp(t1, null)).toBe(t1);
		expect(new Tempo('2027-02-01T00:00:00Z').clamp(t1, null).epoch.ns).toBe(new Tempo('2027-02-01T00:00:00Z').epoch.ns);
		expect(new Tempo('2027-02-01T00:00:00Z').clamp(null, t3)).toBe(t3);
	});

	it('clamps instances using an Interval overload', () => {
		const iv = Interval.from(t1, t3);
		expect(new Tempo('2025-12-01T00:00:00Z').clamp(iv)).toBe(t1);
		expect(t2.clamp(iv)).toBe(t2);
		expect(new Tempo('2027-02-01T00:00:00Z').clamp(iv)).toBe(t3);
	});

	it('rejects wrapped non-finite or null option values', () => {
		expect(() => Tempo.min({ value: NaN, catch: true } as any)).toThrow(RangeError);
		expect(() => Tempo.max({ value: Infinity, catch: true } as any)).toThrow(RangeError);
		expect(() => Tempo.min({ value: null } as any)).toThrow(RangeError);
		expect(() => Tempo.max({ value: null } as any)).toThrow(RangeError);
		expect(() => t2.clamp({ value: NaN, catch: true } as any, t3)).toThrow(RangeError);
		expect(() => t2.clamp(t1, { value: Infinity, catch: true } as any)).toThrow(RangeError);
		expect(() => t2.clamp({ value: null } as any, t3)).toThrow(RangeError);
		expect(() => t2.clamp(t1, { value: null } as any)).toThrow(RangeError);
		expect(() => Tempo.min(new Date(NaN))).toThrow(RangeError);
		expect(() => Tempo.max(new Date(NaN))).toThrow(RangeError);
		expect(() => t2.clamp(new Date(NaN), t3)).toThrow(RangeError);
		expect(() => t2.clamp(t1, new Date(NaN))).toThrow(RangeError);
		const bad = new Tempo('broken', { catch: true, silent: true });
		expect(() => Tempo.min({ value: bad })).toThrow(RangeError);
		expect(() => Tempo.max({ value: bad })).toThrow(RangeError);
		expect(() => t2.clamp({ value: bad }, t3)).toThrow(RangeError);
		expect(() => t2.clamp(t1, { value: bad })).toThrow(RangeError);
		const deferredBad = new Tempo(null, { mode: Tempo.enums.MODE.Defer, catch: false, silent: true });
		expect(() => Tempo.min({ value: deferredBad })).toThrow(RangeError);
		expect(() => Tempo.max({ value: deferredBad })).toThrow(RangeError);
		expect(() => t2.clamp({ value: deferredBad }, t3)).toThrow(RangeError);
		expect(() => t2.clamp(t1, { value: deferredBad })).toThrow(RangeError);
		expect(() => deferredBad.clamp(null, null)).toThrow(RangeError);
	});

	it('exposes a lazy memoized .interval getter on TermSpan', () => {
		const span = t2.term.quarter.span;
		const iv1 = span.interval;
		const iv2 = span.interval;
		expect(Interval.isInterval(iv1)).toBe(true);
		expect(iv1).toBe(iv2); // memoized
		expect(iv1.start?.epoch.ns).toBe(span.start.epoch.ns);
		expect(iv1.end?.epoch.ns).toBe(span.end.epoch.ns);
		expect(iv1.contains(t2)).toBe(true);
	});
});
