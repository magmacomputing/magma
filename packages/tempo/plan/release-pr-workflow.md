# Release & Multi-PR Branch Workflow

This guide documents the branch and PR promotion workflow for `v5.2.0` (`feature/tempo-pipeline` + `feature/tempo-lite` → `release/v5.2.0` → `main`).

---

## Why Use the Direct `release/v5.2.0` Merge Flow?

Measured file counts (including `.coderabbit.yaml` exclusions for `package-lock.json`, `**/public/**`, `**/dist/**`, `**/plan/**`, and `**/*.svg`):

- **`feature/tempo-lite` vs `origin/release/v5.2.0`**: `25` total changed files (`22` CodeRabbit-reviewed).
- **Combined (`release/v5.2.0` + `feature/tempo-lite`) vs `main`**: `97` total changed files (`87` CodeRabbit-reviewed).

Because the combined diff vs `main` is **under CodeRabbit's 100-file review limit** (`87 < 100`), we do **not** need to squash-merge PR #135 early or run `git rebase --onto` on `feature/tempo-lite`. Both feature PRs can land cleanly into `release/v5.2.0` first, followed by a single promotion PR (#135) into `main`.

> [!NOTE]
> If future work pushes the combined reviewed-file count over `100`, fall back to merging PR #135 (`release/v5.2.0 → main`) first, then rebasing the remaining feature branch via `git rebase --onto origin/main origin/release/v5.2.0 <branch>`.

---

## Step-by-Step Checklist (`v5.2.0`)

### Phase 1: Land `feature/tempo-pipeline` (PR #134) & Open PR #135

- [x] **1. Workstation** — Commit and push remaining `feature/tempo-pipeline` changes to PR #134; wait for CodeRabbit and CI to pass.
- [x] **2. GitHub UI** — **Squash-merge PR #134** (`feature/tempo-pipeline` → `release/v5.2.0`).
- [x] **3. Workstation** — Sync your local `release/v5.2.0` branch and confirm the diff against `main` is under CodeRabbit's 100-file review limit:
  ```bash
  git checkout release/v5.2.0
  git pull origin release/v5.2.0
  git diff --name-only main...release/v5.2.0 | wc -l
  ```
- [x] **4. GitHub UI** — **Open PR #135** (`release/v5.2.0` → `main`) and resolve CodeRabbit threads.

---

### Phase 2: Land `feature/tempo-lite` (PR #136 → `release/v5.2.0`)

- [x] **5. Workstation** — Create `feature/tempo-lite` from `release/v5.2.0` and push:
  ```bash
  git checkout -b feature/tempo-lite release/v5.2.0
  git push -u origin feature/tempo-lite
  ```
- [x] **6. GitHub UI** — Open **PR #136** (`feature/tempo-lite` → `release/v5.2.0`).
- [x] **7. Workstation** — Commit and push the remaining `feature/tempo-lite` changes (already passed local `/review` with `0` findings):
  ```bash
  git status
  git add -A
  git commit -m "feat(tempo): complete tempo-kit/lite tests, docs, and bundle audit"
  git push origin feature/tempo-lite
  ```
- [ ] **8. GitHub UI** — Wait for CI and CodeRabbit on **PR #136** to go green, then **squash-merge PR #136** into `release/v5.2.0` and delete the `feature/tempo-lite` branch.

---

### Phase 3: Promote `release/v5.2.0` → `main` (PR #135) & Publish `v5.2.0`

- [ ] **9. Workstation** — Sync `release/v5.2.0`, verify the combined diff against `main` is still `< 100` reviewed files, and run final build + tests:
  ```bash
  git checkout release/v5.2.0
  git pull origin release/v5.2.0
  git diff --name-only main...release/v5.2.0 | wc -l
  npm run build:all && npm test
  ```
- [ ] **10. GitHub UI** — Wait for CI and CodeRabbit on **PR #135** (`release/v5.2.0` → `main`) to go green, then **squash-merge PR #135** into `main` and delete `release/v5.2.0`.
- [ ] **11. Workstation + GitHub** — Pull `main`, trigger publication, and verify the run succeeds:
  ```bash
  git checkout main
  git pull origin main
  ```
  - Manually dispatch the **Release & Publish** workflow (`.github/workflows/publish.yml`) against `main` (via GitHub Actions UI or `gh workflow run publish.yml`) and/or create and publish the `v5.2.0` GitHub release.
  - Verify the publish workflow run completes with status green before considering `v5.2.0` complete.
