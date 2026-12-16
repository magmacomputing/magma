import { asType, getType } from '#library/type.library.js';
import { isNumeric, isBranded, isReference, isFunction } from '#library/assertion.library.js';
import { ownEntries, unwrap, defineFrom, defineProp, walkPrototype } from '#library/primitive.library.js';
import { secure, proxify } from '#library/proxy.library.js';
import { Serializable, StringTag } from '#library/decorator.library.js';
import type { Property, Index, KeyOf, ValueOf, Invert, LooseKey } from '#library/type.library.js';

declare module '#library/type.library.js' {
	interface TypeValueMap<T> {
		Enumify: { type: 'Enumify', value: Enum.wrap<T> };
	}
}

/** key to use for identifying Enumify objects */
const tag = 'Enumify';

/** Enum iterator & metadata methods */
export type EnumMethods<T extends Property<any> = any> = {
	/** iterate through all Enum entries */
	readonly [Symbol.iterator]: () => IterableIterator<readonly [KeyOf<T>, ValueOf<T>]>;
	/** used to identify the Enumify type */
	readonly [Symbol.toStringTag]: typeof tag;
};

/** Enum properties with symbol metadata */
export type EnumifyType<T extends Property<any> = any> = Readonly<T> & EnumMethods<T>;

const keysCache = new WeakMap<object, readonly any[]>();
const valuesCache = new WeakMap<object, readonly any[]>();
const entriesCache = new WeakMap<object, readonly (readonly [any, any])[]>();
const invertCache = new WeakMap<object, Readonly<Record<string, any>>>();

const $EnumBrand = Symbol('Brand.Enum');

const ENUM: any = secure(Object.create(null, {
	[Symbol.iterator]: { value: function* (this) { for (const entry of Enum.entries(this)) yield entry; } },
	[Symbol.toStringTag]: { value: tag },
	[$EnumBrand]: { value: true }
}));

/** Check if a value is a genuine Enum instance (mirrors Array.isArray) */
export function isEnum<T extends Property<any> = any>(val: unknown): val is Enum.wrap<T> {
	return isBranded(val, $EnumBrand);
}

function isChainFrozen(obj: unknown, checkAccessors = false): boolean {
	if (!isReference(obj) || isFunction(obj))
		return false;
	for (const level of walkPrototype(obj)) {
		if (!Object.isFrozen(level))
			return false;
		if (checkAccessors) {
			for (const key of Reflect.ownKeys(level)) {
				const desc = Object.getOwnPropertyDescriptor(level, key);
				if (desc && ('get' in desc || 'set' in desc))
					return false;
			}
		}
	}
	return true;
}

/**
 * # Enum
 * Static reflection and helper suite for Enumify objects.
 * Immune to member property shadowing and replaces legacy prototype methods.
 */
const enumMethods = {
	/** Create a frozen Enum instance from a dictionary or string array (preferred over `enumify`) */
	create: enumify,

	/** @internal Supported alias for `Enum.create(...)` */
	from: enumify,

	/** Check if a value is a genuine Enum instance (mirrors Array.isArray) */
	isEnum,

	/** Check if a key exists in an Enum or any inherited parent Enum */
	has<T extends Property<any>>(enumObj: T, key: LooseKey<KeyOf<T>> | PropertyKey): key is KeyOf<T> {
		return enumMethods.keys(enumObj).includes(key as any);
	},

	/** Check if a key exists directly as an own property on an Enum (mirrors Object.hasOwn) */
	hasOwn<T extends Property<any>>(enumObj: T, key: LooseKey<KeyOf<T>> | PropertyKey): key is KeyOf<T> {
		return Object.hasOwn(enumObj, key);
	},

	/** Safely retrieve a member value by key, returning undefined if absent */
	get<T extends Property<any>>(enumObj: T, key: LooseKey<KeyOf<T>> | PropertyKey): ValueOf<T> | undefined {
		return enumMethods.has(enumObj, key) ? (enumObj as any)[key] : undefined;
	},

	/** Safely extract all enum member keys, immune to shadowing */
	keys<T extends Property<any>>(enumObj: T): readonly KeyOf<T>[] {
		const isFrozen = isChainFrozen(enumObj);
		if (isFrozen) {
			const cached = keysCache.get(enumObj);
			if (cached) return cached as any;
		}
		const keys = Object.freeze(ownEntries(enumObj, true).map(([key]: any) => key));
		if (isFrozen) keysCache.set(enumObj, keys);
		return keys as any;
	},

	/** Safely extract all enum member values, immune to shadowing */
	values<T extends Property<any>>(enumObj: T): readonly ValueOf<T>[] {
		const isFrozen = isChainFrozen(enumObj, true);
		if (isFrozen) {
			const cached = valuesCache.get(enumObj);
			if (cached) return cached as any;
		}
		const values = Object.freeze(ownEntries(enumObj, true).map(([_, val]: any) => val));
		if (isFrozen) valuesCache.set(enumObj, values);
		return values as any;
	},

	/** Safely extract [key, value] pairs, immune to shadowing */
	entries<T extends Property<any>>(enumObj: T): readonly (readonly [KeyOf<T>, ValueOf<T>])[] {
		const isFrozen = isChainFrozen(enumObj, true);
		if (isFrozen) {
			const cached = entriesCache.get(enumObj);
			if (cached) return cached as any;
		}
		const pairs: readonly (readonly [any, any])[] = Object.freeze(ownEntries(enumObj, true).map(([key, val]: any) => Object.freeze([key, val] as const)));
		if (isFrozen) entriesCache.set(enumObj, pairs);
		return pairs as any;
	},

	/** Safely look up the key corresponding to a given value (reverse mapping) */
	keyOf<T extends Property<any>>(enumObj: T, search: LooseKey<ValueOf<T>> | any): KeyOf<T> | undefined {
		return (enumMethods.invert(enumObj) as any)[search];
	},

	/** Safely check if a value exists in an enum */
	includes<T extends Property<any>>(enumObj: T, search: LooseKey<ValueOf<T>> | any): boolean {
		return enumMethods.values(enumObj).includes(search);
	},

	/** Safely count total entries in an enum */
	count<T extends Property<any>>(enumObj: T): number {
		return enumMethods.keys(enumObj).length;
	},

	/** 
	 * Safely invert an enum into a Value -> Key lookup dictionary.
	 * Supports aliased enums (last-key-wins on duplicate values).
	 */
	invert<T extends Property<any>>(enumObj: T): Readonly<Invert<T>> {
		const isFrozen = isChainFrozen(enumObj, true);
		if (isFrozen) {
			const cached = invertCache.get(enumObj);
			if (cached) return cached as any;
		}
		const inverted = Object.freeze(Object.fromEntries(enumMethods.entries(enumObj).map(([key, val]: any) => [val, key])));
		if (isFrozen) invertCache.set(enumObj, inverted);
		return inverted as any;
	},

	/** Extend a base enum by inheriting from it via prototype delegation */
	extend: extendEnum,

	/** Merge two or more enums or dictionaries left-to-right into a flat Enum */
	merge: mergeEnum,

	/** Custom instance-of check supporting `val instanceof Enum` or predicate checking */
	[Symbol.hasInstance](instance: any): boolean {
		return isEnum(instance);
	}
};
type enumMethods = typeof enumMethods;

function extendEnum<T extends Property<any>, const E extends readonly any[]>(enumObj: T, list: E, frozen?: boolean): Enum.wrap<Omit<T, keyof Index<E>> & Index<E>>;
function extendEnum<T extends Property<any>, const E extends Property<any>>(enumObj: T, list: E, frozen?: boolean): Enum.wrap<Omit<T, keyof E> & E>;
function extendEnum(enumObj: any, list: any, frozen?: boolean): any {
	const base = isEnum(enumObj) ? enumObj : enumify(enumObj);
	return (enumify as any).call(base, list, frozen);
}

type NormalizeMergeSource<S> = S extends readonly any[] ? Index<S> : S;

type MergeDynamic<H, E> =
	{ [K in keyof H]: K extends keyof E ? H[K] | E[K] : H[K] }
	& { [K in Exclude<keyof E, keyof H>]?: E[K] };

/** @internal */
export type MergeSources<T extends readonly Property<any>[]> =
	T extends readonly []
		? {}
		: T extends readonly [infer Head extends Property<any>, ...infer Tail extends readonly Property<any>[]]
			? Tail extends readonly []
				? NormalizeMergeSource<Head>
				: Tail extends readonly [any, ...any[]]
					? Omit<NormalizeMergeSource<Head>, keyof MergeSources<Tail>> & MergeSources<Tail>
					: Tail extends readonly (infer Elem extends Property<any>)[]
						? MergeDynamic<NormalizeMergeSource<Head>, NormalizeMergeSource<Elem>>
						: NormalizeMergeSource<Head>
			: T extends readonly (infer Elem extends Property<any>)[]
				? Partial<NormalizeMergeSource<Elem>>
				: {};

function mergeEnum<const T extends readonly Property<any>[]>(...sources: T): Enum.wrap<MergeSources<T>> {
	const merged: Record<PropertyKey, any> = Object.create(null);
	for (const src of sources as readonly any[]) {
		if (!isReference(src)) continue;
		if (isEnum(src)) {
			for (const [k, v] of enumMethods.entries(src))
				merged[k] = v;
		} else if (Array.isArray(src)) {
			(src as readonly any[]).forEach((key, idx) => {
				merged[String(key)] = idx;
			});
		} else {
			for (const [k, v] of ownEntries(src as any, true))
				merged[k] = v;
		}
	}
	const target = Object.freeze(defineFrom(Object.create(ENUM), merged));
	return proxify(target, 'frozen') as any;
}

export const Enum: Readonly<enumMethods> = Object.freeze(Object.assign(Object.create(null), enumMethods));

/** namespace for Enum type-helpers */
export namespace Enum {
	/** Enum properties & methods */ export type wrap<T = any> = T extends Property<any> ? EnumifyType<T> : any;
	/** Enum static method keys */ export type methods = keyof enumMethods;
	/** Enum own properties */ export type props<T = any> = Readonly<T>;
}

/**
 * @internal Prefer `Enum.create(...)`.
 * # Enumify
 * create a Proxy-based Registry (Enum) from an Object or Array.  
 * Enums are immutable (frozen) and provide methods for iteration, search, and extension.  
 * 
 * @example
 * ```typescript
 * const Status = Enum.create(['Active', 'Inactive', 'Pending']);
 * console.log(Status.Active);															// 0
 * console.log(Enum.has(Status, 'Active'));									// true
 * console.log(Enum.keys(Status));													// ['Active', 'Inactive', 'Pending']
 * ```
 */
export function enumify<const T extends readonly any[]>(list: T, frozen?: boolean): Enum.wrap<Index<T>>;
export function enumify<const T extends Property<any>>(list: T, frozen?: boolean): Enum.wrap<T>;
export function enumify<T>(this: any, list: T, frozen = true): any {
	const type = getType(this);
	const isDeriving = type !== 'Module' && isEnum(this);
	const proto = isDeriving ? this : ENUM;
	const arg = asType(list);
	const target = Object.create(proto);

	switch (arg.type) {
		case 'Enumify':
		case 'Object':
			defineFrom(target, arg.value);
			break;

		case 'Array':
			(arg.value as string[]).forEach((key, index) => {
				if (isNumeric(key))
					throw new TypeError(`Enumify: numeric keys are not supported ("${key}").`);
				if (Object.hasOwn(target, key))
					throw new TypeError(`Enumify: duplicate member key "${key}" found in array definition.`);
				defineProp(target, key, index, 'readonly');
			});
			break;

		default:
			throw new TypeError(`Enumify: invalid argument type: ${arg.type}`);
	}

	if (frozen)
		Object.freeze(target);

	return proxify(target, frozen ? 'frozen' : 'readonly');				// proxy is ALWAYS read-only, target is frozen if requested
}

/** create an entry in the Serialization Registry to describe how to rebuild an Enum */
@Serializable
@StringTag('Enumify')
export class Enumify {
	constructor(list: Property<any> | readonly any[]) {
		return enumify(list as any);
	}
}
