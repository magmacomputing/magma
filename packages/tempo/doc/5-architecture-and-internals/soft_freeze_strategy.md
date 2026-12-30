# Soft Freeze Strategy

The **Soft Freeze** is a design pattern used in the Tempo library to balance **Public Immutability** with **Internal Extensibility**. It ensures that shared registries (like `NUMBER`, `FORMAT`, or `DURATION`) are read-only for users while remaining mutable for internal library features like plugin and runtime updates.

## The Problem

Standard JavaScript `Object.freeze()` is a "Hard Freeze":
- **Pros**: Guaranteed immutability; prevents accidental state corruption.
- **Cons**: Impossible to extend. Once frozen, even the library itself cannot add new formats or number-words (e.g., during plugin registration or configuration via `Tempo.use()`).

An unfrozen object is even riskier:
- **Risk**: A user could accidentally write `NUMBER['one'] = 'two'`, which would break the library globally for all instances.

## The Solution: Soft Freeze

A Soft Freeze uses a **Read-Only Proxy** wrapped around a **Mutable Target**.

### 1. The Proxy (Public Shield)
The Proxy traps all mutation attempts (`set`, `deleteProperty`, `defineProperty`) and returns `false`. This makes the object look and feel like a frozen object to the public API.

### 2. The Target (Internal Source of Truth)
The underlying object remains mutable. It is NOT passed through `Object.freeze()`. This allows the library to perform controlled mutations when explicitly requested (e.g., during plugin registration).

### 3. Access Control ($Target Symbol)
The library uses a private `Symbol` called `$Target`. Only code with access to this symbol can "unwrap" the proxy to access the mutable underlying object.

---

## Implementation Details

### `proxy.library.ts`
The core logic resides in `proxify`, which takes a `ProxyMode` (`'frozen' | 'readonly' | 'mutable'`, defaulting to `'frozen'`) and an optional `skip` `WeakSet<object>` for deep-freeze cycle/exclusion tracking.

- **Hard Freeze** (`mode = 'frozen'`): Both the proxy and the target are immutable (`frozen: true, lock: true`).
- **Soft Freeze** (`mode = 'readonly'`): The proxy is read-only, while the underlying target stays mutable (`frozen: true, lock: false`).
- **Mutable** (`mode = 'mutable'`): Neither the proxy nor the target is locked (`frozen: false, lock: false`).

```typescript
export function proxify<T extends object>(target: T, mode?: 'frozen' | 'readonly', skip?: WeakSet<object>): Readonly<T>;
export function proxify<T extends object>(target: T, mode: 'mutable', skip?: WeakSet<object>): T;
export function proxify<T extends object>(target: T, mode?: ProxyMode, skip?: WeakSet<object>): Readonly<T> | T;
export function proxify<T extends object>(target: T, mode: ProxyMode = 'frozen', skip = new WeakSet<object>()): any {
	const validMode = assertProxyMode(mode);
	const frozen = validMode !== 'mutable';
	const lock = validMode === 'frozen';
	return factory(target, { frozen, lock, skip, bind: frozen });
}
```

### `enumerate.library.ts`
The `enumify` utility uses Soft Freeze by default for registries that are intended to be extensible.

```typescript
export function enumify(list, frozen = false) {
	const target = Object.create(proto, descriptors);

	// Proxy is always read-only; the target is frozen only when requested.
	// This allows extensible library registries to be safely updated via the private $Target symbol.
	return proxify(target, frozen ? 'frozen' : 'readonly');
}
```

## Benefits
1. **Bulletproof Public API**: Users cannot accidentally overwrite library constants.
2. **Library Extensibility**: A plugin can add new data to registries at runtime without bypasses or 'hacks'.
3. **Safe Global Discovery**: External discovery objects (via `Symbol.for('$Tempo')`) can extend the library with new aliases but are prevented from overwriting core keys.
4. **Internal State Integrity**: Centralized `STATE` objects are protected from direct access while providing a single source of truth.
5. **Transparent Experience**: The object behaves like a POJO (Plain Old JavaScript Object) in the debugger and typical usage.

## The "Safe Merge" Rule

To prevent a global discovery object from "trashing" the registry, the library implements a **Safe Merge** rule for all shared states.

When merging external data (discovery or plugin):
- **Additive Only**: New keys are added.
- **Root Protection**: Core building blocks (like `NUMBER['one']` or `FORMAT['iso']`) are protected from being overwritten.

This ensures that while the library is extensible, its fundamental logic remains deterministic and secure across all environments.

---

::: info
**v2.1.2 Update**: The Soft Freeze is now tightly integrated with the **Diagnostic Engine**. Internal state updates bypass the Proxy using a private Symbol, allowing the engine to remain "Silent" while performing complex transactional updates during the discovery phase.
:::
