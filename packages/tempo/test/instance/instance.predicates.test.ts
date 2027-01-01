import { Tempo, Interval } from '#tempo';

describe('Tempo.enums.BOUNDS & t.is predicates', () => {
	describe('Tempo.enums.BOUNDS', () => {
		it('exposes standard interval boundary modes', () => {
			expect(Tempo.enums.BOUNDS.halfOpen).toBe('[)');
			expect(Tempo.enums.BOUNDS.inclusive).toBe('[]');
			expect(Tempo.enums.BOUNDS.exclusive).toBe('()');
			expect(Tempo.enums.BOUNDS.leftOpen).toBe('(]');
		});
	});

	describe('lazy memoization & immutability', () => {
		it('returns the same frozen namespace object on repeated accesses', () => {
			const t = new Tempo('2026-06-15T12:00:00Z');
			const first = t.is;
			const second = t.is;
			expect(first).toBe(second);
			expect(Object.isFrozen(first)).toBe(true);
		});
	});

	describe('relational comparisons (before, after, same, sameOrBefore, sameOrAfter)', () => {
		const t1 = new Tempo('2026-06-15T10:00:00Z', { timeZone: 'UTC' });
		const t2 = new Tempo('2026-06-15T14:30:00Z', { timeZone: 'UTC' });
		const t1SameInstant = new Tempo('2026-06-15T20:00:00+10:00[Australia/Sydney]');

		it('compares exact instants by default', () => {
			expect(t1.is.before(t2)).toBe(true);
			expect(t2.is.before(t1)).toBe(false);
			expect(t1.is.before(t1)).toBe(false);

			expect(t2.is.after(t1)).toBe(true);
			expect(t1.is.after(t2)).toBe(false);
			expect(t1.is.after(t1)).toBe(false);

			expect(t1.is.same(t1SameInstant)).toBe(true);
			expect(t1.is.same(t2)).toBe(false);

			expect(t1.is.sameOrBefore(t1SameInstant)).toBe(true);
			expect(t1.is.sameOrBefore(t2)).toBe(true);
			expect(t2.is.sameOrBefore(t1)).toBe(false);

			expect(t2.is.sameOrAfter(t1)).toBe(true);
			expect(t1.is.sameOrAfter(t1SameInstant)).toBe(true);
			expect(t1.is.sameOrAfter(t2)).toBe(false);
		});

		it('supports unit granularity and CompareOptions', () => {
			expect(t1.is.same(t2, 'day')).toBe(true);
			expect(t1.is.before(t2, 'day')).toBe(false);
			expect(t1.is.sameOrBefore(t2, 'day')).toBe(true);
			expect(t1.is.sameOrAfter(t2, 'day')).toBe(true);
			expect(t1.is.before(t2, 'hour')).toBe(true);
			expect(t2.is.after(t1, 'hour')).toBe(true);

			// Cross-timezone evaluation frame
			const utcLate = new Tempo('2026-06-15T22:00:00Z');
			const utcEarly = new Tempo('2026-06-15T02:00:00Z');
			expect(utcLate.is.same(utcEarly, { unit: 'day', timeZone: 'UTC' })).toBe(true);
			// In Australia/Sydney (+10), 22:00Z is already 08:00 next day (June 16)
			expect(utcLate.is.after(utcEarly, { unit: 'day', timeZone: 'Australia/Sydney' })).toBe(true);
		});

		it('coerces raw date-time strings and Temporal values', () => {
			expect(t1.is.before('2026-06-15T12:00:00Z')).toBe(true);
			expect(t1.is.same('2026-06-15T10:00:00Z')).toBe(true);
			expect(t2.is.after('2026-06-15T10:00:00Z')).toBe(true);
		});

		it('compares against now when other is omitted or single-arg unit shorthand is used', () => {
			const farPast = new Tempo('2000-01-01T00:00:00Z');
			const farFuture = new Tempo('2099-01-01T00:00:00Z');
			const now = new Tempo();

			expect(farPast.is.before()).toBe(true);
			expect(farPast.is.before('year')).toBe(true);
			expect(farPast.is.before({ anchor: farPast })).toBe(true);
			expect(farFuture.is.after()).toBe(true);
			expect(farFuture.is.after('year')).toBe(true);
			expect(now.is.same('day')).toBe(true);
			expect(now.is.sameOrBefore('day')).toBe(true);
			expect(now.is.sameOrAfter('day')).toBe(true);
		});
	});

	describe('between()', () => {
		const start = new Tempo('2026-06-01T00:00:00Z', { timeZone: 'UTC' });
		const mid = new Tempo('2026-06-15T12:00:00Z', { timeZone: 'UTC' });
		const end = new Tempo('2026-07-01T00:00:00Z', { timeZone: 'UTC' });
		const beforeStart = new Tempo('2026-05-31T23:59:59Z', { timeZone: 'UTC' });
		const afterEnd = new Tempo('2026-07-01T00:00:01Z', { timeZone: 'UTC' });

		it('defaults to half-open [) bounds', () => {
			expect(mid.is.between(start, end)).toBe(true);
			expect(start.is.between(start, end)).toBe(true);
			expect(end.is.between(start, end)).toBe(false);
			expect(beforeStart.is.between(start, end)).toBe(false);
			expect(afterEnd.is.between(start, end)).toBe(false);
		});

		it('supports all four BOUNDS modes', () => {
			const { halfOpen, inclusive, exclusive, leftOpen } = Tempo.enums.BOUNDS;

			expect(start.is.between(start, end, { bounds: halfOpen })).toBe(true);
			expect(end.is.between(start, end, { bounds: halfOpen })).toBe(false);

			expect(start.is.between(start, end, { bounds: inclusive })).toBe(true);
			expect(end.is.between(start, end, { bounds: inclusive })).toBe(true);

			expect(start.is.between(start, end, { bounds: exclusive })).toBe(false);
			expect(mid.is.between(start, end, { bounds: exclusive })).toBe(true);
			expect(end.is.between(start, end, { bounds: exclusive })).toBe(false);

			expect(start.is.between(start, end, { bounds: leftOpen })).toBe(false);
			expect(end.is.between(start, end, { bounds: leftOpen })).toBe(true);
		});

		it('supports unit granularity combined with bounds', () => {
			const endEvening = new Tempo('2026-07-01T20:00:00Z', { timeZone: 'UTC' });
			expect(endEvening.is.between(start, end, 'day')).toBe(false);
			expect(endEvening.is.between(start, end, { unit: 'day', bounds: Tempo.enums.BOUNDS.inclusive })).toBe(true);
		});

		it('accepts Tempo.Interval and plain { start, end } ranges', () => {
			const interval = new Interval(start, end);
			expect(mid.is.between(interval)).toBe(true);
			expect(start.is.between(interval)).toBe(true);
			expect(end.is.between(interval)).toBe(false);
			expect(end.is.between(interval, { bounds: '[]' })).toBe(true);

			expect(mid.is.between({ start, end })).toBe(true);
			expect(end.is.between({ start, end }, { bounds: '[]' })).toBe(true);
		});

		it('supports open-ended null boundaries and empty range objects', () => {
			expect(beforeStart.is.between(null, end)).toBe(true);
			expect(end.is.between(null, end)).toBe(false);
			expect(end.is.between(null, end, { bounds: '[]' })).toBe(true);

			expect(afterEnd.is.between(start, null)).toBe(true);
			expect(beforeStart.is.between(start, null)).toBe(false);

			expect(mid.is.between(null, null)).toBe(true);
			expect(mid.is.between({ start: null, end })).toBe(true);
			expect(mid.is.between({ start, end: null })).toBe(true);

			// Single `{}` is an unbounded range equivalent to `{ start: undefined, end: undefined }`
			expect(mid.is.between({})).toBe(true);
			expect(mid.is.between({}, { bounds: '[]' })).toBe(true);

			// Two-argument `between({}, end)` treats `{}` as an options start endpoint (`now`)
			const farPast = new Tempo('2000-01-01T00:00:00Z');
			const farFuture = new Tempo('2099-01-01T00:00:00Z');
			const soon = new Tempo().add({ hours: 1 });
			expect(farPast.is.between({}, farFuture)).toBe(false);
			expect(soon.is.between({}, farFuture)).toBe(true);
			// Date-time field bags with `timeZone` remain positional endpoints, not options
			expect(farPast.is.between({}, { year: 2099, month: 1, day: 1, timeZone: 'UTC' })).toBe(false);
			expect(soon.is.between({}, { year: 2099, month: 1, day: 1, timeZone: 'UTC' })).toBe(true);
		});

		it('evaluates mixed-timezone unit comparisons in a consistent frame', () => {
			// Sydney is UTC+10 in June: 10:00+10:00 = 00:00Z, 22:00Z = 08:00 Sydney, 02:00Z = 12:00 Sydney
			const sydney10am = new Tempo('2026-06-16T10:00:00+10:00[Australia/Sydney]');
			const utc22 = new Tempo('2026-06-15T22:00:00Z');
			const utc02 = new Tempo('2026-06-16T02:00:00Z');

			expect(sydney10am.is.between(utc22, utc02, { unit: 'time' })).toBe(true);
		});

		it('handles inverted and zero-width ranges cleanly', () => {
			// Inverted bounds always return false
			expect(mid.is.between(end, start)).toBe(false);
			expect(mid.is.between(end, start, { bounds: '[]' })).toBe(false);

			// Zero-width range [x, x) is empty; [x, x] matches only x
			expect(start.is.between(start, start)).toBe(false);
			expect(start.is.between(start, start, { bounds: '[]' })).toBe(true);
			expect(start.is.between(start, start, { bounds: '()' })).toBe(false);
			expect(start.is.between(start, start, { bounds: '(]' })).toBe(false);
		});

		it('throws RangeError on invalid bounds string', () => {
			expect(() => mid.is.between(start, end, { bounds: 'invalid' as any })).toThrow(RangeError);
		});
	});

	describe('built-in calendar & state checks', () => {
		it('leapYear() checks calendar leap year', () => {
			expect(new Tempo('2024-06-01').is.leapYear()).toBe(true);
			expect(new Tempo('2026-06-01').is.leapYear()).toBe(false);
			expect(new Tempo('2000-06-01').is.leapYear()).toBe(true);
			expect(new Tempo('1900-06-01').is.leapYear()).toBe(false);
		});

		it('weekend() and weekday() respect active locale weekInfo', () => {
			// 2026-06-12 = Friday, 2026-06-13 = Saturday, 2026-06-14 = Sunday, 2026-06-15 = Monday
			const friUS = new Tempo('2026-06-12', { locale: 'en-US' });
			const satUS = new Tempo('2026-06-13', { locale: 'en-US' });
			const sunUS = new Tempo('2026-06-14', { locale: 'en-US' });
			const monUS = new Tempo('2026-06-15', { locale: 'en-US' });

			expect(friUS.is.weekend()).toBe(false);
			expect(friUS.is.weekday()).toBe(true);
			expect(satUS.is.weekend()).toBe(true);
			expect(satUS.is.weekday()).toBe(false);
			expect(sunUS.is.weekend()).toBe(true);
			expect(monUS.is.weekday()).toBe(true);

			// Saudi Arabia (ar-SA): Friday (5) and Saturday (6) are weekend; Sunday (7) is weekday
			const friSA = new Tempo('2026-06-12', { locale: 'ar-SA' });
			const satSA = new Tempo('2026-06-13', { locale: 'ar-SA' });
			const sunSA = new Tempo('2026-06-14', { locale: 'ar-SA' });

			expect(friSA.is.weekend()).toBe(true);
			expect(friSA.is.weekday()).toBe(false);
			expect(satSA.is.weekend()).toBe(true);
			expect(sunSA.is.weekend()).toBe(false);
			expect(sunSA.is.weekday()).toBe(true);
		});

		it('today(), past(), and future() evaluate dynamically against now', () => {
			const now = new Tempo();
			const yesterday = now.subtract({ days: 1 });
			const tomorrow = now.add({ days: 1 });

			expect(now.is.today()).toBe(true);
			expect(yesterday.is.today()).toBe(false);
			expect(tomorrow.is.today()).toBe(false);

			expect(yesterday.is.past()).toBe(true);
			expect(yesterday.is.future()).toBe(false);

			expect(tomorrow.is.future()).toBe(true);
			expect(tomorrow.is.past()).toBe(false);
		});

		it('dst() detects Daylight Saving Time across hemispheres and UTC', () => {
			// Southern hemisphere: Sydney observes AEDT (+11) in Jan, AEST (+10) in Jul
			expect(new Tempo('2026-01-15T12:00:00', { timeZone: 'Australia/Sydney' }).is.dst()).toBe(true);
			expect(new Tempo('2026-07-15T12:00:00', { timeZone: 'Australia/Sydney' }).is.dst()).toBe(false);

			// Northern hemisphere: New York observes EDT (-4) in Jul, EST (-5) in Jan
			expect(new Tempo('2026-07-15T12:00:00', { timeZone: 'America/New_York' }).is.dst()).toBe(true);
			expect(new Tempo('2026-01-15T12:00:00', { timeZone: 'America/New_York' }).is.dst()).toBe(false);

			// Non-DST zone: UTC is never in DST
			expect(new Tempo('2026-01-15T12:00:00Z', { timeZone: 'UTC' }).is.dst()).toBe(false);
			expect(new Tempo('2026-07-15T12:00:00Z', { timeZone: 'UTC' }).is.dst()).toBe(false);
		});
	});

	describe('invalid operands', () => {
		it('returns false on invalid Tempo instances without throwing', () => {
			const bad = new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Strict, timeZone: 'Invalid/Zone', catch: true, silent: true });
			const good = new Tempo('2026-06-15T12:00:00Z');

			expect(bad.isValid).toBe(false);
			expect(bad.is.before(good)).toBe(false);
			expect(bad.is.after(good)).toBe(false);
			expect(bad.is.same(good)).toBe(false);
			expect(bad.is.sameOrBefore(good)).toBe(false);
			expect(bad.is.sameOrAfter(good)).toBe(false);
			expect(bad.is.between('2026-01-01', '2026-12-31')).toBe(false);
			expect(bad.is.leapYear()).toBe(false);
			expect(bad.is.weekend()).toBe(false);
			expect(bad.is.weekday()).toBe(false);
			expect(bad.is.today()).toBe(false);
			expect(bad.is.past()).toBe(false);
			expect(bad.is.future()).toBe(false);
			expect(bad.is.dst()).toBe(false);

			// Valid instance compared to invalid operand
			expect(good.is.before(bad)).toBe(false);
			expect(good.is.after(bad)).toBe(false);
			expect(good.is.same(bad)).toBe(false);
			expect(good.is.between(bad, '2026-12-31')).toBe(false);
			expect(good.is.between('2026-01-01', bad)).toBe(false);
		});

		it('returns false without throwing on deferred malformed operands and invalid frame calendars', () => {
			const deferredBad = new Tempo('2026-06-15T99:00:00+00:00[UTC]', { mode: Tempo.enums.MODE.Defer });
			const good = new Tempo('2026-06-15T12:00:00Z');
			const sameDay = new Tempo('2026-06-15T18:00:00Z');

			expect(Tempo.equals(deferredBad, good)).toBe(false);
			expect(Tempo.equals(good, deferredBad)).toBe(false);
			expect(deferredBad.is.same(good)).toBe(false);
			expect(good.is.same(deferredBad)).toBe(false);
			expect(deferredBad.is.weekend()).toBe(false);

			expect(good.is.same(sameDay, { unit: 'day', calendar: 'not-a-calendar' })).toBe(false);
			expect(good.is.same(sameDay, { unit: 'day', calendar: 'iso8601' })).toBe(true);
		});
	});

	describe('custom predicates via config.registry.predicates', () => {
		it('binds zero-arg and parameterized predicates with sandbox isolation', () => {
			const BizTempo = Tempo.extend({
				registry: {
					predicates: {
						businessHour: (t) => t.is.weekday() && t.hh >= 9 && t.hh < 17,
						olderThan: (t, years: number) => t.is.before(new Tempo().subtract({ years })),
						truthyCheck: (t) => (t.yy as any), // coerced to boolean
					},
				},
			});

			const mondayMorning = new BizTempo('2026-06-15T10:30:00', { locale: 'en-US' });
			const mondayNight = new BizTempo('2026-06-15T21:00:00', { locale: 'en-US' });
			const saturdayMorning = new BizTempo('2026-06-13T10:30:00', { locale: 'en-US' });
			const ancient = new BizTempo('1990-01-01');
			const bad = new BizTempo('2024-01-01', { mode: Tempo.enums.MODE.Strict, timeZone: 'Invalid/Zone', catch: true, silent: true });

			expect((mondayMorning.is as any).businessHour()).toBe(true);
			expect((mondayNight.is as any).businessHour()).toBe(false);
			expect((saturdayMorning.is as any).businessHour()).toBe(false);
			expect((ancient.is as any).olderThan(20)).toBe(true);
			expect((mondayMorning.is as any).olderThan(20)).toBe(false);
			expect((mondayMorning.is as any).truthyCheck()).toBe(true);
			expect((bad.is as any).businessHour()).toBe(false);

			// Does not leak onto global Tempo
			const globalInstance = new Tempo('2026-06-15T10:30:00');
			expect((globalInstance.is as any).businessHour).toBeUndefined();
		});

		it('locks core relational operators, rejects unsafe keys, and allows shadowing pure state predicates per sandbox', () => {
			const FourDayWeekTempo = Tempo.extend({
				registry: {
					predicates: {
						before: () => true,
						between: () => true,
						weekend: (t) => [5, 6, 7].includes(t.dow), // 4-day workweek (Fri–Sun weekend)
						['__proto__']: () => true,
						constructor: () => true,
						validCustom: () => true,
					},
				},
			});

			// 2026-06-12 = Friday, 2026-06-15 = Monday
			const friday = new FourDayWeekTempo('2026-06-12T10:00:00Z', { locale: 'en-US' });
			const monday = new FourDayWeekTempo('2026-06-15T10:00:00Z', { locale: 'en-US' });

			// Core relational operators cannot be overwritten
			expect(monday.is.before('2026-06-14T10:00:00Z')).toBe(false);
			expect(monday.is.between('2026-06-01T00:00:00Z', '2026-06-10T00:00:00Z')).toBe(false);

			// Pure state predicates CAN be shadowed per sandbox (and weekday() stays in sync!)
			expect(friday.is.weekend()).toBe(true);
			expect(friday.is.weekday()).toBe(false);
			expect(monday.is.weekend()).toBe(false);
			expect(monday.is.weekday()).toBe(true);
			expect((monday.is as any).validCustom()).toBe(true);

			// Global Tempo retains default locale weekend (Friday is a weekday in en-US)
			expect(new Tempo('2026-06-12T10:00:00Z', { locale: 'en-US' }).is.weekend()).toBe(false);
		});
	});

	describe('Term selector comparisons (#term & #term.<prop>)', () => {
		it('compares term spans with #term and single fields with #term.<prop>', () => {
			const q1_2026_a = new Tempo('2026-01-15T00:00:00Z');
			const q1_2026_b = new Tempo('2026-03-15T00:00:00Z');
			const q2_2026 = new Tempo('2026-04-15T00:00:00Z');
			const q1_2027 = new Tempo('2027-01-31T00:00:00Z');

			// Span equality (same occurrence, including year)
			expect(q1_2026_a.is.same(q1_2026_b, '#quarter')).toBe(true);
			expect(q1_2026_a.is.same(q1_2026_b, '#qtr')).toBe(true);
			expect(q1_2026_a.is.same(q2_2026, '#quarter')).toBe(false);
			expect(q1_2026_a.is.same(q1_2027, '#quarter')).toBe(false);

			// Property equality (year-agnostic for .key / .label)
			expect(q1_2026_a.is.same(q1_2027, '#quarter.key')).toBe(true);
			expect(q1_2026_a.is.same(q1_2027, '#qtr.key')).toBe(true);
			expect(q1_2026_a.is.same(q2_2026, '#quarter.key')).toBe(false);

			// Single-argument shorthand compares against now
			expect(new Tempo().is.same('#quarter')).toBe(true);
		});

		it('supports span ordering with before/after/sameOr* and rejects #term.<prop>', () => {
			const q1_2026 = new Tempo('2026-01-15T00:00:00Z');
			const q1_2026_late = new Tempo('2026-03-15T00:00:00Z');
			const q2_2026 = new Tempo('2026-04-15T00:00:00Z');

			expect(q1_2026.is.before(q2_2026, '#quarter')).toBe(true);
			expect(q2_2026.is.after(q1_2026, '#quarter')).toBe(true);
			expect(q1_2026.is.before(q1_2026_late, '#quarter')).toBe(false);
			expect(q1_2026.is.sameOrBefore(q1_2026_late, '#quarter')).toBe(true);
			expect(q1_2026.is.sameOrAfter(q1_2026_late, '#quarter')).toBe(true);
			expect(q2_2026.is.sameOrAfter(q1_2026, '#quarter')).toBe(true);
			expect(q1_2026.is.sameOrBefore(q2_2026, '#quarter')).toBe(true);

			// Ordering on #term.<prop> returns false to avoid alphabetical traps
			expect(q1_2026.is.before(q2_2026, '#quarter.key')).toBe(false);
			expect(q2_2026.is.after(q1_2026, '#quarter.key')).toBe(false);
		});

		it('returns false safely for unknown terms, missing props, or deep nested paths', () => {
			const t = new Tempo('2026-01-15T00:00:00Z');
			expect(t.is.same('#nonexistent')).toBe(false);
			expect(t.is.same(t, '#quarter.missing')).toBe(false);
			expect(t.is.same(t, '#quarter.span.remaining')).toBe(false);
		});
	});
});
