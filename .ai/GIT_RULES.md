# Git Workflow Rules

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Applies to: All contributors to the Antony Online Course Software project

---

## Table of Contents

1. [Git Strategy](#1-git-strategy)
2. [Branch Overview](#2-branch-overview)
3. [Branch Naming Conventions](#3-branch-naming-conventions)
4. [Branch Lifecycle](#4-branch-lifecycle)
5. [Commit Strategy](#5-commit-strategy)
6. [Pull Request Process](#6-pull-request-process)
7. [Code Review Requirements](#7-code-review-requirements)
8. [Merge Strategies](#8-merge-strategies)
9. [Force Push Policy](#9-force-push-policy)
10. [Good Examples](#10-good-examples)
11. [Bad Examples](#11-bad-examples)
12. [Common Workflows](#12-common-workflows)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. Git Strategy

This project uses **GitHub Flow** as its primary branching strategy, with a simplified release process.

### Why GitHub Flow?

- **Single production branch**: `main` is always deployable
- **Short-lived branches**: Feature branches are merged quickly, reducing merge conflicts
- **Continuous delivery**: Every merge to `main` can be deployed
- **Simplicity**: No overhead of `develop`, `release`, or `hotfix` branches for routine work
- **CI/CD friendly**: Works naturally with automated testing and deployment pipelines

### When GitHub Flow Is Not Enough

For complex releases requiring coordinated changes across multiple services, we extend with:

- `release/*` branches for release coordination
- `fix/*` branches for targeted fixes
- Direct cherry-pick hotfixes onto `main` for urgent production issues

### Visual Overview

```
feature/add-login  ──────────┐
                              │
feature/upload-course  ───────┤
                              │
fix/auth-timeout  ────────────┤
                              │
chore/update-deps  ───────────┤
                              │
                              ▼
                         [main] ──► Production
                              │
release/v2.1.0  ──────────────┘
```

---

## 2. Branch Overview

| Branch Name | Base Branch | Purpose | Protected | Lifetime |
|---|---|---|---|---|
| `main` | — | Production-ready code | ✅ Yes | Forever |
| `feature/*` | `main` | New features | ❌ No | Until merged |
| `fix/*` | `main` | Bug fixes | ❌ No | Until merged |
| `release/*` | `main` | Release preparation | ❌ No | Until merged to `main` |
| `chore/*` | `main` | Maintenance tasks | ❌ No | Until merged |
| `docs/*` | `main` | Documentation changes | ❌ No | Until merged |

### Branch Protection Rules (main)

The `main` branch has the following protection rules enabled:

1. **Require pull request reviews** — at least 1 approval
2. **Dismiss stale reviews** — when new commits are pushed
3. **Require status checks** — all CI checks must pass
4. **Require up-to-date branches** — branch must be based on latest `main`
5. **Restrict direct pushes** — only repository admins can push directly
6. **Require linear history** — no merge commits on `main`

### Protected Branch Rules (All)

- No direct commits to `main` under any circumstances
- All changes must go through a pull request
- At least one code review approval is required
- All CI checks must pass before merging
- Force push is strictly forbidden on `main`

---

## 3. Branch Naming Conventions

### Pattern

```
<type>/<short-description>
```

Use lowercase with hyphens (`-`) as word separators. The description should be 2-4 words that clearly indicate the purpose of the branch.

### Branch Types

| Type | Purpose | Example |
|---|---|---|
| `feature/` | New feature or enhancement | `feature/add-login` |
| `fix/` | Bug fix or error correction | `fix/auth-timeout` |
| `chore/` | Maintenance, deps, tooling | `chore/update-deps` |
| `docs/` | Documentation only | `docs/api-auth` |
| `refactor/` | Code restructuring | `refactor/payment-flow` |
| `release/` | Release preparation | `release/v2.1.0` |
| `test/` | Adding or fixing tests | `test/coverage-api` |
| `perf/` | Performance improvements | `perf/caching-layer` |

### Naming Rules

1. Use only lowercase letters, numbers, and hyphens
2. No underscores, spaces, or special characters
3. Keep the description part under 50 characters total
4. Use a short verb-noun phrase (e.g., `add-login`, `fix-timeout`)
5. Include issue number when applicable: `feature/AUTH-123-login`
6. Avoid vague names like `feature/updates` or `fix/thing`

### Examples

#### ✅ Good Branch Names

```
feature/add-course-enrollment
feature/AUTH-42-oauth-provider
fix/course-pagination-offset
fix/payment-double-charge
chore/update-nestjs-v10
chore/docker-optimize-layers
docs/swagger-auth-endpoints
refactor/payment-validation-service
release/v2.1.0
test/user-service-coverage
```

#### ❌ Bad Branch Names

```
feature/new
fix/bug
my-branch
update-1
WIP-stuff
feature/Add_Login
fix/AUTH_TIMEOUT
chore/update deps
release/2.1.0
```

---

## 4. Branch Lifecycle

### Feature Branches

```
1. main ──► feature/add-login (created from main)
2. Work on feature/add-login (commits, pushes)
3. feature/add-login ──► PR into main (code review)
4. PR approved and merged (squash merge)
5. feature/add-login is deleted (remote and local)
```

### Fix Branches

```
1. main ──► fix/course-pagination (created from main)
2. Work on fix/course-pagination
3. fix/course-pagination ──► PR into main
4. PR approved and merged (squash merge)
5. fix/course-pagination is deleted
```

### Release Branches

```
1. main ──► release/v2.1.0 (created from main at a stable point)
2. Release stabilization (only bug fixes, no new features)
3. release/v2.1.0 ──► PR into main
4. PR approved and merged (merge commit — preserves history)
5. release/v2.1.0 is deleted
6. Tag v2.1.0 on main
```

### Stale Branch Cleanup

- Branches without activity for 30+ days are flagged for cleanup
- Branches without activity for 60+ days are candidates for deletion
- Notify the branch author before deleting their stale branch
- If work is incomplete, create a draft PR before the 30-day mark

---

## 5. Commit Strategy

See [COMMIT_RULES.md](./COMMIT_RULES.md) for detailed commit message conventions.

### Key Points

- Use conventional commits format: `type(scope): message`
- Write atomic commits: one logical change per commit
- Keep commits small and focused
- Rebasing is allowed on personal/non-shared branches
- Squash commits before merging into `main`

---

## 6. Pull Request Process

### Creating a Pull Request

1. Push your branch to the remote repository
2. Open a PR against `main`
3. Fill out the PR template completely
4. Add a descriptive title following conventional commits format
5. Link related issues using keywords (`Closes #123`, `Fixes #456`)
6. Add appropriate labels (`feature`, `fix`, `chore`, etc.)
7. Request reviewers from the relevant team
8. Enable "Allow edits by maintainers" option

### PR Title Format

```
type(scope): brief description
```

**Examples:**

```
feat(api): add course enrollment endpoint
fix(web): correct login redirect loop
chore(deps): update nestjs to v10
```

### PR Description Template

```markdown
## Description

[Provide a clear, concise description of the changes]

## Type of Change

- [ ] feat (new feature)
- [ ] fix (bug fix)
- [ ] chore (maintenance)
- [ ] docs (documentation)
- [ ] refactor (code restructuring)
- [ ] test (testing)
- [ ] perf (performance)

## Related Issues

Closes #XXX
Fixes #XXX

## How Has This Been Tested?

- [ ] Unit tests
- [ ] Integration tests
- [ ] Manual testing

## Checklist

- [ ] Code follows project style guidelines
- [ ] Self-review completed
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No new warnings introduced
- [ ] Dependencies updated if needed

## Screenshots (if applicable)

[Add screenshots for UI changes]
```

### PR Size Guidelines

| Size | Lines Changed | Review Complexity | Notes |
|---|---|---|---|
| Small | < 50 | Quick review | Preferred for most changes |
| Medium | 50–300 | Standard review | Common for features |
| Large | 300–1000 | Extended review | Break into smaller PRs if possible |
| X-Large | > 1000 | Requires team discussion | Almost always should be split |

**Rule**: If a PR exceeds 500 lines of production code changes, consider splitting it into multiple, smaller PRs. Test files and auto-generated code are excluded from this limit.

### Draft PRs

- Use Draft PR status for work-in-progress
- Clearly mark incomplete sections
- Add `[WIP]` prefix to title if not using Draft status
- Convert to ready-for-review when complete

### CI Requirements

All checks must pass before merging:

- ✅ Lint (ESLint)
- ✅ Type check (TypeScript)
- ✅ Unit tests (Jest)
- ✅ Integration tests
- ✅ Build (production build)
- ✅ No regressions in test coverage

---

## 7. Code Review Requirements

### Review Expectations

- Every PR must receive at least **1 approval** before merging
- Critical changes (auth, payments, data migration) require **2 approvals**
- Reviews should be completed within **24 hours** during business days
- Reviewers should provide actionable feedback, not vague criticism

### Reviewer Responsibilities

1. **Verify correctness**: Logic, edge cases, error handling
2. **Check style**: Follows project conventions, formatting
3. **Assess test coverage**: Are there adequate tests?
4. **Review documentation**: Updated if needed
5. **Security awareness**: SQL injection, XSS, data exposure
6. **Performance**: N+1 queries, memory leaks, unnecessary computations

### Author Responsibilities

1. **Self-review** before requesting review
2. **Respond to feedback** within 24 hours
3. **Explain design decisions** when they aren't obvious
4. **Update PR description** if scope changes during review
5. **Rebase** on latest `main` before merging
6. **Do not merge** your own PR (exception: urgent hotfixes with team lead approval)

### Review Process

```
Author creates PR  ──►  Reviewer assigned  ──►  Review comments
       │                                              │
       ▼                                              ▼
Changes requested  ◄──  Author makes changes  ◄──  Review submitted
       │
       ▼
   Approved  ──►  Author merges  ──►  Branch deleted
```

### Approval Types

- **Approve**: Code is ready to merge
- **Request Changes**: Blocking issues that must be addressed
- **Comment**: Non-blocking suggestions or questions

### Code Review Checklist

- [ ] Does the code work as described?
- [ ] Are there sufficient tests?
- [ ] Is the code readable and maintainable?
- [ ] Are there no security vulnerabilities?
- [ ] Does it follow project patterns and conventions?
- [ ] Are error cases handled?
- [ ] Is logging appropriate?
- [ ] Are there performance concerns?
- [ ] Is documentation updated?

---

## 8. Merge Strategies

### Strategy by Branch Type

| Source Branch | Target | Merge Strategy | Reason |
|---|---|---|---|
| `feature/*` | `main` | Squash merge | Clean history, single commit per feature |
| `fix/*` | `main` | Squash merge | Clean history, single commit per fix |
| `release/*` | `main` | Merge commit | Preserves release history |
| `chore/*` | `main` | Squash merge | Clean history |
| `docs/*` | `main` | Squash merge | Clean history |

### Squash Merge

Preferred for feature, fix, chore, and docs branches.

**How it works**: All commits from the branch are combined into a single commit on `main`.

**Benefits**:
- Clean, linear history on `main`
- Each feature/fix appears as one logical commit
- Easy to revert if needed

```bash
# What the history looks like after squash merge:
* abc1234 feat(api): add course enrollment endpoint (main)
* def5678 fix(web): correct login redirect loop (main)
* ghi9012 chore(deps): update nestjs to v10 (main)
```

### Merge Commit

Used only for `release/*` branches.

**How it works**: A merge commit is created that preserves the branch history.

**Why**: Release branches may contain multiple independent fixes that should remain traceable.

```bash
# What the history looks like after merge commit:
*   merge commit (main)
|\
| * fix: release candidate fixes
| * chore: version bump
|/
```

### Rebase and Merge

**Not used** in this project. Squash merge is preferred for the same outcomes with simpler history.

---

## 9. Force Push Policy

### General Rule

**No force push to shared branches** — ever.

### What Is Forbidden

- Force push (`git push --force`) to `main` or any branch with open PRs
- Force push to another contributor's branch
- Force push after a branch has been reviewed

### What Is Allowed

- Force push to **your own feature branch** that has no open PR and no other contributors
- Force push to fix a rebase that only affects your commits
- Force push to squash commits on a local-only branch before pushing

### Safe Alternatives

Instead of force push, use:

```bash
# Instead of force pushing after rebase on a shared branch:
git pull --rebase origin main

# Instead of force push to fix a commit message:
git commit --amend        # local only
git commit --amend -m "new message"  # only before push

# Instead of force push to undo commits:
git revert HEAD~3..HEAD   # creates inverse commits (safe)
```

### If You Accidentally Force Push

1. Immediately notify the team in the communication channel
2. Do not push anything else
3. Use `git reflog` to recover the previous state
4. Ask a maintainer for help restoring the branch

---

## 10. Good Examples

### Example 1: Adding a New Feature

```bash
# Step 1: Create branch from main
git checkout main
git pull origin main
git checkout -b feature/add-course-enrollment

# Step 2: Work on the feature
git add .
git commit -m "feat(api): add course enrollment endpoint"
git commit -m "feat(api): add enrollment validation"
git commit -m "test(api): add enrollment tests"

# Step 3: Push and create PR
git push origin feature/add-course-enrollment

# Step 4: After PR is approved and merged
git checkout main
git pull origin main
git branch -d feature/add-course-enrollment
```

### Example 2: Fixing a Bug

```bash
# Step 1: Create branch from main
git checkout main
git pull origin main
git checkout -b fix/payment-double-charge

# Step 2: Fix the bug
git commit -m "fix(api): prevent duplicate payment processing"
git commit -m "test(api): add idempotency tests for payments"

# Step 3: Push and create PR
git push origin fix/payment-double-charge

# Step 4: After PR is merged
git branch -d fix/payment-double-charge
```

### Example 3: Release Preparation

```bash
# Step 1: Create release branch
git checkout main
git pull origin main
git checkout -b release/v2.1.0

# Step 2: Stabilize (only bug fixes)
git commit -m "fix(api): correct pagination in analytics"
git commit -m "chore: bump version to 2.1.0"

# Step 3: Push and create PR against main
git push origin release/v2.1.0

# Step 4: After merge, tag the release
git checkout main
git pull origin main
git tag v2.1.0
git push origin v2.1.0
git branch -d release/v2.1.0
```

### Example 4: Daily Workflow

```bash
# Start your day
git checkout main
git pull origin main

# Create feature branch
git checkout -b feature/my-feature

# Work (make small, frequent commits)
git commit -m "feat(web): add enrollment button"
git commit -m "feat(api): handle enrollment POST"
git commit -m "test(web): enrollment button interaction"
git commit -m "style(web): button alignment"

# Push for backup/sharing
git push origin feature/my-feature

# When ready for review
# Create PR via GitHub UI

# After PR merged, clean up
git checkout main
git pull origin main
git branch -d feature/my-feature
```

---

## 11. Bad Examples

### ❌ Bad: Direct commit to main

```bash
# NEVER DO THIS
git checkout main
git add .
git commit -m "fix bug"
git push origin main
```

**Why it's bad**: Bypasses code review, protection rules, and CI checks. Can introduce bugs directly to production.

### ❌ Bad: Vague branch name

```bash
git checkout -b fix/bug
git checkout -b feature/new
git checkout -b updates
```

**Why it's bad**: No context, impossible to understand purpose. Makes tracking and reviewing harder.

### ❌ Bad: Huge PR with unrelated changes

```bash
# DON'T combine multiple features in one branch
git checkout -b feature/everything
# Contains: login, payments, course upload, refactoring, dep updates
git commit -m "lots of changes"
```

**Why it's bad**: Impossible to review, high risk of merge conflicts, difficult to revert.

### ❌ Bad: Force pushing after review

```bash
git checkout feature/add-login
git rebase main
git push origin feature/add-login --force
```

**Why it's bad**: If others have pulled the branch, their history is now incompatible. Can lose commits.

### ❌ Bad: Not keeping branch up to date

```bash
# DON'T work on a stale branch for weeks
git checkout -b feature/long-running
# ... 3 weeks of work without merging main
git push origin feature/long-running
```

**Why it's bad**: Massive merge conflicts, CI might break on latest `main`.

### ❌ Bad: Merging without approval

```bash
# DON'T merge your own PR
# DON'T merge without +1
git checkout main
git merge feature/unreviewed-stuff
git push origin main
```

**Why it's bad**: No peer review means bugs, style issues, and security problems are more likely.

### ❌ Bad: Unclear PR descriptions

```markdown
## Description

Fixed some stuff.
```

**Why it's bad**: No context for reviewers. Impossible to understand what was changed and why.

### ❌ Bad: Multiple merge commits in feature branch

```bash
git checkout feature/add-login
git pull origin main  # creates merge commit
# work...
git pull origin main  # another merge commit
# work...
git pull origin main  # yet another merge commit
```

**Why it's bad**: Pollutes feature branch history with merge commits. Use `rebase` instead.

---

## 12. Common Workflows

### Starting New Work

```bash
# Ensure local main is up to date
git checkout main
git fetch origin
git reset --hard origin/main

# Create feature branch
git checkout -b feature/description
```

### Syncing Feature Branch with main

```bash
# While on your feature branch
git fetch origin
git rebase origin/main

# If conflicts occur:
# 1. Resolve conflicts in the listed files
# 2. git add <resolved-files>
# 3. git rebase --continue
```

### Undoing a Local Commit

```bash
# Keep changes staged
git reset --soft HEAD~1

# Unstage changes too
git reset --mixed HEAD~1

# Discard changes entirely
git reset --hard HEAD~1
```

### Fixing the Last Commit Message

```bash
# If not yet pushed
git commit --amend -m "feat(api): correct commit message"

# If already pushed (NEVER on shared branches)
git commit --amend -m "feat(api): correct commit message"
git push origin branch-name --force  # only on your own branch
```

### Reverting a Merged PR

```bash
# Find the merge commit hash
git log --oneline main

# Revert the merge commit
git revert -m 1 <merge-commit-hash>
git push origin main
```

### Cherry-Picking a Hotfix

```bash
# For urgent fixes that can't wait for a full release
git checkout main
git cherry-pick <commit-hash-from-feature-branch>
git push origin main
```

*Note: Cherry-picking should be rare and always coordinated with the team.*

---

## 13. Troubleshooting

### I committed to the wrong branch

```bash
# Move the last commit to a new branch
git checkout -b correct-branch
git checkout original-branch
git reset --hard HEAD~1
```

### I need to recover a deleted branch

```bash
# Find commit hash from reflog
git reflog

# Recreate the branch at that commit
git checkout -b recovered-branch <commit-hash>
```

### Merge conflicts keep happening

1. Rebase more frequently (daily)
2. Communicate with the team about who is working on what
3. Split large features into smaller, independent tasks
4. Use feature flags to avoid long-lived branches

### I pushed sensitive data

1. **Do not panic** — assume credentials are compromised
2. Rotate all exposed secrets immediately
3. Contact the repository admin to force-push removal
4. File a security incident report

### CI checks are failing

1. Check the CI logs for the specific error
2. Fix the issue on your branch
3. Push the fix
4. CI will re-run automatically

### PR has merge conflicts

```bash
# On your feature branch
git fetch origin
git rebase origin/main
# Resolve conflicts, then git add and git rebase --continue
git push origin feature/your-branch --force-with-lease
```

---

## References

- [Conventional Commits](https://www.conventionalcommits.org/)
- [GitHub Flow Guide](https://docs.github.com/en/get-started/using-github/github-flow)
- [Branch Naming Convention](https://codingsight.com/git-branching-naming-convention-best-practices/)

---

## Appendices

### Appendix A: Git Configuration

Recommended global Git configuration:

```bash
git config --global user.name "Your Name"
git config --global user.email "your.email@company.com"
git config --global pull.rebase true
git config --global rebase.autoStash true
git config --global init.defaultBranch main
```

### Appendix B: Useful Git Aliases

```bash
git config --global alias.co checkout
git config --global alias.br branch
git config --global alias.ci commit
git config --global alias.st status
git config --global alias.unstage 'reset HEAD --'
git config --global alias.last 'log -1 HEAD'
git config --global alias.visual '!gitk'
git config --global alias.graph 'log --oneline --graph --all --decorate'
```

### Appendix C: Branch Protection Rules (Admin)

To configure branch protection on GitHub:

```
Settings → Branches → Add rule
Branch name pattern: main
☑ Require pull request reviews before merging (1)
☑ Dismiss stale pull request approvals when new commits are pushed
☑ Require status checks to pass before merging
☑ Require branches to be up to date before merging
☑ Require conversation resolution before merging
☑ Include administrators
```
