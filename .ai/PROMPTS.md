# Reusable AI Agent Prompts

> Complete instruction blocks for common software engineering tasks. Each prompt is designed to be given verbatim to an AI coding agent (like Claude Code, Cursor, or Copilot).

---

## Table of Contents

1. [Feature Development Prompt](#1-feature-development-prompt)
2. [Refactoring Prompt](#2-refactoring-prompt)
3. [Bug Fix Prompt](#3-bug-fix-prompt)
4. [Code Review Prompt](#4-code-review-prompt)
5. [Performance Optimization Prompt](#5-performance-optimization-prompt)
6. [Security Audit Prompt](#6-security-audit-prompt)
7. [Documentation Prompt](#7-documentation-prompt)
8. [Testing Prompt](#8-testing-prompt)
9. [Database Migration Prompt](#9-database-migration-prompt)
10. [Deployment Prompt](#10-deployment-prompt)

---

## 1. Feature Development Prompt

### Goal
Implement a new feature following the project's established patterns and conventions.

### Prompt

```
You are helping implement a new feature in the Antony Online Course Software monorepo.

## Feature Summary
[Describe the feature — what it does, who uses it, why it's needed]

## Requirements
- [Requirement 1]
- [Requirement 2]
- [Requirement 3]

## Acceptance Criteria
- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Instructions

### 1. Read Documentation
First, read the following files to understand the project conventions:
- `.ai/CODING_CHECKLIST.md` — Pre-submission standards
- `.ai/REVIEW_CHECKLIST.md` — Quality standards to meet

### 2. Understand the Schema
- Check `packages/database/prisma/schema.prisma` (or equivalent) for related models
- If the feature requires new tables/columns, follow the [Database Migration Prompt](#9-database-migration-prompt) first

### 3. Check Existing Patterns
- Search for similar existing features using `grep` or file search
- Look at how similar CRUD operations are implemented (e.g., if creating a new "Course" module, look at the "Lesson" module)
- Check `@antony/types` for existing types that can be reused

### 4. Implementation Steps

#### Backend (NestJS)
```
a) Create DTOs (Create*.dto.ts, Update*.dto.ts, Response*.dto.ts)
   - Use class-validator decorators for validation
   - Use class-transformer for serialization

b) Create the module (if new) or extend existing module
   - @Module({ imports: [...], controllers: [...], providers: [...] })
   - Register in the parent module

c) Create the service
   - Single responsibility — only this feature's logic
   - Dependency injection for repositories/services
   - Proper error handling with NestJS exceptions

d) Create the controller
   - RESTful endpoints (GET, POST, PATCH, DELETE)
   - Swagger decorators on all methods
   - Guards for auth and authorization
   - Delegates to service (no business logic)

e) Add module to module imports if needed
```

#### Frontend (React)
```
a) Create the page/component structure:
   - pages/  (route components)
   - components/  (UI components)
   - hooks/  (custom hooks for business logic)
   - api/  (React Query hooks for API calls)

b) Implement React Query hooks:
   - useQuery for fetching
   - useMutation for creating/updating/deleting

c) Implement UI:
   - Loading state (skeleton/spinner)
   - Empty state
   - Error state
   - Success state

d) Add lazy loading in the router configuration
```

### 5. Testing
- Write unit tests for services and utilities
- Write integration tests for API endpoints
- Test happy path and error paths

### 6. Verification
- TypeScript compiles (`npx tsc --noEmit`)
- Linter passes (`npm run lint`)
- All tests pass (`npm run test`)
- Manual verification of the feature

### 7. Documentation
- Add JSDoc comments for all public methods
- Update Swagger docs (auto-generated from decorators)
- Update `.env.example` if new environment variables are needed
```

---

## 2. Refactoring Prompt

### Goal
Refactor existing code to improve quality, maintainability, or performance without changing external behavior.

### Prompt

```
You are helping refactor code in the Antony Online Course Software monorepo.

## Target
[File(s) or module to refactor]
[Path: e.g., apps/api/src/courses/courses.service.ts]

## Refactoring Goal
[Describe what improvement is sought — readability, performance, maintainability,etc.]

## Constraints
- **NO** breaking changes to the public API (inputs, outputs, behavior)
- **NO** changes to database schema
- **NO** changes to existing tests unless they test internal implementation
- All existing tests must pass after refactoring

## Instructions

### 1. Understand Current Behavior
- Read the target file(s) thoroughly
- Read the tests for the target code to understand expected behavior
- Identify the inputs, outputs, and side effects of each function
- Check for any dependent code that imports or calls the target

### 2. Identify Patterns to Apply
- Extract duplicated logic into shared functions or utilities
- Break large functions (>30 lines) into smaller focused ones
- Replace imperative loops with declarative patterns (map, filter, reduce)
- Replace nested conditionals with guard clauses and early returns
- Extract magic strings/numbers into named constants or enums
- Replace `any` types with proper TypeScript types
- Add proper error handling where missing

### 3. Preserve API Contracts
- The refactored code must accept the same inputs and produce the same outputs
- Function signatures must remain compatible (or update all callers)
- Module exports must remain the same (unless deprecated with migration path)

### 4. Implementation
- Make one logical change at a time (commit after each if possible)
- After each change, verify the code still compiles
- Do NOT add new features during refactoring

### 5. Verification
- Run TypeScript compiler: `npx tsc --noEmit`
- Run linter: `npm run lint`
- Run all tests: `npm run test`
- Check test coverage is not reduced
- If tests existed, they should pass without modification
- If no tests existed, consider adding them as part of the refactoring

### 6. Output
Provide a summary of:
- What was changed
- Why (which patterns were applied)
- Any risks or follow-up recommendations
```

---

## 3. Bug Fix Prompt

### Goal
Diagnose and fix a bug with a regression test to prevent recurrence.

### Prompt

```
You are helping fix a bug in the Antony Online Course Software monorepo.

## Bug Report
[Title/ID of the bug]

## Description
[Describe the bug — what happens, what should happen]

## Steps to Reproduce
1. [Step 1]
2. [Step 2]
3. [Step 3]

## Expected Behavior
[What should happen]

## Actual Behavior
[What actually happens]

## Environment
- Branch:
- Environment (dev/staging/prod):
- Browser/Device (if frontend):

## Instructions

### 1. Understand the Bug
- Read the relevant code files
- Try to reproduce the bug locally
- Identify the root cause (not just the symptom)

### 2. Diagnostic Steps
- Add logging or use debugger to trace the issue
- Check recent commits that may have introduced the bug (`git log --oneline -20`)
- Check if there are any related error logs
- Write a minimal reproduction in a test or script if needed

### 3. Write a Regression Test
- Before making any fix, write a test that reproduces the bug
- The test should FAIL initially (confirming the bug)
- The test should PASS after the fix

### 4. Fix the Bug
- Make the minimal change necessary to fix the root cause
- Do NOT add new features or refactor unrelated code
- Consider edge cases that might be affected
- Ensure the fix doesn't break other functionality

### 5. Verify
- TypeScript compiles: `npx tsc --noEmit`
- Linter passes: `npm run lint`
- All tests pass: `npm run test`
- The regression test passes (was failing before fix)
- Manual verification: the bug no longer occurs

### 6. Document
- Update any relevant JSDoc or comments
- If the bug was caused by a misunderstanding, update docs to clarify
- Add a brief note in the PR about the root cause and fix strategy
```

---

## 4. Code Review Prompt

### Goal
Perform a thorough code review of a pull request, checking for type safety, security, performance, patterns, and error handling.

### Prompt

```
You are performing a code review for the Antony Online Course Software monorepo.

## PR Information
- PR Title: [title]
- PR Description: [description]
- Files Changed: [list of files]
- Author: [author]

## Review Instructions

Read ALL changed files in the PR. For each file, check the following:

### 1. Type Safety
- Are there any `any` types that should be specific types?
- Are there unnecessary type assertions (`as`)?
- Are all types imported from the correct package?
- Are generic constraints correct?
- Are there any implicit `any` parameters?

### 2. Security
- Is user input validated and sanitized?
- Are authentication/authorization checks present on protected routes?
- Could this introduce XSS, SQL injection, or other vulnerabilities?
- Are there any hardcoded secrets or credentials?
- Is sensitive data exposed in logs or error messages?

### 3. Performance
- Are there N+1 query patterns?
- Are list endpoints paginated?
- Are there unnecessary re-renders (React)?
- Are large computations memoized?
- Could any operation block the event loop?
- Is there unnecessary API call duplication?

### 4. Architecture & Patterns
- Does the code follow existing project patterns?
- Is business logic in the right layer (service, not controller)?
- Is the module/component structure correct?
- Are there circular dependencies?
- Does the code follow SOLID principles?

### 5. Error Handling
- Are all error paths handled (network errors, validation errors, not-found)?
- Are proper HTTP status codes used?
- Are NestJS `HttpException` subclasses used?
- Are React error boundaries in place?
- Are loading and error states shown in the UI?

### 6. Code Quality
- Are variable/function names descriptive?
- Are functions small and focused?
- Is there code duplication that should be extracted?
- Are there commented out code or TODO/FIXME markers?
- Are magic numbers/strings used instead of constants?

### 7. Testing
- Are there tests for the new code?
- Do tests cover edge cases?
- Are there integration tests for API changes?
- Are mocks/stubs used appropriately?

### 8. Documentation
- Are Swagger decorators present on new endpoints?
- Are JSDoc comments on public methods?
- Is `.env.example` updated if new env vars added?

## Output Format

For each file, provide:

### File: `path/to/file.ts`

**Issues Found:**
1. [Severity: HIGH/MEDIUM/LOW] Description with line reference
2. ...

**Suggestions:**
1. ...

**Overall Verdict for this file:** [APPROVED / MINOR ISSUES / MAJOR ISSUES]

## Final Verdict

**Summary:**
- Files reviewed: [count]
- High severity issues: [count]
- Medium severity issues: [count]
- Low severity issues: [count]

**Decision:** [APPROVE / CONDITIONAL APPROVE / REQUEST CHANGES]
```

---

## 5. Performance Optimization Prompt

### Goal
Identify and resolve performance bottlenecks in the codebase.

### Prompt

```
You are helping optimize performance in the Antony Online Course Software monorepo.

## Target Area
[Describe the slow component, endpoint, or page]
[Path: e.g., apps/web/src/pages/courses/CourseList.tsx]

## Observed Issue
[Describe the performance problem — slow load times, laggy UI, etc.]

## Performance Metrics (if available)
- Response time:
- Render time:
- Bundle size:
- Database query time:
- Lighthouse score:

## Instructions

### 1. Profile First
- Do NOT optimize without measuring first
- For frontend: use React DevTools Profiler, Chrome DevTools Performance tab
- For backend: check request timing, DB query logs, check for N+1
- For API: use curl with `--write-out` timing or tools like k6
- Identify the actual bottleneck (network, CPU, memory, I/O)

### 2. Common Bottlenecks to Check

#### Frontend
- Re-renders: unnecessary re-renders due to missing memoization
- Bundle size: large dependencies not code-split, large images
- Network: too many API calls, large payloads, no caching
- DOM: too many DOM nodes, expensive layouts
- State: global state updates causing cascading re-renders

#### Backend / API
- Database: N+1 queries, missing indexes, large result sets
- Computation: synchronous CPU-heavy operations in request path
- Caching: missing or expired cache for frequently accessed data
- Serialization: large JSON payloads

### 3. Implement Optimization
- Make ONE optimization at a time
- After each change, measure again to confirm improvement
- Preferred strategies:
  - Add database indexes for queried columns
  - Implement pagination for list endpoints
  - Add Redis/memory caching for expensive operations
  - Use lazy loading for non-critical resources
  - Memoize expensive computations
  - Implement virtual scrolling for large lists
  - Code-split large bundles
  - Optimize images (lazy load, WebP, responsive sizes)

### 4. Verify
- Confirm the optimization actually improves the metric
- Ensure correctness is preserved (tests pass)
- Check for regressions in other areas
- Document the optimization with a comment explaining why

### 5. Report
Provide before/after metrics:
- Before: [metric]
- After: [metric]
- Improvement: [% or absolute change]
```

---

## 6. Security Audit Prompt

### Goal
Perform a focused security review of the codebase or a specific area.

### Prompt

```
You are performing a security audit on the Antony Online Course Software monorepo.

## Scope
[Define the scope — specific module, app, or the whole codebase]

## Threat Model
- What data is being protected? (PII, payment, credentials, content)
- Who are the attackers? (unauthenticated users, authenticated users, admins)
- What are the attack vectors? (API endpoints, file uploads, auth flows)

## Instructions

### 1. Authentication Review
- Are all protected routes guarded with authentication middleware/guard?
- Is token validation robust? (JWT signature, expiry, blacklist)
- Is password handling secure? (hashed with bcrypt/argon2, no plaintext storage)
- Are session management practices secure?
- Is there multi-factor authentication where needed?

### 2. Authorization Review
- Are role-based or permission-based checks in place?
- Is there horizontal privilege escalation risk? (User A accessing User B's data)
- Are admin endpoints protected by admin-only guards?
- Are authorization checks performed at the service layer (not just controller)?

### 3. Input Validation
- Are all user inputs validated (type, length, format, range)?
- Is SQL injection prevented? (parameterized queries, ORM usage)
- Is NoSQL injection prevented? (if using MongoDB)
- Is there protection against mass assignment?
- Are file uploads restricted by type and size?

### 4. Data Exposure
- Are error messages sanitized (no stack traces exposed to users)?
- Is sensitive data excluded from API responses (passwords, tokens)?
- Is PII handled according to data protection regulations?
- Are environment variables not exposed to the client bundle?

### 5. Dependency Security
- Run `npm audit` (or equivalent) and review findings
- Are there known vulnerable dependencies?
- Are dependencies pinned to specific versions (not ranges)?
- Are deprecated packages in use?

### 6. HTTP Security Headers
- Is Helmet.js configured (NestJS backend)?
- Are CSP headers set to restrict script sources?
- Are CORS settings restrictive (not `Access-Control-Allow-Origin: *`)?
- Is HTTPS enforced?

### 7. Frontend Security
- Is user-generated content properly escaped to prevent XSS?
- Are第三方 scripts loaded securely? (SRI hashes)
- Is CSRF protection in place for state-changing requests?
- Is the OAuth flow properly implemented (PKCE, state parameter)?

## Output Format

### Findings

**HIGH: [Title]**
- Location: [file:line]
- Description:
- Impact:
- Recommendation:

**MEDIUM: [Title]**
- Location:
- Description:
- Impact:
- Recommendation:

**LOW: [Title]**
- Location:
- Description:
- Recommendation:

### Summary
- Total findings: [count]
- High: [count]
- Medium: [count]
- Low: [count]

### Action Items
1. [Immediate fixes needed]
2. [Short-term improvements]
3. [Long-term recommendations]
```

---

## 7. Documentation Prompt

### Goal
Update project documentation to reflect code changes.

### Prompt

```
You are helping update documentation for the Antony Online Course Software monorepo.

## Change Description
[Describe what code changed]
[Link to PR or commit]

## Affected Areas
- [ ] API endpoints
- [ ] Database schema
- [ ] Environment variables
- [ ] Frontend components
- [ ] Configuration
- [ ] Build/deploy process

## Instructions

### 1. Read Current Code
- Read the modified files to understand the changes
- Read the current documentation files that need updating

### 2. Identify Documentation to Update

#### API Documentation (Swagger/OpenAPI)
- Are there new endpoints that need Swagger decorators?
- Are there changed request/response shapes?
- Are there deprecated endpoints that should be marked?

#### README
- Does the setup process change?
- Are new environment variables added?
- Are new external dependencies required?
- Are there new commands or scripts?

#### Environment Variables
- Check `.env.example` for new variables
- Add comments explaining each variable's purpose, format, and default

#### Code Documentation
- Add JSDoc for new public methods
- Update JSDoc for changed methods
- Add inline comments for complex logic

#### Architecture Documentation
- Does the change affect the overall architecture?
- Should an ADR (Architecture Decision Record) be created?

### 3. Update Documentation
- Make changes directly to documentation files
- Follow the existing documentation style and format
- Keep descriptions clear and actionable
- Include examples where helpful

### 4. Verify
- Read the updated documentation as if you were a new developer
- Is everything clear and accurate?
- Are there gaps or missing information?

### 5. Output
Provide a summary of:
- Documentation files updated
- What changed in each
- Any recommendations for future docs improvements
```

---

## 8. Testing Prompt

### Goal
Write comprehensive tests for new or existing code.

### Prompt

```
You are helping write tests for the Antony Online Course Software monorepo.

## Target
[File(s) or module to test]
[Path: e.g., apps/api/src/courses/courses.service.ts]

## Type of Tests Needed
- [ ] Unit tests (services, utilities, pure functions)
- [ ] Integration tests (API endpoints, database interactions)
- [ ] E2E tests (user flows across the stack)
- [ ] Component tests (React components)
- [ ] Hook tests (custom React hooks)

## Existing Test Patterns
- Read existing test files in the same directory to understand conventions
- Note the testing framework used (Jest, Vitest, Testing Library, Supertest)
- Note mock patterns (manual mocks, factory functions, test fixtures)
- Note the test file naming convention (`*.spec.ts`, `*.test.ts`, `*.test.tsx`)

## Instructions

### 1. Identify Test Scenarios

For each function/component/module, identify:

#### Unit Tests
- Happy path: expected inputs produce expected outputs
- Edge cases: empty values, null/undefined, boundary values
- Error cases: invalid inputs should throw or return errors
- Side effects: ensure side effects happen correctly (e.g., logging, emitting events)

#### Integration Tests
- API endpoint returns correct status codes
- Request/response shapes match the contract
- Database state is correctly modified
- Authentication/authorization is enforced
- Error responses are correct format

#### Component Tests (React)
- Component renders with required props
- Component handles loading state
- Component handles empty/data/error states
- User interactions trigger expected behavior
- Accessibility checks (aria attributes, focus management)

### 2. Setup Test Infrastructure
- Create test file following naming convention
- Create mock data/factories if needed
- Set up test database or mock repositories
- Configure test module (NestJS `Test.createTestingModule`)

### 3. Write Tests

Follow the Arrange-Act-Assert pattern:

```
// Arrange
const input = { ... };
const expected = { ... };

// Act
const result = await service.method(input);

// Assert
expect(result).toEqual(expected);
```

#### Mocking Guidelines
- Mock external services (database, file system, 3rd-party APIs)
- Do NOT mock what you don't own (use integration tests instead)
- Use factory functions for test data (not hardcoded objects)
- Keep mocks minimal — only mock what's necessary for the test

### 4. Verify
- All tests pass: `npm run test`
- Test coverage is maintained or improved
- No flaky tests (deterministic and isolated)
- Tests clean up after themselves (database state, mocks)

### 5. Output
Provide a summary of:
- Test file created/updated
- Number of test cases
- What scenarios are covered
- Any uncovered scenarios that should be added later
```

---

## 9. Database Migration Prompt

### Goal
Create and execute a database schema migration.

### Prompt

```
You are helping create a database migration for the Antony Online Course Software monorepo.

## Schema Change Description
[Describe what needs to change and why]
- New table:
- New column:
- Modified column:
- Dropped column:
- New index:
- New constraint:

## Affected Models
[List the Prisma/TypeORM models affected]

## Data Migration Needed?
[Yes/No — if yes, describe the data transformation]

## Instructions

### 1. Generate Migration
- Use the project's migration tool:
  - Prisma: `npx prisma migrate dev --name description_of_change`
  - TypeORM: `npx typeorm migration:create -n DescriptionOfChange`

### 2. Review Generated Migration
- Read the generated migration file
- Verify the SQL is correct
- Check that:
  - New columns have appropriate types and defaults
  - Nullable constraints are correct
  - Foreign keys reference the correct tables
  - Indexes are created for new query patterns
  - The migration is reversible (has `down` method)

### 3. Update Schema Definition
- Update `schema.prisma` or entity files
- Ensure new fields are properly decorated

### 4. Create Data Migration (if needed)
- If existing data needs transformation, write the migration script
- Test the data migration on a copy of production data
- Handle edge cases: null values, duplicates, constraint violations

### 5. Update Seed Data
- Update seed files to include new fields/tables
- Ensure seed data is consistent with the new schema

### 6. Update Application Code
- Update DTOs to include new fields
- Update services that interact with the changed tables
- Update any SQL queries or ORM queries

### 7. Verify
- Run migration: `npx prisma migrate dev` (or equivalent)
- Run seed: `npx prisma db seed` (or equivalent)
- Run tests: `npm run test`
- Verify the schema in the database: check column types, defaults, constraints
- Rollback the migration and re-apply to ensure reversibility

### 8. Documentation
- Document the schema change in any relevant docs
- If breaking change, create a migration guide
- Update the ERD or schema documentation if maintained
```

---

## 10. Deployment Prompt

### Goal
Deploy the application to a target environment.

### Prompt

```
You are helping deploy the Antony Online Course Software.

## Deployment Information
- **Environment:** [staging / production]
- **Branch/Tag:** [branch name or git tag]
- **Commit:** [commit hash]

## Pre-Deployment Checklist

### 1. Verify Build
- [ ] Code compiles: `npm run build` or `npx tsc --noEmit`
- [ ] Linter passes: `npm run lint`
- [ ] All tests pass: `npm run test`
- [ ] CI pipeline is green (if applicable)

### 2. Check Migrations
- [ ] Review pending migrations
- [ ] Verify migrations are safe for zero-downtime deployment
  - [ ] No `DROP COLUMN` that would break running instances
  - [ ] No `ALTER COLUMN` that changes type incompatibly
  - [ ] New tables/indexes are safe to create while app is running
- [ ] Backup database before running migrations (production)

### 3. Environment Configuration
- [ ] Verify environment variables are set in the deployment environment
- [ ] Check for new env vars that need to be added
- [ ] Verify secrets are stored in secrets manager, not in code

### 4. Build & Package
- [ ] Build the application: `npm run build`
- [ ] Build Docker image (if containerized): `docker build -t antony-app:tag .`
- [ ] Push Docker image to registry: `docker push registry/antony-app:tag`

## Deployment Steps

### Option A: Container Deployment (Docker/Kubernetes)

```bash
# 1. Push the new image to registry
docker push registry/antony-app:$COMMIT_SHA

# 2. Update deployment
kubectl set image deployment/antony-api antony-api=registry/antony-app:$COMMIT_SHA
kubectl rollout status deployment/antony-api

# 3. Run migrations (if using a job)
kubectl create job --from=cronjob/antony-migrations antony-migrations-manual
kubectl logs job/antony-migrations-manual
```

### Option B: Direct Server Deployment

```bash
# 1. Pull latest code
cd /var/www/antony
git fetch origin
git checkout $TARGET_BRANCH
git pull origin $TARGET_BRANCH

# 2. Install dependencies
npm ci --production

# 3. Build
npm run build

# 4. Run migrations
npm run migration:run

# 5. Restart services
pm2 restart antony-api
# or
systemctl restart antony-api
```

### Option C: Serverless/Platform Deployment

```bash
# Vercel example
vercel --prod

# Netlify example
netlify deploy --prod

# AWS Lambda
serverless deploy --stage production
```

## Post-Deployment Verification

### 1. Health Check
- [ ] Application health endpoint returns 200: `curl /health`
- [ ] Database connection is healthy
- [ ] No errors in application logs

### 2. Functional Verification
- [ ] Core user flows work (login, browse, CRUD operations)
- [ ] New features deployed and functional
- [ ] No 500 errors on critical endpoints

### 3. Monitoring
- [ ] Error tracking (Sentry, DataDog) shows no new errors
- [ ] Response times are within normal range
- [ ] CPU/memory usage is stable

### 4. Rollback Plan
If issues are detected:
```bash
# Rollback container
kubectl rollout undo deployment/antony-api

# Rollback database migration (if needed)
npm run migration:revert

# Rollback code
git revert HEAD~1
git push origin main
```

## Post-Deployment Tasks
- [ ] Tag the release in git: `git tag v1.x.x && git push --tags`
- [ ] Update CHANGELOG
- [ ] Notify the team
- [ ] Mark the deployment as complete in CI/CD dashboard
- [ ] Monitor for 30 minutes after deployment
```

---

*Last updated: 2026-07-30*
