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
	const parse = (arg: any) => arg === null ? null : (arg instanceof TempoClass ? arg : new TempoClass(arg));
	const fromBound = (start: any, end: any) => new Interval(parse(start), parse(end));
	function TempoIntervalTarget(this: any, start: any, end: any) {
		return new Interval(parse(start), parse(end));
	}
	Object.setPrototypeOf(TempoIntervalTarget, Interval);
	TempoIntervalTarget.prototype = Interval.prototype;
	Object.defineProperty(TempoIntervalTarget, 'from', { value: fromBound, writable: false, enumerable: false, configurable: false });
	Object.defineProperty(TempoIntervalTarget, 'isInterval', { value: Interval.isInterval, writable: false, enumerable: false, configurable: false });
	const proxyHandler: ProxyHandler<any> = {
		construct(_target, args: any[]) {
			return new Interval(parse(args[0]), parse(args[1]));
		},
	};
	modules['Interval'] = new Proxy(TempoIntervalTarget, proxyHandler);
}
