import { cleanify } from '#library/json.library.js';
import { isString, isUndefined, isPlainObject, isRegExp, isSymbol, isSymbolFor } from '#library/assertion.library.js';
import { sym } from '#library/symbol.library.js';

const RE_STORED_SYM = /^~y@(@)?\(([^\)]*)\)$/;

/**
 * Global registry mapping class names to their constructors for serialization/deserialization.
 *
 * @security Only register trusted classes whose constructors are free of harmful side effects.
 * Deserializing via `objectify` will invoke constructors via `Reflect.construct` with deserialized arguments.
 */
export const Registry = (globalThis as any)[sym.$SerializerRegistry] ??= new Map<string, Function>();

const getSafeTag = (c: any): string | undefined => {
	try {
		const tag = c?.prototype?.[Symbol.toStringTag] ?? c?.[Symbol.toStringTag];
		return isString(tag) ? tag : undefined;
	} catch {
		return undefined;
	}
};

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
export const registerSerializable = (name: string, cls: Function) => {
	const key = name.startsWith('$') ? name : `$${name}`;

	if (Registry.has(key)) {
		const existingCls = Registry.get(key)!;
		const existingTag = getSafeTag(existingCls);
		const clsTag = getSafeTag(cls);

		const existingName = existingCls.name || existingTag;
		const currentName = cls.name || clsTag || (name.startsWith('$') ? name.slice(1) : name);

		const isSameConstructor =
			existingCls === cls ||
			existingCls.toString() === cls.toString() ||
			(Boolean((cls as any)[sym.$Identity]) && (existingCls as any)[sym.$Identity] === (cls as any)[sym.$Identity]) ||
			(Boolean((cls as any)[sym.$Target]) && (existingCls as any)[sym.$Target] === (cls as any)[sym.$Target]) ||
			(Boolean(existingName) && Boolean(currentName) && existingName === currentName);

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

const RUNTIME_SALT = globalThis.crypto?.randomUUID
	? globalThis.crypto.randomUUID().split('-')[0]
	: Math.random().toString(36).slice(2, 10);

/**
 * Computes a fast, synchronous 64-bit keyed hash of a string payload.
 *
 * @param str - The string to hash
 * @param secret - Optional secret key or salt (defaults to an ephemeral runtime salt, deterministic only within the current process lifetime)
 * @returns A 16-character hex string digest
 */
export const fastDigest = (str: string, secret = RUNTIME_SALT): string => {
	let h1 = 0x811c9dc5;
	let h2 = 0x9e3779b9;
	const input = `${secret}:${str}`;
	for (let i = 0; i < input.length; i++) {
		const c = input.charCodeAt(i);
		h1 = Math.imul(h1 ^ c, 0x01000193);
		h2 = Math.imul(h2 ^ c, 0x85ebca6b);
	}
	return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
};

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
	if (isPlainObject(value) && isPlainObject((value as any).$RegExp)) {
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
 * JSON.stringify replacer that preserves `RegExp` and `Symbol` values in JSON storage.
 */
export const storageReplacer = (key: string, value: any) => {
	if (isSymbol(value)) {
		const desc = value.description ?? '';
		return isSymbolFor(value) ? `~y@@(${desc})` : `~y@(${desc})`;
	}
	return regExpReplacer(key, value);
};

/**
 * JSON.parse reviver that restores `RegExp` and `Symbol` (`~y@(...)` / `~y@@(...)`) values from JSON storage.
 */
export const storageReviver = (key: string, value: any) => {
	if (isString(value)) {
		const match = value.match(RE_STORED_SYM);
		if (match)
			return match[1] ? Symbol.for(match[2]) : Symbol(match[2]);
	}
	return regExpReviver(key, value);
};
