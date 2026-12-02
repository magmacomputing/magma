import type { Temporal } from './temporal.js';

/** Extracts the key union of an object type (or `number` for arrays/tuples). */
export type KeyOf<T> = T extends readonly any[] ? number : keyof T;

/** Extracts the element type of a readonly array/tuple or the value union of an object type. */
export type ValueOf<T> = T extends readonly (infer U)[] ? U : T[keyof T];

/**
 * Minimal structural interface representing a `Tempo` (or `TempoSandbox`) instance,
 * allowing `tempo-fns` to compile independently of `tempo-kit`'s build artifacts while
 * remaining 100% assignable from any `Tempo` instance.
 */
export interface TempoLike<TResult = any> {
	readonly [Symbol.toStringTag]?: 'Tempo' | 'TempoSandbox' | string;
	toDateTime(): Temporal.ZonedDateTime;
	toPlainDate(): Temporal.PlainDate;
	set(value: Temporal.ZonedDateTime, options?: any): TResult;
	add(value: any, options?: any): TResult;
	subtract(value: any, options?: any): TResult;
	readonly term?: any;
	readonly config?: any;
	readonly zdt?: Temporal.ZonedDateTime;
	readonly epoch?: Readonly<{ ss: number; ms: number; us: number; ns: bigint }>;
}
