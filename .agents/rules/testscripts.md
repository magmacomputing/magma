# Test Script Rules (`*.test.ts`)

When creating, updating, or reviewing Vitest test files (`*.test.ts`, `*.spec.ts`) anywhere in the monorepo, follow these conventions:

---

## 1. Do NOT Import Vitest Globals
- **Omit `import { describe, it, test, expect, vi, ... } from 'vitest'`**: Vitest is configured with `globals: true` in `vitest.config.mts` and `"vitest/globals"` in TypeScript configuration.
- Use `describe`, `it`, `test`, `expect`, `beforeEach`, `afterEach`, `beforeAll`, `afterAll`, and `vi` directly as globals without importing them from `'vitest'`.

```ts
// Preferred
describe('Interval', () => {
	it('iterates lazily', () => {
		expect(true).toBe(true);
	});
});

// Avoid redundant vitest imports
import { describe, it, expect } from 'vitest';
```

---

## 2. Prefer `#`-Prefixed Subpath Imports (`src/` & `dist/` Parity)
- **Use `#`-prefixed aliases** (such as `#tempo`, `#tempo/lite`, `#tempo/terms`, `#library`, `#functions`, `#library/assertion.library.js`, etc.) rather than relative `../src/...` paths whenever an alias exists in `vitest.config.mts`.
- **Rationale**: `vitest.config.mts` dynamically resolves `#`-prefixed imports to `src/` during standard runs and to `dist/` when `TEST_DIST=true`, allowing the exact same test suite to validate both source TypeScript and compiled distribution artifacts without modification.

```ts
// Preferred (works seamlessly against both src/ and TEST_DIST=true dist/)
import { Tempo } from '#tempo';
import { Tempo as LiteTempo } from '#tempo/lite';
import { DstTerm } from '#tempo/terms/dst';
import { Interval } from '#library/scheduling/interval.class.js';

// Avoid hardcoded relative paths to src/ when a # alias exists
import { Tempo } from '../../src/tempo.index.js';
```

---

## 3. Use `*.lite.test.ts` for Lightweight (`tempo-kit/lite`) Tests
- **Suffix tests targeting the minimal/lite runtime with `.lite.test.ts`** (e.g. `constructor.lite.test.ts`, `entry.lite.test.ts`, `duration.lite.test.ts`, `term-dispatch.lite.test.ts`), and import from `#tempo/lite`.
- **Rationale**: `vitest.config.mts` explicitly excludes `**/*.lite.test.ts` (and `**/*.lazy.test.ts`) from the standard **`Tempo`** project and runs them in a separate, isolated **`Tempo: Lite`** project so lite-only tests never leak or inherit pre-loaded standard modules or built-in terms.

---

## 4. Trap Expected Console Output (Single Shared Spy Setup)
- **Do NOT create ad-hoc `vi.spyOn(console, ...)` calls in test files**: All 6 Vitest projects share [console-spy.ts](../../packages/library/test/support/console-spy.ts), which spies on `console.{error,warn,debug,log,info,trace}`, clears them (and re-attaches after `vi.restoreAllMocks()`) in `beforeEach`, and filters Node's experimental `localStorage` warning.
- **When asserting console output**: Import `{ spies }` from `packages/library/test/support/console-spy.ts` (or `packages/tempo/test/support/setup.console-spy.ts` in Tempo tests, which calls `resetRuntime()` and re-exports `spies` only).
- **Subprocess tests** (e.g. `execFileSync` fresh-import helpers like `runFresh`): Stub `console.warn = () => {}; console.error = () => {};` inside the child script (or capture `stderr` via `stdio: ['ignore', 'pipe', 'pipe']`) because parent-process Vitest setup files do not execute in child processes.

```ts
// Preferred in-process assertion
import { spies } from '../../support/console-spy.js';

expect(spies.warn).toHaveBeenCalledWith(expect.stringContaining('[Tempo]'));
```
