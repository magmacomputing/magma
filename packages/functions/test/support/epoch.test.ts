import { Temporal } from '@js-temporal/polyfill';
import {
	toEpochSeconds,
	fromEpochSeconds,
	toEpochMicroseconds,
	fromEpochMicroseconds,
} from '../../src/support/epoch.js';

describe('epoch seconds & microseconds helpers', () => {
	it('converts positive timestamps across Temporal, Date, ISO string, and Tempo-like inputs', () => {
		const inst = Temporal.Instant.from('2026-12-02T05:00:00.123456789Z');
		const zdt = inst.toZonedDateTimeISO('Australia/Sydney');
		const expectedSec = 1_796_187_600;
		const expectedUs = 1_796_187_600_123_456n;

		expect(toEpochSeconds(inst)).toBe(expectedSec);
		expect(toEpochSeconds(zdt)).toBe(expectedSec);
		expect(toEpochSeconds({ zdt })).toBe(expectedSec);
		expect(toEpochSeconds('2026-12-02T05:00:00.123456789Z')).toBe(expectedSec);
		expect(toEpochSeconds(new Date('2026-12-02T05:00:00.123Z'))).toBe(expectedSec);

		expect(toEpochMicroseconds(inst)).toBe(expectedUs);
		expect(toEpochMicroseconds(zdt)).toBe(expectedUs);
		expect(toEpochMicroseconds({ zdt })).toBe(expectedUs);
	});

	it('floors negative pre-1970 sub-unit timestamps toward negative infinity', () => {
		const halfSecBefore = Temporal.Instant.fromEpochNanoseconds(-500_000_000n);
		expect(toEpochSeconds(halfSecBefore)).toBe(-1);
		expect(toEpochMicroseconds(halfSecBefore)).toBe(-500_000n);

		const halfUsBefore = Temporal.Instant.fromEpochNanoseconds(-500n);
		expect(toEpochSeconds(halfUsBefore)).toBe(-1);
		expect(toEpochMicroseconds(halfUsBefore)).toBe(-1n);

		const exactSecBefore = Temporal.Instant.fromEpochNanoseconds(-2_000_000_000n);
		expect(toEpochSeconds(exactSecBefore)).toBe(-2);
		expect(toEpochMicroseconds(exactSecBefore)).toBe(-2_000_000n);
	});

	it('constructs Temporal.Instant from integer, fractional, and bigint epoch seconds', () => {
		expect(fromEpochSeconds(0).toString()).toBe('1970-01-01T00:00:00Z');
		expect(fromEpochSeconds(1_796_187_600).toString()).toBe('2026-12-02T05:00:00Z');
		expect(fromEpochSeconds(1_796_187_600n).toString()).toBe('2026-12-02T05:00:00Z');
		expect(fromEpochSeconds(1_700_000_000.5).epochMilliseconds).toBe(1_700_000_000_500);
		expect(fromEpochSeconds(-1).toString()).toBe('1969-12-31T23:59:59Z');
	});

	it('constructs Temporal.Instant from bigint and number epoch microseconds without overflow', () => {
		const farFutureUs = 10_000_000_000_000_000n; // ~year 2286 (> Number.MAX_SAFE_INTEGER)
		const inst = fromEpochMicroseconds(farFutureUs);
		expect(toEpochMicroseconds(inst)).toBe(farFutureUs);

		expect(fromEpochMicroseconds(1_796_187_600_123_456).epochNanoseconds).toBe(1_796_187_600_123_456_000n);
		expect(fromEpochMicroseconds(-1_000_000n).toString()).toBe('1969-12-31T23:59:59Z');
	});

	it('preserves exact fractional millisecond precision and negative values close to zero', () => {
		expect(toEpochMicroseconds(2.3)).toBe(2300n);
		expect(toEpochSeconds(999.9999999)).toBe(0);
		expect(toEpochMicroseconds(0.0009999)).toBe(0n);
		expect(toEpochSeconds(-1e-17)).toBe(-1);
		expect(toEpochMicroseconds(-1e-17)).toBe(-1n);
	});

	it('rejects non-finite numbers and invalid Dates with RangeError', () => {
		expect(() => fromEpochSeconds(Number.NaN)).toThrow(RangeError);
		expect(() => fromEpochSeconds(Number.POSITIVE_INFINITY)).toThrow(RangeError);
		expect(() => fromEpochMicroseconds(Number.NaN)).toThrow(RangeError);
		expect(() => toEpochSeconds(new Date(Number.NaN))).toThrow(RangeError);
	});
});
