/**
 * Active deserialization and signature-verification engine (`objectify`, `cloneify`).
 *
 * Split from `serialize.library.ts` to isolate traversal depth limits, class allowlists,
 * and MAC verification from serialization (`serialize.stringify.ts`).
 */
import { ownKeys, ownValues, ownEntries } from '#library/primitive.library.js';
import { isNotNullish, isUndefined, isNullish, isString, isObject, isArray, isFunction, isSymbol, isSafeKey, isNumeric } from '#library/assertion.library.js';
import type { Obj, Type } from '#library/type.library.js';

import { Registry, constantTimeEqual, RE_STORED_SYM, MAX_REGEXP_SOURCE_LENGTH } from './serialize.core.js';
import { fastDigest } from '../../security/cipher/cipher.core.js';
import { stringify } from './serialize.stringify.js';

const RE_SYM_KEY = /^@(@)?\(([\s\S]*)\)$/;
const MAX_TRAVERSE_DEPTH = 64;

function decode(val: string) {
	if (isString(val)) {
		try {
			return decodeURI(val);
		} catch {
			// ignore malformed percent sequences
		}
	}

	return val;
}

function reviver(_key: string, val: any): any {
	return decode(val);
}

function toSymbol(value: PropertyKey) {
	const [pat, keyFor, desc] = value.toString().match(RE_SYM_KEY) || [null, undefined, undefined];

	switch (true) {
		case isSymbol(value):
		case isNullish(pat):
		case isNotNullish(keyFor) && isUndefined(desc):
			return value;

		case isNotNullish(keyFor):
			return Symbol.for(desc!);

		case isUndefined(keyFor):
		default:
			return Symbol(desc);
	}
}

function toSymbolKey(value: PropertyKey): PropertyKey {
	if (isSymbol(value))
		return value;
	const str = value.toString();
	const match = str.match(RE_STORED_SYM);
	if (match)
		return match[1] ? Symbol.for(match[2]) : Symbol(match[2]);
	if (str.startsWith('~~') || str.startsWith('~@'))
		return str.slice(1);
	const legacyMatch = str.match(RE_SYM_KEY);
	if (legacyMatch)
		return legacyMatch[1] ? Symbol.for(legacyMatch[2]) : Symbol(legacyMatch[2]);
	return value;
}

/**
 * Deep-copies an Object, optionally replacing `<undefined>` fields
 * with a Sentinel function call. Leverages `stringify` and `objectify`.
 *
 * @param obj - The object to cloneify
 * @param sentinel - An optional function to handle reconstructed undefined values
 * @returns The deep-copied object
 * @example
 * ```ts
 * const safeCopy = cloneify(original, () => null);
 * ```
 */
export function cloneify<T>(obj: T, sentinel?: Function): T {
	return objectify(stringify(obj), sentinel) as T;
}

/**
 * Configuration options for `objectify()` deserialization.
 */
export interface ObjectifyOptions {
	/** Optional function to handle reconstructing undefined/void values */
	sentinel?: Function;
	/** Whether to allow instantiation of registered classes via Registry (default: true) */
	allowClasses?: boolean;
	/** Optional allowlist of permitted registered class names (matched with or without leading '$') */
	allowedClasses?: string[] | Set<string>;
	/** Whether to reconstruct RegExp instances (default: true) */
	allowRegExp?: boolean;
	/** Maximum object traversal nesting depth to prevent call-stack exhaustion (default: 64) */
	maxDepth?: number;
	/** If true, requires that the string has a valid signature, rejecting unsigned strings (default: false) */
	requireSigned?: boolean;
	/** Secret key or salt to verify the signature against (required for signed verification) */
	secret?: string;
	/** If true, throws an Error when signature verification fails, secret is missing, or payload is rejected (default: false) */
	throwOnError?: boolean;
	/** If true, allows verifying and reading legacy 16-char `$sig:` records for migration when `requireSigned` is false (default: false) */
	allowLegacySignature?: boolean;
}

function legacyFastDigest(str: string, secret: string): string {
	let h1 = 0x811c9dc5;
	let h2 = 0x9e3779b9;
	const input = `${secret}:${str}`;
	for (let i = 0; i < input.length; i++) {
		const c = input.charCodeAt(i);
		h1 = Math.imul(h1 ^ c, 0x01000193);
		h2 = Math.imul(h2 ^ c, 0x85ebca6b);
	}
	return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Rebuilds an Object from its `stringify`'d string representation.
 * Handles custom single key:value type definitions automatically.
 *
 * @security TRUST BOUNDARY WARNING
 * `objectify()` is an ACTIVE deserializer designed for internal state persistence
 * (e.g. WebStorage, internal caching, trusted worker IPC).
 *
 * Do NOT use `objectify()` on untrusted or external strings (e.g. HTTP request bodies,
 * unverified tokens, public webhooks).
 *
 * @param str - The string to parse
 * @param optionsOrSentinel - Optional configuration options or a sentinel function for undefined values
 * @returns The deserialized object or original string if parsing fails
 */
export function objectify<T>(str: any, optionsOrSentinel?: Function | ObjectifyOptions): T {
	const options: ObjectifyOptions = isFunction(optionsOrSentinel)
		? { sentinel: optionsOrSentinel }
		: (optionsOrSentinel ?? {});

	if (!isString(str)) {
		if (options.requireSigned) {
			console.warn('objectify: non-string input rejected by requireSigned policy');
			if (options.throwOnError)
				throw new Error('objectify: non-string input rejected by requireSigned policy');
			return undefined as unknown as T;
		}
		return str;
	}

	if (str.startsWith('$sig:')) {
		const isV2 = str.startsWith('$sig:v2:');
		const sigStart = isV2 ? 8 : 5;
		const secondColon = str.indexOf(':', sigStart);
		if (secondColon !== -1) {
			const sig = str.substring(sigStart, secondColon);
			const payload = str.substring(secondColon + 1);
			if (!isString(options.secret) || !options.secret) {
				console.warn('objectify: signature verification requires an explicit secret string');
				if (options.throwOnError)
					throw new TypeError('objectify: signature verification requires an explicit secret string');
				return str as unknown as T;
			}
			const isHmac = isV2 || sig.length === 64;
			const isLegacyCandidate = !isV2 && sig.length === 16 && !options.requireSigned && Boolean(options.allowLegacySignature);
			const expectedSig = isHmac
				? fastDigest(payload, options.secret)
				: isLegacyCandidate
					? legacyFastDigest(payload, options.secret)
					: '';
			if (!expectedSig || !constantTimeEqual(sig, expectedSig)) {
				console.warn('objectify: signature verification failed');
				if (options.throwOnError)
					throw new Error('objectify: signature verification failed');
				return str as unknown as T;
			}
			str = payload;
		} else if (options.requireSigned) {
			console.warn('objectify: malformed signed payload');
			if (options.throwOnError)
				throw new Error('objectify: malformed signed payload');
			return str as unknown as T;
		}
	} else if (options.requireSigned) {
		console.warn('objectify: unsigned string rejected by requireSigned policy');
		if (options.throwOnError)
			throw new Error('objectify: unsigned string rejected by requireSigned policy');
		return str as unknown as T;
	}

	let parse: any;
	try {
		parse = JSON.parse(str, reviver);
	} catch (error) {
		if (str.startsWith('"') && str.endsWith('"')) {
			console.warn(`objectify.parse: -> ${str}, ${(error as Error).message}`);
			return str as unknown as T;
		}
		else return objectify(`"${str}"`, options.requireSigned ? { ...options, requireSigned: false } : options);
	}

	const trimmed = str.trim();
	switch (true) {
		case trimmed.startsWith('{') && trimmed.endsWith('}'):
		case trimmed.startsWith('[') && trimmed.endsWith(']'):
			return traverse(parse, options, 0);

		default:
			return typeify(parse, options);
	}
}

function traverse(obj: Obj, options: ObjectifyOptions, depth = 0): any {
	const maxDepth = options.maxDepth ?? MAX_TRAVERSE_DEPTH;
	if (depth >= maxDepth)
		return obj;

	if (isObject(obj)) {
		if (ownKeys(obj).length === 1 && Object.hasOwn(obj, '$Object') && isObject((obj as any).$Object)) {
			return ownEntries((obj as any).$Object)
				.filter(([key]) => isSafeKey(key))
				.reduce((acc, [key, val]) => Object.assign(acc, { [toSymbolKey(key)]: traverse(val, options, depth + 1) }), {});
		}
		return typeify(ownEntries(obj)
			.filter(([key]) => isSafeKey(key))
			.reduce((acc, [key, val]) => Object.assign(acc, { [toSymbolKey(key)]: traverse(val, options, depth + 1) }), {}), options);
	}

	if (isArray(obj)) {
		return ownValues(obj)
			.map(val => traverse(val, options, depth + 1));
	}

	return typeify(obj, options);
}

function typeify(json: any, options: ObjectifyOptions) {
	if (isString(json) && json.startsWith('~')) {
		try {
			if (json.startsWith('~~')) return json.substring(1);
			if (json.startsWith('~n')) return BigInt(json.substring(2));
			if (json.startsWith('~t')) {
				const timeVal = json.substring(2);
				const d = new Date(isNumeric(timeVal) ? Number(timeVal) : timeVal);
				return isNaN(d.getTime()) ? json : d;
			}
			if (json === '~u') return options.sentinel?.();
			if (json.startsWith('~y')) return toSymbol(json.substring(2));
		} catch {
			return json;
		}
	}

	if (!isObject(json) || ownKeys(json).length !== 1)
		return json;

	const [$type, value] = ownEntries(json)[0] as unknown as [`$${Type}`, any];
	if (!String($type).startsWith('$'))
		return json;
	const type = $type.substring(1) as Type;

	try {
		switch (type) {
			case 'String':
			case 'Boolean':
			case 'Object':
			case 'Array':
				return value;

			case 'Number':
				return Number(value);
			case 'BigInt':
				return BigInt(value);
			case 'Null':
				return null;

			case 'Undefined':
			case 'Empty':
			case 'Void':
				return options.sentinel?.();

			case 'Date':
				return new Date(value);
			case 'RegExp':
				if (options.allowRegExp === false) return json;
				if (!isObject(value) || !isString(value.source) || value.source.length > MAX_REGEXP_SOURCE_LENGTH) return json;
				return new RegExp(value.source, value.flags);
			case 'Symbol':
				return toSymbol(value);
			case 'Map':
				if (!isArray(value)) return json;
				return new Map(value);
			case 'Set':
				if (!isArray(value)) return json;
				return new Set(value);

			default: {
				if (options.allowClasses === false)
					return json;

				if (options.allowedClasses) {
					const allowed = options.allowedClasses instanceof Set
						? options.allowedClasses.has($type) || options.allowedClasses.has(type)
						: options.allowedClasses.includes($type) || options.allowedClasses.includes(type);
					if (!allowed) return json;
				}

				const cls = Registry.get($type);

				if (!cls) {
					console.warn(`objectify: dont know how to deserialize '${type}'`);
					return json;
				}

				return Reflect.construct(cls, [value]);
			}
		}
	} catch {
		return json;
	}
}
