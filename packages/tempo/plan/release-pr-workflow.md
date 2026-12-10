# Release & Multi-PR Branch Workflow

This guide documents the branch and PR promotion workflow used to keep individual feature PRs under CodeRabbit's 100-file review limit while coordinating multi-PR releases (such as `v5.2.0`).

---

## Why Use an Integration Branch?

1. **Keep `main` clean and releasable** — `main` continues to reflect the currently published release until the full release scope is ready.
2. **Isolate feature PRs** — Each feature branch targets the release branch (e.g. `release/v5.2.0`) so CodeRabbit reviews only that feature's diff.
3. **Avoid the 100-file cap when promoting to `main`** — If multiple large feature PRs are combined on the release branch and merged into `main` together, the final `release/* → main` PR can exceed 100 files. Staging PR #135 (`release/v5.2.0 → main`) and rebasing the second feature branch (`--onto origin/main`) keeps every PR to `main` under the limit, **provided `release/v5.2.0` contains only PR #134's changes (and no earlier feature PRs) when PR #135 opens**.

> [!NOTE]
> CodeRabbit path exclusions in `.coderabbit.yaml` (`package-lock.json`, `**/public/*.html`, `**/public/llms*.txt`, `**/public/api/**`, `**/dist/**`, `**/plan/**`) already reduce the counted file total. If the combined diff against `main` stays under 100 reviewed files, you can skip the `--onto` rebase in Phase 3 and merge the release branch into `main` in one shot.

---

## Step-by-Step Checklist (`v5.2.0` Example Steps)

### Phase 1: Land `feature/tempo-pipeline` (PR #134) & Open PR #135

- [x] **1. Workstation** — Commit and push remaining `feature/tempo-pipeline` changes to PR #134; wait for CodeRabbit and CI to pass.
- [x] **2. GitHub UI** — **Squash-merge PR #134** (`feature/tempo-pipeline` → `release/v5.2.0`).
- [x] **3. Workstation** — Sync your local `release/v5.2.0` branch and confirm the diff against `main` is under CodeRabbit's 100-file review limit before opening PR #135 (if earlier feature changes pushed it over the cap, split the release branch first):
  ```bash
  git checkout release/v5.2.0
  git pull origin release/v5.2.0
  git diff --name-only main...release/v5.2.0 | wc -l
  ```
- [x] **4. GitHub UI** — **Open PR #135** (`release/v5.2.0` → `main`) and verify CodeRabbit is clean. *(PR #135 opened: 82 changed files; 6 CodeRabbit threads to resolve.)*

---

### Phase 2: Build `feature/tempo-lite` (PR #136)

- [x] **5. Workstation** — Create `feature/tempo-lite` from `release/v5.2.0` and push:
  ```bash
  git checkout -b feature/tempo-lite release/v5.2.0
  git push -u origin feature/tempo-lite
  ```
- [ ] **6. GitHub UI** — After pushing your **first commit** on `feature/tempo-lite`, **open PR #136** (`feature/tempo-lite` → `release/v5.2.0`). *(GitHub will not create a PR until `feature/tempo-lite` is at least 1 commit ahead of `release/v5.2.0`.)*
- [ ] **7. Workstation + GitHub** — Complete `tempo-lite` work, resolve all CodeRabbit feedback, and confirm both PR #135 and PR #136 are green and ready to ship.

---

### Phase 3: Promote to `main` & Publish `v5.2.0`

Run Steps 8–12 back-to-back once `feature/tempo-lite` is finalized so `main` is only ahead of npm for a few minutes.

- [ ] **8. GitHub UI** — **Squash-merge PR #135** (`release/v5.2.0` → `main`).
  > [!WARNING]
  > Do **not** delete `release/v5.2.0` yet — PR #136 is still targeting it until Step 10 (deleting the base branch early can auto-close PR #136).
- [ ] **9. Workstation** — Immediately after PR #135 is merged, rebase *only* `feature/tempo-lite` onto the updated `origin/main` and force-push:
  ```bash
  git fetch origin
  git rebase --onto origin/main origin/release/v5.2.0 feature/tempo-lite
  git push --force-with-lease origin feature/tempo-lite
  ```
  > [!TIP]
  > `git rebase --onto origin/main origin/release/v5.2.0 feature/tempo-lite` is used instead of a plain `git rebase origin/main` because PR #135 was squash-merged onto `main` with a new commit SHA. `--onto` replays only `feature/tempo-lite`'s commits onto `main`.
- [ ] **10. GitHub UI** — Switch **PR #136's base branch** from `release/v5.2.0` to `main` (click **Edit** next to the PR title and change the base branch dropdown to `main`), then wait for CI and CodeRabbit to pass.
- [ ] **11. GitHub UI** — **Squash-merge PR #136** (`feature/tempo-lite` → `main`), then delete `release/v5.2.0` and `feature/tempo-lite`.
- [ ] **12. Workstation + GitHub** — Pull `main`, trigger publication, and verify the run succeeds:
  ```bash
  git checkout main
  git pull origin main
  ```
  - Manually dispatch the **Release & Publish** workflow (`.github/workflows/publish.yml`) against `main` (via GitHub Actions UI or `gh workflow run publish.yml`) and/or create and publish the `v5.2.0` GitHub release.
  - Verify the publish workflow run completes with status green before considering the release complete.
