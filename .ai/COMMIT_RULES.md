# Commit Message Rules

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Based on: [Conventional Commits v1.0.0](https://www.conventionalcommits.org/)

---

## Table of Contents

1. [Commit Message Format](#1-commit-message-format)
2. [Types](#2-types)
3. [Scopes](#3-scopes)
4. [Subject Line](#4-subject-line)
5. [Body](#5-body)
6. [Footer](#6-footer)
7. [Breaking Changes](#7-breaking-changes)
8. [Full Specification](#8-full-specification)
9. [Good Examples](#9-good-examples)
10. [Bad Examples](#10-bad-examples)
11. [Type Reference](#11-type-reference)
12. [Scope Reference](#12-scope-reference)
13. [Common Scenarios](#13-common-scenarios)
14. [Commit Sign-off](#14-commit-sign-off)
15. [Automation & CI](#15-automation--ci)

---

## 1. Commit Message Format

Every commit message must follow the structure below:

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Structure Overview

```
┌──────────── type ────┐        ┌────── scope ──────┐
│                      │        │                    │
feat(api): add course enrollment endpoint
│        │
│        └─── The scope helps identify the area of
│             the codebase affected by this change.
│
│            ┌────────── subject (imperative, no period) ──────────┐
│            │                                                     │
│           "add course enrollment endpoint"                        │
│            │                                                     │
│            └─── Capitalize first letter, ≤72 characters,         │
│                 no period at the end                              │
│
│         ┌─── ␣ (space) separates type(scope) from subject ────┐
│         │                                                      │
feat(api): add course enrollment endpoint
```

### Rules

| Element | Required | Max Length | Format |
|---|---|---|---|
| Type | ✅ Yes | — | Lowercase alphanumeric |
| Scope | ✅ Yes | — | Lowercase alphanumeric, in parentheses |
| Subject | ✅ Yes | 72 characters | Capitalized, imperative, no period |
| Body | ❌ Optional | 72 chars per line | Wrapped at 72 chars, blank line before |
| Footer | ❌ Optional | 72 chars per line | Wrapped at 72 chars, blank line before |

### Visual Examples

```
# Minimal (type + scope + subject)
feat(api): add course enrollment endpoint

# With body
fix(web): correct login redirect loop

The redirect was looping because the auth guard was
checking the same route it was redirecting to. Added
an exclusion path for the login page.

Closes #234

# With breaking change
refactor(api)!: extract payment validation logic

BREAKING CHANGE: The validatePayment function now returns
a Result type instead of throwing exceptions. Callers
must handle the Result type properly.
```

---

## 2. Types

### Required Types

The type is the most important part of the commit message. It communicates the intent of the change to both humans and automated tooling.

| Type | Description | Version Bump | Changelog Section |
|---|---|---|---|
| `feat` | A new feature | MINOR | Features |
| `fix` | A bug fix | PATCH | Bug Fixes |
| `chore` | Maintenance, dependencies, build | — | Miscellaneous |
| `docs` | Documentation only changes | — | Documentation |
| `style` | Code formatting, semicolons, etc. | — | Styles |
| `refactor` | Code change that neither fixes a bug nor adds a feature | — | Code Refactoring |
| `perf` | A code change that improves performance | — | Performance Improvements |
| `test` | Adding or correcting tests | — | Tests |
| `ci` | CI/CD configuration changes | — | Continuous Integration |
| `build` | Build system or external dependencies | — | Build System |
| `revert` | Reverts a previous commit | — | Reverts |

### When to Use Each Type

#### `feat` — New Features

Use when adding a new capability to the application.

```
feat(api): add course enrollment endpoint
feat(web): implement course search with filters
feat(api): add user profile avatar upload
feat(web): add course progress tracking
```

#### `fix` — Bug Fixes

Use when patching a bug or incorrect behavior.

```
fix(api): correct course pagination offset
fix(web): fix login redirect loop
fix(api): handle null user profile gracefully
fix(db): resolve migration timeout for large datasets
```

#### `chore` — Maintenance

Use for tasks that don't modify production code behavior.

```
chore(deps): update nestjs to v10
chore(docker): optimize image layers
chore(config): update eslint rules
chore(prisma): sync schema after migration
```

#### `docs` — Documentation

Use for documentation-only changes.

```
docs(api): update swagger auth endpoint docs
docs(readme): add quick start guide
docs(web): add component storybook stories
```

#### `style` — Formatting

Use for style-only changes that don't affect meaning.

```
style(web): format with prettier
style(api): fix import ordering
style(ui): standardize button spacing
```

#### `refactor` — Code Restructuring

Use for code changes that neither fix a bug nor add a feature.

```
refactor(api): extract payment validation logic
refactor(web): migrate class components to hooks
refactor(api): move user logic to dedicated service
```

#### `perf` — Performance

Use for changes that improve performance.

```
perf(api): optimize database query with index
perf(web): memoize expensive computations
perf(api): add Redis caching for course list
```

#### `test` — Testing

Use for adding or correcting tests.

```
test(api): add enrollment service unit tests
test(web): fix flaky course list test
test(e2e): add payment flow integration test
```

#### `ci` — CI/CD

Use for changes to CI/CD configuration.

```
ci(actions): add production deployment workflow
ci(docker): optimize build caching
ci(config): update node version in CI
```

#### `build` — Build System

Use for changes to the build system or dependencies.

```
build(web): migrate from webpack to vite
build(config): update tsconfig paths
build(deps): add @nestjs/config package
```

#### `revert` — Reverts

Use when reverting a previous commit. The subject must reference the reverted commit.

```
revert(api): restore oauth endpoint

This reverts commit abc123def456.
```

---

## 3. Scopes

### Required Scopes

Every commit must include a scope. The scope indicates the area of the codebase affected.

| Scope | Package/Directory | Description |
|---|---|---|
| `api` | `apps/api/` | NestJS backend API |
| `web` | `apps/web/` | React frontend |
| `ui` | `packages/ui/` | Shared UI components |
| `types` | `packages/types/` | Shared TypeScript types |
| `config` | Root config files | ESLint, Prettier, TypeScript, etc. |
| `prisma` | Prisma schema/migrations | Database schema, migrations |
| `docker` | Docker files | Dockerfiles, compose files, .dockerignore |
| `root` | Root workspace | Monorepo config, root scripts |
| `deps` | Dependencies | Package.json, lockfile updates |
| `docs` | Documentation | Markdown files, guides |
| `e2e` | E2E tests | End-to-end test files |
| `infra` | Infrastructure | Deployment, CI/CD, cloud config |

### Creating New Scopes

If you need a new scope, propose it to the team. Scopes should:

1. Map to a clear directory or package
2. Be a single word (use hyphens if necessary, e.g., `course-enrollment`)
3. Be used consistently by the team

### Scopes by Package

```
apps/
  api/            → scope: api
  web/            → scope: web
packages/
  ui/             → scope: ui
  types/          → scope: types
  e2e/            → scope: e2e
infrastructure/
  compose/        → scope: docker
  scripts/        → scope: infra
prisma/           → scope: prisma
```

---

## 4. Subject Line

### The subject line is the most visible part of the commit. It must follow strict rules.

### Rules

1. **Capitalize the first letter**: "add login feature" ❌ → "Add login feature" ✅
2. **No period at the end**: "Add feature." ❌ → "Add feature" ✅
3. **Use imperative mood**: "Added feature" ❌ → "Add feature" ✅
4. **Maximum 72 characters**: Keep it short and scannable
5. **Use the format**: `<type>(<scope>): <subject>`
6. **Use a space** after the colon before the subject
7. **No leading/trailing whitespace**

### Imperative Mood

Always write the subject as if you are giving a command to the codebase.

| ❌ Incorrect | ✅ Correct |
|---|---|
| Added feature | Add feature |
| Fixed bug | Fix bug |
| Changing behavior | Change behavior |
| Updated deps | Update deps |
| Refactored service | Refactor service |
| Removes dead code | Remove dead code |

### Subject Length

| Length | Verdict | Guideline |
|---|---|---|
| 1–50 chars | ✅ Excellent | Ideal for most changes |
| 50–72 chars | ✅ Acceptable | Fine for complex features |
| 72+ chars | ❌ Too long | Split into more specific commits |

### Examples of Well-Formed Subjects

```
feat(api): add course enrollment endpoint
fix(web): correct login redirect loop
chore(deps): update nestjs to v10
refactor(api): extract payment validation logic
docs(api): update swagger authentication docs
test(api): add enrollment service unit tests
perf(api): cache course list response
style(web): run prettier on all files
ci(actions): add production deployment workflow
```

---

## 5. Body

The body provides additional context about the commit. It's optional but recommended for complex changes.

### When to Include a Body

| Situation | Body Required? |
|---|---|
| Simple, obvious change (e.g., typo fix) | No |
| Bug fix with subtle cause | Yes |
| New feature with design decisions | Yes |
| Refactoring with rationale | Yes |
| Performance optimization | Yes |
| Any change that needs explanation | Yes |

### Body Rules

1. **Blank line** between subject and body
2. **Wrap at 72 characters** per line
3. Explain **what** and **why**, not **how** (the code shows how)
4. Use full sentences with proper punctuation

### Body Content Guide

A good body answers these questions:

- **Why** was this change made?
- **What** problem does it solve?
- **How** does it solve it (high-level)?
- **What alternatives** were considered?

### Examples

#### Good Body

```
fix(web): correct login redirect loop

The auth guard was redirecting unauthenticated users to the
login page, but the login page itself triggered the same
guard, creating an infinite redirect loop.

Added a public route configuration that excludes the login
page from authentication checks. This allows unauthenticated
users to access the login page without triggering the guard.

Closes #234
```

#### Bad Body

```
fix(web): correct login redirect loop

I changed the auth guard to not redirect to login if the user
is already on the login page. I added a check for the current
route and skipped the redirect if it matched the login path.
```

This is bad because it describes **how** (which the code already shows), not **why**.

### Template for Writing a Body

```
<why>: Because <reason>

<what-effect>: This change <effect>

<alternative>: Considered <alternative> but chose this because <reason>
```

---

## 6. Footer

The footer contains metadata about the commit, such as references to issues, pull requests, or breaking changes.

### Footer Rules

1. **Blank line** between body (or subject) and footer
2. One item per line
3. **Wrap at 72 characters** per line
4. Use `token: value` or `token #value` format

### Common Footer Tokens

| Token | Purpose | Example |
|---|---|---|
| `Closes` | Closes an issue | `Closes #123` |
| `Fixes` | Fixes a bug issue | `Fixes #456` |
| `Refs` | References an issue | `Refs #789` |
| `Related to` | Related to a PR | `Related to #234` |
| `BREAKING CHANGE` | Marks breaking change | See section 7 |
| `Co-authored-by` | Multiple authors | `Co-authored-by: Name <email>` |
| `Reviewed-by` | Code reviewer | `Reviewed-by: Name <email>` |

### Multiple Issues

```
Closes #123, #456, #789
Fixes #234
Refs #567
```

### GitHub Keywords

GitHub automatically closes issues when commits with these keywords are merged into the default branch:

```
• Closes #123
• Fixes #123
• Resolves #123
• Close #123
• Fix #123
• Resolve #123
```

---

## 7. Breaking Changes

Breaking changes are indicated by a `!` after the type/scope and a `BREAKING CHANGE` footer.

### Format

```
<type>(<scope>)!: <subject>

BREAKING CHANGE: <description of what broke and how to migrate>
```

### Examples

```
feat(api)!: change payment response format

BREAKING CHANGE: The payment endpoint now returns a Result
object instead of a plain payment object. Clients must
update their response handling to unwrap the Result type.

Migration:
  Before: { id, amount, status }
  After:  { success, data: { id, amount, status }, error }
```

```
refactor(api)!: extract payment validation logic

BREAKING CHANGE: validatePayment() now returns a Result type
instead of throwing PaymentValidationException. Callers
must handle the Result type.

Migration:
  Before: validatePayment(input) // throws
  After:  const result = validatePayment(input)
          if (!result.success) { handleError(result.error) }
```

### Breaking Change Rules

1. Always include the `!` after the type/scope
2. Always include a `BREAKING CHANGE` footer
3. Describe what broke and how to migrate
4. Use `BREAKING-CHANGE` as an alternative if preferred

### What Counts as Breaking

- Removing or renaming a public API
- Changing function signatures
- Changing response/return types
- Removing environment variables
- Changing database schemas without migration
- Dropping support for a platform or runtime version

---

## 8. Full Specification

### Formal Grammar

```
<commit> ::= <type> "(" <scope> ")" ["!"] ":" <subject>
            [BLANK LINE]
            [<body>]
            [BLANK LINE]
            [<footer>]

<type> ::= "feat" | "fix" | "chore" | "docs" | "style"
         | "refactor" | "perf" | "test" | "ci" | "build" | "revert"

<scope> ::= <string>

<subject> ::= <capitalized-word> <text>  // max 72 chars, no trailing period

<body> ::= <lines>  // each line max 72 chars

<footer> ::= <token> ": " <text>
           | <token> " " <text>
           | "BREAKING CHANGE: " <text>
```

### Regex Validation

For automated validation:

```
/^(feat|fix|chore|docs|style|refactor|perf|test|ci|build|revert)\([a-z0-9-]+\)(!)?: [A-Z][^\n]{1,71}$/
```

### Validation Script

```bash
#!/bin/bash
# Commit message validation hook (.husky/commit-msg)

commit_message=$(cat "$1")

if ! echo "$commit_message" | grep -qE '^(feat|fix|chore|docs|style|refactor|perf|test|ci|build|revert)\([a-z0-9-]+\)(!)?: [A-Z][^\n]{1,71}$'; then
    echo "ERROR: Commit message does not follow conventional commits format."
    echo ""
    echo "Expected: <type>(<scope>): <Subject>"
    echo ""
    echo "Examples:"
    echo "  feat(api): add course enrollment endpoint"
    echo "  fix(web): correct login redirect loop"
    echo "  chore(deps): update nestjs to v10"
    exit 1
fi
```

---

## 9. Good Examples

### Feature Commits

```
feat(api): add course enrollment endpoint

Implemented POST /api/courses/:id/enroll with validation
for enrollment limits, prerequisites, and duplicate checks.

Closes #123
```

```
feat(web): implement course search with filters

Added search bar with debounced input, category filters,
and price range slider. Results are paginated with
infinite scroll.

Closes #124
```

```
feat(api): add user profile avatar upload

Supports JPEG, PNG, and WebP formats. Images are
resized to 256x256 and stored in S3-compatible storage.

Closes #125
```

### Fix Commits

```
fix(api): correct course pagination offset

The offset was calculated incorrectly when page > 1,
causing the second page to skip the first result.

Closes #126
```

```
fix(web): correct login redirect loop

The auth guard was redirecting to login for unauthenticated
users, but the login page was also protected by the guard.
Added login page to public routes.

Closes #127
```

```
fix(api): handle null user profile gracefully

Profile endpoint threw 500 when user had no profile.
Added null check and return 404 with proper message.

Closes #128
```

### Chore Commits

```
chore(deps): update nestjs to v10

Updated @nestjs/core, @nestjs/common, and related
packages from v9 to v10. No breaking changes in our
usage as we don't use any deprecated features.

Refs #129
```

```
chore(docker): optimize image layers

Combined RUN commands to reduce layer count.
Added .dockerignore to exclude node_modules and
build artifacts.

Refs #130
```

### Refactor Commits

```
refactor(api): extract payment validation logic

Moved payment validation from the controller into a
dedicated PaymentValidationService. This improves
testability and allows reuse in the webhook handler.
```

```
refactor(web): migrate class components to hooks

Converted CourseList and EnrollmentForm from class
components to functional components with hooks.
No behavior changes.

Refs #131
```

### Test Commits

```
test(api): add enrollment service unit tests

100% coverage for enrollment service:
- Successful enrollment
- Duplicate enrollment error
- Prerequisite not met error
- Enrollment limit reached
```

```
test(web): fix flaky course list test

The test was relying on setTimeout for async rendering.
Replaced with waitFor from testing-library for reliable
async assertion.
```

### Documentation Commits

```
docs(api): update swagger authentication docs

Added request/response examples for login and
registration endpoints. Updated security scheme
description and error response codes.

Refs #132
```

```
docs(readme): add quick start guide

Added step-by-step setup instructions:
1. Prerequisites
2. Clone repo
3. Install dependencies
4. Set up environment variables
5. Run database migrations
6. Start development server
```

---

## 10. Bad Examples

### ❌ Missing Type

```
add course enrollment endpoint
```

**Why it's bad**: No type means automated tooling (changelog generation, versioning) can't process this commit.

### ❌ Missing Scope

```
feat: add course enrollment endpoint
```

**Why it's bad**: Scope is required. The reviewer doesn't know which part of the project this affects.

### ❌ Lowercase First Letter

```
feat(api): add course enrollment endpoint
```

**Wait, this looks correct?** Actually it is — the subject starts with a lowercase letter. But the rule says to capitalize the first letter:

```
feat(api): Add course enrollment endpoint
```

**Actually** — in conventional commits, lowercase is the standard convention. But this project requires **capitalizing** the first letter of the subject for consistency with our style guide. So:

```
feat(api): add course enrollment endpoint    ← our standard
feat(api): Add course enrollment endpoint    ← also acceptable
```

*Both are acceptable in this project as long as the message is clear and follows all other rules.*

### ❌ Trailing Period

```
feat(api): Add course enrollment endpoint.
```

**Why it's bad**: The period adds noise without value. Subjects should not end with punctuation.

### ❌ Past Tense

```
feat(api): Added course enrollment endpoint
fix(web): Fixed login redirect loop
```

**Why it's bad**: Use imperative mood. "Add", "Fix", not "Added", "Fixed".

### ❌ Vague Message

```
fix(api): Fix stuff
chore: Updates
docs: Readme
```

**Why it's bad**: No context. Impossible to understand what changed without reading the diff.

### ❌ Very Long Subject

```
feat(api): Add course enrollment endpoint with validation for enrollment limits, prerequisites checks, and duplicate prevention
```

**Why it's bad**: Subject is 106 characters (exceeds 72 limit). Put details in the body.

```
feat(api): add course enrollment endpoint

Add course enrollment endpoint with validation for
enrollment limits, prerequisites checks, and
duplicate prevention.
```

### ❌ No Body for Complex Change

```
refactor(api): extract payment validation logic
```

**Why it's bad**: A refactor of this magnitude needs explanation. Why was it extracted? What was the previous structure? What should reviewers look for?

### ❌ Body Describes How, Not Why

```
fix(web): correct login redirect loop

I added an if statement in the auth guard that checks
if the current route is the login page. If it is, the
guard skips the redirect. This uses the useRouter hook
from next/navigation.
```

**Why it's bad**: The diff shows the code changes. The body should explain *why* the change was made, not describe the code.

```
fix(web): correct login redirect loop

The auth guard was redirecting unauthenticated users
to the login page, but the login page was also protected
by the guard, creating an infinite redirect loop.

Added the login page to the public routes configuration
to allow unauthenticated access.
```

### ❌ Multiple Changes in One Commit

```
feat(api): update course system

- Added enrollment
- Fixed pagination
- Updated deps
- Refactored validation
```

**Why it's bad**: Four unrelated changes in one commit. Hard to review, hard to revert. Each change should be its own commit.

### ❌ No Blank Line Before Footer

```
fix(api): correct pagination offset
Closes #126
```

**Why it's bad**: Missing blank line between subject and footer makes them look like one continuous text.

### ❌ Wrong Type for Change

```
feat(api): fix pagination offset
```

**Why it's bad**: If it's a bug fix, use `fix`. Using `feat` for a bug fix is misleading.

```
fix(api): correct pagination offset
```

### ❌ Emoji in Subject

```
feat(api): ✨ add course enrollment endpoint
fix(web): 🐛 fix login redirect loop
```

**Why it's bad**: Emojis add visual noise and are not machine-parseable. Keep subjects plain text.

### ❌ Commit That Should Be Multiple Commits

```
git add .
git commit -m "feat(web): update course page"

# Changes included:
# - New enrollment button component
# - Fixed typo in header
# - Updated CSS variables
# - Renamed file from Course.tsx to CourseView.tsx
```

**Why it's bad**: These are multiple independent changes. Stage and commit them separately.

---

## 11. Type Reference

### Detailed Type Descriptions

#### feat (New Feature)

```bash
git commit -m "feat(api): add course enrollment endpoint"
git commit -m "feat(web): implement search filters"
git commit -m "feat(api): add file upload support"
```

✅ Use for: new endpoints, new components, new functionality
❌ Don't use for: bug fixes, refactoring, documentation

#### fix (Bug Fix)

```bash
git commit -m "fix(api): correct pagination offset"
git commit -m "fix(web): handle empty course list"
git commit -m "fix(db): resolve migration timeout"
```

✅ Use for: any bug fix, error correction, behavioral fix
❌ Don't use for: new features, refactoring

#### chore (Maintenance)

```bash
git commit -m "chore(deps): update nestjs to v10"
git commit -m "chore(docker): optimize layers"
git commit -m "chore(config): update eslint rules"
```

✅ Use for: dependencies, build config, linting rules, Docker
❌ Don't use for: code changes, features, fixes

#### docs (Documentation)

```bash
git commit -m "docs(api): update swagger docs"
git commit -m "docs(readme): add quick start"
git commit -m "docs(web): update storybook stories"
```

✅ Use for: any documentation-only change
❌ Don't use for: code changes that include doc updates (use the appropriate type)

#### style (Formatting)

```bash
git commit -m "style(web): format with prettier"
git commit -m "style(api): fix import ordering"
```

✅ Use for: formatting, whitespace, semicolons
❌ Don't use for: actual logic changes

#### refactor (Code Restructuring)

```bash
git commit -m "refactor(api): extract payment validation"
git commit -m "refactor(web): migrate to hooks"
git commit -m "refactor(api): move user logic to service"
```

✅ Use for: restructuring, extraction, migration without behavior change
❌ Don't use for: adding features or fixing bugs

#### perf (Performance)

```bash
git commit -m "perf(api): add Redis caching"
git commit -m "perf(web): memoize computation"
git commit -m "perf(api): optimize query with index"
```

✅ Use for: performance improvements
❌ Don't use for: general code changes

#### test (Testing)

```bash
git commit -m "test(api): add enrollment tests"
git commit -m "test(web): fix flaky test"
git commit -m "test(e2e): add payment flow test"
```

✅ Use for: adding tests, fixing tests, test config
❌ Don't use for: production code changes

#### ci (Continuous Integration)

```bash
git commit -m "ci(actions): add deploy workflow"
git commit -m "ci(config): update node version"
```

✅ Use for: GitHub Actions, CI config, deployment scripts
❌ Don't use for: application code changes

#### build (Build System)

```bash
git commit -m "build(web): migrate to vite"
git commit -m "build(config): update tsconfig"
```

✅ Use for: build tooling, bundler config, external deps
❌ Don't use for: application code changes

#### revert (Reverts)

```bash
git commit -m "revert(api): restore oauth endpoint"
```

✅ Use for: reverting previous commits
Must include: reference to reverted commit in body

---

## 12. Scope Reference

### Detailed Scope Descriptions

#### api

- **Directory**: `apps/api/`
- **When to use**: Changes to NestJS backend
- **Includes**: Controllers, services, modules, guards, interceptors, filters, DTOs
- **Example**: `feat(api): add course enrollment endpoint`

#### web

- **Directory**: `apps/web/`
- **When to use**: Changes to React frontend
- **Includes**: Pages, components, hooks, styles, state management, routing
- **Example**: `fix(web): correct login redirect loop`

#### ui

- **Directory**: `packages/ui/`
- **When to use**: Changes to shared UI component library
- **Includes**: Reusable components, design system, theme
- **Example**: `feat(ui): add Button component variants`

#### types

- **Directory**: `packages/types/`
- **When to use**: Changes to shared TypeScript type definitions
- **Includes**: Interfaces, types, enums, type utilities
- **Example**: `feat(types): add EnrollmentStatus enum`

#### config

- **Directory**: Root config files
- **When to use**: Changes to project configuration files
- **Includes**: `.eslintrc.js`, `.prettierrc`, `tsconfig.json`, `next.config.js`, `nest-cli.json`
- **Example**: `chore(config): update eslint rules`

#### prisma

- **Directory**: `prisma/`
- **When to use**: Changes to Prisma schema, migrations, or seed
- **Includes**: `schema.prisma`, migration files, seed scripts
- **Example**: `feat(prisma): add enrollment table`

#### docker

- **Directory**: Infrastructure Docker files
- **When to use**: Changes to Docker configuration
- **Includes**: Dockerfiles, docker-compose files, .dockerignore
- **Example**: `chore(docker): optimize image layers`

#### root

- **Directory**: Repository root
- **When to use**: Changes to root-level workspace configuration
- **Includes**: `package.json` (root), `pnpm-workspace.yaml`, `nx.json`, `.gitignore`
- **Example**: `chore(root): add workspace script for linting`

#### deps

- **Directory**: Any `package.json`
- **When to use**: Dependency updates only (no code changes)
- **Includes**: Adding, removing, updating packages
- **Example**: `chore(deps): update nestjs to v10`

#### e2e

- **Directory**: `packages/e2e/`
- **When to use**: End-to-end test changes
- **Includes**: E2E test files, test configuration
- **Example**: `test(e2e): add payment flow test`

#### infra

- **Directory**: Infrastructure configuration
- **When to use**: Deployment, cloud, CI/CD changes
- **Includes**: AWS config, deployment scripts, CI pipeline
- **Example**: `ci(infra): update deployment target`

---

## 13. Common Scenarios

### Scenario 1: Starting a New Feature

```bash
# First commit
git commit -m "feat(api): add course enrollment endpoint"

# Second commit (add tests)
git commit -m "test(api): add enrollment endpoint tests"

# Third commit (document)
git commit -m "docs(api): add enrollment endpoint swagger docs"
```

### Scenario 2: Fixing a Bug Found in PR Review

```bash
# Fix the bug
git commit -m "fix(web): prevent double form submission"

# Address review feedback
git commit -m "refactor(web): extract form validation hook"
```

### Scenario 3: Refactoring with Tests

```bash
# Refactor
git commit -m "refactor(api): extract payment validation service"

# Update tests
git commit -m "test(api): add payment validation service tests"

# Clean up old code
git commit -m "chore(api): remove deprecated payment validation"
```

### Scenario 4: Dependency Update

```bash
git commit -m "chore(deps): update nestjs to v10"
```

### Scenario 5: Reverting a Commit

```bash
git commit -m "revert(api): restore oauth endpoint

This reverts commit abc123def456."
```

### Scenario 6: Breaking Change

```bash
git commit -m "feat(api)!: change payment response format

BREAKING CHANGE: Payment endpoint now returns Result type
instead of plain payment object. Clients must update
response handling."
```

### Scenario 7: Multiple Scope Change

When one commit affects multiple scopes, choose the primary scope:

```bash
# If both api and web changes, pick the more significant one
# Or split into separate commits

git commit -m "feat(api): add course enrollment endpoint"
git commit -m "feat(web): add enrollment UI components"
```

### Scenario 8: Urgent Hotfix

```bash
git commit -m "fix(api): prevent duplicate payment processing

Hotfix for production issue #456. Added idempotency
key check before processing payments."
```

---

## 14. Commit Sign-off

### Sign-off Convention

All commits should include a `Signed-off-by` line to certify that you have the right to contribute the code under the project license.

```
feat(api): add course enrollment endpoint

Closes #123

Signed-off-by: Your Name <your.email@example.com>
```

### Automatic Sign-off

```bash
git commit -s -m "feat(api): add course enrollment endpoint"
```

The `-s` flag automatically adds the `Signed-off-by` line using your Git config name and email.

### Developer Certificate of Origin (DCO)

By signing off, you certify that:

1. The contribution was created in whole or in part by you and you have the right to submit it under the applicable license; or
2. The contribution is based upon previous work that, to the best of your knowledge, is covered under an appropriate license and you have the right under that license to submit that work; or
3. The contribution was provided directly to you by someone else who certified (1) or (2) and you have not modified it.

---

## 15. Automation & CI

### Husky Pre-commit Hook

Install Husky to enforce commit message validation:

```bash
npx husky add .husky/commit-msg 'npx --no-install commitlint --edit $1'
```

### commitlint Configuration

Root `commitlint.config.js`:

```javascript
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', [
      'feat', 'fix', 'chore', 'docs', 'style',
      'refactor', 'perf', 'test', 'ci', 'build', 'revert'
    ]],
    'scope-enum': [2, 'always', [
      'api', 'web', 'ui', 'types', 'config',
      'prisma', 'docker', 'root', 'deps', 'docs', 'e2e', 'infra'
    ]],
    'subject-case': [2, 'always', 'sentence-case'],
    'subject-full-stop': [2, 'never', '.'],
    'header-max-length': [2, 'always', 72],
    'body-max-line-length': [2, 'always', 72],
    'footer-max-line-length': [2, 'always', 72],
  },
};
```

### Semantic Versioning Integration

Commit types map to semantic version bumps:

```
feat        → MINOR version bump (new feature)
fix         → PATCH version bump (bug fix)
BREAKING   → MAJOR version bump (breaking change)
Other types → no version bump
```

### Changelog Generation

Using `standard-version` or `semantic-release`:

```bash
npx standard-version
```

This reads conventional commits and auto-generates:

```markdown
# Changelog

## [2.1.0] - 2026-07-30

### Features
- Add course enrollment endpoint (api)
- Add search with filters (web)

### Bug Fixes
- Correct pagination offset (api)
- Fix login redirect loop (web)
```

### CI Validation

In CI pipeline (e.g., GitHub Actions):

```yaml
- name: Validate commit messages
  run: |
    npx commitlint --from ${{ github.event.pull_request.base.sha }}
    --to ${{ github.event.pull_request.head.sha }}
```

This validates all commits in a PR follow the conventional commits format.

---

## References

- [Conventional Commits v1.0.0](https://www.conventionalcommits.org/)
- [Angular Commit Message Guidelines](https://github.com/angular/angular/blob/main/CONTRIBUTING.md#commit)
- [commitlint](https://commitlint.js.org/)
- [semantic-release](https://semantic-release.gitbook.io/)

---

## Appendices

### Appendix A: Quick Reference Card

```
┌──────────────┬────────────────────────────────────────┐
│ Format       │ type(scope): Subject                    │
├──────────────┼────────────────────────────────────────┤
│ Subject      │ ≤72 chars, capitalize, no period        │
├──────────────┼────────────────────────────────────────┤
│ Body         │ Optional, but explain WHY not HOW       │
├──────────────┼────────────────────────────────────────┤
│ Footer       │ Closes #123, BREAKING CHANGE, etc.      │
├──────────────┼────────────────────────────────────────┤
│ Types        │ feat, fix, chore, docs, style,          │
│              │ refactor, perf, test, ci, build, revert │
├──────────────┼────────────────────────────────────────┤
│ Scopes       │ api, web, ui, types, config, prisma,    │
│              │ docker, root, deps, docs, e2e, infra    │
└──────────────┴────────────────────────────────────────┘
```

### Appendix B: Template for Commit Messages

```
# <type>(<scope>): <Subject max 72 chars>
# |<---- 72 chars max ---->|

# <Body: explain WHY, not HOW. Wrap at 72 chars.>

# <Footer: Closes #issue, BREAKING CHANGE, etc.>

# --- COMMIT END ---
# Types: feat | fix | chore | docs | style | refactor
#        | perf | test | ci | build | revert
# Scopes: api | web | ui | types | config | prisma
#         | docker | root | deps | docs | e2e | infra
# ---
```
