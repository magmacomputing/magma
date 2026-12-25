# REPL AST Parser Retrofit Plan

> **Status:** Contingency plan (ready to execute if further JS-grammar edge cases surface in the hand-rolled REPL scanners).

## Goal

Replace the two hand-rolled JavaScript scanners in the Browser REPL with a lightweight, spec-compliant ESTree parser (`acorn` or `meriyah`):

1. `rewriteDynamicImports()` in `packages/tempo/public/repl/worker.js` (~260 lines of lexer/brace/paren heuristics).
2. `stripCommentsAndStrings()` in `packages/tempo/public/repl/index.html` (~160 lines of lexer/brace heuristics).

Expected net diff: **~350–400 lines deleted**, **~70–90 lines added**, zero recurring grammar edge-case churn.

---

## Why Now vs. Later

- **Keep current scanners** if the GitHub PR review on `feature/promote` comes back clean — they are fast, zero-dependency, and already cover the common REPL snippet patterns.
- **Execute this plan** if another review cycle flags any further context-sensitive JS syntax issue (`for-of` vs identifier `of`, labeled blocks vs ternary colons, `case:` labels, tagged templates, `import` property edge cases, etc.).

---

## Parser Choice

| Option | Gzipped Size | ESTree Offsets | Verdict |
| --- | --- | --- | --- |
| **`acorn@8`** via `esm.sh` | ~30 KB | `node.start` / `node.end` | **Recommended** — battle-tested, zero dependencies, supports `allowReturnOutsideFunction` and `allowAwaitOutsideFunction` natively. |
| `meriyah` via `esm.sh` | ~25 KB | `ranges: true` | Viable alternative if raw parse speed ever matters (negligible for <500-line REPL snippets). |

**Parse options (both files):**

```js
acorn.parse(code, {
	ecmaVersion: 'latest',
	sourceType: 'module',
	allowAwaitOutsideFunction: true,
	allowReturnOutsideFunction: true,
	allowImportExportEverywhere: false,
	allowHashBang: true,
});
```

> **Note:** On `SyntaxError`, return early without rewriting so the browser's native `AsyncFunction` throws the exact native syntax error message the user expects.

---

## Implementation Plan

### 1. `packages/tempo/public/repl/worker.js`

- Import `acorn` lazily in `initRuntime()` in parallel with `@js-temporal/polyfill`:
  ```js
  const [temporalMod, acornMod] = await Promise.all([
  	import('https://esm.sh/@js-temporal/polyfill@0.5.1'),
  	import('https://esm.sh/acorn@8'),
  ]);
  ```
- Replace `RE_REGEX_PREFIX_KW`, `RE_CONTROL_PAREN_KW`, `RE_METHOD_MOD_KW`, `RE_ID_START`, `RE_ID_CONTINUE`, `consumeUnicodeEscape`, `canStartRegex`, `isObjectLiteralBrace`, `isClassBodyBrace`, `isMethodContext`, `skipWsAndComments`, `isMethodDefinition`, and `rewriteDynamicImports` with:
  ```js
  function rewriteDynamicImports(code) {
  	if (!parseJs) return code;
  	let ast;
  	try {
  		ast = parseJs(code, PARSE_OPTIONS);
  	} catch {
  		return code;
  	}

  	const offsets = [];
  	(function walk(node) {
  		if (!node || typeof node !== 'object') return;
  		if (node.type === 'ImportExpression') {
  			offsets.push(node.start);
  		}
  		for (const key in node) {
  			if (key === 'loc' || key === 'range') continue;
  			const value = node[key];
  			if (Array.isArray(value)) {
  				for (const item of value) walk(item);
  			} else if (value && typeof value.type === 'string') {
  				walk(value);
  			}
  		}
  	})(ast);

  	if (offsets.length === 0) return code;
  	// Rewrite right-to-left so earlier byte offsets stay valid.
  	offsets.sort((a, b) => b - a);
  	let out = code;
  	for (const start of offsets) {
  		out = out.slice(0, start) + '__replImport' + out.slice(start + 6);
  	}
  	return out;
  }
  ```
- **Edge case check:** `ImportExpression` only represents dynamic `import(...)` calls — never regex literals, strings, comments, template text, method definitions (`{ import() {} }`), property accesses (`obj.import()`), or Unicode identifiers (`αimport()`, `foo\u0069mport()`).

### 2. `packages/tempo/public/repl/index.html`

- Add `parseJs` loaded once via `<script type="module">` (or dynamic `import('https://esm.sh/acorn@8')` cached in module scope).
- Replace `stripCommentsAndStrings()` and the regex-based `useWorker` check with `needsMainThread(code)`:
  - If `parseJs` is available and parses `code`:
    Walk the AST looking for:
    1. `Identifier` matching `navigator | window | document | localStorage | sessionStorage` **when NOT**:
       - a non-computed `MemberExpression.property` (`obj.document`)
       - a non-computed `Property.key` (`{ document: 1 }`)
       - a non-computed `MethodDefinition.key` / `PropertyDefinition.key`
       - a `LabeledStatement.label`
    2. Computed `MemberExpression` where `object` is `Identifier(globalThis | self)` and `property` is a `Literal` string or no-substitution `TemplateLiteral` matching those global names.
    3. `MemberExpression` chain matching `Tempo.geo.lookup`.
  - If `parseJs` is still loading or parsing fails (`SyntaxError`), fall back conservatively to running in the Worker (or regex check for `Tempo.geo.lookup` / top-level browser globals).
- **Important:** When `SyntaxError` occurs, running on the Worker still safely reports the syntax error without risking a main-thread freeze.

### 3. Optional Follow-Up: Shared Utility

If we want zero duplication between `index.html` and `worker.js`, `PARSE_OPTIONS` and the `walk()` helper can live in a small `packages/tempo/public/repl/ast-utils.js` module imported by both (remembering `Access-Control-Allow-Origin: *` already covers `/repl/*.js` in `packages/tempo/firebase.json`).

---

## Verification Matrix

Before merging the retrofit PR, assert all cases below with a quick Node script:

### Worker (`rewriteDynamicImports`)
- `const m = await import('tempo-kit');` → rewritten
- `const obj = { import() { return 1; } };` → unchanged
- `const re = /import("x")/;` → unchanged
- `const f = () => /import("tempo-kit")/;` → unchanged
- `if (ok) /import("x")/.test(s);` → unchanged
- `if (ok) "12" / (await import("scale")).default / 2;` → rewritten
- `this.#if() / (await import("scale")).default / 2;` → rewritten
- `const of = 4; const r = of / 2; await import('x'); const q = 1 / 2;` → rewritten
- `switch (1) { case 1: class C {} /import(foo)/.test('x'); }` → unchanged
- `const αimport = () => 42; return αimport("x");` → unchanged
- `const foo\u0069mport = () => 1; return foo\u0069mport("x");` → unchanged

### Main-Thread Dispatch (`needsMainThread`)
- ``return `${document.title}`;`` → `true` (main thread)
- ``return `document`;`` → `false` (worker)
- `const re = /'/; return document.querySelector('body').tagName;` → `true`
- `return globalThis['document'].title;` → `true`
- ``return globalThis[`document`].title;`` → `true`
- `return { valueOf: () => 12 } / window.innerWidth / 2;` → `true`
- ``const label = `${1 + /window/.test('')}`; while (true) {}`` → `false` (worker)
- `// note\u2028return document.title;` → `true`
- `const arr = ['document']; return arr[0];` → `false`
- `return Tempo.geo.lookup('Sydney');` → `true`

---

## Rollout Checklist

1. Replace scanners in `worker.js` and `index.html`.
2. Run `node --check packages/tempo/public/repl/worker.js` and the verification matrix above.
3. Verify offline/CDN-blocked fallback behavior (no unhandled rejections if `esm.sh` fails).
4. Smoke-test `tempo-kit` presets (Core, Geo, Celestial, Ticker, AI) in the live REPL.
5. Run local CodeRabbit CLI review (`coderabbit review --agent`).
