import { Tempo } from '../../src/tempo.index.js';

describe('wire format parsing (HTTP GMT & RFC 2822 offsets)', () => {
	it('parses HTTP IMF-fixdate strings ending in GMT', () => {
		const t = new Tempo('Wed, 21 Oct 2015 07:28:00 GMT', { catch: true, silent: true });
		expect(t.isValid).toBe(true);
		expect(t.error).toBeUndefined();
		expect(t.toDateTime().toInstant().toString()).toBe('2015-10-21T07:28:00Z');
	});

	it('parses RFC 2822 strings with colon-free +1000 numeric offset', () => {
		const t = new Tempo('Wed, 21 Oct 2015 17:28:00 +1000', { catch: true, silent: true });
		expect(t.isValid).toBe(true);
		expect(t.error).toBeUndefined();
		expect(t.toDateTime().toInstant().toString()).toBe('2015-10-21T07:28:00Z');
	});

	it('parses RFC 2822 strings with colon-free -0500 numeric offset', () => {
		const t = new Tempo('Wed, 21 Oct 2015 02:28:00 -0500', { catch: true, silent: true });
		expect(t.isValid).toBe(true);
		expect(t.error).toBeUndefined();
		expect(t.toDateTime().toInstant().toString()).toBe('2015-10-21T07:28:00Z');
	});
});
