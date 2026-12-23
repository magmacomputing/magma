import { Tempo } from '#tempo/lite';
import { FormatModule } from '#tempo/format';
import { DurationModule } from '#tempo/duration';
import { MutateModule } from '#tempo/mutate';
import { ParseModule } from '#tempo/parse';
import { StandardTerms } from '#tempo/terms';
import { TermModule } from '#tempo/module/module.term.js';

Tempo.use([ParseModule, FormatModule, MutateModule, DurationModule, TermModule, StandardTerms]);

describe('Number-Word Pilot (0-10)', () => {
	it('should resolve word-based counts in weekday patterns', () => {
		const base = new Tempo('2024-03-20');									// A Wednesday

		// "one Wednesday ago" -> 2024-03-13
		const res = base.add('one Wednesday ago');
		expect(res.toPlainDate().toString({ calendarName: 'never' })).toBe('2024-03-13');

		// "two Mondays hence" -> 2024-04-01
		expect(base.add('two Mondays hence').toPlainDate().toString({ calendarName: 'never' })).toBe('2024-04-01');

		expect(base.add('zero Tuesdays from now').toPlainDate().toString({ calendarName: 'never' })).toBe('2024-03-19');
	});

	it('should resolve word-based counts in relative unit patterns', () => {
		const base = new Tempo('2024-03-20');

		expect(base.add('three days ago').toPlainDate().toString({ calendarName: 'never' })).toBe('2024-03-17');
		expect(base.add('ten weeks hence').toPlainDate().toString({ calendarName: 'never' })).toBe('2024-05-29');
	});

	it('should be extendable via global discovery', () => {
		Tempo.use({
			registry: {
				numbers: { eleven: 11 }
			}
		});

		const base = new Tempo('2024-03-20');
		expect(base.add('eleven days hence').toPlainDate().toString({ calendarName: 'never' })).toBe('2024-03-31');
	});

	it('should resolve per-instance numbers in ordinary parsing via constructor options', () => {
		const base = new Tempo('2024-03-20');
		const tHence = new Tempo('dozen days hence', {
			anchor: base,
			registry: {
				numbers: { dozen: 12 }
			}
		});
		expect(tHence.isValid).toBe(true);
		expect(tHence.format('{yyyy}-{mm}-{dd}')).toBe('2024-04-01');

		const tAgo = new Tempo('dozen days ago', {
			anchor: base,
			registry: {
				numbers: { dozen: 12 }
			}
		});
		expect(tAgo.isValid).toBe(true);
		expect(tAgo.format('{yyyy}-{mm}-{dd}')).toBe('2024-03-08');
	});
});
