import { Temporal } from '@js-temporal/polyfill';
import { startOfMonth, endOfMonth } from '../../src/calendar/monthBounds.js';

describe('startOfMonth & endOfMonth', () => {
	it('resolves Temporal.PlainYearMonth to PlainDate boundaries (leap & common years)', () => {
		const leapFeb = Temporal.PlainYearMonth.from('2024-02');
		expect(startOfMonth(leapFeb).toString()).toBe('2024-02-01');
		expect(endOfMonth(leapFeb).toString()).toBe('2024-02-29');

		const commonFeb = Temporal.PlainYearMonth.from('2025-02');
		expect(startOfMonth(commonFeb).toString()).toBe('2025-02-01');
		expect(endOfMonth(commonFeb).toString()).toBe('2025-02-28');
	});

	it('preserves Temporal.PlainDate and Temporal.PlainDateTime types', () => {
		const pd = Temporal.PlainDate.from('2026-04-15');
		expect(startOfMonth(pd).toString()).toBe('2026-04-01');
		expect(endOfMonth(pd).toString()).toBe('2026-04-30');

		const pdt = Temporal.PlainDateTime.from('2026-04-15T14:30:45');
		expect(startOfMonth(pdt).toString()).toBe('2026-04-01T00:00:00');
		expect(endOfMonth(pdt).toString()).toBe('2026-04-30T23:59:59.999999999');
	});

	it('resolves YYYY-MM strings to PlainDate boundaries', () => {
		expect(startOfMonth('2024-02').toString()).toBe('2024-02-01');
		expect(endOfMonth('2024-02').toString()).toBe('2024-02-29');
	});

	it('preserves timezone and DST safety for ZonedDateTime and Tempo-like wrappers', () => {
		const zdt = Temporal.ZonedDateTime.from('2026-10-15T12:00:00+11:00[Australia/Sydney]');
		const start = startOfMonth(zdt);
		const end = endOfMonth(zdt);

		// Oct 1 2026 is Standard (+10:00); Oct 31 2026 is DST (+11:00)
		expect(start.toString()).toBe('2026-10-01T00:00:00+10:00[Australia/Sydney]');
		expect(end.toString()).toBe('2026-10-31T23:59:59.999999999+11:00[Australia/Sydney]');
		// Adding 1ns to end lands cleanly on Nov 1 00:00:00
		expect(end.add({ nanoseconds: 1 }).toString()).toBe('2026-11-01T00:00:00+11:00[Australia/Sydney]');

		// Tempo-like duck-typed wrapper ({ zdt })
		const tempoLike = { zdt };
		expect(startOfMonth(tempoLike).toString()).toBe(start.toString());
		expect(endOfMonth(tempoLike).toString()).toBe(end.toString());
	});

	it('coerces ISO strings, JS Dates, and epoch timestamps using fallback timezone', () => {
		expect(startOfMonth('2026-07-19', 'UTC').toString()).toBe('2026-07-01T00:00:00+00:00[UTC]');
		expect(endOfMonth('2026-07-19', 'UTC').toString()).toBe('2026-07-31T23:59:59.999999999+00:00[UTC]');

		const d = new Date('2026-03-15T10:00:00Z');
		expect(startOfMonth(d).toString()).toBe('2026-03-01T00:00:00+00:00[UTC]');
		expect(endOfMonth(d).toString()).toBe('2026-03-31T23:59:59.999999999+00:00[UTC]');
	});
});
