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
   - For any publishable (non-`private`) target package, check both its published `latest` tag and whether the exact `localVersion` is already published on npm (`npm view <pkg> dist-tags --json`, `npm view <pkg>@<localVersion> version`, or `npm run npm:drift -- --json`; treat 404/unpublished as `0.0.0`).
   - Compare `localVersion` (`package.json:version`) against `npmVersion` (`dist-tags.latest`) and exact publication status:
     - **Maintenance branch (older major/minor line than `npmVersion`):** Stay on the requested branch's release line and select the next unpublished version on that line rather than bumping from `npmVersion`.
     - **`localVersion > npmVersion` and exact `localVersion` is NOT published on npm (unreleased WIP version):**
       - If the bump is a **patch** (or unspecified): **keep `localVersion`** as-is and **fold** the new changes into the existing unreleased `CHANGELOG.md` and release notes section (updating its date to today)—do not increment the patch again.
       - If an explicit **minor** or **major** bump is requested (or warranted by new features) while `localVersion` is only a patch ahead of `npmVersion`, promote from **`npmVersion`** (e.g., `5.3.0` → `5.4.0`) and merge/rename the WIP section into the promoted version.
     - **`localVersion <= npmVersion` OR exact `localVersion` is ALREADY published on npm (e.g., under `next`):**
       - Compute the next unpublished sequential version from `max(localVersion, npmVersion)` (patch by default, or minor/major if specified), update `package.json`, and **prepend a new** `CHANGELOG.md` and release notes section.

1. **Version Bump**:
   - Locate the target package's `package.json`.
   - Increment the semantic version (patch by default, unless minor or major is specified).
   - Verify workspace inter-package dependencies if applicable.
   - **Plugin Catalog Synchronization**:
     - When bumping any plugin in `packages/plugins/*` (e.g. `dialects`, `ai`, `celestial`, `snap`, etc.), synchronize the bumped version and description in:
       - `packages/plugins/.setup/catalog.json`
       - `packages/tempo/.vitepress/theme/data/catalog.json`
       - `packages/tempo/public/repl/plugins.manifest.js` (if registered for online REPL loading)

2. **CHANGELOG Update**:
   - Add a new release section to the target package's `CHANGELOG.md` with the bumped version and current date.
   - Document all additions, modifications, fixes, deprecations, and type improvements made in the release.

3. **Release Notes (for Tempo - `/bump tempo`)**:
   - If bumping `tempo-kit`, update the active release notes document (e.g. `packages/tempo/doc/8-project-and-support/releases/v4.x.md` or `v5.x.md`).
   - **Placement**: Always prepend the new release block directly at the top of the release document (immediately below the `# 📜 Version X.x History` title), so latest releases appear first for GitHub Pages readers. Never use draft or "in-flight" markers.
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

