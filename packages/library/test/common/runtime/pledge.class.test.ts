import { Pledge, isPledge } from '#library/pledge.class.js';
import { spies } from '../../support/console-spy.js';

describe('Pledge', () => {

	test('resolve/reject state', async () => {
		const p1 = new Pledge<string>();
		p1.resolve('ok');
		expect(p1.isResolved).toBe(true);
		expect(await p1.promise).toBe('ok');

		const p2 = new Pledge<string>({ catch: true, silent: true });
		p2.reject(new Error('fail'));
		expect(p2.isRejected).toBe(true);
		await expect(p2.promise).rejects.toThrow('fail');
	});

	test('static init', () => {
		Pledge.init('GlobalTag');
		const p = new Pledge();
		expect(p.status.tag).toBe('GlobalTag');
		Pledge[Symbol.dispose]();
	});

	test('disposal', async () => {
		const p = new Pledge({ catch: true, silent: true });
		p[Symbol.dispose]();
		expect(p.isRejected).toBe(true);
		await expect(p.promise).rejects.toThrow('Pledge disposed');
	});

	test('dispose does not trigger unhandled rejection', async () => {
		const unhandled: any[] = [];
		const listener = (error: any) => { unhandled.push(error); };
		process.on('unhandledRejection', listener);

		try {
			const p = new Pledge();
			p[Symbol.dispose]();
			await new Promise(r => setTimeout(r, 0));
			expect(unhandled).toHaveLength(0);
		} finally {
			process.off('unhandledRejection', listener);
		}
	});

	test('callbacks', async () => {
		const onResolve = vi.fn();
		const onReject = vi.fn();

		const p1 = new Pledge({ onResolve });
		p1.resolve('data');
		await p1.promise;
		expect(onResolve).toHaveBeenCalledWith('data');

		const p2 = new Pledge({ onReject, catch: true, silent: true });
		await expect(p2.reject(new Error('err'))).rejects.toThrow('err');
		expect(onReject).toHaveBeenCalled();
	});

	test('thenable', async () => {
		const p = new Pledge<string>();
		p.resolve('thenable');
		const result = await p.then(val => val + ' works');
		expect(result).toBe('thenable works');
	});

	test('silent mode suppression', async () => {
		const p = new Pledge({ silent: true, catch: true });
		p.reject(new Error('silent failure'));
		await expect(p.promise).rejects.toThrow('silent failure');
		expect(spies.warn).not.toHaveBeenCalled();
		expect(spies.error).not.toHaveBeenCalled();
	});

	test('callback failures warn at default debug level (indirect Diagnostic Engine integration)', async () => {
		const p = new Pledge({
			onResolve: () => {
				throw new Error('resolve callback failed');
			}
		});

		p.resolve('ok');
		await p.promise;
		await Promise.resolve();

		expect(spies.warn).toHaveBeenCalledTimes(1);
		expect(String(spies.warn.mock.calls[0]?.[0])).toContain('Pledge callback failed');
		expect(spies.debug).not.toHaveBeenCalled();
	});

	test('numeric debug level gates callback warning logs (indirect Diagnostic Engine integration)', async () => {
		const p = new Pledge({
			debug: 0,
			onResolve: () => {
				throw new Error('resolve callback failed');
			}
		});

		p.resolve('ok');
		await p.promise;
		await Promise.resolve();

		expect(spies.warn).not.toHaveBeenCalled();
	});

	test('unregisters finalizer upon resolution, rejection, and disposal', async () => {
		const p1 = new Pledge('test-resolve');
		expect(p1.isPending).toBe(true);
		p1.resolve('done');
		expect(p1.isResolved).toBe(true);
		expect(await p1.promise).toBe('done');

		const p2 = new Pledge({ tag: 'test-reject', catch: true, silent: true });
		expect(p2.isPending).toBe(true);
		p2.reject(new Error('aborted'));
		expect(p2.isRejected).toBe(true);
		await expect(p2.promise).rejects.toThrow('aborted');

		const p3 = new Pledge({ tag: 'test-dispose', catch: true, silent: true });
		expect(p3.isPending).toBe(true);
		p3[Symbol.dispose]();
		expect(p3.isRejected).toBe(true);
		await expect(p3.promise).rejects.toThrow('Pledge disposed');
	});

	test('toSignal() and signal getter reactivity', async () => {
		const p = new Pledge<string>();
		const sig = p.toSignal('pending...');

		// Initially pending, returns fallback
		expect(sig()).toBe('pending...');
		expect(p.isPending).toBe(true);

		p.resolve('completed data');
		// Reactively updates to settled value
		expect(sig()).toBe('completed data');
		expect(p.isResolved).toBe(true);

		// signal getter
		const p2 = new Pledge<number>();
		expect(p2.signal()).toBeUndefined();
		p2.resolve(42);
		expect(p2.signal()).toBe(42);

		// Rejection rethrows upon access
		const p3 = new Pledge<string>({ catch: true, silent: true });
		const sig3 = p3.toSignal();
		p3.reject(new Error('async failed'));
		expect(() => sig3()).toThrow('async failed');
	});

	test('@Branded decorator and isPledge type-guard', () => {
		const p = new Pledge<string>();
		const spoofed = { [Symbol.toStringTag]: 'Pledge' };

		expect(Pledge.isPledge(p)).toBe(true);
		expect(isPledge(p)).toBe(true);
		expect(p instanceof Pledge).toBe(true);
		expect(Object.prototype.toString.call(p)).toBe('[object Pledge]');
		expect(Pledge.name).toBe('Pledge');

		expect(Pledge.isPledge(spoofed)).toBe(false);
		expect(isPledge(spoofed)).toBe(false);
		expect(spoofed instanceof Pledge).toBe(false);

		expect(Pledge.isPledge(new Date())).toBe(false);
		expect(Pledge.isPledge({})).toBe(false);
		expect(Pledge.isPledge(null)).toBe(false);
		expect(Pledge.isPledge(undefined)).toBe(false);
		expect(Pledge.isPledge('string')).toBe(false);
	});
});
