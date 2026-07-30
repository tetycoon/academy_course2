# Branching Strategy

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Applies to: All contributors to the Antony Online Course Software project

---

## Table of Contents

1. [Overview](#1-overview)
2. [Branch Types](#2-branch-types)
3. [Main Branch (`main`)](#3-main-branch-main)
4. [Develop Branch (`develop`)](#4-develop-branch-develop)
5. [Feature Branches (`feature/*`)](#5-feature-branches-feature)
6. [Fix Branches (`fix/*`)](#6-fix-branches-fix)
7. [Release Branches (`release/*`)](#7-release-branches-release)
8. [Hotfix Branches (`hotfix/*`)](#8-hotfix-branches-hotfix)
9. [Chore Branches (`chore/*`)](#9-chore-branches-chore)
10. [Branch Naming Convention](#10-branch-naming-convention)
11. [Branch Lifecycle](#11-branch-lifecycle)
12. [Merge Strategy per Branch Type](#12-merge-strategy-per-branch-type)
13. [Branch Protection Rules](#13-branch-protection-rules)
14. [Daily Workflow Guide](#14-daily-workflow-guide)
15. [Good Examples](#15-good-examples)
16. [Bad Examples](#16-bad-examples)
17. [Common Scenarios](#17-common-scenarios)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. Overview

This document defines the branching strategy for the Antony Online Course Software project. Our branching model is based on **GitHub Flow** with extensions for release management and hotfixes.

### Core Principles

1. **`main` is always deployable** — Every commit on `main` is in a production-ready state
2. **Short-lived branches** — Branches live for days, not weeks
3. **Code review is mandatory** — Every merge to `main` requires a pull request and approval
4. **Automated testing** — All branches must pass CI before merging
5. **Branch cleanup** — Delete branches after merging to keep the repository clean

### Branch Structure Diagram

```
        main (production)
        │
        ├── feature/add-login ──────────────┐
        ├── feature/upload-course ───────────┤
        ├── fix/auth-timeout ────────────────┤
        ├── chore/update-deps ───────────────┤
        │                                    │
        │              ┌─────────────────────┤
        │              │                     │
        │         release/v2.1.0 ────────────┤
        │                                    │
        │                                    ▼
        │                              [Deploy]
        │
        ├── hotfix/security-vuln (from main) ──┐
        │                                       │
        │                                       ▼
        │                                 [Hotfix Deploy]
```

### Why This Strategy?

| Concern | Our Approach | Benefit |
|---|---|---|
| Simplicity | GitHub Flow with minimal extra branches | Easy to learn, low overhead |
| Production stability | Protected `main` branch | No broken code reaches production |
| Code quality | PRs with mandatory review | Multiple eyes on every change |
| Release management | Release branches for coordination | Controlled, predictable releases |
| Urgent fixes | Hotfix branches from `main` | Fast response to production issues |
| History clarity | Squash merge for features | Clean linear history on `main` |

---

## 2. Branch Types

### Branch Overview Table

| Branch Type | Prefix | Created From | Merged Into | Lifespan | Protected |
|---|---|---|---|---|---|
| Main | `main` | — | — | Permanent | ✅ Yes |
| Develop | `develop` | — | — | Permanent | ✅ Yes |
| Feature | `feature/*` | `develop` | `develop` | Days | ❌ No |
| Fix | `fix/*` | `develop` | `develop` | Days | ❌ No |
| Release | `release/*` | `develop` | `main` and `develop` | Weeks | ❌ No |
| Hotfix | `hotfix/*` | `main` | `main` and `develop` | Hours | ❌ No |
| Chore | `chore/*` | `develop` | `develop` | Days | ❌ No |
| Docs | `docs/*` | `develop` | `develop` | Days | ❌ No |
| Refactor | `refactor/*` | `develop` | `develop` | Days | ❌ No |
| Test | `test/*` | `develop` | `develop` | Days | ❌ No |

### Quick Decision Guide

```
Is it a production bug?
├── Yes, urgent → hotfix/*
├── Yes, not urgent → fix/*
└── No
    ├── New feature → feature/*
    ├── Refactoring → refactor/*
    ├── Maintenance → chore/*
    ├── Documentation → docs/*
    ├── Tests → test/*
    └── Preparing release → release/*
```

---

## 3. Main Branch (`main`)

### Purpose

The `main` branch contains production-ready code that is deployed to production. Every commit on `main` represents a deployable state of the application.

### Rules

| Rule | Value |
|---|---|
| Protected | ✅ Yes |
| Direct commits | ❌ No (PR only) |
| Deploy target | Production |
| Lifetime | Permanent |
| Delete | Never |
| Base branch for | `hotfix/*` |

### Characteristics

1. **Always stable** — All tests pass, code is reviewed, no known bugs
2. **Deployable** — Any commit can be deployed to production
3. **Tagged** — All releases are tagged with semantic version numbers
4. **Clean history** — Linear history (no merge commits from feature branches)
5. **Protected** — Requires PR, review, and CI checks

### Tags on Main

All production releases are tagged on `main`:

```bash
v1.0.0
v1.1.0
v2.0.0
v2.1.0
```

Tag format: `v<major>.<minor>.<patch>` (semantic versioning)

### What Happens on Main

1. Feature/fix/chore branches merge to `main` via PR
2. Release branches merge to `main` via PR
3. Hotfix branches merge to `main` via PR
4. Tags are created for releases

---

## 4. Develop Branch (`develop`)

### Purpose

The `develop` branch serves as the integration branch for ongoing development work. All feature, fix, and chore branches are created from and merged into `develop`.

### Rules

| Rule | Value |
|---|---|
| Protected | ✅ Yes |
| Direct commits | ❌ No (PR only) |
| Deploy target | Staging/development |
| Lifetime | Permanent |
| Delete | Never |
| Base branch for | `feature/*`, `fix/*`, `chore/*`, `release/*` |

### Characteristics

1. **Integration point** — All feature work converges here
2. **May be unstable** — Features in progress may cause temporary instability
3. **CI runs** — All PRs to `develop` must pass CI
4. **Periodically merged to `main`** — Via release branches
5. **Ahead of `main`** — Contains work not yet released

### Relationship with Main

```
main:    v1.0 ────────────────────── v2.0 ──────────
              \                     /     \
develop:       ── feat1 ── feat2 ──       ── feat3 ──
```

### Develop Branch Protection

- Require PR reviews (1 approval minimum)
- Require CI checks to pass
- Require up-to-date branches
- No direct pushes

---

## 5. Feature Branches (`feature/*`)

### Purpose

Feature branches are used for developing new features, enhancements, or improvements. Each feature branch represents a single unit of work.

### Rules

| Rule | Value |
|---|---|
| Created from | `develop` |
| Merged into | `develop` via PR |
| Naming | `feature/<short-description>` |
| Lifetime | Days (max 2 weeks) |
| Protected | No |

### When to Create

- New end-user functionality
- New API endpoints
- New UI pages or components
- Significant enhancements to existing features

### When NOT to Create

- Bug fixes → use `fix/*`
- Refactoring → use `refactor/*`
- Maintenance → use `chore/*`
- Urgent production issues → use `hotfix/*`

### Workflow

```bash
# 1. Create branch from develop
git checkout develop
git pull origin develop
git checkout -b feature/add-course-enrollment

# 2. Work on the feature
git add .
git commit -m "feat(api): add course enrollment endpoint"
git commit -m "feat(api): add enrollment validation"
git commit -m "test(api): add enrollment tests"

# 3. Keep branch up to date
git fetch origin
git rebase origin/develop

# 4. Push and create PR
git push origin feature/add-course-enrollment

# 5. After PR approved and merged
git checkout develop
git pull origin develop
git branch -d feature/add-course-enrollment
```

### Feature Branch Size Guidelines

| Size | Lines Changed | Guideline |
|---|---|---|
| Small | < 50 lines | OK for simple additions |
| Medium | 50–300 lines | Ideal for most features |
| Large | 300–1000 lines | Consider splitting |
| X-Large | > 1000 lines | Must split |

A feature branch should represent **one logical feature**. If the feature is too large, break it into smaller sub-features:

```
feature/course-enrollment-api       (backend endpoint)
feature/course-enrollment-ui        (frontend components)
feature/course-enrollment-tests     (test coverage)
```

---

## 6. Fix Branches (`fix/*`)

### Purpose

Fix branches are used for non-urgent bug fixes that can wait for the normal release cycle.

### Rules

| Rule | Value |
|---|---|
| Created from | `develop` |
| Merged into | `develop` via PR |
| Naming | `fix/<short-description>` |
| Lifetime | Days |
| Protected | No |

### When to Create

- Non-critical bugs found during development
- Bugs reported in staging/QA
- Issues found during code review
- Edge cases discovered during testing

### When NOT to Create

- Production-critical bugs → use `hotfix/*`
- New features → use `feature/*`
- Refactoring → use `refactor/*`

### Workflow

```bash
git checkout develop
git pull origin develop
git checkout -b fix/course-pagination-offset

git commit -m "fix(api): correct pagination offset"
git commit -m "test(api): add pagination edge case tests"

git push origin fix/course-pagination-offset
# Create PR → merge → delete branch
```

### Fix Branch vs Hotfix Branch

```
                    ┌──────────────────────────────┐
                    │ Is it a production issue?     │
                    │ Is it urgent? (hours)         │
                    └──────────────────────────────┘
                           │               │
                         Yes               No
                           │               │
                           ▼               ▼
                     hotfix/*          fix/*
                     (from main)      (from develop)
```

---

## 7. Release Branches (`release/*`)

### Purpose

Release branches are used to prepare a new production release. They allow for final testing, bug fixes, and version bumps without blocking ongoing development.

### Rules

| Rule | Value |
|---|---|
| Created from | `develop` |
| Merged into | `main` and `develop` |
| Naming | `release/v<major>.<minor>.<patch>` |
| Lifetime | Days to weeks |
| Protected | No |

### When to Create

- When `develop` has enough features for a release
- When a scheduled release date approaches
- When preparing a major or minor version bump

### What Happens on a Release Branch

1. **No new features** — Only bug fixes, documentation, and release tasks
2. **Version bump** — Update version numbers in package.json, etc.
3. **Final testing** — Run full test suite, QA verification
4. **Changelog** — Update CHANGELOG.md with release notes
5. **Bug fixes** — Fix any issues found during testing

### Workflow

```bash
# 1. Create release branch from develop
git checkout develop
git pull origin develop
git checkout -b release/v2.1.0

# 2. Prepare release
git commit -m "chore: bump version to 2.1.0"
git commit -m "docs: update changelog for v2.1.0"
git commit -m "fix(api): correct pagination in analytics"

# 3. Push and create PR against main
git push origin release/v2.1.0

# 4. After PR is merged into main:
#    a. Merge main back into develop (or merge release into develop)
#    b. Tag the release on main

git checkout main
git pull origin main
git tag v2.1.0
git push origin v2.1.0

git checkout develop
git pull origin develop
git merge main
git push origin develop

git branch -d release/v2.1.0
```

### Release Branch Checklist

- [ ] Version bumped in all relevant files
- [ ] CHANGELOG.md updated
- [ ] All tests passing
- [ ] QA sign-off received
- [ ] Release notes prepared
- [ ] Migration scripts ready (if any)
- [ ] Environment variables documented
- [ ] Deployment plan reviewed

### Version Numbering

Semantic versioning (semver):

```
v<MAJOR>.<MINOR>.<PATCH>

MAJOR: Breaking changes
MINOR: New features (backward compatible)
PATCH: Bug fixes (backward compatible)
```

---

## 8. Hotfix Branches (`hotfix/*`)

### Purpose

Hotfix branches are used for urgent fixes to production issues that cannot wait for the normal release cycle.

### Rules

| Rule | Value |
|---|---|
| Created from | `main` (at the production tag) |
| Merged into | `main` and `develop` |
| Naming | `hotfix/<short-description>` |
| Lifetime | Hours |
| Protected | No |

### When to Create

- Critical security vulnerabilities
- Production outages
- Data loss or corruption issues
- Critical bugs blocking users (e.g., login failure, payment failure)

### When NOT to Create

- Non-critical bugs → use `fix/*`
- Features → use `feature/*`
- Anything that can wait for the next release

### Workflow

```bash
# 1. Create hotfix branch from main
git checkout main
git pull origin main
git checkout -b hotfix/security-vuln

# 2. Fix and commit
git commit -m "fix(api): patch security vulnerability in auth"

# 3. Push and create PR against main
git push origin hotfix/security-vuln

# 4. After PR is merged into main:
#    a. Tag the hotfix
#    b. Deploy to production
#    c. Merge main into develop

git checkout main
git pull origin main
git tag v2.1.1
git push origin v2.1.1

git checkout develop
git pull origin develop
git merge main
git push origin develop

git branch -d hotfix/security-vuln
```

### Hotfix Urgency Levels

| Level | Description | Response Time |
|---|---|---|
| 🔴 Critical | Production down, data loss | < 1 hour |
| 🟠 High | Major feature broken, users affected | < 4 hours |
| 🟡 Medium | Minor feature broken, workaround exists | < 24 hours |
| 🟢 Low | Cosmetic issue, no user impact | Next release |

### Hotfix Approval

Hotfixes require expedited review:

1. At least **1 approval** from a senior developer
2. **2 approvals** for security-related hotfixes
3. Team lead can override review requirement for 🔴 Critical issues
4. Post-hotfix review must be scheduled within 24 hours

---

## 9. Chore Branches (`chore/*`)

### Purpose

Chore branches are used for maintenance tasks that don't add new features or fix bugs.

### Rules

| Rule | Value |
|---|---|
| Created from | `develop` |
| Merged into | `develop` via PR |
| Naming | `chore/<short-description>` |
| Lifetime | Days |
| Protected | No |

### Examples

```
chore/update-deps
chore/optimize-docker-layers
chore/update-eslint-config
chore/upgrade-nestjs-v10
chore/cleanup-dead-code
chore/add-git-hooks
chore/update-readme
```

### Special Chore Types

```
chore/deps/*       → Dependency updates
chore/tooling/*    → Development tooling
chore/ci/*         → CI pipeline changes
chore/config/*     → Configuration changes
```

---

## 10. Branch Naming Convention

### Pattern

```
<type>/<description>
```

Where:
- `type` is one of: `feature`, `fix`, `hotfix`, `release`, `chore`, `docs`, `refactor`, `test`
- `description` is a short kebab-case description (2-5 words)

### Rules

1. **Lowercase only** — No uppercase characters
2. **Hyphens as separators** — No underscores, spaces, or dots
3. **Short descriptions** — 2-5 words, under 50 characters total
4. **Verb-noun structure** — `add-login`, `fix-pagination`, `update-deps`
5. **Issue reference optional** — `feature/AUTH-42-login`
6. **Semantic version for releases** — `release/v2.1.0`

### Regex Validation

```
^(feature|fix|hotfix|release|chore|docs|refactor|test)/[a-z0-9]+(-[a-z0-9]+)*$
```

### Examples

#### ✅ Good

```
feature/add-login
feature/AUTH-42-oauth-provider
fix/course-pagination-offset
fix/payment-double-charge
hotfix/security-vulnerability
hotfix/payment-outage
release/v2.1.0
chore/update-nestjs-v10
chore/optimize-docker-layers
docs/swagger-auth-endpoints
refactor/payment-validation-service
test/user-service-coverage
```

#### ❌ Bad

```
feature/new
fix/bug
my_branch
UPPERCASE-BRANCH
feature/addLogin (camelCase)
feature/add_login (underscore)
fix/AUTH_TIMEOUT
chore/update deps (space)
release/2.1.0 (missing v)
feature/really-long-description-that-exceeds-fifty-characters
```

---

## 11. Branch Lifecycle

### Lifecycle Phases

Every branch goes through these phases:

```
Created ──► Active ──► PR ──► Merged ──► Deleted
```

### Phase Details

#### 1. Created

The branch is created from the appropriate base branch.

```bash
git checkout develop
git checkout -b feature/add-login
```

#### 2. Active

The branch receives commits as work progresses.

```bash
git commit -m "feat(api): add login endpoint"
git commit -m "feat(web): add login form"
git commit -m "test(api): add login tests"
```

#### 3. Pull Request

A PR is opened against the target branch.

```bash
git push origin feature/add-login
# Create PR via GitHub UI
```

#### 4. Merged

The PR is approved and merged.

```bash
# Squash merge via GitHub UI
```

#### 5. Deleted

The branch is deleted both remotely and locally.

```bash
# Remote
git push origin --delete feature/add-login

# Local
git branch -d feature/add-login
```

### Branch Age Limits

| Branch Type | Max Age | Action if Exceeded |
|---|---|---|
| `feature/*` | 14 days | Flag for review, auto-close PR |
| `fix/*` | 7 days | Flag for review |
| `hotfix/*` | 24 hours | Close and create proper fix |
| `release/*` | 14 days | Escalate to team lead |
| `chore/*` | 14 days | Flag for review |
| `docs/*` | 30 days | Flag for review |
| `refactor/*` | 14 days | Flag for review |

### Stale Branch Policy

- **30 days** without activity → warning notification
- **60 days** without activity → candidate for deletion
- **90 days** without activity → deleted

Stale branches are checked weekly by a scheduled CI job.

---

## 12. Merge Strategy per Branch Type

### Merge Strategy Table

| Source Branch | Target Branch | Merge Strategy | Why |
|---|---|---|---|
| `feature/*` | `develop` | Squash merge | Clean history, one commit per feature |
| `fix/*` | `develop` | Squash merge | Clean history, one commit per fix |
| `release/*` | `main` | Merge commit | Preserves release history |
| `release/*` | `develop` | Merge commit | Preserves the fix commits from release |
| `hotfix/*` | `main` | Squash merge | Single commit for the fix |
| `hotfix/*` | `develop` | Merge commit | Preserves the fix history |
| `chore/*` | `develop` | Squash merge | Clean history |
| `docs/*` | `develop` | Squash merge | Clean history |
| `refactor/*` | `develop` | Squash merge | Clean history |
| `test/*` | `develop` | Squash merge | Clean history |

### Squash Merge

All commits from the source branch are combined into a single commit on the target.

```bash
# Before squash merge (feature branch has 5 commits)
* abc1234 feat(api): add enrollment endpoint
* def5678 feat(api): add enrollment validation
* ghi9012 feat(web): add enrollment form
* jkl2345 feat(web): add enrollment validation UI
* mno6789 test(api): add enrollment tests

# After squash merge (single commit on develop)
* pqr0123 feat: add course enrollment (#123)
```

**Use for**: `feature/*`, `fix/*`, `chore/*`, `docs/*`, `refactor/*`, `test/*`

### Merge Commit

The source branch is merged with a merge commit, preserving the branch history.

```bash
# Before merge commit
* abc1234 fix: release fix 1
* def5678 fix: release fix 2
* ghi9012 chore: bump version

# After merge commit
*   merge commit "Merge release/v2.1.0 into main"
|\
| * ghi9012 chore: bump version
| * def5678 fix: release fix 2
| * abc1234 fix: release fix 1
|/
```

**Use for**: `release/*` → `main`, `release/*` → `develop`

### Rebase and Merge

**Not used** in this project. Squash merge provides the same benefits with cleaner history.

### Merge Strategy Decision Tree

```
Is it a release or hotfix?
├── Yes → Merge commit
└── No → Squash merge
```

---

## 13. Branch Protection Rules

### Main Branch Protection

```yaml
protect_main:
  required_reviews: 1
  required_checks:
    - lint
    - typecheck
    - test
    - build
  dismiss_stale_reviews: true
  require_up_to_date: true
  restrict_push: true
  enforce_for_admins: true
  required_signatures: false  # optional, can be enabled later
```

### Develop Branch Protection

```yaml
protect_develop:
  required_reviews: 1
  required_checks:
    - lint
    - typecheck
    - test
    - build
  dismiss_stale_reviews: true
  require_up_to_date: true
  restrict_push: true
  enforce_for_admins: false  # admins can push directly for emergencies
```

### Configuring Protection Rules

On GitHub:

1. Go to Settings → Branches → Add branch protection rule
2. Branch name pattern: `main`
3. Enable:
   - ✅ Require pull request reviews before merging
   - ✅ Dismiss stale pull request approvals
   - ✅ Require status checks to pass before merging
   - ✅ Require branches to be up to date
   - ✅ Include administrators
4. Save

Repeat for `develop` with the same settings.

---

## 14. Daily Workflow Guide

### Starting the Day

```bash
git checkout develop
git fetch origin
git reset --hard origin/develop
```

### Starting a New Task

```bash
git checkout develop
git pull origin develop
git checkout -b feature/your-feature-name
```

### Working on a Branch

```bash
# Make small, frequent commits
git commit -m "feat(api): add endpoint"

# Keep up to date with develop
git fetch origin
git rebase origin/develop

# Push regularly for backup
git push origin feature/your-feature-name
```

### Creating a Pull Request

```bash
git push origin feature/your-feature-name

# Then create PR on GitHub:
#   Base: develop
#   Compare: feature/your-feature-name
#   Title: feat(api): add course enrollment endpoint
```

### After PR Is Merged

```bash
# Delete local branch
git checkout develop
git pull origin develop
git branch -d feature/your-feature-name

# Delete remote branch
git push origin --delete feature/your-feature-name
```

### Handling Merge Conflicts

```bash
# On your feature branch
git fetch origin
git rebase origin/develop

# Resolve conflicts:
# 1. Edit conflicted files
# 2. git add <files>
# 3. git rebase --continue

# If you need to abort:
git rebase --abort
```

---

## 15. Good Examples

### Example 1: Complete Feature Lifecycle

```bash
# Monday: Developer starts a new feature
git checkout develop
git pull origin develop
git checkout -b feature/course-search

# Monday-Wednesday: Development
git commit -m "feat(api): add course search endpoint"
git commit -m "feat(web): add search UI with filters"
git commit -m "feat(api): add search analytics tracking"
git commit -m "test(api): add search endpoint tests"

# Wednesday: Keep branch up to date
git fetch origin
git rebase origin/develop

# Wednesday: Push and create PR
git push origin feature/course-search

# Thursday: Code review and merge
# PR is approved and squash merged into develop
git checkout develop
git pull origin develop
git branch -d feature/course-search
```

### Example 2: Hotfix Lifecycle

```bash
# 9:00 AM - Production issue reported (login broken)
git checkout main
git pull origin main
git checkout -b hotfix/login-broken

# 9:30 AM - Fix applied
git commit -m "fix(api): correct login token validation"

# 9:35 AM - Push and create PR
git push origin hotfix/login-broken

# 9:45 AM - Emergency review, approved
# Merged into main (squash merge)

# 9:50 AM - Deploy to production
git checkout main
git pull origin main
git tag v2.1.1
git push origin v2.1.1

# 10:00 AM - Merge into develop
git checkout develop
git pull origin develop
git merge main
git push origin develop

# Clean up
git branch -d hotfix/login-broken
```

### Example 3: Release Lifecycle

```bash
# Sprint ends, enough features collected
git checkout develop
git pull origin develop
git checkout -b release/v3.0.0

# Release preparation
git commit -m "chore: bump version to 3.0.0"
git commit -m "docs: update changelog for v3.0.0"
git commit -m "fix(api): resolve minor pagination bug found during testing"

# Push and create PR against main
git push origin release/v3.0.0

# After review, merge into main (merge commit)
git checkout main
git pull origin main
git tag v3.0.0
git push origin v3.0.0

# Also merge into develop
git checkout develop
git pull origin develop
git merge main
git push origin develop

# Clean up
git branch -d release/v3.0.0
```

### Example 4: Handling Multiple Features in Parallel

```bash
# Developer A works on feature/login
git checkout -b feature/login
# ...work...

# Developer B works on feature/courses in parallel
git checkout -b feature/courses
# ...work...

# Both are independent, no conflicts
# Both merge into develop when ready
```

---

## 16. Bad Examples

### ❌ Bad: Long-lived Feature Branch

```bash
git checkout -b feature/monster-feature
# ...3 weeks of work, 5000+ lines changed...
# ...develop has moved on significantly...
git push origin feature/monster-feature
# Mass merge conflicts, impossible to review
```

**Why it's bad**: Feature branches should be short-lived (max 2 weeks). Large features should be broken down.

### ❌ Bad: Direct Commit to Main

```bash
git checkout main
git add .
git commit -m "fix bug"
git push origin main
```

**Why it's bad**: Bypasses code review, CI checks, and branch protection. Can introduce bugs to production.

### ❌ Bad: Merging Develop into Feature Instead of Rebasing

```bash
git checkout feature/add-login
git merge develop  # creates a merge commit
```

**Why it's bad**: Creates unnecessary merge commits in the feature branch history. Use `rebase` instead.

### ❌ Bad: Not Deleting Merged Branches

```bash
# After merging, branches pile up
feature/add-login          (merged, not deleted)
feature/course-search      (merged, not deleted)
feature/user-profile       (merged, not deleted)
fix/pagination-offset      (merged, not deleted)
```

**Why it's bad**: Repository becomes cluttered. Makes branch management harder. Delete after merge.

### ❌ Bad: Hotfix from Develop Instead of Main

```bash
# PRODUCTION ISSUE - WRONG APPROACH
git checkout develop
git checkout -b hotfix/payment-fix
git commit -m "fix(api): fix payment bug"
git push origin hotfix/payment-fix
# PR against develop, then merge to main
```

**Why it's bad**: Hotfixes should be based on `main` (current production code). Creating from `develop` might include unreleased code.

### ❌ Bad: Multiple Unrelated Changes in One Branch

```bash
git checkout -b feature/everything
# Changes include:
# - New login feature
# - Fix pagination bug
# - Update dependencies
# - Refactor payment service
```

**Why it's bad**: Impossible to review, hard to merge, hard to revert. Keep branches focused.

### ❌ Bad: Feature Branch Not Synced with Develop

```bash
# Developer creates branch on Monday
git checkout -b feature/add-login

# Doesn't rebase for 2 weeks
# Develop has changed significantly
# On Friday, tries to merge
# Massive conflicts
```

**Why it's bad**: Rebase daily to avoid painful merge conflicts.

### ❌ Bad: Wrong Branch Type

```bash
git checkout -b feature/fix-pagination  # This is a fix, not a feature
git checkout -b fix/add-login            # This is a feature, not a fix
```

**Why it's bad**: Makes branch management and history confusing. Use the correct type.

### ❌ Bad: Vague Branch Name

```bash
git checkout -b fix/bug
git checkout -b feature/new
git checkout -b updates
git checkout -b wip
```

**Why it's bad**: No context. Other developers can't tell what the branch is for.

---

## 17. Common Scenarios

### Scenario 1: I Need to Start Work on a New Feature

```bash
# 1. Update your local develop
git checkout develop
git fetch origin
git reset --hard origin/develop

# 2. Create feature branch
git checkout -b feature/course-enrollment

# 3. Work and commit
git commit -m "feat(api): add course enrollment endpoint"
```

### Scenario 2: I Need to Update My Branch with Latest Changes

```bash
# On your feature branch
git fetch origin
git rebase origin/develop

# If conflicts:
# 1. git status (see conflicted files)
# 2. Fix conflicts in each file
# 3. git add <resolved-files>
# 4. git rebase --continue
```

### Scenario 3: I Made Changes on the Wrong Branch

```bash
# If you committed on develop instead of a feature branch:
git checkout develop
git reset --hard HEAD~1  # undo the commit on develop
git checkout -b feature/correct-branch
# Your changes are still there (they weren't committed if you used --soft)
```

### Scenario 4: I Need to Abandon My Current Work

```bash
# If branch hasn't been pushed:
git checkout develop
git branch -D feature/abandoned-work

# If branch has been pushed:
git push origin --delete feature/abandoned-work
git branch -d feature/abandoned-work
```

### Scenario 5: I Need to Create a Hotfix

```bash
git checkout main
git pull origin main
git checkout -b hotfix/urgent-fix
git commit -m "fix(api): patch urgent issue"
git push origin hotfix/urgent-fix
# Create PR against main, expedite review
```

### Scenario 6: I Need to Prepare a Release

```bash
git checkout develop
git pull origin develop
git checkout -b release/v2.1.0

# Do release tasks:
# - Bump version
# - Update changelog
# - Final fixes

git push origin release/v2.1.0
# Create PR against main
```

### Scenario 7: Release Branch Is Merged, Now What?

```bash
# Tag the release on main
git checkout main
git pull origin main
git tag v2.1.0
git push origin v2.1.0

# Sync develop with main
git checkout develop
git pull origin develop
git merge main
git push origin develop

# Delete release branch
git branch -d release/v2.1.0
git push origin --delete release/v2.1.0
```

### Scenario 8: Git History Is a Mess on My Branch

```bash
# Squash your branch commits before PR
git checkout feature/messy-branch
git rebase -i HEAD~10
# Re-word commits, squash fixups, reorder as needed

# Then force push (only on your own branch, no PR open)
git push origin feature/messy-branch --force-with-lease
```

---

## 18. Troubleshooting

### Problem: Merge Conflicts Are Overwhelming

**Solution**: Rebase more frequently (daily). If conflicts are too large, consider:

```bash
# Abort the rebase
git rebase --abort

# Instead, create a fresh branch and cherry-pick
git checkout develop
git checkout -b feature/retry
git log feature/old-branch --oneline  # find your commits
git cherry-pick <commit-hash-1> <commit-hash-2> ...
```

### Problem: Branch Is Stale and Conflicts with Develop

**Solution**: If the branch is very stale (> 30 days), consider:

1. Evaluate if the branch is still needed
2. If yes, create a new branch from develop and cherry-pick
3. If no, delete it

### Problem: I Accidentally Deleted a Branch

**Solution**: Check reflog and recreate:

```bash
git reflog
# Find the commit hash of the last commit on the deleted branch
git checkout -b recovered-branch <commit-hash>
```

### Problem: PR Has Too Many Commits

**Solution**: Squash them before merging (the merge strategy handles this), or rebase interactively:

```bash
git rebase -i HEAD~N  # where N is the number of commits to squash
# Change 'pick' to 'squash' for all but the first commit
```

### Problem: Force Push Was Used on a Shared Branch

**Solution**: 

1. Notify the team immediately
2. Do not push anything else
3. Recover using reflog
4. Consider a post-mortem to prevent recurrence

### Problem: Someone Committed Directly to Main

**Solution**:

1. Revert the commit: `git revert <commit-hash>`
2. Push the revert: `git push origin main`
3. Create a proper branch for the change
4. Review branch protection rules
5. Incident report

### Problem: I Don't Know Which Branch to Create

**Solution**: Use the decision guide:

```
Is it a new feature?       → feature/*
Is it a bug fix?           → fix/*
Is it urgent production?   → hotfix/*
Is it maintenance?         → chore/*
Is it documentation?       → docs/*
Is it a release?           → release/*
Is it refactoring?         → refactor/*
Is it testing?             → test/*
```

---

## References

- [GitFlow](https://nvie.com/posts/a-successful-git-branching-model/)
- [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)
- [Semantic Versioning](https://semver.org/)
- [GitHub Branch Protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches)

---

## Appendices

### Appendix A: Git Configuration for Branching

```bash
# Set default branch to main
git config --global init.defaultBranch main

# Rebase when pulling
git config --global pull.rebase true

# Auto stash when rebasing
git config --global rebase.autoStash true

# Delete local branches after merge
git config --global branch.autosetupmerge always
```

### Appendix B: Git Aliases for Branching

```bash
git config --global alias.br branch
git config --global alias.co checkout
git config --global alias.merge-delete '!git branch -d $1 && git push origin --delete $1'
git config --global alias.stale '!git branch --merged | grep -v "\*\|main\|develop" | xargs -n 1 git branch -d'
```

### Appendix C: Branch Cleanup Script

```bash
#!/bin/bash
# cleanup-stale-branches.sh
# Run weekly to clean up stale branches

echo "Checking for stale branches..."

# Branches older than 30 days without activity
git for-each-ref --format='%(refname:short) %(committerdate:unix)' refs/heads/ |
while read branch date; do
    now=$(date +%s)
    age=$(( (now - date) / 86400 ))
    if [ $age -gt 60 ]; then
        echo "WARNING: $branch has been inactive for $age days"
    fi
done
```
