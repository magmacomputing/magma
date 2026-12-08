import { Tempo } from '#tempo';

describe('Tempo.duration() (Full)', () => {
	it('should return a Duration object from a string', () => {
		const d = Tempo.duration('P1Y');
		expect(d.years).toBe(1);
		expect(d.iso).toBe('P1Y');
	});

	it('should return a Duration object from an object', () => {
		const d = Tempo.duration({ months: 2 });
		expect(d.months).toBe(2);
		expect(d.iso).toBe('P2M');
	});

	it('should return a frozen Duration object with correct properties', () => {
		const d = Tempo.duration('P1Y2M3D');
		expect(d.years).toBe(1);
		expect(d.months).toBe(2);
		expect(d.days).toBe(3);
		expect(d.sign).toBe(1);
		expect(d.blank).toBe(false);
		expect(Object.isFrozen(d)).toBe(true);
		expect(Object.isFrozen(d.scale(2))).toBe(true);
		expect(Object.isFrozen(new Tempo('2026-01-01').until('2026-02-01'))).toBe(true);
		expect(new Tempo('2026-01-01').until({ value: '2026-02-01', unit: null } as any).unit).toBeUndefined();
	});
});
