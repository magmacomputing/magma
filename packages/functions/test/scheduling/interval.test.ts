import { eachInterval, splitInterval } from '../../src/scheduling/interval.js';

describe('tempo-fns: scheduling/interval (eachInterval & splitInterval)', () => {
	describe('eachInterval()', () => {
		it('avoids calendar month-end drift on Temporal.PlainDate (Jan 31 → Feb 28 → Mar 31 → Apr 30)', () => {
			const start = Temporal.PlainDate.from('2026-01-31');
			const end = Temporal.PlainDate.from('2026-05-01');
			const dates = [...eachInterval(start, end, { months: 1 })].map((d) => d.toString());

			expect(dates).toEqual([
				'2026-01-31',
				'2026-02-28',
				'2026-03-31',
				'2026-04-30',
			]);
		});

		it('preserves DST wall-clock time on Temporal.ZonedDateTime', () => {
			// Australia/Sydney transitions out of DST on 2026-04-05 (AEDT +11 -> AEST +10)
			const start = Temporal.ZonedDateTime.from('2026-04-04T09:00:00+11:00[Australia/Sydney]');
			const end = Temporal.ZonedDateTime.from('2026-04-07T09:00:00+10:00[Australia/Sydney]');
			const hours = [...eachInterval(start, end, { days: 1 })].map((z) => `${z.toPlainDate()}-${z.hour}`);

			expect(hours).toEqual(['2026-04-04-9', '2026-04-05-9', '2026-04-06-9']);
		});

		it('accepts { start, end } range object and numeric millisecond steps', () => {
			const start = Temporal.Instant.from('2026-06-01T00:00:00Z');
			const end = Temporal.Instant.from('2026-06-01T00:03:00Z');
			const points = [...eachInterval({ start, end }, 60_000)].map((p) => p.toString());

			expect(points).toEqual([
				'2026-06-01T00:00:00Z',
				'2026-06-01T00:01:00Z',
				'2026-06-01T00:02:00Z',
			]);
		});

		it('supports open-ended lazy streaming when end is null', () => {
			const start = Temporal.PlainDate.from('2026-01-01');
			const collected: string[] = [];
			for (const d of eachInterval(start, null, { days: 1 })) {
				collected.push(d.toString());
				if (collected.length === 4)
					break;
			}
			expect(collected).toEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']);
		});

		it('yields nothing for empty or inverted ranges and guards unbounded start / non-positive steps', () => {
			const d1 = Temporal.PlainDate.from('2026-06-01');
			const d2 = Temporal.PlainDate.from('2026-06-05');

			expect([...eachInterval(d1, d1, { days: 1 })]).toEqual([]);
			expect([...eachInterval(d2, d1, { days: 1 })]).toEqual([]);

			expect(() => [...eachInterval(null, d2, { days: 1 })]).toThrow(RangeError);
			expect(() => [...eachInterval(d1, d2, 0)]).toThrow(RangeError);
			expect(() => [...eachInterval(d1, d2, -1000)]).toThrow(RangeError);
			expect(() => [...eachInterval(d1, d2, { days: 0 })]).toThrow(RangeError);
			expect(() => [...eachInterval(d1, d2, { days: -1 })]).toThrow(RangeError);
			expect(() => [...eachInterval({ start: Temporal.PlainTime.from('00:00'), end: Temporal.PlainTime.from('23:00') }, { hours: 2 })]).toThrow(TypeError);
			expect(() => [...eachInterval('2026-06-01' as any, d2 as any, { days: 1 })]).toThrow(TypeError);
		});

		it('deduplicates repeated boundaries across skipped calendar dates (Pacific/Apia 2011-12-30)', () => {
			const start = Temporal.ZonedDateTime.from('2011-12-29T12:00:00-10:00[Pacific/Apia]');
			const end = Temporal.ZonedDateTime.from('2012-01-02T12:00:00+14:00[Pacific/Apia]');
			const dates = [...eachInterval(start, end, { days: 1 })].map((z) => z.toPlainDate().toString());
			expect(dates).toEqual(['2011-12-29', '2011-12-31', '2012-01-01']);
		});
	});

	describe('splitInterval()', () => {
		it('splits into contiguous chunks and clamps the final chunk to end', () => {
			const start = Temporal.PlainDate.from('2026-06-01');
			const end = Temporal.PlainDate.from('2026-06-11');
			const chunks = [...splitInterval(start, end, { days: 4 })].map((c) => [c.start.toString(), c.end.toString()]);

			expect(chunks).toEqual([
				['2026-06-01', '2026-06-05'],
				['2026-06-05', '2026-06-09'],
				['2026-06-09', '2026-06-11'],
			]);
		});

		it('supports range object and open-ended streaming', () => {
			const start = Temporal.PlainDate.from('2026-01-01');
			const chunks: Array<[string, string]> = [];
			for (const c of splitInterval({ start, end: null }, { months: 1 })) {
				chunks.push([c.start.toString(), c.end.toString()]);
				if (chunks.length === 2)
					break;
			}
			expect(chunks).toEqual([
				['2026-01-01', '2026-02-01'],
				['2026-02-01', '2026-03-01'],
			]);
		});
	});
});
