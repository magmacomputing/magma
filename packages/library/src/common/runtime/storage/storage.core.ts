import { CONTEXT, getContext } from '#library/utility.library.js';
import { isDefined, isUndefined, isString, isCallable, isNumber, isReference, isPlainObject, isRegExp } from '#library/assertion.library.js';
import { BoundedCache } from '#library/cache.class.js';

const context = getContext();

/** Creates an in-memory Storage object fallback for environments without native Storage support */
export const createMemoryStorage = (maxSize = 1000, ttl = Infinity): Storage => {
	const map = new BoundedCache<string, string>(maxSize, ttl);
	return {
		get length() { return map.size; },
		clear: () => map.clear(),
		getItem: (key: string) => map.get(key) ?? null,
		key: (index: number) => Array.from(map.keys())[index] ?? null,
		removeItem: (key: string) => { map.delete(key); },
		setItem: (key: string, value: string) => { map.set(key, String(value)); },
	};
};

const memoryStores = new Map<string, Storage>();

/**
 * Retrieves or creates a named in-memory Storage instance for environments without native Storage support.
 *
 * @param name - The identifier for the memory storage instance
 * @returns A Storage-compatible object backed by in-memory Map
 */
export const getMemoryStorage = (name: string): Storage => {
	let store = memoryStores.get(name);
	if (!store) {
		store = createMemoryStorage();
		memoryStores.set(name, store);
	}
	return store;
};

/** Safely attempt to retrieve a Storage object from globalThis or fallback to memory storage */
export const getSafeStorage = (name: 'localStorage' | 'sessionStorage' = 'localStorage'): Storage => {
	try {
		const target = globalThis?.[name];
		if (
			target &&
			isCallable(target.getItem) &&
			isCallable(target.setItem) &&
			isCallable(target.removeItem) &&
			isCallable(target.clear) &&
			isCallable(target.key) &&
			isNumber(target.length)
		) return target;
	} catch {
		// Ignore SecurityError / ReferenceError in restricted sandboxes
	}
	return getMemoryStorage(name);
};

let storage = context.type === CONTEXT.Browser
	? getSafeStorage()
	: createMemoryStorage();

export const nodeStorage = new BoundedCache<string, string | undefined>(1000, Infinity);

/**
 * Selects the active browser storage mechanism (localStorage or sessionStorage).
 *
 * @param store - The storage type to use (default: 'local')
 * @returns The selected Storage object
 */
export function selStorage(store: 'local' | 'session' = 'local') {
	const name = (store + 'Storage') as `${typeof store}Storage`;
	return storage = getSafeStorage(name);
}

/**
 * Helper to safely retrieve environment variable values without static AST process.env MemberExpressions.
 * Uses dynamic reflection to avoid bundler optimizations and static analysis.
 *
 * @param key - The environment variable name to retrieve
 * @returns The environment variable value, or undefined if not available
 * @internal
 */
const getEnvVar = (key: string): string | undefined => {
	try {
		const proc = Reflect.get(context.global, 'process');
		if (!isReference(proc)) return undefined;
		const env = Reflect.get(proc, 'env');
		if (!isReference(env)) return undefined;
		return Reflect.get(env, key);
	} catch {
		return undefined;
	}
};

/** Options for fine-grained cache control in server storage contexts */
export interface ServerStorageOptions {
	/** Custom time-to-live in milliseconds for this specific entry */
	ttl?: number;
	/** If true, registers as an immortal static key immune to LRU capacity eviction and TTL */
	static?: boolean;
}

/**
 * Reads the raw string value from the active runtime storage backend.
 *
 * @internal
 */
export function readRawStorage(key: string): string | undefined | null {
	switch (context.type) {
		case CONTEXT.Browser:
			return storage.getItem(key);

		case CONTEXT.NodeJS:
			return nodeStorage.has(key) ? nodeStorage.get(key) : getEnvVar(key);

		case CONTEXT.Deno:
			return context.global.Deno.env.get(key);

		case CONTEXT.GoogleAppsScript:
			return context.global.PropertiesService?.getUserProperties().getProperty(key);

		case CONTEXT.WebWorker:
		case CONTEXT.Unknown:
			return undefined;

		default:
			throw new Error(`Cannot determine Javascript context: ${context.type}`);
	}
}

/**
 * Writes or deletes a raw string value in the active runtime storage backend.
 *
 * @internal
 */
export function writeRawStorage(key: string, stash: string | undefined, options?: ServerStorageOptions): void {
	const set = isDefined(stash);

	switch (context.type) {
		case CONTEXT.Browser:
			try {
				set
					? storage.setItem(key, stash)
					: storage.removeItem(key);
			} catch (e) {
				console.warn(`[Storage] Failed to ${set ? 'setItem' : 'removeItem'} for key '${key}':`, e);
			}
			break;

		case CONTEXT.NodeJS:
			if (!set)
				nodeStorage.set(key, undefined, options?.ttl);
			else if (options?.static)
				nodeStorage.setStatic(key, stash);
			else
				nodeStorage.set(key, stash, options?.ttl);
			break;

		case CONTEXT.Deno:
			set
				? context.global.Deno.env.set(key, stash)
				: context.global.Deno.env.delete(key);
			break;

		case CONTEXT.GoogleAppsScript:
			set
				? context.global.PropertiesService?.getUserProperties().setProperty(key, stash)
				: context.global.PropertiesService?.getUserProperties().deleteProperty(key);
			break;

		case CONTEXT.WebWorker:
		case CONTEXT.Unknown:
			break;

		default:
			throw new Error(`Cannot determine Javascript context: ${context.type}`);
	}
}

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
 * Retrieves a JSON-serialized value from the active storage mechanism across any runtime environment.
 * Falls back to returning raw string values (e.g. environment variables) when JSON parsing fails.
 *
 * @param key - The storage key to lookup
 * @param dflt - The fallback value if the key does not exist
 * @returns The parsed value, or the default value
 */
export function getJsonStorage<T>(): T;
export function getJsonStorage<T>(key: string): T | undefined;
export function getJsonStorage<T>(key: string | undefined, dflt?: T, reviver?: (key: string, value: any) => any): T;
export function getJsonStorage<T>(key?: string, dflt?: T, reviver?: (key: string, value: any) => any): T | undefined {
	if (isUndefined(key))
		return dflt ?? {} as T;

	const store = readRawStorage(key);
	if (!isString(store))
		return dflt;

	try {
		return JSON.parse(store, reviver) as T;
	} catch {
		return store as unknown as T;
	}
}

/** Options for fine-grained JSON storage serialization */
export interface JsonStorageOptions extends ServerStorageOptions {
	/** Optional JSON.stringify replacer function */
	replacer?: (key: string, value: any) => any;
}

/**
 * Sets or deletes a JSON-serialized value in the active storage mechanism across any runtime environment.
 *
 * @param key - The storage key to set
 * @param val - The value to store (if undefined, the key is deleted)
 * @param options - Optional cache control and replacer options
 */
export function setJsonStorage<T>(key: string, val?: T): void;
export function setJsonStorage<T>(key: string, val: T | undefined, options: JsonStorageOptions): void;
export function setJsonStorage<T>(key: string, val?: T, options?: JsonStorageOptions): void {
	const stash = isDefined(val) ? JSON.stringify(val, options?.replacer) : undefined;
	writeRawStorage(key, stash, options);
}

/**
 * Clears in-memory storage entries across environments (NodeJS nodeStorage, Browser memory storage).
 */
export function clearStorage(): void {
	switch (context.type) {
		case CONTEXT.Browser:
			try {
				for (const store of memoryStores.values())
					store.clear();
			} catch {
				// ignore
			}
			break;

		case CONTEXT.NodeJS:
			nodeStorage.clear();
			storage.clear();
			break;

		default:
			storage.clear();
			break;
	}
}

/**
 * Safely determines if the current execution context is in a unit-testing environment (e.g. Vitest, Jest, or CI).
 * Uses universal getJsonStorage API to avoid direct environment variable AST inspection.
 *
 * @returns True if running in a test suite or CI environment
 */
export const isTestEnvironment = (): boolean => Boolean(
	context.global.VITEST ||
	context.global.__VITEST_ENVIRONMENT__ ||
	getJsonStorage<boolean>('TEMPO_TESTING', false) ||
	getJsonStorage<string>('NODE_ENV', '') === 'test' ||
	getJsonStorage<boolean>('CI', false),
);
