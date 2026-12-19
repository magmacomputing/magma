import type { Temporal } from './temporal.js';

type NativeZonedDateTime = typeof globalThis extends {
	Temporal: { ZonedDateTime: abstract new (...args: any[]) => infer Z };
} ? Z : never;

type NativePlainDate = typeof globalThis extends {
	Temporal: { PlainDate: abstract new (...args: any[]) => infer P };
} ? P : never;

/** ZonedDateTime accepted from either `@js-temporal/polyfill` or native `ESNext.Temporal`. */
export type TempoZonedDateTime = Temporal.ZonedDateTime | NativeZonedDateTime;

/** PlainDate accepted from either `@js-temporal/polyfill` or native `ESNext.Temporal`. */
export type TempoPlainDate = Temporal.PlainDate | NativePlainDate;

/** Extracts the key union of an object type (or `number` for arrays/tuples). */
export type KeyOf<T> = T extends readonly any[] ? number : keyof T;

/** Extracts the element type of a readonly array/tuple or the value union of an object type. */
export type ValueOf<T> = T extends readonly (infer U)[] ? U : T[keyof T];

interface TempoLikeShape<TResult = any, TZdt = Temporal.ZonedDateTime, TPlainDate = Temporal.PlainDate> {
	readonly [Symbol.toStringTag]?: 'Tempo' | 'TempoSandbox' | string;
	toDateTime(): TZdt;
	toPlainDate(): TPlainDate;
	set(value: TZdt, options?: any): TResult;
	add(value: any, options?: any): TResult;
	subtract(value: any, options?: any): TResult;
	readonly term?: any;
	readonly config?: any;
	readonly zdt?: TZdt;
	readonly epoch?: Readonly<{ ss: number; ms: number; us: number; ns: bigint }>;
}

/**
 * Minimal structural interface representing a `Tempo` (or `TempoSandbox`) instance,
 * allowing `tempo-fns` to compile independently of `tempo-kit`'s build artifacts while
 * remaining 100% assignable from any `Tempo` instance (whether typed against
 * `@js-temporal/polyfill` or native `ESNext.Temporal`, even when `ESNext.Temporal` is enabled).
 */
export type TempoLike<TResult = any> =
	| TempoLikeShape<TResult, Temporal.ZonedDateTime, Temporal.PlainDate>
	| ([NativeZonedDateTime] extends [never] ? never : TempoLikeShape<TResult, NativeZonedDateTime, NativePlainDate>);
