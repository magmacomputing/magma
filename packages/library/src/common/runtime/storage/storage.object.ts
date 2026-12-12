/**
 * Typed object-level storage helpers (`getStorage`, `setStorage`).
 *
 * Split from `storage.library.ts` to layer `stringify`/`objectify` marshaling
 * on top of `storage.core.ts` without coupling raw storage I/O to serialization.
 */
import { isDefined, isUndefined, isString } from '#library/assertion.library.js';
import { stringify } from '#library/runtime/serialize/serialize.stringify.js';
import { objectify } from '#library/runtime/serialize/serialize.objectify.js';
import { readRawStorage, writeRawStorage, type ServerStorageOptions } from './storage.core.js';

/**
 * Retrieves a value from the active storage mechanism across any runtime environment
 * (Browser, NodeJS, Deno, GoogleAppsScript). Rebuilds serialized objects automatically.
 *
 * @param key - The storage key to lookup
 * @param dflt - The fallback value if the key does not exist
 * @returns The deserialized value, or the default value
 * @example
 * ```ts
 * const user = getStorage<{ name: string }>('user', { name: 'Guest' });
 * ```
 */
export function getStorage<T>(): T;
export function getStorage<T>(key: string | undefined): T | undefined;
export function getStorage<T>(key: string | undefined, dflt: T, targetStorage?: Storage): T;
export function getStorage<T>(key?: string, dflt?: T, targetStorage?: Storage): T | undefined {
	if (isUndefined(key))
		return dflt ?? {} as T;

	const store = readRawStorage(key, targetStorage);
	return isString(store)
		? objectify<T>(store)
		: dflt;
}

/**
 * Sets or deletes a value in the active storage mechanism across any runtime environment.
 * Automatically serializes objects for safe storage.
 *
 * @param key - The storage key to set
 * @param val - The value to store (if undefined, the key is deleted)
 * @param options - Optional cache control options (server context only)
 * @example
 * ```ts
 * setStorage('user', { name: 'Alice' });
 * setStorage('user', undefined); // deletes 'user'
 * setStorage('coords', { lat: 10, lng: 20 }, { ttl: 86400000 }); // expires after 24h
 * ```
 */
export function setStorage<T>(key: string, val?: T): boolean;
export function setStorage<T>(key: string, val: T | undefined, options: ServerStorageOptions, targetStorage?: Storage): boolean;
export function setStorage<T>(key: string, val?: T, options?: ServerStorageOptions, targetStorage?: Storage): boolean {
	if (isUndefined(val))
		return writeRawStorage(key, undefined, options, targetStorage);
	const stash = stringify(val);
	if (!isString(stash))
		return false;
	return writeRawStorage(key, stash, options, targetStorage);
}
