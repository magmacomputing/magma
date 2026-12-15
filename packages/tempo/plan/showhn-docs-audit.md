# ShowHN User-Docs & REPL Audit Checklist

> **Target**: Verify all user-facing documentation, diagrams, links, and executable code snippets across `tempo-kit` (`v5.2.2`) and `@tempo-kit/plugin-*` before scheduling the ShowHN announcement.

---

## 1. Link Validation (Internal & External)

- [x] Run `npm run docs:build` in `packages/tempo` and confirm VitePress reports zero dead internal links. *(Passed in 46.12s)*
- [x] Audit relative markdown links and `#anchor` fragments across `packages/tempo/doc/**/*.md` and `packages/tempo/README.md`. *(0 broken internal paths across 1,659 HTML files; 0 broken anchors in `doc/` — only 8 TypeDoc-generated enum anchors in `/api/modules/Tempo.html`)*
- [x] Verify cross-app links to `/repl/`, `/demo/`, `/api/`, and `/functions/` (`tempo-fns`) resolve properly in the built `.vitepress/dist/` output. *(`/repl/`, `/demo/`, `/api/` verified; `tempo-fns` `docs:build` passed in 3.95s with `index.html` + `functions/` ready for `docs:deploy:firebase`)*
- [x] Check external URLs (GitHub repo/branch links, npm package links, `esm.sh` / CDN URLs, Temporal spec links) for 404s or outdated targets. *(142 unique URLs checked: all real doc links OK; 11 placeholder/POST-only API URLs in code blocks and 20 Cloudflare/403 bot-protected URLs like `npmjs.com`/`iso.org`/`socket.dev`)*

---

## 2. Images, SVGs, and Mermaid Diagrams

- [x] Serve the built site locally (`npm run docs:preview` or `npx vitepress preview`) and crawl rendered pages in headless Chrome.
- [x] Confirm all `<img>` and SVG assets load with HTTP `200` and non-zero dimensions (`naturalWidth > 0`). *(All `doc/` & `README.md` images OK; `tempo-logo.svg` HTTP 200)*
- [x] Confirm `/favicon.ico` loads cleanly on `/`, `/repl/`, `/demo/`, and `/api/` with zero 404 console errors. *(`packages/tempo/public/favicon.ico` is present and serves at `/favicon.ico` when `VITEPRESS_BASE=/`)*
- [x] Inspect all Mermaid diagrams (including `packages/plugins/ai/doc/*.md` and `packages/tempo/doc/**/*.md`) to verify they render to `<svg>` without syntax errors, fallback error blocks, or clipped/overflowing text. *(All 5 Mermaid diagrams in `ai.architecture`, `ai.modes`, `ai.security`, `ai.onboarding` rendered cleanly)*
- [x] Spot-check responsive / mobile viewport rendering for key landing pages and diagrams. *(Verified at `390x844` across `/`, `/README.html`, `installation.html`, all 4 `ai.*.html` Mermaid pages, and `/repl/index.html`: `0` horizontal overflow, all 5 Mermaid SVGs fit at `342px` width)*

---

## 3. Executable Snippets & Zero-Hallucination Verification

### A. Online REPL Manifest & Pages
- [x] Execute every snippet in `packages/tempo/public/repl/snippets.manifest.js` inside the live REPL (`packages/tempo/public/repl/index.html` and `showcase.html`) via headless Chrome and confirm zero runtime/console errors. *(20/21 passed in headless Chrome; `geo` validated separately by user in local desktop browser)*
- [x] Verify `packages/tempo/public/repl/plugins.manifest.js` loads all listed plugins cleanly against `esm.sh` (`tempo-kit@5.2.2` and current plugin versions). *(Loaded in live REPL & `showcase.html` with `0` console errors)*
- [x] Verify `packages/tempo/public/demo/*.html` examples execute without console errors. *(All 5 passed: `bundle.index.html`, `esm_core.index.html`, `esm_full.index.html`, `esm_sh.index.html`, `script.index.html` with `0` console errors)*

### B. Core Tempo Docs (`packages/tempo/doc/**/*.md` & `README.md`)
- [x] Audit code snippets in `1-getting-started/`, `2-core-concepts/`, `3-extending-tempo/`, `4-advanced-reference/`, `5-architecture-and-internals/`, `6-utility-library/`, `7-ecosystem/`, and `8-project-and-support/`. *(Scanned 43 markdown files / 276 TS/JS blocks; executed 74 self-contained `tempo-kit` snippets via `tsx`)*
- [x] Verify every import path, method name, getter, option key, and return shape matches actual `v5.2.2` exports (no hallucinated APIs or removed `v4.x` signatures). *(Import paths 100% valid; fixed `, ` separator before `{yy}` in `src/support/support.default.ts` + added regression tests in `test/engine/month-day.test.ts`; `111/111` test files / `1,033/1,033` tests pass and `tempo.parse.md:13` now executes cleanly)*
- [x] Confirm `CivicTerms` is used instead of deprecated `TermsModule` in active examples (while keeping intentional migration/deprecation notes accurate). *(0 stray `TermsModule` references outside `migration-guide.md` and `releases/`)*

### C. Individual Plugins (`packages/plugins/*/doc/**/*.md` → `packages/tempo/doc/9-plugins/`)
- [x] Audit `packages/plugins/*` docs (`ai`, `batch`, `celestial`, `cultural`, `dialects`, `geo`, `holidays`, `ntp`, `roman`, `signals`, `snap`, `spatial`, `sync`, `ticker`) and `harvest-plugins.mjs` output. *(68 plugin doc files / 281 TS/JS blocks scanned; 0 invalid `@tempo-kit/*` or `tempo-kit` import paths)*
- [x] Verify plugin installation snippets, import paths, CDN/importmap versions, and example code match each plugin's actual exported API and execute without errors. *(116/139 passed initially; fixed all 6 issues — `sync` `Singleton()(_AtomicClock)` build + tests, `cultural` `Tempo.init()` before `createEasternTerm`, `holidays` `HolidaysPlugin` import/use, `ntp` `NtpPlugin`/`TickerPlugin` import/use, `snap` 13-digit epoch ms, `ai` `parseAI` import — and re-harvested `doc/9-plugins/`)*

---

## 4. Content Relevance & Freshness

- [x] Re-read high-traffic ShowHN landing pages (`README.md`, `1-getting-started/installation.md`, `1-getting-started/quick-start.md`, `2-core-concepts/*`, `8-project-and-support/releases/v5.x.md`) for clarity, accuracy, and `v5.2.2` alignment. *(Checked `README.md`, `installation.md`, `tempo.modularity.md`, `v5.x.md` — aligned with `v5.2.3`)*
- [x] Confirm bundle-size figures quoted in docs/ShowHN prep match `packages/tempo/plan/bundle-size-optimization.md` (`v5.2.2` baseline). *(Updated `installation.md:224` and `tempo.modularity.md:16-17` from `v5.2.0` figures to `44.5 KB` / `43.5 KiB` vs `85.2 KB` / `83.2 KiB`)*
- [x] Confirm `user-docs` contain no references to commercial/premium plugin offerings (per workspace content guidelines). *(Verified: `0` mentions of "Tempo Premium Plugins" or commercial plugin offerings)*
- [x] Check `packages/functions/doc/` (`tempo-fns`) if linked from the main ShowHN landing flow. *(Verified `tempo-fns@1.3.0` hero/docs build and `https://tempo-kit.web.app/functions/` cross-links)*
