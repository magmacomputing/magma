import { isMatch } from '#functions/format/index.js';

describe('tempo-fns isMatch', () => {
	it('matches valid braced and unbraced ISO-style patterns', () => {
		expect(isMatch('2026-06-15', '{yyyy}-{mm}-{dd}')).toBe(true);
		expect(isMatch('2026-06-15', 'yyyy-mm-dd')).toBe(true);
		expect(isMatch('15/06/2026 14:30:45.123', '{dd}/{mm}/{yyyy} {hh}:{mi}:{ss}.{ms}')).toBe(true);
		expect(isMatch('24-02-29', 'yy-mm-dd')).toBe(true);
		expect(isMatch('02-29', 'mm-dd')).toBe(true);
	});

	it('rejects impossible calendar dates and out-of-range times', () => {
		expect(isMatch('2026-02-31', 'yyyy-mm-dd')).toBe(false);
		expect(isMatch('2026-02-29', 'yyyy-mm-dd')).toBe(false);
		expect(isMatch('2024-02-29', 'yyyy-mm-dd')).toBe(true);
		expect(isMatch('2026-13-01', 'yyyy-mm-dd')).toBe(false);
		expect(isMatch('25:00:00', 'hh:mi:ss')).toBe(false);
		expect(isMatch('12:60:00', 'hh:mi:ss')).toBe(false);
		expect(isMatch('12:30:60', 'hh:mi:ss')).toBe(false);
		// Conflicting repeated fields cannot overwrite an invalid earlier capture
		expect(isMatch('99:12', 'hh:hh')).toBe(false);
		expect(isMatch('12:12', 'hh:hh')).toBe(true);
		// Conflicting yyyy and yy must be rejected
		expect(isMatch('2024-23-02-29', 'yyyy-yy-mm-dd')).toBe(false);
		expect(isMatch('2024-24-02-29', 'yyyy-yy-mm-dd')).toBe(true);
	});

	it('rejects partial matches, wrong separators, and empty patterns', () => {
		expect(isMatch('2026-06-15 extra', 'yyyy-mm-dd')).toBe(false);
		expect(isMatch('2026/06/15', 'yyyy-mm-dd')).toBe(false);
		expect(isMatch('2026-06-15', '')).toBe(false);
		expect(isMatch('literal', 'literal')).toBe(false);
	});
});
