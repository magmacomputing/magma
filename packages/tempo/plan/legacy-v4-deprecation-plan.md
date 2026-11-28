# Implementation Plan: Legacy `@magmacomputing/*` (v4) Deprecation & Redirect to `tempo-kit`

> **Status**: Proposed (Ready for Execution)
> **Target Branch**: `release/tempo-deprecate` (registry-only operations; no package rebuild required)
> **Estimated Effort**: 0.5 hours (low complexity — scripted `npm deprecate` metadata updates + verification)
> **SemVer Classification**: **No Version Bump (Registry Metadata Only)** — `npm deprecate` attaches a deprecation notice to existing published versions on npm without publishing new tarballs or breaking v4 LTS installs. *(If optional `v5.0.0` re-export bridge stubs were ever published later, those would constitute a **Major** bump.)*

---

## 1. Decision: Pure `npm deprecate` vs. `v5.0.0` Bridge Stubs

**Recommendation: Use `npm deprecate` with a clear redirect notice to `tempo-kit` (and `@tempo-kit/plugin-*`).**

- **Why deprecate directly**:
  - `tempo-kit@5.0.0`, `tempo-fns@5.0.0`, and all 14 `@tempo-kit/plugin-*` packages are now live on npm with OIDC provenance.
  - `npm deprecate <pkg>` immediately displays a warning on `npm install`, `npm outdated`, and a banner on `npmjs.com` pointing developers directly to the new package name and migration guide.
  - Existing v4 LTS consumers (`@magmacomputing/tempo@4.7.0`, etc.) continue to install and resolve without disruption.
  - Avoids maintaining, building, and dual-publishing 14 legacy stub packages or diluting `tempo-kit` download/search metrics.
- **When bridge stubs would ever be needed**: Only if third-party libraries in the wild depend on `@magmacomputing/tempo` alongside user apps on `tempo-kit` and require a shared `Tempo` singleton in the same `node_modules` tree. Since v5 is a fresh namespace cutover, pure `npm deprecate` is the cleanest path.

---

## 2. Package Inventory (Observed on npm Registry)

| Legacy Package | Current `latest` | Replacement Package | Status |
| :--- | :--- | :--- | :--- |
| `@magmacomputing/tempo-plugin-finance` | `1.1.0` | `tempo-kit/terms` (`FiscalTerm`) | **Done** |
| `@magmacomputing/tempo` | `4.7.0` | `tempo-kit` | Pending |
| `@magmacomputing/tempo-fns` | `1.2.0` | `tempo-fns` | Pending |
| `@magmacomputing/tempo-plugin-ai` | `2.3.2` | `@tempo-kit/plugin-ai` | Pending |
| `@magmacomputing/tempo-plugin-batch` | `1.2.1` | `@tempo-kit/plugin-batch` | Pending |
| `@magmacomputing/tempo-plugin-celestial` | `1.3.0` | `@tempo-kit/plugin-celestial` | Pending |
| `@magmacomputing/tempo-plugin-dialects` | `1.1.1` | `@tempo-kit/plugin-dialects` | Pending |
| `@magmacomputing/tempo-plugin-geo` | `2.0.0` | `@tempo-kit/plugin-geo` | Pending |
| `@magmacomputing/tempo-plugin-holidays` | `1.0.3` | `@tempo-kit/plugin-holidays` | Pending |
| `@magmacomputing/tempo-plugin-ntp` | `1.0.0` | `@tempo-kit/plugin-ntp` | Pending |
| `@magmacomputing/tempo-plugin-roman` | `0.1.0` | `@tempo-kit/plugin-roman` | Pending |
| `@magmacomputing/tempo-plugin-snap` | `1.4.2` | `@tempo-kit/plugin-snap` | Pending |
| `@magmacomputing/tempo-plugin-spatial` | `1.0.1` | `@tempo-kit/plugin-spatial` | Pending |
| `@magmacomputing/tempo-plugin-sync` | `1.1.2` | `@tempo-kit/plugin-sync` | Pending |
| `@magmacomputing/tempo-plugin-ticker` | `2.6.1` | `@tempo-kit/plugin-ticker` | Pending |
| `@magmacomputing/tempo-plugin-signals` | *Not published (`E404`)* | `@tempo-kit/plugin-signals` | N/A (Skip) |

---

## 3. Execution Script

Ensure you are authenticated as an `@magmacomputing` maintainer (`npm whoami`), then deprecate core, `tempo-fns`, and all 12 legacy plugins:

```bash
# 1. Core & Functional Utilities
npm deprecate @magmacomputing/tempo \
  "Deprecated: @magmacomputing/tempo has moved to tempo-kit (v5.0.0+). Install 'npm i tempo-kit' and see the v4 -> v5 Migration Guide at https://www.npmjs.com/package/tempo-kit"

npm deprecate @magmacomputing/tempo-fns \
  "Deprecated: @magmacomputing/tempo-fns has moved to tempo-fns (v5.0.0+). Install 'npm i tempo-fns' (see https://www.npmjs.com/package/tempo-fns)"

# 2. Legacy Plugins -> @tempo-kit/plugin-*
for p in ai batch celestial dialects geo holidays ntp roman snap spatial sync ticker; do
  npm deprecate "@magmacomputing/tempo-plugin-$p" \
    "Deprecated: @magmacomputing/tempo-plugin-$p has moved to @tempo-kit/plugin-$p (for tempo-kit v5+). Install 'npm i tempo-kit @tempo-kit/plugin-$p'"
done
```

---

## 4. Verification Checklist

1. Verify every legacy package now returns its deprecation notice from npm:
   ```bash
   for pkg in \
     @magmacomputing/tempo \
     @magmacomputing/tempo-fns \
     @magmacomputing/tempo-plugin-finance \
     @magmacomputing/tempo-plugin-ai \
     @magmacomputing/tempo-plugin-batch \
     @magmacomputing/tempo-plugin-celestial \
     @magmacomputing/tempo-plugin-dialects \
     @magmacomputing/tempo-plugin-geo \
     @magmacomputing/tempo-plugin-holidays \
     @magmacomputing/tempo-plugin-ntp \
     @magmacomputing/tempo-plugin-roman \
     @magmacomputing/tempo-plugin-snap \
     @magmacomputing/tempo-plugin-spatial \
     @magmacomputing/tempo-plugin-sync \
     @magmacomputing/tempo-plugin-ticker; do
     echo "$pkg => $(npm view "$pkg" deprecated)"
   done
   ```
2. Confirm `npmjs.com/package/@magmacomputing/tempo` displays the deprecation banner linking to `tempo-kit`.
3. Update `v5-master-plan.md` if any final post-release deprecation notes are added.
