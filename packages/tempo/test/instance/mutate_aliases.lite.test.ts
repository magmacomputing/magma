import { Tempo } from '#tempo/lite';
import { MutateModule } from '#tempo/mutate';
import { SandboxModule } from '#tempo/sandbox';
import '#tempo/parse';
import { getAliasContext } from '../../src/engine/engine.normalizer.js';

Tempo.use([MutateModule, SandboxModule]);

describe('Mutate Module Aliases (plus, minus, with)', () => {
	it('should support .plus() as an alias for .add()', () => {
		const t1 = new Tempo('2026-08-25T10:00:00Z');
		const t2 = t1.plus({ days: 2 });
		expect(t2.iso).toBe('2026-08-27T10:00:00Z');
	});

	it('should support .with() as an alias for .set()', () => {
		const t1 = new Tempo('2026-08-25T10:00:00Z');
		const tObj = t1.with({ hour: 15, minute: 30 });
		const tStr = t1.with('2026-09-01T00:00:00Z');
		expect(tObj.iso).toBe(t1.set({ hour: 15, minute: 30 }).iso);
		expect(tStr.iso).toBe(t1.set('2026-09-01T00:00:00Z').iso);
	});

	it('should support .minus() as an alias for .subtract()', () => {
		const t1 = new Tempo('2026-08-25T10:00:00Z');
		const t2 = t1.minus({ hours: 5 });
		expect(t2.iso).toBe('2026-08-25T05:00:00Z');
	});

	it('should support .sub() and .subtract() identically to negative-add', () => {
		const t = new Tempo('2026-08-25T10:00:00Z');
		const tSub = t.subtract({ days: 3 });
		const tSubAlias = t.sub({ days: 3 });
		const tAddNeg = t.add({ days: -3 });

		expect(tSub.iso).toBe('2026-08-22T10:00:00Z');
		expect(tSubAlias.iso).toBe(tSub.iso);
		expect(tAddNeg.iso).toBe(tSub.iso);
	});

	it('should support element abbreviations with subtract', () => {
		const t = new Tempo('2026-08-25T10:00:00Z');
		const tSub = t.subtract({ dd: 5, hh: 2 });
		expect(tSub.iso).toBe('2026-08-20T08:00:00Z');
	});

	it('should handle double negatives correctly (subtract negative offset)', () => {
		const t = new Tempo('2026-08-25T10:00:00Z');
		const tDoubleNeg = t.subtract({ days: -2 });
		expect(tDoubleNeg.iso).toBe('2026-08-27T10:00:00Z');
	});

	it('should support numeric string durations with subtract and minus', () => {
		const t = new Tempo('2026-08-25T10:00:00Z');
		const tSubStr = t.subtract({ days: '3' as any });
		const tMinusStr = t.minus({ dd: '3' as any });
		expect(tSubStr.iso).toBe('2026-08-22T10:00:00Z');
		expect(tMinusStr.iso).toBe('2026-08-22T10:00:00Z');
	});

	it('should support detached with({ hour: 15 }) inside alias callbacks', () => {
		const CustomTempo = Tempo.extend({
			aliases: {
				afternoon(this: any) {
					const { with: update } = this;
					return update({ hour: 15 });
				},
			},
		});
		const t = new CustomTempo('2026-08-25T10:00:00Z');
		expect(t.set('afternoon').hh).toBe(15);

		const ctx = getAliasContext({ conform: (v: any, d: any) => ({ value: d.with(v) }), state: { config: {} }, options: {} } as any, t.toDateTime());
		expect(ctx.with({ hour: 3, mer: 'pm' }).hh).toBe(15);
		expect(ctx.set({ hour: 15, meridiem: 'am' }).hh).toBe(3);

		const sharedState = { config: { catch: true }, errored: false };
		const scopedCtx = getAliasContext({ conform: (v: any, d: any) => ({ value: d.with(v) }), state: sharedState, options: {} } as any, t.toDateTime());
		scopedCtx.with({ hour: 9 }, { locale: 'en-US' }).with({ mer: 'noon' });
		expect(sharedState.errored).toBe(true);
	});

	it('should support mer and meridiem in .set() and .with()', () => {
		const base = new Tempo('2026-05-20T00:00:00Z');
		expect(base.set({ year: 1957, hour: 3, meridiem: 'pm' }).iso).toBe('1957-05-20T15:00:00Z');
		expect(base.set({ year: 1957, hour: '3' as any, mer: 'pm' }).iso).toBe('1957-05-20T15:00:00Z');
		expect(base.with({ mer: 'pm', hour: 3 }).iso).toBe('2026-05-20T15:00:00Z');
		expect(base.set({ hour: 12, mer: 'am' }).hh).toBe(0);
		expect(base.set({ hour: 12, mer: 'pm' }).hh).toBe(12);
		expect(base.set({ hour: 15, mer: 'am' }).hh).toBe(3);
		expect(new Tempo('2026-03-08T00:00:00', { timeZone: 'America/New_York' }).set({ hour: 2, mer: 'pm' }).hh).toBe(14);
		expect(base.set({ time: '235959' }).hh).toBe(23);
		expect(new Tempo('2026-05-20T09:30:00Z').set({ mer: 'p.m.' }).iso).toBe('2026-05-20T21:30:00Z');
		expect(new Tempo('2026-05-20T21:30:00Z').with({ meridiem: 'A' }).iso).toBe('2026-05-20T09:30:00Z');
		const catchable = new Tempo('2026-05-20T00:00:00Z', { catch: true });
		expect(() => base.set({ mer: 'noon' as any })).toThrow(/Invalid meridiem/);
		expect(catchable.set({ mer: 'noon' as any }).isValid).toBe(false);
		expect(() => base.add({ mer: 'pm' } as any)).toThrow();
		expect(catchable.add({ mer: 'pm' } as any).isValid).toBe(false);
	});
});
