import { $Mutable, $Unwrapped } from '#library/symbol.library.js';
import { capitalize } from '#library/string.library.js';
import { secure } from '#library/proxy.library.js';
import { isReference, isUndefined, isString, isSymbol, isCallable, isSafeKey, isBranded } from '#library/assertion.library.js';
import { hasOwn, hasKey } from '#library/primitive.library.js';
import { registerSerializable } from '#library/runtime/serialize/serialize.core.js';
import { registerType, getSafeTag } from '#library/type.library.js';
import type { Constructor, Type } from '#library/type.library.js';

/**
 * Some interesting Class Decorators 
 */

/**
 * Determines a class name from its string tag, decorator context name, or constructor name.
 *
 * @param value - The class whose name should be determined
 * @param contextName - An optional name from the decorator context
 * @returns The resolved class name, or `undefined` when no name is available
 * @internal
 */
function getClassName<T extends Constructor>(value: T, contextName: string | symbol | undefined): string | undefined {
	return getSafeTag(value) ?? (isUndefined(contextName) ? (value.name || undefined) : String(contextName));
}

/**
 * Creates a class wrapper that applies an immutability strategy to each instance and hardens its static and prototype members.
 *
 * @param value - The class to wrap
 * @param name - The class name used for type registration, when available
 * @param addInitializer - Registers the initializer that hardens class members
 * @param immutabilityStrategy - Transforms each created instance
 * @param metadata - Optional decorator metadata used to determine mutable members
 * @returns The wrapped class, or the original class when subclass wrapping is incompatible with its private state
 * @internal
 */
function createImmutableWrapper<T extends Constructor>(
	value: T,
	name: string | undefined,
	addInitializer: (initializer: () => void) => void,
	immutabilityStrategy: (instance: any) => any,
	metadata?: any
): T {
	const safeName = name || 'Anonymous';

	addInitializer(() => {
		const metaSymbol = (Symbol as any).metadata;
		const meta = metadata ?? (metaSymbol ? (value as any)[metaSymbol] : undefined);

		const skip = [
			...((value as any)[$Mutable] ?? (value as any).$Mutable ?? []),
			...((value?.prototype as any)?.[$Mutable] ?? (value?.prototype as any)?.$Mutable ?? []),
			...(meta?.[$Mutable] ?? meta?.$Mutable ?? []),
		];

		hardenClassStaticsAndPrototypes(value, value, skip);
	});

	// Classes with private static state (#field or transpiled WeakMap private fields) cannot be subclass-wrapped
	// without breaking ECMAScript private field brand checks. Return original constructor directly.
	const codeStr = isCallable(value) ? Function.prototype.toString.call(value) : '';
	const hasPrivateState = codeStr.includes('#') || codeStr.includes('WeakMap') || codeStr.includes('__private') || codeStr.includes('privateMap');
	const isRawConstructor = (value as any)[$Unwrapped] === true || (value as any).raw === true || (value as any)[$Mutable] === 'unwrapped' || hasPrivateState;

	if (isRawConstructor) {
		if (name) registerType(value, name as Type);
		return value;
	}

	const wrapper = {
		[safeName]: class extends value {
			constructor(...args: any[]) {
				super(...args);
				return immutabilityStrategy(this);
			}
		}
	}[safeName] as T;

	if (name)
		registerType(wrapper, name as Type);

	return wrapper;
}

/**
 * Determines if a member should be skipped during hardening based on the skip list.
 * Supports both simple string/symbol entries and conditional skip entries.
 *
 * @param name - The member name to check
 * @param skipList - Array of skip entries (strings, symbols, or conditional objects)
 * @returns True if the member should be skipped, false otherwise
 * @internal
 */
function shouldSkipMember(name: string | symbol, skipList: any): boolean {
	if (!Array.isArray(skipList)) return false;
	return skipList.some(entry => {
		if (isString(entry) || isSymbol(entry)) {
			return entry === name;
		}
		if (hasKey(entry, 'name')) {
			if (entry.name !== name) return false;
			const cond = (entry as any).condition;
			return isCallable(cond) ? Boolean(cond()) : Boolean(cond ?? true);
		}
		return false;
	});
}

/**
 * Locks existing static and prototype members while allowing new members to be added.
 *
 * @internal
 */
function hardenClassStaticsAndPrototypes(value: any, wrapper: any, skip: any) {
	const lockStatic = (ctor: object) => {
		Reflect.ownKeys(ctor).forEach(name => {
			if (!isSafeKey(name) || name === 'length' || name === 'name') return;
			if (shouldSkipMember(name, skip)) return;
			const desc = Object.getOwnPropertyDescriptor(ctor, name);
			if (!desc) return;
			// Only lock if configurable or writable
			const update: PropertyDescriptor = {};
			if (desc.configurable) update.configurable = false;
			if ('writable' in desc && desc.writable) update.writable = false;
			if (Object.keys(update).length)
				Object.defineProperty(ctor, name, { ...desc, ...update });
		});
	}

	// Lock statics for both original and wrapper
	lockStatic(value);
	lockStatic(wrapper);

	// Lock down all existing prototype properties, but do NOT freeze the prototype object
	const lockPrototype = (proto: object) => {
		if (!isReference(proto)) return;
		Reflect.ownKeys(proto).forEach(name => {
			if (!isSafeKey(name)) return;
			if (shouldSkipMember(name, skip)) return;
			const desc = Object.getOwnPropertyDescriptor(proto, name);
			if (!desc) return;
			const update: PropertyDescriptor = {};
			if (desc.configurable) update.configurable = false;
			if ('writable' in desc && desc.writable) update.writable = false;
			if (Object.keys(update).length)
				Object.defineProperty(proto, name, { ...desc, ...update });
		});
	}

	lockPrototype(value.prototype);
	lockPrototype(wrapper.prototype);
}

/**
 * A class decorator that secures a class instance with a mutation-throwing Proxy.
 * Provides "noisy immutability" by throwing an error if modifications are attempted.
 * 
 * @remarks
 * **Workaround:** To protect against aggressive bundlers (Rollup/Terser) mutating the TS 7.0 
 * ES2022 decorator IIFE structure, users must append `return Object.freeze(this) as this;` 
 * (or the `secure` equivalent) to their constructors to ensure immutability survives production bundling.
 * 
 * @param value - The class constructor to secure
 * @param context - The decorator context
 * @returns The secured class wrapper
 * @example
 * ```ts
 * @Securable
 * class Config { ... }
 * ```
 */
export function Securable<T extends Constructor>(value: T, { kind, name, addInitializer, metadata }: ClassDecoratorContext<T>): T | void {
	const finalName = getClassName(value, name);

	switch (kind) {
		case 'class':
			return createImmutableWrapper(value, finalName, addInitializer, secure, metadata);
		default:
			throw new Error(`@Securable decorating unknown 'kind': ${kind} (${name})`);
	}
}

/** 
 * A class decorator that freezes a class instance to prevent modification.
 * Provides "silent immutability" by silently ignoring modifications in non-strict mode.
 * 
 * @remarks
 * **Workaround:** To protect against aggressive bundlers (Rollup/Terser) mutating the TS 7.0 
 * ES2022 decorator IIFE structure, users must append `return Object.freeze(this) as this;` to their 
 * constructors to ensure immutability survives production bundling.
 * 
 * @param value - The class constructor to freeze
 * @param context - The decorator context
 * @returns The immutable class wrapper
 * @example
 * ```ts
 * @Immutable
 * class Config { ... }
 * ```
 */
export function Immutable<T extends Constructor>(value: T, { kind, name, addInitializer, metadata }: ClassDecoratorContext<T>): T | void {
	const finalName = getClassName(value, name);

	switch (kind) {
		case 'class':
			return createImmutableWrapper(value, finalName, addInitializer, (instance) => { Object.freeze(instance); return instance; }, metadata);

		default:
			throw new Error(`@Immutable decorating unknown 'kind': ${kind} (${name})`);
	}
}

/**
 * A class decorator that registers a class for serialization with the runtime type system.
 * 
 * @param value - The class constructor to register
 * @param context - The decorator context
 * @returns The original class constructor
 * @example
 * ```ts
 * @Serializable
 * class DataModel { ... }
 * ```
 */
export function Serializable<T extends Constructor>(value: T, { kind, name, addInitializer }: ClassDecoratorContext<T>): T | void {
	const finalName = getClassName(value, name);

	if (finalName)
		registerType(value, finalName as Type);

	switch (kind) {
		case 'class':
			if (finalName)
				addInitializer(() => registerSerializable(finalName, value));// register the class for serialization, via its toString() method

			return value;

		default:
			throw new Error(`@Serializable decorating unknown 'kind': ${kind} (${name})`);
	}
}

/**
 * A class decorator that prevents instantiation of the class.
 * Useful for grouping static methods together without allowing instances to be created.
 * 
 * @param value - The class constructor to make static
 * @param context - The decorator context
 * @returns A wrapper that throws a TypeError when instantiated
 * @example
 * ```ts
 * @Static
 * class MathUtils { ... }
 * ```
 */
export function Static<T extends Constructor>(value: T, { kind, name }: ClassDecoratorContext<T>): T | void {
	const finalName = getClassName(value, name) as Type;

	switch (kind) {
		case 'class': {
			const safeName = finalName || 'Anonymous';
			const wrapper = {
				[safeName]: class extends value {
					constructor(...args: any[]) {
						throw new TypeError(`${safeName} is not a constructor`);
						super(...args);
					}
				}
			}[safeName] as T;

			if (finalName) {
				registerType(value, `${finalName}_original` as Type)// register the original class definition
				registerType(wrapper, finalName);										// register the wrapper as the authoritative definition
			}

			return wrapper;
		}

		default:
			throw new Error(`@Static decorating unknown 'kind': ${kind} (${name})`);
	}
}

/**
 * Applies a string tag to a class and its prototype.
 *
 * Supports direct use as `@StringTag` and configured use as `@StringTag('CustomName')`.
 *
 * @param tagOrValue - A custom tag string or the class constructor when used directly.
 * @param context - The decorator context for direct decorator usage.
 * @returns The decorated class or a decorator that applies the tag.
 */
export function StringTag<T extends Constructor>(tagOrValue?: string | T, context?: ClassDecoratorContext<T>): any {
	const applyTag = (value: T, customTag?: string, contextName?: string | symbol) => {
		const proto = value.prototype;
		const tagName = customTag ?? getClassName(value, contextName);

		if (tagName) {
			if (proto && !hasOwn(proto, Symbol.toStringTag)) {
				Object.defineProperty(proto, Symbol.toStringTag, {
					value: tagName,
					configurable: true,
					writable: false,
					enumerable: false,
				});
			}

			if (!value.name || value.name !== tagName) {
				try {
					Object.defineProperty(value, 'name', {
						value: tagName,
						configurable: true,
						writable: false,
						enumerable: false,
					});
				} catch { }
			}
		}

		return value;
	}

	if (isCallable(tagOrValue) && context?.kind === 'class')
		return applyTag(tagOrValue as T, undefined, context.name);

	return (value: T, ctx?: ClassDecoratorContext<T>) => {
		return applyTag(value, isString(tagOrValue) ? tagOrValue : undefined, ctx?.name);
	}
}

/**
 * Attaches a brand symbol to a class prototype, ensures Symbol.toStringTag is set,
 * and provides static `is<ClassName>()` and `[Symbol.hasInstance]` checking.
 *
 * Supports direct use as `@Branded` and configured use as `@Branded()`, `@Branded('CustomName')`,
 * or `@Branded(mySymbol, 'CustomName')`.
 *
 * @param brandOrValue - A custom symbol, string name, or the class constructor when used directly.
 * @param nameOrContext - A custom name string, or the decorator context when used directly.
 * @returns The decorated class or a decorator factory that applies the brand.
 * @example
 * ```ts
 * @Branded
 * class Pledge<T> { ... }
 * 
 * Pledge.isPledge(p); // true
 * p instanceof Pledge; // true
 * ```
 */
export function Branded<T extends Constructor>(
	brandOrValue?: symbol | string | T,
	nameOrContext?: string | ClassDecoratorContext<T>,
): any {
	const applyBrand = (
		value: T,
		customBrand?: symbol | string,
		customName?: string,
		contextName?: string | symbol
	) => {
		const rawName = customName
			?? (isString(customBrand) ? customBrand : undefined)
			?? (isSymbol(customBrand) && customBrand.description ? customBrand.description : undefined)
			?? getClassName(value, contextName);

		const name = rawName ? String(rawName).replace(/^\$/, '') : 'Instance';
		const isExplicit = isString(customBrand) || isString(customName);
		const brandSymbol = isSymbol(customBrand)
			? customBrand
			: isExplicit
				? Symbol.for(`Brand.${name}`)
				: Symbol(`Brand.${name}`);

		const isInstance = (val: unknown): boolean => isBranded(val, brandSymbol);

		// 1. Attach brand symbol to prototype (non-enumerable, non-writable, non-configurable)
		const proto = value.prototype;
		if (proto && !hasOwn(proto, brandSymbol)) {
			Object.defineProperty(proto, brandSymbol, {
				value: true,
				configurable: false,
				writable: false,
				enumerable: false,
			});
		}

		// 2. Auto-apply Symbol.toStringTag to prototype if not already defined
		if (proto && !hasOwn(proto, Symbol.toStringTag)) {
			Object.defineProperty(proto, Symbol.toStringTag, {
				value: name,
				configurable: true,
				writable: false,
				enumerable: false,
			});
		}

		// 3. Align constructor name if needed (e.g. minified builds)
		if (!value.name || value.name !== name) {
			try {
				Object.defineProperty(value, 'name', {
					value: name,
					configurable: true,
					writable: false,
					enumerable: false,
				});
			} catch { }
		}

		// 4. Attach static is<ClassName> method (e.g. isPledge)
		const methodName = `is${capitalize(name)}`;
		if (!hasOwn(value, methodName)) {
			try {
				Object.defineProperty(value, methodName, {
					value: isInstance,
					configurable: true,
					writable: false,
					enumerable: false,
				});
			} catch { }
		}

		// 5. Attach Symbol.hasInstance for instanceof checking
		if (!hasOwn(value, Symbol.hasInstance)) {
			try {
				Object.defineProperty(value, Symbol.hasInstance, {
					value: function (val: unknown) {
						if (hasOwn(this, methodName)) {
							const customGuard = (this as any)[methodName];
							if (isCallable(customGuard)) return customGuard.call(this, val);
						}
						return isReference(val) && isReference(this?.prototype) && Object.prototype.isPrototypeOf.call(this.prototype, val);
					},
					configurable: true,
					writable: false,
					enumerable: false,
				});
			} catch { }
		}

		return value;
	};

	// Direct decorator usage: @Branded
	if (isCallable(brandOrValue) && (nameOrContext as ClassDecoratorContext<T>)?.kind === 'class')
		return applyBrand(brandOrValue as T, undefined, undefined, (nameOrContext as ClassDecoratorContext<T>).name);

	// Configured usage: @Branded(...)
	return (value: T, ctx?: ClassDecoratorContext<T>) => {
		const customBrand = (isString(brandOrValue) || isSymbol(brandOrValue)) ? brandOrValue : undefined;
		const customName = isString(nameOrContext) ? nameOrContext : undefined;
		return applyBrand(value, customBrand, customName, ctx?.name);
	};
}

export interface SingletonOptions {
	/** If true, prevents throwing when subsequent instantiations pass different arguments */
	allowArgMismatch?: boolean;
}

/**
 * A class decorator that transforms a class into a Singleton pattern.
 * Intercepts constructor calls to return a cached instance upon subsequent instantiations.
 * Also attaches a static `.instance` property to the decorated constructor.
 * 
 * @param targetOrOptions - Class constructor or Singleton options
 * @param context - Optional decorator context (when used without parentheses)
 * @example
 * ```ts
 *  @ Singleton
 *  class ConfigStore {
 *    public apiKey = 'secret_123';
 *  }
 * 
 *  const a = new ConfigStore();
 *  const b = new ConfigStore();
 *  console.log(a === b); // true
 *  console.log((ConfigStore as any).instance === a); // true
 * ```
 */
export function Singleton<T extends Constructor>(
	targetOrOptions?: T | SingletonOptions,
	context?: ClassDecoratorContext<T>
): any {
	const decorate = (value: T, options?: SingletonOptions) => {
		let instance: InstanceType<T> | undefined;
		let initialArgs: any[] | undefined;
		const safeName = value.name || 'Singleton';

		const wrapper = {
			[safeName]: class extends value {
				constructor(...args: any[]) {
					if (instance) {
						if (options?.allowArgMismatch !== true && initialArgs) {
							const prev = initialArgs;
							const isMismatch = args.length !== prev.length || args.some((arg, i) => arg !== prev[i]);
							if (isMismatch)
								throw new Error(`[Singleton] Argument mismatch on subsequent instantiation of '${safeName}'`);
						}
						return instance as any;
					}
					super(...args);
					initialArgs = args;
					instance = this as InstanceType<T>;
					return this;
				}
			}
		}[safeName] as T;

		Object.defineProperty(wrapper, 'instance', {
			get: () => instance,
			configurable: true,
			enumerable: false,
		});

		return wrapper;
	};

	if (isCallable(targetOrOptions) && context?.kind === 'class') {
		return decorate(targetOrOptions as T);
	}

	return (value: T, _ctx?: ClassDecoratorContext<T>) => {
		return decorate(value, targetOrOptions as SingletonOptions);
	};
}

export type MutableCondition = boolean | (() => boolean);

/**
 * A method, property, or getter decorator that marks a class member to remain mutable
 * when the class is decorated with `@Immutable` or `@Securable`.
 *
 * @param condition - Optional boolean or predicate function. If provided, the member remains mutable ONLY when condition evaluates to true.
 * @example
 * ```ts
 *  @ Mutable()
 *  static cache;
 *
 *  @ Mutable(() => isTestEnvironment())
 *  static init() { ... }
 * ```
 */
export function Mutable(targetOrCondition?: MutableCondition | any, context?: any): any {
	const applyMutable = (ctx: any, condition?: MutableCondition) => {
		const entry = {
			name: ctx.name,
			condition: isCallable(condition) ? condition : () => (condition ?? true),
		};

		if (ctx.metadata) {
			let list = ctx.metadata[$Mutable];
			if (!Array.isArray(list)) {
				list = [];
				Object.defineProperty(ctx.metadata, $Mutable, { value: list, writable: true, configurable: true });
			}
			list.push(entry);
		}

		ctx.addInitializer(function (this: any) {
			const targets = [this];
			if (this && isCallable(this.constructor) && this.constructor !== this) {
				targets.push(this.constructor);
			}
			for (const target of targets) {
				let list = (target as any)[$Mutable];
				if (!Array.isArray(list)) {
					list = [];
					Object.defineProperty(target, $Mutable, { value: list, writable: true, configurable: true });
				}
				list.push(entry);
			}
		});
	};

	if (hasKey(context, 'kind'))
		return applyMutable(context, true);

	return (_value: any, ctx: any) => {
		applyMutable(ctx, targetOrCondition as MutableCondition);
	};
}