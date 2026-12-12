import { Tempo } from 'tempo-kit';
import {
	DialectsPlugin,
	formatTempo,
	parseTempo,
	translateTempoToLdml,
	explain,
	exportDialect,
	convertDialect,
} from '../src/index.js';

describe('Tempo Simple-Mask Dialect', () => {
	beforeEach(() => {
		Tempo.init({ timeZone: 'UTC' });
		Tempo.use(DialectsPlugin);
	});

	it('formats simple unbraced masks via { dialect: "tempo" } and t.dialects.tempo()', () => {
		const t = new Tempo('2026-08-25T14:30:05.123Z');
		expect(t.format('yyyy-mm-dd', { dialect: 'tempo' })).toBe('2026-08-25');
		expect(t.format('yyyy-mm-dd hh:mi:ss', { dialect: 'tempo' })).toBe('2026-08-25 14:30:05');
		expect(t.format('yyyy-mm-dd hh:mi:ss.ms', { dialect: 'tempo' })).toBe('2026-08-25 14:30:05.123');
		expect(t.format('h12:mi mer', { dialect: 'tempo' })).toBe('02:30 pm');
		expect(t.dialects.tempo('wkd, dd mon yyyy')).toBe('Tuesday, 25 August 2026');
		expect(t.dialects.tempo('www dd mmm yy')).toBe('Tue 25 Aug 26');
	});

	it('supports compact masks and single-quoted literal text', () => {
		const t = new Tempo('2026-08-25T14:30:05Z');
		expect(t.format('yyyymmdd', { dialect: 'tempo' })).toBe('20260825');
		expect(t.format('hhmiss', { dialect: 'tempo' })).toBe('143005');
		expect(t.format("'Today is' wkd, dd mmm yyyy", { dialect: 'tempo' })).toBe('Today is Tuesday, 25 Aug 2026');
		expect(translateTempoToLdml("'Time:' hh:mi")).toBe("'Time:' HH:mm");
	});

	it('parses via Tempo.fromFormat and Tempo.fromFormats with { dialect: "tempo" }', () => {
		const parsed = Tempo.fromFormat('25/08/2026 14:30:05', 'dd/mm/yyyy hh:mi:ss', { dialect: 'tempo' });
		expect(parsed.isValid).toBe(true);
		expect(parsed.format('{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}')).toBe('2026-08-25 14:30:05');

		const multi = Tempo.fromFormats('2026-08-25', ['dd/mm/yyyy', 'yyyy-mm-dd'], { dialect: 'tempo' });
		expect(multi.isValid).toBe(true);
		expect(multi.format('{yyyy}-{mm}-{dd}')).toBe('2026-08-25');
	});

	it('supports global Tempo.init({ dialect: "tempo" }) for format and fromFormat', () => {
		Tempo.init({ dialect: 'tempo', timeZone: 'UTC' });
		Tempo.use(DialectsPlugin);

		const t = Tempo.fromFormat('2026-08-25 09:15', 'yyyy-mm-dd hh:mi');
		expect(t.isValid).toBe(true);
		expect(t.format('dd/mm/yyyy hh:mi')).toBe('25/08/2026 09:15');
	});

	it('integrates with formatTempo, parseTempo, explain, exportDialect, and convertDialect', () => {
		const zdt = Temporal.ZonedDateTime.from('2026-08-25T14:30:05[UTC]');
		expect(formatTempo(zdt, 'yyyy-mm-dd hh:mi')).toBe('2026-08-25 14:30');
		expect(parseTempo('2026-08-25 14:30', 'yyyy-mm-dd hh:mi')?.toString()).toContain('2026-08-25T14:30:00');

		const explained = explain('yyyy-mm-dd hh:mi', { dialect: 'tempo' });
		expect(explained.dialect).toBe('tempo');
		expect(explained.pattern).toBe('{yyyy}-{mm}-{dd} {hh}:{mi}');

		const exported = exportDialect('{yyyy}-{mm}-{dd} {hh}:{mi}', { dialect: 'tempo' });
		expect(exported.pattern).toBe('yyyy-mm-dd hh:mi');

		const converted = convertDialect('yyyy-mm-dd hh:mi', { from: 'tempo', to: 'strftime' });
		expect(converted.pattern).toBe('%Y-%m-%d %H:%M');
	});

	it('preserves time-zone IDs, year-zero calendar semantics, doubled apostrophes, and adjacent token boundaries', () => {
		const paris = Temporal.ZonedDateTime.from('2026-08-25T14:30:00[Europe/Paris]');
		expect(formatTempo(paris, 'yyyy-mm-dd hh:mi tz')).toBe('2026-08-25 14:30 Europe/Paris');
		expect(parseTempo('2026-08-25 14:30 Europe/Paris', 'yyyy-mm-dd hh:mi tz')?.timeZoneId).toBe('Europe/Paris');
		expect(parseTempo('2026-08-25 14:30 +02:00', 'yyyy-mm-dd hh:mi tz')?.offset).toBe('+02:00');

		const yearZero = Temporal.ZonedDateTime.from('0000-08-25T12:00:00[UTC]');
		expect(formatTempo(yearZero, 'yyyy-mm-dd')).toBe('0000-08-25');
		expect(parseTempo('0000-08-25', 'yyyy-mm-dd')?.year).toBe(0);

		const explainedQuote = explain("yyyy''mm", { dialect: 'tempo' });
		expect(explainedQuote.pattern).toBe("{yyyy}'{mm}");

		const adjacent = exportDialect('{yy}{yy}', { dialect: 'tempo' });
		expect(adjacent.unsupported).toContain('{yy}');
		expect(adjacent.tokens.some((tok) => !tok.supported)).toBe(true);

		const msZdt = Temporal.ZonedDateTime.from('2026-08-25T14:30:05.123456[UTC]');
		expect(formatTempo(msZdt, 'msms')).toBe('123123');
		expect(formatTempo(msZdt, 'mmmmon')).toBe('AugAugust');
		expect(formatTempo(yearZero, "yyyy' year'")).toBe('0000 year');
		expect(parseTempo('0000-08-25 BC', 'yyyy-mm-dd era')?.year).toBe(0);

		const ldmlAdjacent = exportDialect('{mmm}{mmm}', { dialect: 'tempo' });
		expect(ldmlAdjacent.unsupported).toContain('{mmm}');

		const literalAt = parseTempo('2026-08-25 at 14:30', 'yyyy-mm-dd at hh:mi');
		expect(literalAt?.toString()).toContain('2026-08-25T14:30:00');
		expect(parseTempo('123123', 'msms')?.millisecond).toBe(123);
		expect(parseTempo('Aug-August', 'mmm-mon')?.month).toBe(8);
		expect(parseTempo('2026 x label', "yyyy x' label'")?.year).toBe(2026);
		expect(parseTempo('0200 BC', 'yyyy era')?.year).toBe(-199);
		expect(parseTempo('01-08-25 BC', 'yy-mm-dd era')?.year).toBe(0);
		expect(parseTempo('00-08-25 BC', 'yy-mm-dd era')?.year).toBe(-99);
		expect(parseTempo('00-08-25 BC', 'yy-mm-dd era', { today: Temporal.ZonedDateTime.from('-000199-01-01T00:00:00[UTC]') })?.year).toBe(-199);
		expect(parseTempo('26-08-25 BC', 'yy-mm-dd era', { today: yearZero })?.year).toBe(-25);
		expect(parseTempo('00-08-25 BC', 'yy-mm-dd era', { today: yearZero })?.year).toBe(-99);
		expect(parseTempo('26-08-25 BC', 'yy-mm-dd era', { today: yearZero, pivot: 1e20 })).toBeUndefined();
		expect(parseTempo('2026 CE', 'yyyy era')?.year).toBe(2026);
		expect(parseTempo('0200 BCE', 'yyyy era')?.year).toBe(-199);
		const withWoy = parseTempo('2026-08-25 35', 'yyyy-mm-dd woy');
		expect(withWoy?.month).toBe(8);
		expect(withWoy?.day).toBe(25);
		expect(parseTempo('2026-08-25 34', 'yyyy-mm-dd woy')).toBeUndefined();
		expect(parseTempo('2026-08-25 35 2', 'yyyy-mm-dd woy dow')?.day).toBe(25);
		expect(parseTempo('2026-08-25 35 1', 'yyyy-mm-dd woy dow')).toBeUndefined();
		expect(parseTempo('2026-08-25 35 9', 'yyyy-mm-dd woy dow')).toBeUndefined();
	});
});
