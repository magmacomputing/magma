import {
	Interval,
	type IntervalDurationLike,
	type IntervalStep,
	type TemporalPoint as LibraryTemporalPoint,
} from '#library/scheduling/interval.class.js';
import type { Tempo } from './tempo.class.js';
import { getRuntime } from '#tempo/support';

export type TemporalPoint = Tempo | LibraryTemporalPoint;
export type { IntervalDurationLike, IntervalStep };
export { Interval };

/** @internal */
export function bindInterval(TempoClass: typeof Tempo): void {
	const modules = getRuntime().modules;
	if (modules['Interval']) return;
	const proxyHandler: ProxyHandler<typeof Interval> = {
		construct(target, args: any[]) {
			const parse = (arg: any) => arg === null ? null : (arg instanceof TempoClass ? arg : new TempoClass(arg));
			return new (target as any)(parse(args[0]), parse(args[1]));
		},
	};
	modules['Interval'] = new Proxy(Interval, proxyHandler);
}
