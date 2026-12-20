import { Tempo } from 'tempo-kit';
import { format } from '#functions/format/index.js';

describe('format()', () => {
	it('formats all 7 Temporal types using native getter names', () => {
		const pd = Temporal.PlainDate.from('1957-05-20');
		expect(format(pd, '{year}-{month:2}-{day:2}')).toBe('1957-05-20');

		const pt = Temporal.PlainTime.from('09:05:03.007');
		expect(format(pt, '{hour:2}:{minute:2}:{second:2}.{millisecond:3}')).toBe('09:05:03.007');

		const pdt = Temporal.PlainDateTime.from('2026-08-15T14:35:09');
		expect(format(pdt, '{year}-{month:2}-{day:2} {hour:2}:{minute:2}:{second:2}')).toBe('2026-08-15 14:35:09');

		const pym = Temporal.PlainYearMonth.from('2026-04');
		expect(format(pym, '{year}-{month:2} ({monthCode})')).toBe('2026-04 (M04)');

		const pmd = Temporal.PlainMonthDay.from('02-29');
		expect(format(pmd, '{month:2}-{day:2} ({month:long})', { locale: 'en-US' })).toBe('02-29 (February)');

		const zdt = Temporal.ZonedDateTime.from('2026-06-21T12:00:00[Australia/Sydney]');
		expect(format(zdt, '{year}-{month:2}-{day:2} {timeZoneId} {offset}')).toBe('2026-06-21 Australia/Sydney +10:00');

		const inst = Temporal.Instant.from('2026-06-21T02:00:00Z');
		expect(format(inst, '{year}-{month:2}-{day:2} {hour:2}:{minute:2}', { timeZone: 'Australia/Sydney' })).toBe('2026-06-21 12:00');
	});

	it('accepts Tempo instances and inherits instance locale and timeZone', () => {
		const t = new Tempo('2026-08-15T14:35:09[Europe/Paris]', { locale: 'fr-FR' });
		expect(format(t, '{month:long} {day} {timeZoneId}')).toBe('août 15 Europe/Paris');
		expect(format(t, '{month:long}', { locale: 'en-US' })).toBe('August');
	});

	it('accepts Date, epoch timestamps, and bare ISO strings without timezone shift', () => {
		expect(format('1957-05-20', '{year}-{month:2}-{day:2}')).toBe('1957-05-20');
		expect(format('2026-04', '{year}-{month:2}')).toBe('2026-04');
		expect(format(new Date('2026-01-02T03:04:05Z'), '{year}-{month:2}-{day:2} {hour:2}:{minute:2}', { timeZone: 'UTC' })).toBe('2026-01-02 03:04');
		expect(format(Date.UTC(2026, 0, 2, 3, 4, 5), '{year}-{month:2}-{day:2}', { timeZone: 'UTC' })).toBe('2026-01-02');
	});

	it('supports localized width, case, padding, and en*-only ordinal modifiers', () => {
		const pd = Temporal.PlainDate.from('1957-05-20');
		expect(format(pd, '{month:long} {day:ord}, {year}', { locale: 'en-US' })).toBe('May 20th, 1957');
		expect(format(pd, '{month:short:upper} {day:ord}', { locale: 'en-AU' })).toBe('MAY 20th');
		expect(format(pd, '{day:ord} {month:long:title}', { locale: 'fr-FR' })).toBe('20 Mai');
		expect(format(Temporal.PlainDate.from('2026-01-01'), '{day:ord}', { locale: 'en-US' })).toBe('1st');
		expect(format(Temporal.PlainDate.from('2026-01-02'), '{day:ord}', { locale: 'en-US' })).toBe('2nd');
		expect(format(Temporal.PlainDate.from('2026-01-03'), '{day:ord}', { locale: 'en-US' })).toBe('3rd');
		expect(format(Temporal.PlainDate.from('2026-01-11'), '{day:ord}', { locale: 'en-US' })).toBe('11th');
		expect(format(Temporal.PlainDate.from('2026-01-12'), '{day:ord}', { locale: 'en-US' })).toBe('12th');
		expect(format(Temporal.PlainDate.from('2026-01-13'), '{day:ord}', { locale: 'en-US' })).toBe('13th');
		expect(format(Temporal.PlainDate.from('2026-01-21'), '{day:ord}', { locale: 'en-US' })).toBe('21st');
	});

	it('supports unadvertised Tempo short aliases', () => {
		const zdt = Temporal.ZonedDateTime.from('2026-08-05T09:07:03[UTC]');
		expect(format(zdt, '{yyyy}-{mm}-{dd} {hh}:{mi}:{ss} {tz}')).toBe('2026-08-05 09:07:03 UTC');
		expect(format(zdt, '{yy} {mon} {mmm} {wkd} {www}', { locale: 'en-US' })).toBe('26 August Aug Wednesday Wed');
	});

	it('leaves unknown tokens and missing getters intact as literals (including modifiers)', () => {
		const pt = Temporal.PlainTime.from('09:05:03');
		expect(format(pt, '{year:4}-{hour:2}:{unknown:upper}')).toBe('{year:4}-09:{unknown:upper}');
	});

	it('preserves plain calendar fields across IDL skip zones and honors target calendar over locale extension', () => {
		expect(format('1994-12-31', '{month} {month:long} {day}', { locale: 'en-US', timeZone: 'Pacific/Kiritimati' })).toBe('12 December 31');
		expect(format('2011-12-30', '{dayOfWeek:long}', { locale: 'en-US', timeZone: 'Pacific/Apia' })).toBe('Friday');
		expect(format('2026-01-01', '{month:2} {month:long}', { locale: 'en-US-u-ca-hebrew' })).toBe('01 January');
		expect(format(Temporal.PlainYearMonth.from('-271821-04'), '{monthCode} {month:long}', { locale: 'en-US' })).toBe('M04 April');
		expect(format(Temporal.PlainDate.from('-271821-04-19'), '{day} {month:long}', { locale: 'en-US' })).toBe('19 April');
	});

	it('throws TypeError for non-string templates', () => {
		const pd = Temporal.PlainDate.from('2026-01-01');
		expect(() => format(pd, 123 as any)).toThrow(TypeError);
	});
});
