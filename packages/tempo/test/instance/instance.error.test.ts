import { Tempo } from '#tempo';

describe('t.error structured parse failure info', () => {
	it('returns undefined when the instance is valid', () => {
		const ok = new Tempo('2026-06-15T12:00:00Z');
		expect(ok.isValid).toBe(true);
		expect(ok.error).toBeUndefined();
	});

	it('populates frozen error info when catch: true swallows a parse error', () => {
		const bad = new Tempo('2026-01-01', { mode: Tempo.enums.MODE.Strict, timeZone: 'Invalid/Zone', catch: true, silent: true });
		expect(bad.isValid).toBe(false);
		expect(bad.error).toBeDefined();
		expect(Object.isFrozen(bad.error)).toBe(true);
		expect(bad.error?.input).toBe('2026-01-01');
		expect(typeof bad.error?.explanation).toBe('string');
		expect(bad.error?.reason).toBe('invalid-timezone');
		expect(bad.error?.cause).toBeDefined();
	});

	it('populates error info when strict mode rejects an invalid term', () => {
		const bad = new Tempo('2026-01-01', { catch: true, silent: true }).set('#invalid.term');
		expect(bad.isValid).toBe(false);
		expect(bad.error).toBeDefined();
		expect(Object.isFrozen(bad.error)).toBe(true);
	});

	it('marks unrecognized string inputs invalid and populates t.error', () => {
		const bad = new Tempo('broken', { catch: true, silent: true });
		expect(bad.isValid).toBe(false);
		expect(bad.error).toBeDefined();
		expect(bad.error?.reason).toBe('unparseable');
		expect(bad.error?.input).toBe('broken');
		expect(Object.isFrozen(bad.error)).toBe(true);
	});
});

describe('t.since() enhancements', () => {
	it('supports calendarUnit boundary-based relative phrasing (day / month / year)', () => {
		const today = new Tempo('2026-06-15T01:00:00Z', { timeZone: 'UTC', locale: 'en-US' });
		const yesterdayLate = new Tempo('2026-06-14T23:00:00Z', { timeZone: 'UTC', locale: 'en-US' });
		const tomorrowEarly = new Tempo('2026-06-16T02:00:00Z', { timeZone: 'UTC', locale: 'en-US' });

		expect(today.since(yesterdayLate, { calendarUnit: 'day' })).toBe('yesterday');
		expect(today.since(tomorrowEarly, { calendarUnit: 'day' })).toBe('tomorrow');
		expect(today.since(new Tempo('2026-06-15T23:00:00Z', { timeZone: 'UTC', locale: 'en-US' }), { calendarUnit: 'day' })).toBe('today');

		// Month & year boundaries (1 day elapsed across boundary)
		expect(new Tempo('2026-02-01T00:00:00Z', { timeZone: 'UTC', locale: 'en-US' }).since(new Tempo('2026-01-31T23:00:00Z', { timeZone: 'UTC', locale: 'en-US' }), { calendarUnit: 'month' })).toBe('last month');
		expect(new Tempo('2027-01-01T00:00:00Z', { timeZone: 'UTC', locale: 'en-US' }).since(new Tempo('2026-12-31T23:00:00Z', { timeZone: 'UTC', locale: 'en-US' }), { calendarUnit: 'year' })).toBe('last year');
	});

	it('formats zero sub-second elapsed diff cleanly instead of raw zeros', () => {
		const t = new Tempo('2026-06-15T12:00:00Z', { timeZone: 'UTC', locale: 'en-US' });
		expect(t.since(t)).toBe('PT0S');
		expect(t.since(t, 'milliseconds')).not.toBe('000000000');
		expect(t.since(t, 'milliseconds')).toMatch(/^(?:in 0 ?(?:s|secs?|seconds?)|0 ?(?:s|secs?|seconds?) ago|now)$/i);
	});
});
