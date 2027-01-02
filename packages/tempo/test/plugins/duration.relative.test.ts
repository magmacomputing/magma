import { Tempo } from '#tempo';

describe('Tempo.Duration.relative()', () => {
	it('formats future and past durations from t.until()', () => {
		const anchor = new Tempo('2026-06-15T12:00:00Z', { timeZone: 'UTC', locale: 'en-US' });
		expect(anchor.until('2026-06-17T12:00:00Z').relative()).toMatch(/in 2d/i);
		expect(anchor.until('2026-06-13T12:00:00Z').relative({ style: 'long' })).toBe('2 days ago');
	});

	it('formats standalone Tempo.duration() values and chains after .balance()', () => {
		expect(Tempo.duration('-PT3H').relative({ style: 'long', locale: 'en-US' })).toBe('3 hours ago');
		expect(
			Tempo.duration({ hours: 48 })
				.balance({ relativeTo: '2026-06-15' })
				.relative({ style: 'long', locale: 'en-US' }),
		).toBe('in 2 days');
	});

	it('handles zero and sub-second durations cleanly', () => {
		expect(Tempo.duration('PT0S').relative({ style: 'long', numeric: 'auto', locale: 'en-US' })).toBe('now');
		expect(Tempo.duration('PT0.5S').relative({ style: 'long', numeric: 'always', locale: 'en-US' })).toBe('in 0 seconds');
		expect(Tempo.duration('-PT0.5S').relative({ style: 'long', numeric: 'always', locale: 'en-US' })).toBe('0 seconds ago');
	});

	it('inherits locale and rtf config defaults from Tempo instance', () => {
		const t = new Tempo('2026-06-15T12:00:00Z', {
			timeZone: 'UTC',
			locale: 'en-US',
			intl: { relativeTimeFormat: { style: 'long' } },
		} as any);
		expect(t.until('2026-06-15T14:00:00Z').relative()).toBe('in 2 hours');
		expect(t.until('2026-06-15T14:00:00Z').relative({ locale: 'fr-FR' })).toMatch(/dans 2 heures/i);
	});
});
