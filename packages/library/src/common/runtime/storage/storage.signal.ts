/**
 * Reactive signal-backed storage bindings.
 *
 * Split from `storage.library.ts` so `signify` and `Finalizer` dependencies remain isolated
 * from non-reactive storage consumers.
 */
import { CONTEXT, getContext } from '#library/utility.library.js';
import { isDefined, isUndefined, isCallable } from '#library/assertion.library.js';
import { Finalizer } from '../finalizer.class.js';
import { signify, type WritableSignal } from '../signify.library.js';
import { getActiveStorage, nodeStorage } from './storage.core.js';
import { getStorage, setStorage } from './storage.object.js';

const context = getContext();

interface StorageSignalBinding {
	update: (val: any) => void;
	defaultValue: any;
}

const STORAGE_SUBSCRIBERS = new Map<Storage, Map<string, Set<StorageSignalBinding>>>();
const STORAGE_WRITE_SEQ = new WeakMap<object, Map<string, number>>();
let storageListenerRegistered = false;

function bumpWriteSeq(area: object, key: string): number {
	let seqMap = STORAGE_WRITE_SEQ.get(area);
	if (!seqMap) {
		seqMap = new Map();
		STORAGE_WRITE_SEQ.set(area, seqMap);
	}
	const next = (seqMap.get(key) ?? 0) + 1;
	seqMap.set(key, next);
	return next;
}

function getWriteSeq(area: object, key: string): number {
	return STORAGE_WRITE_SEQ.get(area)?.get(key) ?? 0;
}

function ensureStorageListener(): void {
	if (storageListenerRegistered) return;
	if (context.type === CONTEXT.Browser && isCallable(context.global?.addEventListener)) {
		try {
			context.global.addEventListener('storage', (event: any) => {
				const area = event.storageArea ?? getActiveStorage();
				const areaSubscribers = STORAGE_SUBSCRIBERS.get(area);
				if (!areaSubscribers) return;

				if (event.key === null) {
					// storage.clear() occurred: reload all bound keys on that area with defaults
					for (const [key, bindings] of areaSubscribers.entries()) {
						for (const binding of bindings) {
							const updated = getStorage(key, binding.defaultValue, area);
							binding.update(updated);
						}
					}
				} else if (areaSubscribers.has(event.key)) {
					const bindings = areaSubscribers.get(event.key)!;
					for (const binding of bindings) {
						const updated = getStorage(event.key, binding.defaultValue, area);
						binding.update(updated);
					}
				}
			});
			storageListenerRegistered = true;
		} catch {
			// ignore in restricted environments
		}
	}
}

function notifyStorageSubscribers(area: Storage, key: string, val: any, exclude?: StorageSignalBinding): void {
	const bindings = STORAGE_SUBSCRIBERS.get(area)?.get(key);
	if (!bindings) return;

	for (const binding of bindings) {
		if (binding !== exclude)
			binding.update(val);
	}
}

/**
 * Creates a reactive WritableSignal synchronized with persistent storage.
 * - Call `sig()` to read the stored value (with automatic dependency tracking).
 * - Call `sig(newValue)` or set `sig.value = newValue` to update the signal and persist to storage.
 * - In browser environments, automatically listens to window 'storage' events for cross-tab synchronization.
 *
 * @param key - The storage key to bind
 * @param defaultValue - Optional fallback value if key does not exist
 * @returns A WritableSignal bound to the persistent storage key
 * @internal
 */
export function toSignal<T>(key: string, defaultValue?: T): WritableSignal<T> {
	ensureStorageListener();
	const boundStorage: any = context.type === CONTEXT.Browser ? getActiveStorage() : nodeStorage;

	const hasPersistentBackend = context.type !== CONTEXT.WebWorker && context.type !== CONTEXT.Unknown;
	let initial = getStorage<T>(key, undefined as any, boundStorage);
	if (isUndefined(initial) && isDefined(defaultValue)) {
		if (setStorage(key, defaultValue, {}, boundStorage) || !hasPersistentBackend) {
			notifyStorageSubscribers(boundStorage, key, defaultValue);
			initial = defaultValue;
		}
	}
	const sig = signify<T>((isDefined(initial) ? initial : defaultValue) as T);

	const binding: StorageSignalBinding = {
		update: (val: any) => sig.set(val),
		defaultValue,
	};

	let areaSubscribers = STORAGE_SUBSCRIBERS.get(boundStorage);
	if (!areaSubscribers) {
		areaSubscribers = new Map();
		STORAGE_SUBSCRIBERS.set(boundStorage, areaSubscribers);
	}
	let keyBindings = areaSubscribers.get(key);
	if (!keyBindings) {
		keyBindings = new Set();
		areaSubscribers.set(key, keyBindings);
	}
	keyBindings.add(binding);

	let isDisposed = false;
	const dispose = () => {
		if (isDisposed) return;
		isDisposed = true;
		const set = areaSubscribers.get(key);
		if (set) {
			set.delete(binding);
			if (set.size === 0) {
				areaSubscribers.delete(key);
				if (areaSubscribers.size === 0)
					STORAGE_SUBSCRIBERS.delete(boundStorage);
				STORAGE_WRITE_SEQ.get(boundStorage)?.delete(key);
			}
		}
	};

	const writeBinding = (val: T): boolean => {
		const persisted = setStorage(key, val, {}, boundStorage);
		if (!persisted && hasPersistentBackend)
			return false;
		const mySeq = bumpWriteSeq(boundStorage, key);
		sig.set(val);
		if (getWriteSeq(boundStorage, key) === mySeq)
			notifyStorageSubscribers(boundStorage, key, val, binding);
		return persisted;
	};

	const accessor = function (this: any, ...args: [T?]): any {
		if (args.length === 0)
			return sig();

		const val = args[0] as T;
		writeBinding(val);
		return sig.get();
	} as WritableSignal<T>;

	Object.defineProperties(accessor, {
		get: { value: () => sig.get(), writable: false, configurable: false },
		set: {
			value: (val: T) => {
				writeBinding(val);
			},
			writable: false,
			configurable: false,
		},
		value: {
			get: () => sig.value,
			set: (val: T) => {
				writeBinding(val);
			},
			configurable: false,
			enumerable: true,
		},
		epoch: {
			get: () => sig.epoch,
			configurable: false,
			enumerable: true,
		},
		addConsumer: { value: (c: any) => sig.addConsumer(c), writable: false, configurable: false },
		removeConsumer: { value: (c: any) => sig.removeConsumer(c), writable: false, configurable: false },
		poll: { value: () => sig.poll(), writable: false, configurable: false },
		dispose: { value: dispose, writable: false, configurable: false },
		[Symbol.dispose]: { value: dispose, writable: false, configurable: false },
		[Symbol.toStringTag]: { value: 'Signify', writable: false, configurable: false },
	});

	Finalizer.register(accessor, dispose);
	return Object.freeze(accessor);
}
