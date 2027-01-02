import { Interval, isInterval } from '#library/scheduling/interval.class.js';

describe('common/scheduling/interval.class', () => {
	it('identifies as an authentic Interval via @Branded', () => {
		const p1 = { epochNanoseconds: 1000n };
		const p2 = { epochNanoseconds: 2000n };
		const interval = new Interval(p1, p2);

		expect(Interval.isInterval(interval)).toBe(true);
		expect(isInterval(interval)).toBe(true);
		expect(interval instanceof Interval).toBe(true);
		expect(Object.prototype.toString.call(interval)).toBe('[object Interval]');

		const spoofed = { [Symbol.toStringTag]: 'Interval' };
		expect(Interval.isInterval(spoofed)).toBe(false);
		expect(isInterval(spoofed)).toBe(false);
		expect(spoofed instanceof Interval).toBe(false);
	});

	it('supports basic interval methods and comparisons', () => {
		const i1 = new Interval({ epochNanoseconds: 1000n }, { epochNanoseconds: 2000n });
		const i2 = new Interval({ epochNanoseconds: 1500n }, { epochNanoseconds: 2500n });
		const i3 = new Interval({ epochNanoseconds: 2000n }, { epochNanoseconds: 3000n });

		expect(i1.overlaps(i2)).toBe(true);
		expect(i1.abuts(i3)).toBe(true);
		expect(i1.contains({ epochNanoseconds: 1500n })).toBe(true);
		expect(i1.contains({ epochNanoseconds: 2500n })).toBe(false);

		const inter = i1.intersection(i2);
		expect(inter).not.toBeNull();
		expect(inter!.startNs).toBe(1500n);
		expect(inter!.endNs).toBe(2000n);
	});

	it('supports engulfs() and gap() including open-ended bounds', () => {
		const outer = Interval.from({ epochNanoseconds: 1000n }, { epochNanoseconds: 5000n });
		const inner = Interval.from({ epochNanoseconds: 2000n }, { epochNanoseconds: 3000n });
		const late = Interval.from({ epochNanoseconds: 4000n }, { epochNanoseconds: 5000n });
		const abutting = Interval.from({ epochNanoseconds: 3000n }, { epochNanoseconds: 4000n });
		const open = Interval.from({ epochNanoseconds: 1000n }, null);

		expect(outer.engulfs(inner)).toBe(true);
		expect(outer.engulfs(outer)).toBe(true);
		expect(inner.engulfs(outer)).toBe(false);
		expect(open.engulfs(outer)).toBe(true);
		expect(outer.engulfs(open)).toBe(false);

		const g1 = inner.gap(late);
		expect(g1).not.toBeNull();
		expect(g1!.startNs).toBe(3000n);
		expect(g1!.endNs).toBe(4000n);

		// Order-independent
		const g2 = late.gap(inner);
		expect(g2!.startNs).toBe(3000n);
		expect(g2!.endNs).toBe(4000n);

		// Overlapping or abutting intervals have no gap
		expect(inner.gap(abutting)).toBeNull();
		expect(outer.gap(inner)).toBeNull();
		expect(open.gap(late)).toBeNull();
	});

	it('supports difference() returning 0, 1, or 2 remaining intervals', () => {
		const day = Interval.from({ epochNanoseconds: 900n }, { epochNanoseconds: 1700n });
		const lunch = Interval.from({ epochNanoseconds: 1200n }, { epochNanoseconds: 1300n });
		const morning = Interval.from({ epochNanoseconds: 900n }, { epochNanoseconds: 1100n });
		const holiday = Interval.from({ epochNanoseconds: 0n }, { epochNanoseconds: 2400n });
		const night = Interval.from({ epochNanoseconds: 2200n }, { epochNanoseconds: 2300n });

		// Middle cut -> 2 intervals
		const split = day.difference(lunch);
		expect(split).toHaveLength(2);
		expect(split[0].startNs).toBe(900n);
		expect(split[0].endNs).toBe(1200n);
		expect(split[1].startNs).toBe(1300n);
		expect(split[1].endNs).toBe(1700n);

		// Leading cut -> 1 interval
		const trimmed = day.difference(morning);
		expect(trimmed).toHaveLength(1);
		expect(trimmed[0].startNs).toBe(1100n);
		expect(trimmed[0].endNs).toBe(1700n);

		// Engulfed -> 0 intervals
		expect(day.difference(holiday)).toEqual([]);

		// Disjoint -> unchanged
		const intact = day.difference(night);
		expect(intact).toHaveLength(1);
		expect(intact[0]).toBe(day);

		// Empty intervals
		const empty = Interval.from({ epochNanoseconds: 1200n }, { epochNanoseconds: 1200n });
		expect(empty.difference(empty)).toEqual([]);
		const kept = day.difference(empty);
		expect(kept).toHaveLength(1);
		expect(kept[0]).toBe(day);
	});
});
