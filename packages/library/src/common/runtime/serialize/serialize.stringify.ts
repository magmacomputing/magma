/**
 * Recursive serialization engine (`stringify`).
 *
 * Split from `serialize.library.ts` to isolate value/symbol encoding and compact tagging
 * from deserialization (`serialize.objectify.ts`) and shared registry state (`serialize.core.ts`).
 */
import { curry } from '#library/function.library.js';
import { ownEntries } from '#library/primitive.library.js';
import { asObject } from '#library/object.library.js';
import { asType } from '#library/type.library.js';
import { isType, isEmpty, isString, isFunction, isSymbolFor, isSymbol, isReference } from '#library/assertion.library.js';
import { fastDigest } from '../../security/cipher/cipher.core.js';
import { MAX_REGEXP_SOURCE_LENGTH } from './serialize.core.js';
import type { Type } from '#library/type.library.js';

const SAFE_URI_MAP: Record<string, string> = {
	'%20': ' ', '%22': '"', '%3B': ';', '%3C': '<', '%3E': '>',
	'%5B': '[', '%5D': ']', '%5E': '^', '%7B': '{', '%7C': '|', '%7D': '}',
} as const;
const RE_SAFE_URI_CODES = new RegExp(Object.keys(SAFE_URI_MAP).join('|'), 'gi');
const RE_NEEDS_JSON_QUOTE = /["\\\x00-\x1f]/;

function encode(val: string) {
	let enc = encodeURI(val);

	if (enc.includes('%'))
		enc = enc.replace(RE_SAFE_URI_CODES, match => SAFE_URI_MAP[match.toUpperCase()] ?? decodeURI(match));

	return enc;
}

function isStringable(val: unknown): boolean {
	return !isType(val, 'Function', 'AsyncFunction', 'WeakMap', 'WeakSet', 'WeakRef');
}

function oneKey(type: Type, value: string) {
	return `{"$${type}":${value}}`;
}

function fromSymbol(key: PropertyKey) {
	if (isSymbol(key))
		return JSON.stringify(`~y${isSymbolFor(key) ? '@' : ''}@(${key.description ?? ''})`);
	const strKey = String(key);
	return JSON.stringify(strKey.startsWith('~') || strKey.startsWith('@') ? `~${strKey}` : strKey);
}

/**
 * Configuration options for `stringify()` serialization.
 */
export interface StringifyOptions {
	/** If true, wraps the output with an integrity signature prefix ($sig:<digest>:<payload>) */
	signed?: boolean;
	/** Secret key or salt for signature calculation (required when signed is true) */
	secret?: string;
	/** If false, uses legacy oneKey object envelopes instead of compact tagged strings (default: true) */
	compact?: boolean;
}

let activeCompact = true;

/**
 * Serializes objects for string-safe stashing in WebStorage, Cache, etc.
 * Uses compact tagged strings (`~n`, `~t`, `~u`, `~y`) by default for primitive types,
 * or oneKey object envelopes when `compact: false`.
 *
 * @param obj - The object to stringify
 * @param options - Optional serialization options (e.g. `{ signed: true, secret: 'key', compact: true }`)
 * @returns The safely stringified representation
 * @example
 * ```ts
 * stringify(123n); // '"~n123"'
 * stringify(new Date()); // '"~t1704067200000"'
 * stringify(Symbol.for('app')); // '"~y@@(app)"'
 * stringify(data, { signed: true, secret: 'my-secret' }); // '$sig:e8b7...:{"id":"~n123"}'
 * ```
 */
export function stringify<T>(obj: T, options?: StringifyOptions): string {
	const prevCompact = activeCompact;
	activeCompact = options?.compact !== false;
	try {
		const str = stringize(obj, false);
		if (!isString(str))
			throw new TypeError('stringify: unsupported root value type');
		if (options?.signed) {
			if (!isString(options.secret) || !options.secret)
				throw new TypeError('stringify: signed serialization requires an explicit secret string');
			return `$sig:v2:${fastDigest(str, options.secret)}:${str}`;
		}
		return str;
	} finally {
		activeCompact = prevCompact;
	}
}

function stringize<T>(obj: T, recurse = true): string {
	const arg = asType(obj);
	const one = curry(oneKey)(arg.type);

	switch (arg.type) {
		case 'String': {
			let strVal = arg.value;
			if (strVal.startsWith('~'))
				strVal = `~${strVal}`;

			if (!recurse) {
				if (strVal.startsWith('~') || RE_NEEDS_JSON_QUOTE.test(strVal)) {
					recurse = true;
				} else {
					try {
						JSON.parse(strVal);
						recurse = true;
					} catch {
						// non-JSON plain strings (e.g. 'hello') stay unquoted
					}
				}
			}

			return recurse
				? JSON.stringify(encode(strVal))
				: encode(strVal);
		}

		case 'Boolean':
		case 'Null':
		case 'Number':
			return JSON.stringify(arg.value);

		case 'Void':
		case 'Undefined':
			return activeCompact
				? JSON.stringify('~u')
				: one(JSON.stringify('void'));

		case 'BigInt':
			return activeCompact
				? JSON.stringify(`~n${arg.value.toString()}`)
				: one(arg.value > 9007199254740991n || arg.value < -9007199254740991n ? JSON.stringify(arg.value.toString()) : arg.value.toString());

		case 'Date':
			return activeCompact
				? JSON.stringify(`~t${arg.value.getTime()}`)
				: one(stringize(arg.value.toJSON()));

		case 'Object': {
			const entries = ownEntries(arg.value).filter(([, val]) => isStringable(val));
			const seenKeys = new Set<string>();
			const obj = entries
				.map(([key, val]) => {
					const encodedKey = fromSymbol(key);
					if (seenKeys.has(encodedKey))
						throw new Error(`stringify: duplicate encoded property key ${encodedKey}`);
					seenKeys.add(encodedKey);
					return `${encodedKey}: ${stringize(val)}`;
				})
				.join(',');
			const serialized = `{${obj}}`;
			if (entries.length === 1 && isString(entries[0][0]) && entries[0][0].startsWith('$'))
				return `{"$Object": ${serialized}}`;
			return serialized;
		}

		case 'Array': {
			const arr = arg.value
				.filter(val => isStringable(val))
				.map(val => stringize(val))
				.join(',');
			return `[${arr}]`;
		}

		case 'Map': {
			const map = Array.from(arg.value.entries())
				.filter(([, val]) => isStringable(val))
				.map(([key, val]) => {
					if (!isStringable(key))
						throw new TypeError(`stringify: unsupported Map key of type ${typeof key}`);
					return `[${stringize(key)}, ${stringize(val)}]`;
				})
				.join(',');
			return one(`[${map}]`);
		}

		case 'Set': {
			const set = Array.from(arg.value.values())
				.filter(val => isStringable(val))
				.map(val => stringize(val))
				.join(',');
			return one(`[${set}]`);
		}

		case 'Symbol': {
			const symStr = `${isSymbolFor(arg.value) ? '@' : ''}@(${encode(arg.value.description ?? '')})`;
			return activeCompact
				? JSON.stringify(`~y${symStr}`)
				: one(JSON.stringify(symStr));
		}

		case 'RegExp':
			if (arg.value.source.length > MAX_REGEXP_SOURCE_LENGTH)
				throw new RangeError(`stringify: RegExp source exceeds maximum length (${MAX_REGEXP_SOURCE_LENGTH})`);
			return one(stringize({ source: arg.value.source, flags: arg.value.flags }));

		case 'Class':
		default: {
			const value = arg.value as any;
			switch (true) {
				case !isStringable(value):
					return undefined as unknown as string;

				case isFunction(value.toJSON):
					return one(stringize(value.toJSON()));

				case isFunction(value.toString) && value.toString !== Object.prototype.toString: {
					const str = value.toString();
					return one(str.includes('"')
						? str
						: JSON.stringify(str));
				}

				case isFunction(value.valueOf) && value.valueOf !== Object.prototype.valueOf:
					return one(JSON.stringify(value.valueOf()));

				default: {
					const plain = asObject(value);
					return (isReference(plain) && Object.keys(plain).length > 0)
						? stringize(plain)
						: one(JSON.stringify(value, (key: string, o: any) => isEmpty(key) ? o : stringize(o)));
				}
			}
		}
	}
}
