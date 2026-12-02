import { Tempo } from 'tempo-kit';
import { DstTerm, DST_KEYS } from '../src/term.dst.js';

describe('DstTerm (opt-in tempo-kit/terms/daylight)', () => {
	const DstTempo = Tempo.extend();
	DstTempo.use(DstTerm);

	it('exposes DST_KEYS on static term and resolved scope', () => {
		expect(DST_KEYS).toEqual(['DST', 'Standard']);
		expect(DstTerm.keys).toBe(DST_KEYS);

		const t = new DstTempo('2026-01-15T12:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
		expect((t.term as any).dst).toBe('DST');
		expect((t.term as any).daylight.keys).toBe(DST_KEYS);
	});

	it('resolves DST and Standard regimes with bounded TermSpan and transition metrics', () => {
		const summer = new DstTempo('2026-01-15T12:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
		const summerScope = (summer.term as any).daylight;

		expect(summerScope.key).toBe('DST');
		expect(summerScope.isDst).toBe(true);
		expect(summerScope.offset).toBe('+11:00');
		expect(summerScope.offsetSeconds).toBe(39_600);
		expect(summerScope.timeZone).toBe('Australia/Sydney');
		expect(typeof summerScope.abbreviation).toBe('string');
		expect(summerScope.span.start).not.toBeNull();
		expect(summerScope.span.end).not.toBeNull();
		expect(summerScope.span.progress).toBeGreaterThan(0);
		expect(summerScope.span.progress).toBeLessThan(1);
		expect(summerScope.span.remaining.days).toBeGreaterThan(0);

		const winter = new DstTempo('2026-07-15T12:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
		const winterScope = (winter.term as any).daylight;
		expect(winterScope.key).toBe('Standard');
		expect(winterScope.isDst).toBe(false);
		expect(winterScope.offset).toBe('+10:00');
		expect(winterScope.offsetSeconds).toBe(36_000);
	});

	it('returns OpenTermSpan with null endpoints for non-DST zones like UTC', () => {
		const utc = new DstTempo('2026-06-15T12:00:00Z', { timeZone: 'UTC' });
		const scope = (utc.term as any).daylight;

		expect(scope.key).toBe('Standard');
		expect(scope.isDst).toBe(false);
		expect(scope.offset).toBe('+00:00');
		expect(scope.offsetSeconds).toBe(0);
		expect(scope.span.start).toBeNull();
		expect(scope.span.end).toBeNull();
	});

	it('supports formatting tokens and #dst.> transition navigation', () => {
		const summer = new DstTempo('2026-01-15T12:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });
		expect(summer.format('{#dst}')).toBe('DST');
		expect(summer.format('{#daylight.offset}')).toBe('+11:00');

		// Jump to next regime (Standard Time starting 2026-04-05)
		const nextRegime = summer.set('#dst.>');
		expect((nextRegime.term as any).dst).toBe('Standard');
		expect(nextRegime.mm).toBe(4);
		expect(nextRegime.dd).toBe(5);
	});

	it('resolves Northern Hemisphere DST and exact transition boundary instants', () => {
		const nySummer = new DstTempo('2026-07-15T12:00:00', { timeZone: 'America/New_York', locale: 'en-US' });
		const nyWinter = new DstTempo('2026-01-15T12:00:00', { timeZone: 'America/New_York', locale: 'en-US' });

		expect((nySummer.term as any).dst).toBe('DST');
		expect((nySummer.term as any).daylight.offset).toBe('-04:00');
		expect((nyWinter.term as any).dst).toBe('Standard');
		expect((nyWinter.term as any).daylight.offset).toBe('-05:00');

		// Exact spring-forward transition instant in Australia/Sydney (2026-10-04T03:00:00+11:00)
		const atTransition = new DstTempo('2026-10-04T03:00:00+11:00[Australia/Sydney]');
		const justBefore = atTransition.subtract({ nanoseconds: 1 });
		expect((atTransition.term as any).dst).toBe('DST');
		expect((justBefore.term as any).dst).toBe('Standard');

		// Permanent offset change: Europe/Moscow switched permanently from +04:00 to +03:00 in Oct 2014
		const moscowDec2014 = new DstTempo('2014-12-15T12:00:00', { timeZone: 'Europe/Moscow' });
		expect((moscowDec2014.term as any).dst).toBe('Standard');
		expect((moscowDec2014.term as any).daylight.isDst).toBe(false);

		// Historical null-start transition: Asia/Dubai (pre-1920 LMT -> +04:00 permanent Standard Time)
		const dubai = new DstTempo('2026-06-15T12:00:00', { timeZone: 'Asia/Dubai' });
		expect((dubai.term as any).dst).toBe('Standard');
		expect((dubai.term as any).daylight.offset).toBe('+04:00');
		expect((dubai.term as any).daylight.isDst).toBe(false);
		expect((dubai.term as any).daylight.span.end).toBeNull();
	});

	it('supports chained and multi-step backward/forward slick navigation across DST boundaries', () => {
		const dec2026 = new DstTempo('2026-12-02T15:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });

		// Chained #dst.<1 must visit every regime in order (Standard -> DST -> Standard)
		const b1 = dec2026.set('#dst.<1');
		const b2 = b1.set('#dst.<1');
		const b3 = b2.set('#dst.<1');
		expect(b1.format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2026-04-05 Standard');
		expect(b2.format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2025-10-05 DST');
		expect(b3.format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2025-04-06 Standard');

		// Multi-step #dst.<2 and #dst.-2 match 2 chained steps
		expect(dec2026.set('#dst.<2').format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2025-10-05 DST');
		expect(dec2026.set('#dst.-2').format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2025-10-05 DST');

		// Chained #dst.+1 and multi-step #dst.+2 advance cleanly past exact boundaries
		const f1 = dec2026.set('#dst.+1');
		const f2 = f1.set('#dst.+1');
		expect(f1.format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2027-04-04 Standard');
		expect(f2.format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2027-10-03 DST');
		expect(dec2026.set('#dst.+2').format('{yyyy}-{mm}-{dd} {#dst}')).toBe('2027-10-03 DST');
	});
});
