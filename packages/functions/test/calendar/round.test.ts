import { roundToMonth, roundToYear } from '../../src/calendar/round.js';

describe('tempo-fns: calendar/round (roundToMonth & roundToYear)', () => {
	describe('roundToMonth()', () => {
		it('rounds at exact nanosecond midpoint for 28-, 29-, 30-, and 31-day months', () => {
			// Feb 2026 (28 days): midpoint is Feb 15 00:00:00Z
			expect(roundToMonth('2026-02-14T23:59:59Z').toPlainDate().toString()).toBe('2026-02-01');
			expect(roundToMonth('2026-02-15T00:00:00Z').toPlainDate().toString()).toBe('2026-03-01');

			// Feb 2024 (29 days, leap year): midpoint is Feb 15 12:00:00Z
			expect(roundToMonth('2024-02-15T11:59:59Z').toPlainDate().toString()).toBe('2024-02-01');
			expect(roundToMonth('2024-02-15T12:00:00Z').toPlainDate().toString()).toBe('2024-03-01');

			// Apr 2026 (30 days): midpoint is Apr 16 00:00:00Z
			expect(roundToMonth('2026-04-15T23:59:59Z').toPlainDate().toString()).toBe('2026-04-01');
			expect(roundToMonth('2026-04-16T00:00:00Z').toPlainDate().toString()).toBe('2026-05-01');

			// Jan 2026 (31 days): midpoint is Jan 16 12:00:00Z
			expect(roundToMonth('2026-01-16T11:59:59Z').toPlainDate().toString()).toBe('2026-01-01');
			expect(roundToMonth('2026-01-16T12:00:00Z').toPlainDate().toString()).toBe('2026-02-01');
		});

		it('supports floor, trunc, and ceil rounding modes', () => {
			expect(roundToMonth('2026-06-28T20:00:00Z', 'floor').toPlainDate().toString()).toBe('2026-06-01');
			expect(roundToMonth('2026-06-28T20:00:00Z', 'trunc').toPlainDate().toString()).toBe('2026-06-01');
			expect(roundToMonth('2026-06-01T00:00:01Z', 'ceil').toPlainDate().toString()).toBe('2026-07-01');
			// Exact boundary stays on boundary for ceil
			expect(roundToMonth('2026-06-01T00:00:00Z', 'ceil').toPlainDate().toString()).toBe('2026-06-01');
		});

		it('normalizes next boundary to startOfDay when current month starts on a skipped midnight', () => {
			// America/Asuncion skipped 2017-10-01T00:00 (started at 01:00); Nov 1 should still be 00:00
			const next = roundToMonth('2017-10-15T12:00[America/Asuncion]', 'ceil');
			expect(next.toPlainDate().toString()).toBe('2017-11-01');
			expect(next.hour).toBe(0);
			expect(next.minute).toBe(0);
		});

		it('throws RangeError on invalid rounding mode', () => {
			expect(() => roundToMonth('2026-06-15T00:00:00Z', 'invalid' as any)).toThrow(RangeError);
		});
	});

	describe('roundToYear()', () => {
		it('rounds at exact midpoint for common (365-day) and leap (366-day) years', () => {
			// Common year 2026 (365 days): midpoint is day 182.5 -> Jul 2 12:00:00Z
			expect(roundToYear('2026-07-02T11:59:59Z').toPlainDate().toString()).toBe('2026-01-01');
			expect(roundToYear('2026-07-02T12:00:00Z').toPlainDate().toString()).toBe('2027-01-01');

			// Leap year 2024 (366 days): midpoint is day 183 -> Jul 2 00:00:00Z
			expect(roundToYear('2024-07-01T23:59:59Z').toPlainDate().toString()).toBe('2024-01-01');
			expect(roundToYear('2024-07-02T00:00:00Z').toPlainDate().toString()).toBe('2025-01-01');
		});

		it('supports floor and ceil options object with timezone', () => {
			expect(roundToYear('2026-11-15', { mode: 'floor', timeZone: 'Australia/Sydney' }).toPlainDate().toString()).toBe('2026-01-01');
			expect(roundToYear('2026-01-02', { mode: 'ceil', timeZone: 'Australia/Sydney' }).toPlainDate().toString()).toBe('2027-01-01');
		});
	});
});
