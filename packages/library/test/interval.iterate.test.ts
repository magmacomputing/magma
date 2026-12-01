import { Temporal } from '@js-temporal/polyfill';
import { Interval } from '../src/common/scheduling/interval.class.js';

describe('Interval stepped iteration (each & splitBy)', () => {
	it('lazily iterates half-open [start, end) by calendar days across DST transitions', () => {
		// Australia/Sydney springs forward on 2026-10-04 (23-hour day)
		const start = Temporal.ZonedDateTime.from('2026-10-03T09:00:00[Australia/Sydney]');
		const end = Temporal.ZonedDateTime.from('2026-10-06T09:00:00[Australia/Sydney]');
		const interval = new Interval(start, end);

		const days = [...interval.each({ days: 1 })];
		expect(days).toHaveLength(3);
		expect(days.map(d => d.toPlainDateTime().toString())).toEqual([
			'2026-10-03T09:00:00',
			'2026-10-04T09:00:00',
			'2026-10-05T09:00:00',
		]);
		// Offsets reflect DST transition (+10:00 -> +11:00) while preserving 09:00 wall clock
		expect(days[0]!.offset).toBe('+10:00');
		expect(days[1]!.offset).toBe('+11:00');
		expect(days[2]!.offset).toBe('+11:00');
	});

	it('avoids month-end drift when stepping by months from Jan 31', () => {
		const start = Temporal.ZonedDateTime.from('2026-01-31T00:00:00[UTC]');
		const end = Temporal.ZonedDateTime.from('2026-05-01T00:00:00[UTC]');
		const interval = new Interval(start, end);

		const dates = [...interval.each({ months: 1 })].map(d => d.toPlainDate().toString());
		expect(dates).toEqual([
			'2026-01-31',
			'2026-02-28',
			'2026-03-31',
			'2026-04-30',
		]);
	});

	it('supports numeric millisecond steps and Temporal.Duration instances', () => {
		const start = Temporal.ZonedDateTime.from('2026-04-05T00:00:00[UTC]');
		const end = Temporal.ZonedDateTime.from('2026-04-05T18:00:00[UTC]');
		const interval = new Interval(start, end);

		const byMs = [...interval.each(6 * 3_600_000)].map(d => d.hour);
		expect(byMs).toEqual([0, 6, 12]);

		const byDur = [...interval.each(Temporal.Duration.from({ hours: 6 }))].map(d => d.hour);
		expect(byDur).toEqual([0, 6, 12]);
	});

	it('splits an interval into contiguous abutting chunks and clamps the final chunk to end', () => {
		const start = Temporal.ZonedDateTime.from('2026-04-01T00:00:00[UTC]');
		const end = Temporal.ZonedDateTime.from('2026-04-18T00:00:00[UTC]');
		const interval = new Interval(start, end);

		const chunks = [...interval.splitBy({ weeks: 1 })];
		expect(chunks).toHaveLength(3);
		expect(chunks.map(c => [c.start?.toPlainDate().toString(), c.end?.toPlainDate().toString()])).toEqual([
			['2026-04-01', '2026-04-08'],
			['2026-04-08', '2026-04-15'],
			['2026-04-15', '2026-04-18'],
		]);

		expect(chunks[0]!.abuts(chunks[1]!)).toBe(true);
		expect(chunks[1]!.abuts(chunks[2]!)).toBe(true);
	});

	it('supports open-ended intervals (end: null) as lazy infinite streams', () => {
		const start = Temporal.ZonedDateTime.from('2026-01-01T00:00:00[UTC]');
		const open = new Interval(start, null);

		const firstThreeDays: string[] = [];
		for (const d of open.each({ days: 1 })) {
			firstThreeDays.push(d.toPlainDate().toString());
			if (firstThreeDays.length === 3) break;
		}
		expect(firstThreeDays).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);

		const firstTwoChunks: Interval<Temporal.ZonedDateTime>[] = [];
		for (const chunk of open.splitBy({ days: 2 })) {
			firstTwoChunks.push(chunk);
			if (firstTwoChunks.length === 2) break;
		}
		expect(firstTwoChunks).toHaveLength(2);
		expect(firstTwoChunks[0]!.abuts(firstTwoChunks[1]!)).toBe(true);
		expect(firstTwoChunks[1]!.end?.toPlainDate().toString()).toBe('2026-01-05');
	});

	it('yields nothing for an empty [t, t) interval while still validating step', () => {
		const t = Temporal.ZonedDateTime.from('2026-04-05T00:00:00[UTC]');
		const empty = new Interval(t, t);

		expect([...empty.each({ days: 1 })]).toEqual([]);
		expect([...empty.splitBy({ days: 1 })]).toEqual([]);
		expect(() => [...empty.each({ days: 0 })]).toThrow(RangeError);
	});

	it('rejects unbounded start, non-positive steps, and non-addable endpoints', () => {
		const t = Temporal.ZonedDateTime.from('2026-04-05T00:00:00[UTC]');
		const end = Temporal.ZonedDateTime.from('2026-04-10T00:00:00[UTC]');
		const bounded = new Interval(t, end);
		const openStart = new Interval<Temporal.ZonedDateTime>(null, end);

		expect(() => [...openStart.each({ days: 1 })]).toThrow(RangeError);
		expect(() => [...openStart.splitBy({ days: 1 })]).toThrow(RangeError);

		expect(() => [...bounded.each(0)]).toThrow(RangeError);
		expect(() => [...bounded.each(-1000)]).toThrow(RangeError);
		expect(() => [...bounded.each({ days: 0 })]).toThrow(RangeError);
		expect(() => [...bounded.each({ days: -1 })]).toThrow(RangeError);
		expect(() => [...bounded.each({ days: 1, hours: -24 })]).toThrow(RangeError);
		expect(() => [...bounded.each('1d' as any)]).toThrow(TypeError);

		const rawInterval = new Interval({ epochNanoseconds: 0n }, { epochNanoseconds: 1_000_000_000n });
		expect(() => [...rawInterval.each({ seconds: 1 })]).toThrow(TypeError);
	});
});
