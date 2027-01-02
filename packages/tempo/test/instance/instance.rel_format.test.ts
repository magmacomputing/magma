import { Tempo } from '#tempo';

describe('{relDay} / {relTime} tokens and FORMAT preset fallback', () => {
	const anchor = new Tempo('2026-06-15T12:00:00Z', { timeZone: 'UTC', locale: 'en-US' });

	it('formats {relDay} relative to { anchor } across all day buckets', () => {
		expect(new Tempo('2026-06-15T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('Today');
		expect(new Tempo('2026-06-14T09:00:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('Yesterday');
		expect(new Tempo('2026-06-16T16:15:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('Tomorrow');
		expect(new Tempo('2026-06-12T08:00:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('Last Friday');
		expect(new Tempo('2026-06-19T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('Friday');
		expect(new Tempo('2026-06-25T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' }).format('{relDay}', { anchor })).toBe('06/25/2026');
	});

	it('formats {relTime} with localized clock time within ±6 days and date-only at ≥ 7 days', () => {
		const sameDay = new Tempo('2026-06-15T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' });
		expect(sameDay.format('{relTime}', { anchor })).toMatch(/^Today at 2:30\sPM$/);
		expect(sameDay.format('relTime', { anchor })).toMatch(/^Today at 2:30\sPM$/);

		const far = new Tempo('2026-06-25T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' });
		expect(far.format('{relTime}', { anchor })).toBe('06/25/2026');
	});

	it('exposes t.fmt.relDay and t.fmt.relTime presets anchored to now', () => {
		const now = new Tempo(undefined, { locale: 'en-US' });
		expect(now.fmt.relDay).toBe('Today');
		expect(now.fmt.relTime).toMatch(/^Today at /);
	});

	it('composes {relDay} inside custom templates and applies modifiers', () => {
		const t = new Tempo('2026-06-15T14:30:00Z', { timeZone: 'UTC', locale: 'en-US' });
		expect(t.format('{relDay:upper} · {hh}:{mi}', { anchor })).toBe('TODAY · 14:30');
	});

	it('expands FORMAT presets inside braces while preserving existing token precedence', () => {
		const t = new Tempo('2027-01-01T08:32:09Z', { timeZone: 'UTC' });
		expect(t.format('{weekTime}')).toBe(t.format('weekTime'));
		expect(t.format('At {weekTime} ({tz})')).toBe('At Fri, 2027-Jan-01 08:32:09 (UTC)');
		expect(t.format('{weekTime:upper}')).toBe('FRI, 2027-JAN-01 08:32:09');
		// Existing {time} token takes precedence over enums.FORMAT.time
		expect(t.format('{time}')).toBe('08:32:09');
	});

	it('guards against circular references in custom registry.formats', () => {
		const t = new Tempo('2027-01-01T08:32:09Z', {
			timeZone: 'UTC',
			registry: {
				formats: {
					loopA: '{loopB}',
					loopB: '{loopA}',
				},
			},
		});
		expect(t.format('{loopA}')).toBe('{loopA}');
	});

	it('preserves instant semantics for offset-bearing anchor strings', () => {
		const t = new Tempo('2026-06-16T01:00:00Z', { timeZone: 'UTC', locale: 'en-US' });
		// 2026-06-15T23:00:00-02:00 and hour-only -02 are 2026-06-16T01:00:00Z (Today)
		expect(t.format('{relDay}', { anchor: '2026-06-15T23:00:00-02:00' })).toBe('Today');
		expect(t.format('{relDay}', { anchor: '2026-06-15T23:00:00-02' })).toBe('Today');
		expect(t.format('{relDay}', { anchor: '2026-06-15T23:00:00Z' })).toBe('Tomorrow');
		// Calendar-only annotation must parse as PlainDate, not throw as ZonedDateTime
		expect(t.format('{relDay}', { anchor: '2026-06-15[u-ca=hebrew]' })).toBe('Tomorrow');
	});

	it('applies auto-meridiem preprocessing to nested FORMAT presets', () => {
		const t = new Tempo('2026-06-15T14:30:00Z', {
			timeZone: 'UTC',
			registry: {
				formats: {
					clock: '{h12}:{mi}',
					label: '{clock} {mer:upper}',
				},
			},
		});
		expect(t.format('{clock}')).toBe(t.format('clock'));
		expect(t.format('Time: {clock}')).toMatch(/Time: 02:30pm/i);
		// Explicit outer {mer} suppresses auto-meridiem inside nested preset
		expect(t.format('{clock} {mer:upper}')).toBe('02:30 PM');
		expect(t.format('label')).toBe('02:30 PM');
		expect(t.format('{label}')).toBe('02:30 PM');
		// Auto-inserted meridiem in outer template does not suppress auto-meridiem inside nested preset
		expect(t.format('{h12} / {clock}')).toMatch(/^02pm \/ 02:30pm$/i);
	});

	it('does not permanently memoize t.fmt.relDay across midnight', () => {
		vi.useFakeTimers();
		try {
			vi.setSystemTime(new Date('2026-06-15T23:59:00Z'));
			const t = new Tempo('2026-06-15T12:00:00Z', {
				timeZone: 'UTC',
				locale: 'en-US',
				registry: {
					formats: {
						status: '{relDay}',
					},
				},
			});
			expect(t.fmt.relDay).toBe('Today');
			expect(t.fmt.status).toBe('Today');

			vi.setSystemTime(new Date('2026-06-16T00:01:00Z'));
			expect(t.fmt.relDay).toBe('Yesterday');
			expect(t.fmt.status).toBe('Yesterday');

			// Also verify eager discovery (strict mode) does not memoize dynamic formats
			vi.setSystemTime(new Date('2026-06-15T23:59:00Z'));
			const strictT = new Tempo('2026-06-15T12:00:00Z', { timeZone: 'UTC', locale: 'en-US', mode: 'strict' });
			expect(strictT.fmt.relDay).toBe('Today');
			vi.setSystemTime(new Date('2026-06-16T00:01:00Z'));
			expect(strictT.fmt.relDay).toBe('Yesterday');
		} finally {
			vi.useRealTimers();
		}
	});

	it('allows overriding {relDay} / {relTime} via registry.tokens', () => {
		const t = new Tempo('2026-06-15T14:30:00Z', {
			timeZone: 'UTC',
			registry: {
				tokens: {
					relDay: () => 'CustomDay',
					relTime: () => 'CustomTime',
				},
			},
		});
		expect(t.format('{relDay}', { anchor })).toBe('CustomDay');
		expect(t.format('{relTime}', { anchor })).toBe('CustomTime');
	});
});
