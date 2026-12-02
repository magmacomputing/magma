import {
	BOUNDS,
	isBefore,
	isAfter,
	isSame,
	isSameOrBefore,
	isSameOrAfter,
	isBetween,
	isToday,
	isPast,
	isFuture,
} from '../../src/compare/predicates.js';

describe('tempo-fns: compare/predicates', () => {
	const z1 = Temporal.ZonedDateTime.from('2026-06-15T10:00:00Z[UTC]');
	const z2 = Temporal.ZonedDateTime.from('2026-06-15T14:30:00Z[UTC]');
	const z1Sydney = Temporal.ZonedDateTime.from('2026-06-15T20:00:00+10:00[Australia/Sydney]');

	describe('BOUNDS', () => {
		it('exposes the four standard interval boundary modes', () => {
			expect(BOUNDS.halfOpen).toBe('[)');
			expect(BOUNDS.inclusive).toBe('[]');
			expect(BOUNDS.exclusive).toBe('()');
			expect(BOUNDS.leftOpen).toBe('(]');
			expect(Object.isFrozen(BOUNDS)).toBe(true);
		});
	});

	describe('relational comparisons (isBefore, isAfter, isSame, isSameOrBefore, isSameOrAfter)', () => {
		it('compares exact instants by default across native Temporal, Date, and ISO strings', () => {
			expect(isBefore(z1, z2)).toBe(true);
			expect(isBefore(z2, z1)).toBe(false);
			expect(isAfter(z2, z1)).toBe(true);
			expect(isSame(z1, z1Sydney)).toBe(true);
			expect(isSame(z1, '2026-06-15T10:00:00Z')).toBe(true);
			expect(isSameOrBefore(z1, z1Sydney)).toBe(true);
			expect(isSameOrBefore(z1, z2)).toBe(true);
			expect(isSameOrAfter(z2, z1)).toBe(true);
			expect(isSameOrAfter(z1, z2)).toBe(false);
		});

		it('supports unit granularity and explicit timezone/calendar frames', () => {
			expect(isSame(z1, z2, 'day')).toBe(true);
			expect(isBefore(z1, z2, 'day')).toBe(false);
			expect(isBefore(z1, z2, 'hour')).toBe(true);

			const lateUtc = Temporal.ZonedDateTime.from('2026-06-15T22:00:00Z[UTC]');
			const earlyUtc = Temporal.ZonedDateTime.from('2026-06-15T02:00:00Z[UTC]');
			expect(isSame(lateUtc, earlyUtc, { unit: 'day', timeZone: 'UTC' })).toBe(true);
			expect(isAfter(lateUtc, earlyUtc, { unit: 'day', timeZone: 'Australia/Sydney' })).toBe(true);

			// Non-ISO calendars without native weekOfYear (e.g. Hebrew) fall back to ISO week rather than week 0
			const hebM1 = Temporal.PlainDate.from({ year: 5787, month: 1, day: 1, calendar: 'hebrew' });
			const hebM2 = Temporal.PlainDate.from({ year: 5787, month: 2, day: 1, calendar: 'hebrew' });
			expect(isSame(hebM1, hebM2, 'week')).toBe(false);
		});

		it('returns false on invalid operands or invalid frame calendars, and throws TypeError on invalid units', () => {
			expect(isSame('not-a-date', z1)).toBe(false);
			expect(isSame(z1, z2, { unit: 'day', calendar: 'not-a-calendar' })).toBe(false);
			expect(() => isSame(z1, z2, 'century' as any)).toThrow(TypeError);
		});
	});

	describe('isBetween()', () => {
		const start = Temporal.ZonedDateTime.from('2026-06-01T00:00:00Z[UTC]');
		const mid = Temporal.ZonedDateTime.from('2026-06-15T12:00:00Z[UTC]');
		const end = Temporal.ZonedDateTime.from('2026-07-01T00:00:00Z[UTC]');

		it('defaults to half-open [) bounds and supports all 4 BOUNDS modes', () => {
			expect(isBetween(mid, start, end)).toBe(true);
			expect(isBetween(start, start, end)).toBe(true);
			expect(isBetween(end, start, end)).toBe(false);

			expect(isBetween(end, start, end, { bounds: BOUNDS.inclusive })).toBe(true);
			expect(isBetween(start, start, end, { bounds: BOUNDS.exclusive })).toBe(false);
			expect(isBetween(end, start, end, { bounds: BOUNDS.leftOpen })).toBe(true);
		});

		it('supports range objects, empty {}, open-ended null bounds, and mixed-timezone unit frames', () => {
			expect(isBetween(mid, { start, end })).toBe(true);
			expect(isBetween(end, { start, end }, { bounds: '[]' })).toBe(true);
			expect(isBetween(mid, {})).toBe(true);
			expect(isBetween('2026-06-15', {}, {})).toBe(true);
			expect(isBetween(mid, null, end)).toBe(true);
			expect(isBetween(mid, start, null)).toBe(true);
			expect(isBetween(mid, end, start)).toBe(false);

			// Mixed-timezone { unit: 'time' }
			const sydney10am = Temporal.ZonedDateTime.from('2026-06-16T10:00:00+10:00[Australia/Sydney]');
			const utc22 = Temporal.ZonedDateTime.from('2026-06-15T22:00:00Z[UTC]');
			const utc02 = Temporal.ZonedDateTime.from('2026-06-16T02:00:00Z[UTC]');
			expect(isBetween(sydney10am, utc22, utc02, { unit: 'time' })).toBe(true);
		});

		it('throws RangeError on invalid bounds string', () => {
			expect(() => isBetween(mid, start, end, { bounds: 'invalid' as any })).toThrow(RangeError);
		});

		it('does not treat Temporal.PlainDate as an empty range object and keeps exact/nanosecond comparisons consistent', () => {
			const lower = Temporal.PlainDate.from('2026-06-15');
			expect(isBetween('2026-06-01', lower, undefined)).toBe(false);
			expect(isBetween('2026-06-20', lower, undefined)).toBe(true);

			// 'nanosecond' compares exact instants (fall-back 01:30 -07:00 vs -08:00 are distinct instants)
			const earlier = Temporal.ZonedDateTime.from('2020-11-01T01:30:00-07:00[America/Los_Angeles]');
			const later = Temporal.ZonedDateTime.from('2020-11-01T01:30:00-08:00[America/Los_Angeles]');
			expect(isSame(earlier, later)).toBe(false);
			expect(isSame(earlier, later, 'nanosecond')).toBe(false);
			expect(isBefore(earlier, later, 'nanosecond')).toBe(true);

			// Exact equality is symmetric for mixed zoned + plain inputs
			const la = '2026-06-15T00:00:00-07:00[America/Los_Angeles]';
			const plain = Temporal.PlainDateTime.from('2026-06-15T00:00:00');
			expect(isSame(la, plain)).toBe(isSame(plain, la));
			expect(isSame(la, plain)).toBe(false);
		});
	});

	describe('dynamic state checks (isToday, isPast, isFuture)', () => {
		it('evaluates against a fixed clock without midnight race flakiness', () => {
			const fixed = Temporal.ZonedDateTime.from('2026-06-15T12:00:00Z[UTC]');
			const zdtSpy = vi.spyOn(Temporal.Now, 'zonedDateTimeISO').mockReturnValue(fixed);
			const instSpy = vi.spyOn(Temporal.Now, 'instant').mockReturnValue(fixed.toInstant());
			try {
				const yesterday = fixed.subtract({ days: 1 });
				const tomorrow = fixed.add({ days: 1 });

				expect(isToday(fixed, 'UTC')).toBe(true);
				expect(isToday(yesterday, 'UTC')).toBe(false);
				expect(isToday(tomorrow, 'UTC')).toBe(false);

				expect(isPast(yesterday)).toBe(true);
				expect(isPast(tomorrow)).toBe(false);

				expect(isFuture(tomorrow)).toBe(true);
				expect(isFuture(yesterday)).toBe(false);
			} finally {
				zdtSpy.mockRestore();
				instSpy.mockRestore();
			}
		});
	});
});
