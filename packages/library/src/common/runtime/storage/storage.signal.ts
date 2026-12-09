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
import { getActiveStorage, nodeStorage, readRawStorage } from './storage.core.js';
import { getStorage, setStorage } from './storage.object.js';

const context = getContext();

interface StorageSignalBinding {
	update: (val: any) => void;
	defaultValue: any;
}

interface WriteSeqEntry {
	seq: number;
	inFlight: number;
}

const STORAGE_SUBSCRIBERS = new Map<Storage, Map<string, Set<StorageSignalBinding>>>();
const STORAGE_WRITE_SEQ = new WeakMap<object, Map<string, WriteSeqEntry>>();
let storageListenerRegistered = false;

function acquireWriteSeq(area: object, key: string): WriteSeqEntry {
	let seqMap = STORAGE_WRITE_SEQ.get(area);
	if (!seqMap) {
		seqMap = new Map();
		STORAGE_WRITE_SEQ.set(area, seqMap);
	}
	let entry = seqMap.get(key);
	if (!entry) {
		entry = { seq: 0, inFlight: 0 };
		seqMap.set(key, entry);
	}
	entry.seq += 1;
	entry.inFlight += 1;
	return entry;
}

function cleanupWriteSeq(area: object, key: string): void {
	const seqMap = STORAGE_WRITE_SEQ.get(area);
	const entry = seqMap?.get(key);
	if (!entry || entry.inFlight > 0)
		return;
	if (STORAGE_SUBSCRIBERS.get(area as Storage)?.has(key))
		return;
	seqMap!.delete(key);
	if (seqMap!.size === 0)
		STORAGE_WRITE_SEQ.delete(area);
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

function notifyStorageSubscribers(
	area: Storage,
	key: string,
	val: any,
	exclude?: StorageSignalBinding,
	seqGuard?: { entry: WriteSeqEntry; seq: number },
): void {
	const bindings = STORAGE_SUBSCRIBERS.get(area)?.get(key);
	if (!bindings) return;

	for (const binding of bindings) {
		if (seqGuard && seqGuard.entry.seq !== seqGuard.seq)
			return;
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
			const rawBefore = readRawStorage(key, boundStorage);
			const entry = acquireWriteSeq(boundStorage, key);
			const mySeq = entry.seq;
			try {
				notifyStorageSubscribers(boundStorage, key, defaultValue, undefined, { entry, seq: mySeq });
				if (entry.seq !== mySeq || readRawStorage(key, boundStorage) !== rawBefore) {
					const refreshed = getStorage<T>(key, undefined as any, boundStorage);
					initial = isDefined(refreshed) ? refreshed : defaultValue;
				} else {
					initial = defaultValue;
				}
			} finally {
				entry.inFlight -= 1;
				cleanupWriteSeq(boundStorage, key);
			}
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
				cleanupWriteSeq(boundStorage, key);
			}
		}
	};

	const writeBinding = (val: T): boolean => {
		if (isDisposed)
			return false;
		const persisted = setStorage(key, val, {}, boundStorage);
		if (!persisted && hasPersistentBackend)
			return false;
		const entry = acquireWriteSeq(boundStorage, key);
		const mySeq = entry.seq;
		try {
			sig.set(val);
			if (entry.seq === mySeq)
				notifyStorageSubscribers(boundStorage, key, val, binding, { entry, seq: mySeq });
		} finally {
			entry.inFlight -= 1;
			cleanupWriteSeq(boundStorage, key);
		}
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
