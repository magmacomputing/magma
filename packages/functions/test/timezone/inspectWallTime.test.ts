import { inspectWallTime } from '../../src/timezone/inspectWallTime.js';

describe('tempo-fns: timezone/inspectWallTime', () => {
	it('reports unique for normal wall-clock times and UTC', () => {
		const res = inspectWallTime('2026-06-15T12:00:00', 'Australia/Sydney');
		expect(res.state).toBe('unique');
		if (res.state === 'unique') {
			expect(res.offset).toBe('+10:00');
			expect(res.zdt.timeZoneId).toBe('Australia/Sydney');
		}

		const utc = inspectWallTime('2026-10-04T02:30:00', 'UTC');
		expect(utc.state).toBe('unique');
	});

	it('diagnoses ambiguous fall-back overlap with both candidate instants and offsets', () => {
		// Australia/Sydney falls back on 2026-04-05 (03:00 AEDT +11:00 -> 02:00 AEST +10:00)
		const res = inspectWallTime('2026-04-05T02:30:00', 'Australia/Sydney');
		expect(res.state).toBe('ambiguous');
		if (res.state === 'ambiguous') {
			expect(res.offsets).toEqual(['+11:00', '+10:00']);
			expect(res.earlier.offset).toBe('+11:00');
			expect(res.later.offset).toBe('+10:00');
			expect(res.later.epochNanoseconds - res.earlier.epochNanoseconds).toBe(3_600_000_000_000n);
		}
	});

	it('diagnoses nonexistent spring-forward gap with shifted instants and exact gapMinutes', () => {
		// Australia/Sydney springs forward on 2026-10-04 (02:00 AEST +10:00 -> 03:00 AEDT +11:00)
		const sydney = inspectWallTime('2026-10-04T02:30:00', 'Australia/Sydney');
		expect(sydney.state).toBe('nonexistent');
		if (sydney.state === 'nonexistent') {
			expect(sydney.gapMinutes).toBe(60);
			expect(sydney.before.offset).toBe('+10:00');
			expect(sydney.after.offset).toBe('+11:00');
		}

		// Australia/Lord_Howe has a 30-minute DST shift (+10:30 -> +11:00 on 2026-10-04 at 02:00)
		const lordHowe = inspectWallTime('2026-10-04T02:15:00', 'Australia/Lord_Howe');
		expect(lordHowe.state).toBe('nonexistent');
		if (lordHowe.state === 'nonexistent') {
			expect(lordHowe.gapMinutes).toBe(30);
		}

		// Africa/Monrovia shifted +44m30s on 1972-01-07
		const monrovia = inspectWallTime('1972-01-07T00:15:00', 'Africa/Monrovia');
		expect(monrovia.state).toBe('nonexistent');
		if (monrovia.state === 'nonexistent') {
			expect(monrovia.gapMinutes).toBe(44.5);
		}
	});

	it('throws RangeError on invalid timezone and TypeError on invalid input', () => {
		expect(() => inspectWallTime('2026-06-15T12:00:00', 'Invalid/Zone')).toThrow(RangeError);
		expect(() => inspectWallTime(12345 as any, 'UTC')).toThrow(TypeError);
	});
});
