---
name: bump
description: >-
  Use this skill when the user asks to bump a package version (e.g. /bump tempo,
  /bump celestial, /bump library), update CHANGELOG.md, write release notes,
  synchronize plugin catalogs, and verify builds.
---

# Bump Package Version & Release Notes

When invoked with a package argument (e.g. `/bump tempo`, `/bump celestial`, `/bump library`):

0. **Reconcile Local Version vs. npmjs (Pre-Flight)**:
   - For **private** packages (e.g., `tempo-lib` via `/bump library`), skip npm registry checks and bump directly from `localVersion` (`package.json:version`) using the requested increment (patch by default, or minor/major if specified), prepending a new `CHANGELOG.md` section.
   - For **publishable** (non-`private`) target packages, check both the published `latest` tag and whether the exact `localVersion` is already published on npm (`npm view <pkg> dist-tags --json` and `npm view <pkg>@<localVersion> version`; treat 404/unpublished as not published). Do not rely on `npm:drift` alone to infer whether `localVersion` is unpublished, because a version ahead of `latest` may already exist under another dist-tag such as `next`.
   - Choose the target version and section action by comparing `localVersion` against `npmVersion` (`dist-tags.latest`), exact publication status, and branch/release intent:
     - **First publication (no published versions on npm / 404 from `npm view <pkg> versions --json`):** Keep `localVersion` as the initial release version and update its existing `CHANGELOG.md` / release notes section (only increment if the user explicitly asks to bump it before first publish). If `latest` is absent but versions exist under another dist-tag (e.g., `1.0.0` under `next`), treat those versions as published and select the next unpublished version.
     - **Maintenance release (explicitly requested or on a dedicated maintenance branch for an older major/minor line):** Stay on that release line and select the next unpublished version on it rather than bumping from `npmVersion`. Do not treat a stale feature branch as a maintenance release solely because `localVersion` is behind `latest`.
     - **`localVersion > npmVersion` and exact `localVersion` is NOT published on npm (unreleased WIP version):**
       - If the bump is a **patch** (or unspecified): **keep `localVersion`** as-is and **update in place**—fold the new changes into the existing unreleased `CHANGELOG.md` and release notes section (updating its date to today). Do not increment the patch again.
       - If an explicit **minor** or **major** bump is requested (or warranted by new features) and exceeds `localVersion`'s line, promote from **`npmVersion`** (e.g., `5.3.0` → `5.4.0` or `6.0.0`) and **merge/rename** the existing WIP section into the promoted version.
       - If `localVersion` is already on the requested `minor`/`major` line and unpublished (e.g., local `5.4.0` vs. `latest` `5.3.0` with a `minor` bump), **keep `localVersion`** and update its WIP section in place.
     - **`localVersion <= npmVersion` (on the current release line) OR exact `localVersion` is ALREADY published on npm (e.g., under `next`):**
       - Compute the next unpublished sequential version from `max(localVersion, npmVersion)` (patch by default, or minor/major if specified), update `package.json`, and **prepend a new** `CHANGELOG.md` and release notes section.

1. **Version Bump**:
   - Locate the target package's `package.json`.
   - Apply the version selected in Step 0 (skip modifying `version` if Step 0 retains an unpublished WIP version).
   - Verify workspace inter-package dependencies if applicable.
   - **Plugin Catalog Synchronization**:
     - When bumping any plugin in `packages/plugins/*` (e.g. `dialects`, `ai`, `celestial`, `snap`, etc.), synchronize the bumped version and description in:
       - `packages/plugins/.setup/catalog.json`
       - `packages/tempo/.vitepress/theme/data/catalog.json`
       - `packages/tempo/public/repl/plugins.manifest.js` (if registered for online REPL loading)

2. **CHANGELOG Update**:
   - Apply the section action selected in Step 0 to the target package's `CHANGELOG.md`: **update in place** (WIP version retained), **merge/rename** the existing WIP section into the promoted version (WIP promoted to minor/major), or **prepend a new** release section with the bumped version and current date.
   - Document all additions, modifications, fixes, deprecations, and type improvements made in the release.

3. **Release Notes (for Tempo - `/bump tempo`)**:
   - If bumping `tempo-kit`, update the active release notes document (e.g. `packages/tempo/doc/8-project-and-support/releases/v4.x.md` or `v5.x.md`) using the section action selected in Step 0 (**update in place**, **merge/rename**, or **prepend a new** release block).
   - **Placement**: When prepending a new release block, place it directly at the top of the release document (immediately below the `# 📜 Version X.x History` title) so latest releases appear first for GitHub Pages readers; for **update in place** or **merge/rename** actions within the same major version, keep the existing block at the top of the document. When a promotion crosses a major version (e.g., `5.3.1` → `6.0.0`), move the WIP block from the old major-version document (`v5.x.md`) into the top of the new major-version document (`v6.x.md`). Never use draft or "in-flight" markers.
   - **Tone**: Adopt a relaxed, approachable developer tone (in contrast to the strict, formal, low-level technical format of `CHANGELOG.md`). Focus on developer experience, why changes matter, and migration ease.
   - **CodeRabbit Summary Integration**:
     - When a GitHub PR is active, query the CodeRabbit release summary via `gh`:
       ```bash
       gh pr view --json body --jq '.body' | awk '/## Summary by CodeRabbit/{flag=1} /<!-- end of auto-generated comment/{flag=0} flag'
       ```
     - Adapt and incorporate these high-level points into the release highlights.
     - **Monorepo Scoping**: Filter out changes that belong to other workspace packages (e.g. `@tempo-kit/plugin-ai`, `tempo-fns`, or `#library`) so Tempo's release notes remain strictly focused on the core `#tempo` engine and APIs.
   - **Alignment**: Keep the monorepo root, `tempo`, and `library` workspaces aligned in versioning and dependencies.

4. **User Documentation**:
   - Introduce or update any relevant documentation files (in `doc/` or `user-docs`) corresponding to new features, methods, or term hooks.
   - **Strict Rule**: User documentation must **never** mention, reference, or promote "Tempo Premium Plugins" or commercial offerings.

5. **Verification**:
   - Synchronize lockfile (`npm run lock:sync`) if any `package.json` changed.
   - Execute package build and test suites (`npm run build:all && npm test`) to verify all changes pass without regressions.

