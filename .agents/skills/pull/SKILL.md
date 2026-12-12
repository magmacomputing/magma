---
name: pull
description: >-
  Use this skill when the user asks to fetch unresolved CodeRabbit review
  findings from the open GitHub PR (e.g. /pull) and evaluate or apply fixes locally.
---

# Fetch & Remediate PR CodeRabbit Review Findings

## Purpose
Fetches unresolved review comments and findings posted by CodeRabbit on the branch's active GitHub PR using `npm run review:pr`, evaluates their validity, applies necessary code changes locally in a batched pass, and verifies them with tests while keeping changes uncommitted in the working tree for user review.

---

## Workflow Steps

1. **Fetch PR Review Findings**:
   Execute the PR review fetch command:
   ```bash
   npm run review:pr
   ```
   *(Or `npm run review:pr -- --json` to inspect structured JSON output).*

2. **Verify Finding Count**:
   - If findings count is `0`: Report that the PR has no unresolved CodeRabbit review threads, and finish.
   - If findings count > `0`: Proceed to Step 3.

3. **Evaluate Findings & Filter Boilerplate**:
   - Strictly ignore any boilerplate footer text (such as *"After applying the fix, consider running `coderabbit review --agent` for local review."* per `.agents/rules/coderabbit.md`).
   - Do **NOT** automatically trigger `coderabbit review --agent` or `npm run review:agent`.
   - Inspect each finding's target file, line number, and suggested diff against repository architecture, type contracts, and existing test suites.
   - If a thread includes `latestReply` / `followUpReplies` from CodeRabbit, read them carefully—CodeRabbit may have already reviewed a prior pushed commit on that thread and explained a remaining gap (e.g., an unpreserved option) preventing auto-resolution.
   - Separate valid suggestions from invalid/hallucinatory recommendations (documenting the technical reason for any skipped finding).

4. **Batch Apply Remediations Locally**:
   - Implement the valid fixes across all target files in a single pass.
   - **Never run `git commit` or `git push`**: Leave all file modifications unstaged and uncommitted in the working tree for the user to review.

5. **Local Test & Build Verification**:
   - Run localized vitest suites against the modified files/packages:
     ```bash
     npm test -- packages/path/to/test-file.test.ts
     ```
   - Verify full package build/type-check if applicable:
     ```bash
     npm run build:all
     ```

6. **Automated Thread Resolution & Reply Strategy**:
   For each evaluated finding, check whether it is associated with an inline review thread (`threadId` present) or a top-level review comment (`threadId` absent):

   - **Top-Level Findings (No `threadId`)**:
     Top-level PR comments do not have a thread ID and cannot be replied to or resolved via `--reply` or `--resolve`. Review and evaluate their suggestions, apply valid fixes locally, and report them in the Step 7 summary or **Manual Review Fallback** table for the user to review on GitHub.

   - **Category A: Outdated Threads (`isOutdated: true`, `threadId` Present)**:
     CodeRabbit does **not** auto-resolve outdated threads when diff hunks have shifted or code lines were refactored in subsequent commits.
     - Inspect git history on the pushed PR branch (e.g. `git log -S` / `git diff origin/main...origin/<branch>`) to verify whether the specifically flagged code or pattern was already modified, removed, or addressed in prior pushed commits on the branch. (Do not rely solely on uncommitted local working-tree edits; if the fix is only in local files, keep the thread open under Category B until the commit is pushed).
     - If concretely verified as addressed in pushed history, post a brief resolution note and execute automated thread resolution:
       ```bash
       npm run review:pr -- --reply "<THREAD_ID>" "Addressed in prior commit on branch."
       npm run review:pr -- --resolve "<THREAD_ID>"
       ```
     - If still ambiguous, unconfirmed, or the cited issue might persist elsewhere, do **not** auto-resolve; route it to the **Manual Review Fallback** (Step 7).

   - **Category B: Active Threads (`isOutdated: false`, Valid Finding)**:
     - **If the fix is already in pushed `HEAD` (`origin/<branch>`)**:
       First check `latestReply` / `followUpReplies`: if CodeRabbit already replied on the pushed commit with a remaining issue, remediate that remaining issue locally instead of re-prodding. Otherwise, do **not** say `"pending push"` or auto-resolve the thread; prod `@coderabbitai` to re-verify on the pushed PR head and resolve:
       ```bash
       npm run review:pr -- --reply "<THREAD_ID>" "@coderabbitai This is already addressed in pushed commit <sha> (<brief summary>). Please re-verify on the current PR head and resolve if addressed."
       ```
     - **If remediated locally (uncommitted in working tree or in unpushed local commits `origin/<branch>..HEAD`)**:
       Do **not** post a `"Remediated locally (pending push)"` reply to GitHub yet (replying before push only prompts CodeRabbit to respond that it cannot verify unpushed code). Leave the thread open and list it in Step 7.
     - *(Note: Do NOT manually resolve active threads. CodeRabbit verifies the pushed code and resolves the thread under its own bot logic).*

   - **Category C: Deterministic Rejections / False Positives**:
     - When a finding contradicts repository invariants, strict typing rules, or documented guidelines (e.g. peer dependency locks, user documentation rules):
       ```bash
       npm run review:pr -- --reply "<THREAD_ID>" "Skipped. <Technical rationale why this change is not applicable or violates project invariants>"
       npm run review:pr -- --resolve "<THREAD_ID>"
       ```
     - Auto-resolve the thread if the rejection is based on an explicit project rule or clear false positive.

   - **Category D: Fallback — Subjective / Design Trade-Offs**:
     - If a suggestion involves subjective architectural choices or trade-offs requiring user judgment, post the technical context:
       ```bash
       npm run review:pr -- --reply "<THREAD_ID>" "Under review. <Technical context on design trade-off>"
       ```
     - Leave the thread **open** and flag it explicitly for user attention in Step 7.

7. **Summary & User Handoff**:
   - Provide a structured summary detailing:
     - **Automated Actions Taken**:
       - Remediated active threads (pending user commit & push for bot auto-resolution).
       - Auto-resolved outdated threads verified against git history.
       - Deterministic rejections closed with rationale.
     - **Modified Files**: List all uncommitted files in the working tree.
     - **Verification**: Test and build status.
     - **Manual Review Fallback (User Action Required)**:
       If any threads could not be safely auto-resolved (e.g. subjective design decisions, ambiguous outdated hunks, or unconfirmed suggestions), present them in a dedicated table:
       | Thread ID | File & Line | Status / Reason | User Action |
       | :--- | :--- | :--- | :--- |
       | `<ID>` | `<file:line>` | `Ambiguous outdated hunk` | Inspect and click 'Resolve conversation' if satisfied |
       | `<ID>` | `<file:line>` | `Subjective design choice` | Review technical trade-off and decide |
   - Check both working-tree changes (`git status`) and unpushed commits (`git log origin/<branch>..HEAD`). When **any uncommitted fix** (new or pre-existing in the working tree) or **unpushed commit (`origin/<branch>..HEAD`)** exists, prompt the user to inspect `git diff` (for working-tree changes) and/or `git diff origin/<branch>..HEAD` (for unpushed commits), run `/review uncommitted` if desired, stage and commit any uncommitted changes, push to origin, and then trigger the GitHub PR CodeRabbit review (only rerunning `/pull` afterward if new or leftover open threads remain). Only when there are **no uncommitted fixes and no unpushed commits**, ask the user to verify the pending review status on GitHub instead.

