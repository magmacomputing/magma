import { Tempo } from 'tempo-kit';
import { DialectsPlugin, DIALECT } from '../src/index.js';

describe('Unicode LDML Parsing', () => {
	Tempo.use(DialectsPlugin);

	it('parses standard ISO-like strings with explicit mask', () => {
		const t = Tempo.dialects.parse('2026-10-24 15:30:45', 'yyyy-MM-dd HH:mm:ss');
		expect(t.isValid).toBe(true);
		expect(t.yy).toBe(2026);
		expect(t.mm).toBe(10);
		expect(t.dd).toBe(24);
		expect(t.hh).toBe(15);
		expect(t.mi).toBe(30);
		expect(t.ss).toBe(45);
	});

	it('disambiguates between DMY and MDY dates', () => {
		const t1 = Tempo.fromFormat('04/05/2026', 'dd/MM/yyyy');
		const t2 = Tempo.fromFormat('04/05/2026', 'MM/dd/yyyy');

		expect(t1.dd).toBe(4);
		expect(t1.mm).toBe(5);

		expect(t2.dd).toBe(5);
		expect(t2.mm).toBe(4);
	});

	it('parses dates with textual month names', () => {
		const t = Tempo.fromFormat('24 October 2026', 'd MMMM yyyy');
		expect(t.isValid).toBe(true);
		expect(t.yy).toBe(2026);
		expect(t.mm).toBe(10);
		expect(t.dd).toBe(24);
	});

	it('parses dates with weekday names and abbreviations', () => {
		const t1 = Tempo.fromFormat('Saturday, October 24, 2026', 'EEEE, MMMM d, yyyy');
		expect(t1.isValid).toBe(true);
		expect(t1.yy).toBe(2026);
		expect(t1.mm).toBe(10);
		expect(t1.dd).toBe(24);

		const t2 = Tempo.fromFormat('Sat, 24 Oct 2026', 'EEE, d MMM yyyy');
		expect(t2.isValid).toBe(true);
		expect(t2.yy).toBe(2026);
		expect(t2.mm).toBe(10);
		expect(t2.dd).toBe(24);

		const t3 = Tempo.fromFormat('Sat, 24 Oct 2026', 'EE, d MMM yyyy');
		expect(t3.isValid).toBe(true);
		expect(t3.dd).toBe(24);

		const t4 = Tempo.fromFormat('2026-05', 'yyyy-DD');
		expect(t4.isValid).toBe(true);
		expect(t4.mm).toBe(1);
		expect(t4.dd).toBe(5);

		const t5 = Tempo.fromFormat('2026-01-06', 'YYYY-ww-ee');
		expect(t5.isValid).toBe(true);
		expect(t5.yy).toBe(2026);

		const t6 = Tempo.fromFormat('2026-1-6', 'Y-w-e');
		expect(t6.isValid).toBe(true);
		expect(t6.yy).toBe(2026);
	});

	it('returns invalid when LDML textual month is unrecognized', () => {
		const t = Tempo.fromFormat('24 NotAMonth 2026', 'dd MMMM yyyy', { error: 'catch' });
		expect(t.isValid).toBe(false);
	});

	it('parses 1-24 hour tokens (k, kk) and normalizes 24 to 0, rejecting invalid hours', () => {
		const t1 = Tempo.fromFormat('2026-10-24 24:00', 'yyyy-MM-dd kk:mm');
		expect(t1.isValid).toBe(true);
		expect(t1.hh).toBe(0);

		const t2 = Tempo.fromFormat('2026-10-24 12:00', 'yyyy-MM-dd k:mm');
		expect(t2.isValid).toBe(true);
		expect(t2.hh).toBe(12);

		const t3 = Tempo.fromFormat('2026-10-24 00:00', 'yyyy-MM-dd kk:mm', { error: 'catch' });
		expect(t3.isValid).toBe(false);

		const t4 = Tempo.fromFormat('2026-10-24 25:00', 'yyyy-MM-dd kk:mm', { error: 'catch' });
		expect(t4.isValid).toBe(false);
	});

	it('parses timezone offsets with Z and ZZZZZ tokens', () => {
		const t1 = Tempo.fromFormat('2026-10-24 15:30:45 +05:00', 'yyyy-MM-dd HH:mm:ss Z');
		expect(t1.isValid).toBe(true);
		expect(t1.toDateTime().offset).toBe('+05:00');

		const t2 = Tempo.fromFormat('2026-10-24 15:30:45 Z', 'yyyy-MM-dd HH:mm:ss Z');
		expect(t2.isValid).toBe(true);
		expect(t2.toDateTime().offset).toBe('+00:00');

		const t3 = Tempo.fromFormat('2026-10-24 15:30:45 GMT+05:00', 'yyyy-MM-dd HH:mm:ss ZZZZ');
		expect(t3.isValid).toBe(true);
		expect(t3.toDateTime().offset).toBe('+05:00');
	});

	it('matches first candidate format across array of masks without logging errors for rejected candidates', () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
		try {
			const masks = ['yyyy-MM-dd', 'dd/MM/yyyy', 'MM/dd/yyyy'];
			const t1 = Tempo.dialects.fromFormats('2026-10-24', masks);
			const t2 = Tempo.dialects.fromFormats('24/10/2026', masks);
			const t3 = Tempo.fromFormats('24/10/2026 15:30', [
				'yyyy-MM-dd HH:mm',
				'dd/MM/yyyy HH:mm',
			]);

			expect(t1.isValid).toBe(true);
			expect(t1.dd).toBe(24);
			expect(t1.mm).toBe(10);

			expect(t2.isValid).toBe(true);
			expect(t2.dd).toBe(24);
			expect(t2.mm).toBe(10);

			expect(t3.isValid).toBe(true);
			expect(t3.dd).toBe(24);
			expect(t3.mm).toBe(10);
			expect(t3.hh).toBe(15);
			expect(t3.mi).toBe(30);
			expect(t3.config.silent).not.toBe(true);

			expect(errorSpy).not.toHaveBeenCalled();
			expect(warnSpy).not.toHaveBeenCalled();
		} finally {
			errorSpy.mockRestore();
			warnSpy.mockRestore();
		}
	});

	it('does not reinterpret rejected Oracle candidates as LDML in fromFormats', () => {
		const rejected = Tempo.fromFormats('1ON', ['MON'], { error: 'catch', silent: true });
		expect(rejected.isValid).toBe(false);

		const valid = Tempo.fromFormats('JAN', ['MON'], { error: 'catch', silent: true });
		expect(valid.isValid).toBe(true);
		expect(valid.mm).toBe(1);
	});

	it('infers dialect per mask across mixed-dialect candidate arrays in both fromFormats entrypoints even when config.dialect is set', () => {
		const masks = ['yyyy-MM-dd', '%d/%m/%Y'];
		const tShim = Tempo.fromFormats('29/11/2026', masks);
		const tNs = Tempo.dialects.fromFormats('29/11/2026', masks);

		Tempo.init({ dialect: 'ldml' });
		try {
			const tShimWithConfig = Tempo.fromFormats('29/11/2026', masks);
			const tNsWithConfig = Tempo.dialects.fromFormats('29/11/2026', masks);

			for (const t of [tShim, tNs, tShimWithConfig, tNsWithConfig]) {
				expect(t.isValid).toBe(true);
				expect(t.yy).toBe(2026);
				expect(t.mm).toBe(11);
				expect(t.dd).toBe(29);
			}
		} finally {
			Tempo.init();
		}
	});

	it('parses quoted LDML literal braces and native braced masks via fromFormats when dialect is omitted', () => {
		const tQuoted = Tempo.fromFormats('{dd} 2026-11-29', ["'{dd}' yyyy-MM-dd"]);
		expect(tQuoted.isValid).toBe(true);
		expect(tQuoted.yy).toBe(2026);
		expect(tQuoted.mm).toBe(11);
		expect(tQuoted.dd).toBe(29);

		const tNative = Tempo.fromFormats('2026-10-24', ['{yyyy}-{mm}-{dd}']);
		expect(tNative.isValid).toBe(true);
		expect(tNative.yy).toBe(2026);
		expect(tNative.mm).toBe(10);
		expect(tNative.dd).toBe(24);

		// Format and parse agree on quote-wrapped braced literals when dialect is ''
		const formatted = tQuoted.format("'{dd}' yyyy-MM-dd", { dialect: '' } as any);
		expect(formatted).toBe('{dd} 2026-11-29');
	});

	it('preserves FormatMask diagnostics and evaluates option suppliers once in fromFormats', () => {
		const tMask = Tempo.fromFormats('2026-10-24', ['yyyy-MM-dd']);
		expect(tMask.isValid).toBe(true);
		expect((tMask as any).parse?.result?.some((r: any) => r.match === 'FormatMask')).toBe(true);

		let calls = 0;
		const tzSupplier = () => (calls++ === 0 ? 'UTC' : '-05:00');
		const tSup = Tempo.fromFormats('2026-01-24 12:00', ['yyyy-MM-dd HH:mm'], {
			timeZone: tzSupplier,
			cache: false,
		});
		expect(tSup.isValid).toBe(true);
		expect(tSup.hh).toBe(12);
		expect(tSup.format('{hh}')).toBe('12');
	});

	it('parses week of year and validates week limits for the given year', () => {
		const validWeek = Tempo.fromFormat('2025-52-1', 'yyyy-ww-e');
		expect(validWeek.isValid).toBe(true);
		expect(validWeek.yy).toBe(2025);

		// 2025 has 52 ISO weeks, so week 53 rolls into 2026 and should be rejected
		const invalidWeek = Tempo.fromFormat('2025-53-1', 'yyyy-ww-e', { error: 'catch', silent: true });
		expect(invalidWeek.isValid).toBe(false);
	});

	it('parses day of year (DDD) and ordinal day (Do)', () => {
		const tDoy = Tempo.fromFormat('2026-297', 'yyyy-DDD');
		expect(tDoy.isValid).toBe(true);
		expect(tDoy.yy).toBe(2026);
		expect(tDoy.mm).toBe(10);
		expect(tDoy.dd).toBe(24);

		const tOrd = Tempo.fromFormat('24th October 2026', 'Do MMMM yyyy');
		expect(tOrd.isValid).toBe(true);
		expect(tOrd.yy).toBe(2026);
		expect(tOrd.mm).toBe(10);
		expect(tOrd.dd).toBe(24);
	});

	it('parses quarter tokens (Q, QQ, QQQ, QQQQ)', () => {
		const t1 = Tempo.fromFormat('2026-4', 'yyyy-Q');
		expect(t1.isValid).toBe(true);
		expect(t1.yy).toBe(2026);
		expect(t1.mm).toBe(10);

		const t2 = Tempo.fromFormat('2026-02', 'yyyy-QQ');
		expect(t2.isValid).toBe(true);
		expect(t2.yy).toBe(2026);
		expect(t2.mm).toBe(4);

		const t3 = Tempo.fromFormat('2026-Q3', 'yyyy-QQQ');
		expect(t3.isValid).toBe(true);
		expect(t3.yy).toBe(2026);
		expect(t3.mm).toBe(7);

		// Quarter-only mask leaves day at 1 (start of quarter) rather than today.day
		const tQtrOnly = Tempo.dialects.parse('Q2', 'QQQ');
		expect(tQtrOnly.isValid).toBe(true);
		expect(tQtrOnly.mm).toBe(4);
		expect(tQtrOnly.dd).toBe(1);
	});

	it('parses LDML with custom calendar option converting from ISO', () => {
		const parsed = Tempo.dialects.parse('2026-10-24 12:00:00', 'yyyy-MM-dd HH:mm:ss', { calendar: 'hebrew' });
		expect(parsed.isValid).toBe(true);
		expect(parsed.zdt.calendarId).toBe('hebrew');
	});

	it('parses era tokens (G, GGGG) and normalizes BC to ISO astronomical years', () => {
		const tBc = Tempo.fromFormat('0001-05-15 BC', 'yyyy-MM-dd G');
		expect(tBc.isValid).toBe(true);
		expect(tBc.yy).toBe(0); // 1 BC is ISO year 0
		expect(tBc.mm).toBe(5);
		expect(tBc.dd).toBe(15);

		const tBcLong = Tempo.fromFormat('0002-05-15 Before Christ', 'yyyy-MM-dd GGGG');
		expect(tBcLong.isValid).toBe(true);
		expect(tBcLong.yy).toBe(-1); // 2 BC is ISO year -1

		const tAd = Tempo.fromFormat('2026-05-15 AD', 'yyyy-MM-dd G');
		expect(tAd.isValid).toBe(true);
		expect(tAd.yy).toBe(2026);
	});

	it('validates day-of-year against explicit month, day, weekday, and quarter in LDML', () => {
		// 2026-10-24 is DOY 297, Saturday (EEEE), Q4
		const tValid = Tempo.fromFormat('2026-10-24 297', 'yyyy-MM-dd D');
		expect(tValid.isValid).toBe(true);
		expect(tValid.yy).toBe(2026);
		expect(tValid.mm).toBe(10);
		expect(tValid.dd).toBe(24);

		// Month mismatch
		const tMonthMismatch = Tempo.fromFormat('2026-11-24 297', 'yyyy-MM-dd D', { error: 'catch', silent: true });
		expect(tMonthMismatch.isValid).toBe(false);

		// Day mismatch
		const tDayMismatch = Tempo.fromFormat('2026-10-25 297', 'yyyy-MM-dd D', { error: 'catch', silent: true });
		expect(tDayMismatch.isValid).toBe(false);

		// Weekday validation with DOY
		const tWeekdayValid = Tempo.fromFormat('2026-297 Saturday', 'yyyy-D EEEE');
		expect(tWeekdayValid.isValid).toBe(true);
		expect(tWeekdayValid.dd).toBe(24);

		const tWeekdayMismatch = Tempo.fromFormat('2026-297 Monday', 'yyyy-D EEEE', { error: 'catch', silent: true });
		expect(tWeekdayMismatch.isValid).toBe(false);

		// Quarter validation with DOY
		const tQuarterValid = Tempo.fromFormat('2026-297 Q4', 'yyyy-D QQQ');
		expect(tQuarterValid.isValid).toBe(true);

		const tQuarterMismatch = Tempo.fromFormat('2026-297 Q1', 'yyyy-D QQQ', { error: 'catch', silent: true });
		expect(tQuarterMismatch.isValid).toBe(false);
	});
});
