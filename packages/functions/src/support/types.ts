import type { Temporal } from './temporal.js';

/**
 * Resolves `ZonedDateTime` to native `ESNext.Temporal` when present in `globalThis`,
 * otherwise falls back to `@js-temporal/polyfill`'s declaration.
 */
export type TempoZonedDateTime = typeof globalThis extends {
	Temporal: { ZonedDateTime: abstract new (...args: any[]) => infer Z };
} ? Z : Temporal.ZonedDateTime;

/**
 * Resolves `PlainDate` to native `ESNext.Temporal` when present in `globalThis`,
 * otherwise falls back to `@js-temporal/polyfill`'s declaration.
 */
export type TempoPlainDate = typeof globalThis extends {
	Temporal: { PlainDate: abstract new (...args: any[]) => infer P };
} ? P : Temporal.PlainDate;

/** Extracts the key union of an object type (or `number` for arrays/tuples). */
export type KeyOf<T> = T extends readonly any[] ? number : keyof T;

/** Extracts the element type of a readonly array/tuple or the value union of an object type. */
export type ValueOf<T> = T extends readonly (infer U)[] ? U : T[keyof T];

/**
 * Minimal structural interface representing a `Tempo` (or `TempoSandbox`) instance,
 * allowing `tempo-fns` to compile independently of `tempo-kit`'s build artifacts while
 * remaining 100% assignable from any `Tempo` instance (whether typed against
 * `@js-temporal/polyfill` or native `ESNext.Temporal`).
 */
export interface TempoLike<TResult = any> {
	readonly [Symbol.toStringTag]?: 'Tempo' | 'TempoSandbox' | string;
	toDateTime(): TempoZonedDateTime;
	toPlainDate(): TempoPlainDate;
	set(value: TempoZonedDateTime, options?: any): TResult;
	add(value: any, options?: any): TResult;
	subtract(value: any, options?: any): TResult;
	readonly term?: any;
	readonly config?: any;
	readonly zdt?: TempoZonedDateTime;
	readonly epoch?: Readonly<{ ss: number; ms: number; us: number; ns: bigint }>;
}
