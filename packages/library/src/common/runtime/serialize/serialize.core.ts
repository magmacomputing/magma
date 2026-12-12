/**
 * Shared serialization registry, cloning, and replacer/reviver primitives.
 *
 * Extracted from `serialize.library.ts` as the common foundation shared by
 * `serialize.stringify.ts` and `serialize.objectify.ts`.
 */
import { cleanify } from '#library/json.library.js';
import { isString, isUndefined, isPlainObject, isRegExp, isSymbol, isSymbolFor } from '#library/assertion.library.js';
import { sym } from '#library/symbol.library.js';

/** @internal */
export const RE_STORED_SYM = /^~y@(@)?\(([\s\S]*)\)$/;
/** @internal */
export const MAX_REGEXP_SOURCE_LENGTH = 512;

/**
 * Global registry mapping class names to their constructors for serialization/deserialization.
 *
 * @security Only register trusted classes whose constructors are free of harmful side effects.
 * Deserializing via `objectify` will invoke constructors via `Reflect.construct` with deserialized arguments.
 */
export const Registry = (globalThis as any)[sym.$SerializerRegistry] ??= new Map<string, Function>();

/**
 * Registers a Class for custom serialization and deserialization.
 *
 * @param name - The string identifier for the class (automatically prefixed with '$' if missing)
 * @param cls - The class constructor to register
 * @example
 * ```ts
 * registerSerializable('MyClass', MyClass);
 * ```
 */
const hasSameAnonymousTag = (existingCls: Function, cls: Function): boolean => {
	if (existingCls.name || cls.name)
		return false;
	try {
		const existingTag = existingCls.prototype?.[Symbol.toStringTag];
		const clsTag = cls.prototype?.[Symbol.toStringTag];
		return isString(clsTag) && Boolean(clsTag) && existingTag === clsTag;
	} catch {
		return false;
	}
};

export const registerSerializable = (name: string, cls: Function) => {
	const key = name.startsWith('$') ? name : `$${name}`;

	if (Registry.has(key)) {
		const existingCls = Registry.get(key)!;

		const isSameConstructor =
			existingCls === cls ||
			existingCls.toString() === cls.toString() ||
			(Boolean(existingCls.name) && existingCls.name === cls.name) ||
			(Boolean((cls as any)[sym.$Identity]) && (existingCls as any)[sym.$Identity] === (cls as any)[sym.$Identity]) ||
			(Boolean((cls as any)[sym.$Target]) && (existingCls as any)[sym.$Target] === (cls as any)[sym.$Target]) ||
			hasSameAnonymousTag(existingCls, cls);

		if (isSameConstructor)
			return;

		throw new Error(`[registerSerializable] Collision: '${key}' is already registered with ${existingCls.name || 'anonymous constructor'}`);
	}

	Registry.set(key, cls);
};

/**
 * Performs a deep copy using the native `structuredClone` (if available),
 * falling back to a `cleanify` JSON strategy otherwise.
 *
 * @param obj - The object to clone
 * @param opts - Optional structuredClone transfer options
 * @returns A deep copy of the object
 * @example
 * ```ts
 * const copy = clone(original);
 * ```
 */
export function clone<T>(obj: T, opts?: { transfer: any[] }) {
	try {
		return globalThis.structuredClone(obj, opts);
	} catch {
		return cleanify(obj);
	}
}

/**
 * Compares two ASCII/hex digest strings in constant time to prevent timing attacks.
 * @internal
 */
export const constantTimeEqual = (a: string, b: string): boolean => {
	if (!isString(a) || !isString(b)) return false;
	if (a.length !== b.length) return false;
	let result = 0;
	for (let i = 0; i < a.length; i++)
		result |= a.charCodeAt(i) ^ b.charCodeAt(i);

	return result === 0;
};

/**
 * JSON.stringify replacer that serializes `RegExp` instances as `{ $RegExp: { source, flags, raw: true } }`.
 */
export const regExpReplacer = (_key: string, value: any) => isRegExp(value)
	? { $RegExp: { source: value.source, flags: value.flags, raw: true } }
	: value;

/**
 * JSON.parse reviver that reconstructs `RegExp` instances from `{ $RegExp: { source, flags, raw? } }` envelopes,
 * preserving raw sources when `raw: true` and URI-decoding legacy entries.
 */
export const regExpReviver = (_key: string, value: any) => {
	if (isPlainObject(value) && Reflect.ownKeys(value).length === 1 && isPlainObject((value as any).$RegExp)) {
		const { source, flags, raw } = (value as any).$RegExp;
		if (isString(source) && (isUndefined(flags) || isString(flags))) {
			try {
				return new RegExp(raw ? source : decodeURI(source), flags);
			} catch {
				try {
					return new RegExp(source, flags);
				} catch {
					// ignore invalid regex
				}
			}
		}
	}
	return value;
};

/**
 * JSON.stringify replacer that preserves `RegExp` and `Symbol` values (and symbol-keyed properties) in JSON storage.
 */
export const storageReplacer = (key: string, value: any) => {
	if (isSymbol(value)) {
		const desc = value.description ?? '';
		return isSymbolFor(value) ? `~y@@(${desc})` : `~y@(${desc})`;
	}
	if (isString(value) && value.startsWith('~'))
		return `~${value}`;
	if (isPlainObject(value)) {
		const syms = Object.getOwnPropertySymbols(value);
		const keys = Object.keys(value);
		const hasEnumerableSym = syms.some(s => Object.prototype.propertyIsEnumerable.call(value, s));
		const hasTildeKey = keys.some(k => k.startsWith('~'));
		if (hasEnumerableSym || hasTildeKey) {
			const copy: Record<string, any> = {};
			for (const k of keys) {
				const outKey = k.startsWith('~') ? `~${k}` : k;
				Object.defineProperty(copy, outKey, { value: (value as any)[k], enumerable: true, writable: true, configurable: true });
			}
			for (const s of syms) {
				if (Object.prototype.propertyIsEnumerable.call(value, s)) {
					const desc = s.description ?? '';
					const outKey = isSymbolFor(s) ? `~y@@(${desc})` : `~y@(${desc})`;
					if (!isSymbolFor(s) && Object.hasOwn(copy, outKey))
						throw new Error(`storageReplacer: duplicate local symbol key '${desc}' cannot be represented losslessly in JSON`);
					Object.defineProperty(copy, outKey, { value: (value as any)[s], enumerable: true, writable: true, configurable: true });
				}
			}
			return copy;
		}
	}
	return regExpReplacer(key, value);
};

/**
 * JSON.parse reviver that restores `RegExp` and `Symbol` (`~y@(...)` / `~y@@(...)`) values and keys from JSON storage.
 */
export const storageReviver = (key: string, value: any) => {
	if (isString(value)) {
		const match = value.match(RE_STORED_SYM);
		if (match)
			return match[1] ? Symbol.for(match[2]) : Symbol(match[2]);
		if (value.startsWith('~~'))
			return value.slice(1);
	}
	if (isPlainObject(value)) {
		const keys = Object.keys(value);
		if (keys.some(k => RE_STORED_SYM.test(k) || k.startsWith('~~'))) {
			const restored: Record<PropertyKey, any> = {};
			for (const k of keys) {
				const match = k.match(RE_STORED_SYM);
				const propKey: PropertyKey = match
					? (match[1] ? Symbol.for(match[2]) : Symbol(match[2]))
					: (k.startsWith('~~') ? k.slice(1) : k);
				Object.defineProperty(restored, propKey, {
					value: (value as any)[k],
					enumerable: true,
					writable: true,
					configurable: true,
				});
			}
			return restored;
		}
	}
	return regExpReviver(key, value);
};
