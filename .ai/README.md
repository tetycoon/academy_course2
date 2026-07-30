# .ai/ Directory — AI Agent Documentation System

## Purpose

The `.ai/` directory is the canonical knowledge base for AI coding agents working on this project. It contains structured documentation that governs how AI agents should interpret, navigate, modify, and extend the codebase. These files are not optional reading — they define the rules of engagement.

Every AI agent **must** read the relevant `.ai/*.md` files before writing or modifying any code. Doing so ensures consistency, security, architectural integrity, and alignment with the project's conventions.

This directory serves multiple purposes:

- **Onboarding**: New AI agents (and human developers) can quickly understand the project's architecture, conventions, and workflow
- **Standardization**: Enforces consistent patterns across all code contributions, reducing review friction
- **Quality assurance**: Provides checklists and rules that prevent common mistakes, security vulnerabilities, and architectural violations
- **Knowledge retention**: Captures architectural decisions and rationale that would otherwise be lost in discussions
- **Automation**: Enables AI agents to self-correct and verify their own output before submission

## How AI Agents Should Use These Documents

The documentation system is designed to be consumed in a specific order. Each file builds on the previous one.

### Step-by-Step Reading Protocol

| Step | Action | Duration | Outcome |
|------|--------|----------|---------|
| 1 | Read this file (`.ai/README.md`) | 2 min | Understand the documentation system layout |
| 2 | Read `.ai/AGENTS.md` | 5 min | Know responsibilities, limitations, and philosophy |
| 3 | Read `.ai/AI_RULES.md` | 8 min | Learn operational rules for thinking and coding |
| 4 | Read `.ai/AI_WORKFLOW.md` | 10 min | Internalize the step-by-step process |
| 5 | Consult `.ai/AI_CHECKLIST.md` | 5 min | Verify completeness before submitting |
| 6 | Read domain-specific docs | Varies | Get detailed conventions for specific technologies |

### When to Re-Read

- At the start of every new task, re-read the checklist for your domain
- When switching between frontend and backend work, re-read the relevant framework checklist
- When a PR is rejected for pattern violations, re-read the applicable rules
- When the project adds new technology (e.g., a new database, new frontend framework), the corresponding `.ai/*.md` file should be read before first use

## Document Index

### Core Documents (Every Agent Must Read)

| File | Line Count | Purpose | Priority |
|------|------------|---------|----------|
| `.ai/README.md` | ~96 | Entry point, navigation, quick reference | Required |
| `.ai/AGENTS.md` | ~223 | Master instructions: responsibilities, limitations, philosophy, code reviews | Required |
| `.ai/AI_RULES.md` | ~245 | Thinking process, analysis, code generation, refactoring rules | Required |
| `.ai/AI_WORKFLOW.md` | ~548 | Detailed 6-phase workflow from discovery to completion | Required |
| `.ai/AI_CHECKLIST.md` | ~233 | Pre-delivery checklists across all dimensions | Required |

### Existing Domain-Specific Documents

| File | Line Count | Purpose | When to Read |
|------|------------|---------|--------------|
| `.ai/API_RULES.md` | ~971 | REST API conventions, endpoint design, versioning | When creating or modifying API endpoints |
| `.ai/ARCHITECTURE.md` | ~73 | High-level system architecture overview | At project onboarding or when designing cross-module changes |
| `.ai/CODING_CHECKLIST.md` | ~170 | General coding best practices | Before any code submission |
| `.ai/GIT_RULES.md` | ~616 | Git workflow, branching, commit conventions | Before making any commits |
| `.ai/MONOREPO_RULES.md` | ~49 | Monorepo structure rules and workspace conventions | When adding new packages or modifying workspace config |
| `.ai/PROJECT_STRUCTURE.md` | ~79 | Folder structure, file naming, module organization | At project onboarding |
| `.ai/REACT_RULES.md` | ~1131 | React-specific conventions, hooks, state management | When creating or modifying React components |
| `.ai/REVIEW_CHECKLIST.md` | ~190 | Code review guidelines for human reviewers | When reviewing PRs |
| `.ai/SOLID_DRY.md` | ~860 | SOLID principles, DRY guidelines, design patterns | When designing new classes or refactoring |

### How to Determine Which Domain Documents to Read

Use this decision matrix:

| Task Description | Documents to Read |
|-----------------|-------------------|
| Creating a new REST endpoint | `AI_RULES.md`, `AI_WORKFLOW.md`, `API_RULES.md`, `AI_CHECKLIST.md` |
| Creating a new React component | `AGENTS.md`, `REACT_RULES.md`, `AI_CHECKLIST.md` |
| Refactoring a service | `SOLID_DRY.md`, `ARCHITECTURE.md`, `AI_RULES.md:refactoring-rules` |
| Fixing a bug | `AI_WORKFLOW.md`, `CODING_CHECKLIST.md` |
| Adding a database migration | `AI_RULES.md:prisma-rules`, `AI_CHECKLIST.md:prisma-checklist` |
| Setting up CI/CD | `GIT_RULES.md`, `MONOREPO_RULES.md` |
| Creating a new module | `PROJECT_STRUCTURE.md`, `ARCHITECTURE.md`, `API_RULES.md` |
| Reviewing a PR | `REVIEW_CHECKLIST.md`, `AI_CHECKLIST.md` |
| Any task (minimum set) | `AGENTS.md`, `AI_RULES.md`, `AI_WORKFLOW.md`, `AI_CHECKLIST.md` |

## Navigation

This documentation system is hierarchical and should be navigated in the following order:

### Physical Layout

```
.ai/
├── README.md              ← START HERE — Entry point and index
├── AGENTS.md              ← Master instructions for AI agents
├── AI_RULES.md            ← Operational rules for code generation
├── AI_WORKFLOW.md         ← Step-by-step workflow (6 phases)
├── AI_CHECKLIST.md        ← Pre-delivery verification checklists
├── API_RULES.md           ← REST API design conventions
├── ARCHITECTURE.md        ← System architecture overview
├── CODING_CHECKLIST.md    ← General coding best practices
├── GIT_RULES.md           ← Git workflow and conventions
├── MONOREPO_RULES.md      ← Monorepo structure rules
├── PROJECT_STRUCTURE.md   ← Folder and module organization
├── REACT_RULES.md         ← React-specific conventions
├── REVIEW_CHECKLIST.md    ← Code review guidelines
└── SOLID_DRY.md           ← SOLID and DRY principles
```

### Recommended Reading Order for New Agents

1. **`.ai/README.md`** — Get oriented with the documentation system (this file)
2. **`.ai/AGENTS.md`** — Understand your role, boundaries, and what's expected of you
3. **`.ai/AI_RULES.md`** — Learn how to think, analyze, generate code, and refactor
4. **`.ai/PROJECT_STRUCTURE.md`** — Understand where things live in the codebase
5. **`.ai/ARCHITECTURE.md`** — Understand the high-level system design
6. **`.ai/AI_WORKFLOW.md`** — Follow the detailed process for every task
7. **`.ai/GIT_RULES.md`** — Understand branching and commit conventions
8. **`.ai/AI_CHECKLIST.md`** — Use this at the end of every task for verification
9. **`.ai/REACT_RULES.md`** — Before touching any frontend code
10. **`.ai/API_RULES.md`** — Before creating or modifying any API endpoint
11. **`.ai/SOLID_DRY.md`** — Before designing any new classes or services

### How to Cite These Documents

When referencing a rule or guideline in code reviews, PR descriptions, or agent-to-agent communication, use the following citation format:

```
[FILENAME.md:section-title] — brief description
```

#### Citation Examples

| Context | Citation |
|---------|----------|
| PR description | "Followed `[AI_RULES.md:code-generation-rules]` for DTO validation." |
| Code review comment | "This business logic should be in the service, not the controller. See `[AI_RULES.md:no-business-logic-in-controllers]`." |
| Self-review note | "Added pagination to list endpoint per `[AI_CHECKLIST.md:prisma-checklist]`." |
| Architecture decision | "Created a new module instead of bloating the existing one. See `[SOLID_DRY.md:single-responsibility]`." |

### Cross-Reference Links Between Documents

The documentation system is heavily cross-referenced. Here are the key connections:

| From | To | Why |
|------|----|-----|
| `AGENTS.md:A] Workflow (summary)` | `AI_WORKFLOW.md` (all phases) | Summary links to detailed workflow |
| `AGENTS.md:\`ode Reviews\`` | `AI_CHECKLIST.md` (all checklists) | Self-review references verification checklists |
| `AI_RULES.md:Analysis Requirements` | `AI_CHECKLIST.md:Pre-Coding Checklist` | Analysis requirements map to pre-coding checklist |
| `AI_RULES.md:Refactoring Rules` | `SOLID_DRY.md` (all sections) | Refactoring must follow SOLID/DRY principles |
| `AI_WORKFLOW.md:Phase 4` | `REACT_RULES.md` or `API_RULES.md` | Implementation follows domain-specific rules |
| `AI_WORKFLOW.md:Phase 5` | `AI_CHECKLIST.md` (all applicable) | Verification phase uses checklists |
| `AI_CHECKLIST.md:NestJS Checklist` | `AI_RULES.md:Code Generation Rules` | Checklist items enforce code generation rules |

## Quick Reference Table

| Concern | Document | Key Section | Priority |
|---------|----------|-------------|----------|
| What am I allowed to do? | `AGENTS.md` | AI Responsibilities / AI Limitations | Critical |
| What's the project philosophy? | `AGENTS.md` | Project Philosophy | Important |
| What's the dev workflow? | `AGENTS.md` | Development Workflow | Important |
| How should I think? | `AI_RULES.md` | Thinking Process | Critical |
| What must I check before coding? | `AI_RULES.md` | Analysis Requirements | Critical |
| How do I generate code? | `AI_RULES.md` | Code Generation Rules | Critical |
| How do I refactor? | `AI_RULES.md` | Refactoring Rules | Important |
| When should I ask questions? | `AI_RULES.md` | When to Ask Questions | Important |
| What's the full workflow? | `AI_WORKFLOW.md` | All 6 Phases | Critical |
| What do I check before delivering? | `AI_CHECKLIST.md` | All Checklists | Critical |
| How do I write REST APIs? | `API_RULES.md` | All sections | When applicable |
| How do I write React code? | `REACT_RULES.md` | All sections | When applicable |
| How does the monorepo work? | `MONOREPO_RULES.md` | All sections | At onboarding |
| How do I structure folders? | `PROJECT_STRUCTURE.md` | All sections | At onboarding |
| What are the SOLID principles? | `SOLID_DRY.md` | All sections | When designing |
| What's the system architecture? | `ARCHITECTURE.md` | All sections | At onboarding |
| How do I use Git? | `GIT_RULES.md` | All sections | Before committing |
| What are the coding standards? | `CODING_CHECKLIST.md` | All sections | Before submitting |
| How do I review code? | `REVIEW_CHECKLIST.md` | All sections | When reviewing |

## File-by-File Detailed Descriptions

### `.ai/AGENTS.md` — Master Instruction File

**Purpose**: Defines the binding rules, responsibilities, limitations, workflow, philosophy, and code review expectations for all AI agents.

**Key Contents**:
- AI Responsibilities (7 categories): reading docs, following architecture, maintaining patterns, reusing code, security validation, verifying no breaking changes, generating clean code
- AI Limitations (8 categories): no placeholders, no pattern violations, no assumed libraries, no coding without context, no skipped error handling, no hardcoded values, no committed secrets, no schema changes without migrations
- AI Workflow summary (8 steps)
- Project Philosophy (6 pillars): Clean Architecture, SOLID, DRY, Security, Tests, Documentation
- Development Workflow: branching, conventional commits, PRs, code review, tests, lint
- Code Review Expectations (8 dimensions): type safety, error handling, security, performance, patterns, duplication, DI, module boundaries

### `.ai/AI_RULES.md` — Operational Rules

**Purpose**: Defines how AI agents must think, analyze, generate, refactor, and when to ask questions.

**Key Contents**:
- Thinking Process (5 rules): read first, understand monorepo, check existing implementations, follow patterns exactly, use existing packages
- Analysis Requirements (8 steps): read relevant docs, examine similar implementations, check dependencies, understand data model, review security, verify env vars, check error handling, review testing patterns
- Code Generation Rules (14 rules): TypeScript strict mode, no `any`, no class components, no logic in controllers, DTO validation, single responsibility services, folder structure, absolute imports, env var validation, Swagger decorators, error handling, Prisma transactions, auth guards, standard response format
- Refactoring Rules (5 rules): understand before changing, one at a time, verify tests, small PRs, document why
- When to Ask Questions (5 scenarios): ambiguous requirements, unclear patterns, security concerns, performance trade-offs, multi-module impact
- Rule Priority hierarchy

### `.ai/AI_WORKFLOW.md` — Detailed Workflow

**Purpose**: Defines the complete, ordered workflow covering six phases from Discovery to Documentation/Completion.

**Key Contents**:
- Phase 1: Discovery (5 steps) — Read README, AGENTS.md, PROJECT_STRUCTURE.md, domain rules, search existing implementations
- Phase 2: Analysis (6 steps) — Identify files, read them completely, identify patterns, check shared utilities, verify data flow, identify security boundaries
- Phase 3: Design (6 steps) — Determine affected modules, design using existing patterns, check if new DTOs/services/modules needed, plan database changes, design API endpoints, plan error handling
- Phase 4: Implementation (8 steps) — Type definitions, data access layer, services, controllers, DTOs, Swagger, wire up modules, write tests
- Phase 5: Verification (6 steps) — TypeScript check, linter, tests, API verification, security check, verify no breaking changes
- Phase 6: Documentation (4 steps) — Update docs, Swagger, summary, follow-up items
- Code examples for every implementation step

### `.ai/AI_CHECKLIST.md` — Verification Checklists

**Purpose**: Practical checklists that AI agents must run through before responding with any code.

**Key Contents**:
- Pre-Coding Checklist (11 items): documentation review and context gathering
- Architecture Checklist (12 items): monorepo structure, module boundaries, DI, no circular deps, layered architecture
- TypeScript Checklist (13 items): strict mode, no `any`, proper imports, no implicit any, generics, type assertions
- React Checklist (16 items): functional components, hooks, React Query, error boundaries, skeletons, lazy loading, accessibility, responsive design
- NestJS Checklist (30+ items): controllers, services, DTOs, guards, modules — each with specific checks
- Prisma Checklist (25+ items): schema design, query patterns, migrations
- Security Checklist (18 items): input validation, auth, authorization, secrets, env vars, SQL injection, XSS, rate limiting, CORS, Helmet
- Verification Checklist (16 items): compilation, lint, tests, edge cases, breaking changes, documentation, Swagger, PR description, commits
- Final Sanity Check (5 questions)
- Common Violations quick reference table
- Task-Type Quick Reference appendix

### `.ai/API_RULES.md` — API Design Conventions

**Purpose**: Defines REST API design conventions including endpoint structure, versioning, request/response formats, error handling, and pagination.

**Key Contents**:
- RESTful resource naming (plural nouns, kebab-case, nested routes)
- Standard CRUD endpoint patterns
- Request/response format specifications
- Error response format with status codes
- Pagination, filtering, sorting conventions
- API versioning strategy (URL or header-based)
- WebSocket event naming conventions
- Rate limiting and throttling rules

### `.ai/REACT_RULES.md` — React Conventions

**Purpose**: Defines React-specific conventions including component structure, hooks usage, state management, styling, and testing.

**Key Contents**:
- Component architecture (atomic design or feature-based)
- Hooks rules and custom hook patterns
- State management approach (React Query for server state, Zustand/Redux for client state)
- Form handling with react-hook-form
- Styling approach (CSS modules, Tailwind, or styled-components)
- Testing with React Testing Library
- Performance optimization guidelines
- Accessibility requirements
- Routing and lazy loading patterns

## Maintenance and Contribution

### Keeping Documentation Current

The `.ai/` directory is a living documentation set. It must evolve alongside the codebase. Every AI agent is responsible for keeping it accurate.

**When to Update**:

| Scenario | Action |
|----------|--------|
| Adding a new technology or framework | Create a new `.ai/*.md` file and update the index |
| Changing a convention or pattern | Update the relevant rule file and the checklist |
| Discovering a gap in the docs | Add the missing information to the appropriate file |
| Removing a deprecated pattern | Remove outdated rules and add migration notes |
| Fixing a bug caused by unclear docs | Clarify the ambiguous rule |

**Process for Updates**:
1. Make the change to the `.ai/*.md` file
2. Update this `README.md` if the file index or quick reference changes
3. Update cross-references in other `.ai/*.md` files
4. Include the doc change in the same PR as the code change that necessitated it

### Adding New Documents

If a new domain-specific rule file is needed (e.g., `.ai/GRAPHQL_RULES.md` or `.ai/DOCKER_RULES.md`), follow these steps:

1. Create the file following the established format (start with a `# Title`, then `## Purpose`, then sections)
2. Add the file to the Document Index in this file
3. Add relevant rows to the Quick Reference Table
4. Add cross-reference links from other `.ai/*.md` files where appropriate
5. Add a row to the "File-by-File Detailed Descriptions" section in this file

### File Format Standards

All `.ai/*.md` files must follow these conventions:

- **Heading hierarchy**: `# Title` → `## Section` → `### Subsection` → `#### Detail`
- **File name**: UPPERCASE with underscores (`AI_RULES.md`, not `ai-rules.md`)
- **Content**: Written in GitHub-Flavored Markdown
- **Line length**: Aim for 80-120 characters per line for readability
- **Tables**: Used for structured data (command reference, checklists, mappings)
- **Code blocks**: Used for examples with language-specific syntax highlighting
- **Bold**: Used for emphasis on critical rules
- **Italic**: Used sparingly for notes and clarifications
- **Blockquotes**: Used for important warnings and strict rules

### Quality Standards

Every `.ai/*.md` file should be:

- **Complete**: No placeholders, todos, or "to be written later"
- **Accurate**: Reflects the actual codebase state, not an idealized version
- **Specific**: Concrete rules with examples, not vague principles
- **Actionable**: An AI agent can read it and know exactly what to do
- **Concise**: Every sentence adds value; no fluff or filler
- **Consistent**: Uses the same terminology and style as other files
- **Cross-referenced**: Links to related documents and sections

## Versioning

The `.ai/` directory is version-controlled alongside the codebase. Changes to these files should be part of the PR that necessitates them.

### Changelog Convention

Significant changes to the `.ai/` directory should be documented at the bottom of the affected file:

```markdown
## Changelog

### 2026-07-30
- Added Prisma transaction rules to `AI_RULES.md`
- Updated React checklist with lazy loading requirements
- Fixed outdated reference to removed utility module
```

### Compatibility

When a rule changes, consider backward compatibility:
- If the rule becomes stricter, existing code may be grandfathered in but new code must follow the new rule
- If the rule becomes more lenient, existing strict adherence is still acceptable
- Breaking changes to rules should be announced in the PR description

## Troubleshooting

### Common Questions

**Q: What if a rule in one file contradicts a rule in another file?**
A: Follow the Rule Priority hierarchy in `AI_RULES.md:rule-priority`. Security rules always win. If the conflict is between same-priority rules, ask for clarification.

**Q: What if the codebase code doesn't follow the rules in `.ai/*.md`?**
A: The `.ai/*.md` files represent the target state. Existing code may have been written before a rule was established. New code must follow the rules. If you find significant inconsistency, flag it.

**Q: What if I can't find an existing implementation to use as a reference?**
A: Check all domains (not just the one you're working in). If truly no analog exists, design following the rules in `AI_RULES.md` and `SOLID_DRY.md`.

**Q: How detailed should my self-review be?**
A: Run through every applicable checklist item in `AI_CHECKLIST.md`. If an item doesn't apply, note "N/A" and explain why.

**Q: How do I handle a task that spans multiple domains?**
A: Read all applicable domain docs, follow all applicable checklists, and ensure your design respects all applicable conventions.

## Quick Start for Common Tasks

### Task: "Add a new API endpoint"

```
1. Read: AI_RULES.md, AI_WORKFLOW.md, API_RULES.md, AI_CHECKLIST.md
2. Search: Find existing endpoint in same module as reference
3. Design: Define the route, method, DTOs, response format
4. Implement: Service method → Controller endpoint → DTOs → Module wiring → Tests
5. Verify: tsc --noEmit, lint, test, AI_CHECKLIST.md
```

### Task: "Create a new React page"

```
1. Read: AGENTS.md, REACT_RULES.md, AI_CHECKLIST.md
2. Search: Find existing page components as reference
3. Design: Component tree, data requirements, routing
4. Implement: Component → Hooks → Styles → Route registration → Tests
5. Verify: tsc --noEmit, lint, test, AI_CHECKLIST.md
```

### Task: "Refactor an existing service"

```
1. Read: AI_RULES.md (refactoring-rules), SOLID_DRY.md, AI_CHECKLIST.md
2. Search: Understand current implementation fully
3. Design: Identify extracted responsibilities, new interfaces
4. Implement: One refactoring at a time, verify tests after each
5. Verify: tsc --noEmit, lint, test, AI_CHECKLIST.md
```

### Task: "Fix a bug"

```
1. Read: AI_WORKFLOW.md, CODING_CHECKLIST.md
2. Search: Understand the failing code path
3. Design: Determine root cause, plan minimal fix
4. Implement: Fix → Add regression test
5. Verify: tsc --noEmit, lint, test, AI_CHECKLIST.md
```

### Task: "Add a database migration"

```
1. Read: AI_RULES.md (prisma rules), AI_WORKFLOW.md, AI_CHECKLIST.md (prisma checklist)
2. Search: Read existing schema and migration files
3. Design: Plan model changes, backfill strategy, rollback plan
4. Implement: Update schema → Generate migration → Test migration → Seed data
5. Verify: migration applies/resets cleanly, query performance, no data loss
```

### Task: "Set up authentication for a new module"

```
1. Read: AGENTS.md, AI_RULES.md (auth rules), SECURITY_RULES.md
2. Search: Find existing auth guards and decorators in the codebase
3. Design: Determine auth strategy (JWT, OAuth, API key), role structure
4. Implement: Guards → Decorators → Module registration → Endpoint protection
5. Verify: Auth bypass attempts blocked, role checks enforced, token refresh works
```

### Task: "Add caching to an endpoint"

```
1. Read: AI_RULES.md (performance rules), REDIS_RULES.md (if exists)
2. Search: Find existing cache implementations in the codebase
3. Design: Cache key strategy, TTL, invalidation pattern
4. Implement: Cache interceptor → Service method changes → Cache invalidation on mutations
5. Verify: Cache hit/miss ratios, data freshness, invalidation on writes
```

### Task: "Create a shared utility"

```
1. Read: AGENTS.md, SOLID_DRY.md, PROJECT_STRUCTURE.md
2. Search: Verify the utility doesn't already exist; check Lodash and existing helpers
3. Design: Pure function with no side effects, typed parameters and return
4. Implement: Function → Unit tests → Export from shared module → Document usage
5. Verify: All existing usages can use the new utility without regression
```

## Advanced Usage

### Customizing the Documentation System

AI agents can customize their approach based on the task complexity:

**Simple task (one file change, well-understood pattern)**:
- Read: AGENTS.md + AI_CHECKLIST.md
- Time: ~10 minutes
- Depth: Minimal — focus on checklist verification

**Medium task (new endpoint, new component)**:
- Read: AGENTS.md + AI_RULES.md + AI_WORKFLOW.md + AI_CHECKLIST.md + domain docs
- Time: ~20-30 minutes
- Depth: Moderate — follow the workflow but can move faster through Discovery

**Complex task (new module, cross-cutting concern)**:
- Read: ALL .ai/*.md files applicable to the domain
- Time: ~45-60 minutes
- Depth: Full — follow every step of the workflow meticulously

**Refactoring task**:
- Read: AI_RULES.md (refactoring rules) + SOLID_DRY.md + AI_CHECKLIST.md
- Time: ~15 minutes
- Depth: Focus on behavior preservation and test coverage

### Integrating with CI/CD

The `.ai/*.md` documentation can be integrated into CI/CD pipelines:

1. **PR validation**: CI can check that new endpoints have Swagger decorators by scanning for `@ApiOperation`
2. **Breaking change detection**: CI can compare generated OpenAPI specs
3. **Documentation freshness**: CI can flag PRs that modify source code without updating `.ai/*.md` files
4. **Coverage enforcement**: CI can verify that checklist items are addressed in PR descriptions

## Frequently Asked Questions (Expanded)

### General

**Q: What's the difference between AGENTS.md and AI_RULES.md?**
A: `AGENTS.md` defines the high-level responsibilities, limitations, and philosophy — the "what" and "why". `AI_RULES.md` defines the operational rules for thinking, analysis, and code generation — the "how".

**Q: Do I need to read all .ai/*.md files for every task?**
A: No. The core four (AGENTS.md, AI_RULES.md, AI_WORKFLOW.md, AI_CHECKLIST.md) are required for every task. Domain-specific files (REACT_RULES.md, API_RULES.md, etc.) are read only when working in that domain.

**Q: Can I skip reading if I've already read the files before?**
A: Only if: (a) you read them in this session, (b) the task is in the exact same domain, and (c) the files haven't been modified. When in doubt, re-read.

**Q: How do I handle conflicting advice between two .ai/*.md files?**
A: Follow the Rule Priority in `AI_RULES.md:rule-priority`. Security rules always win. Architectural rules come second. If same priority, ask.

### Technical

**Q: What if the project doesn't have a specific .ai/*.md file I need?**
A: Check if a neighboring project has one. If not, create one following the established format and add it to the index.

**Q: How do I update these files when patterns change?**
A: Update the relevant .ai/*.md file as part of the PR that changes the pattern. Include "docs:" in the commit type.

**Q: Can I add project-specific examples to these generic files?**
A: Yes! Adding project-specific examples makes the rules more actionable. Replace generic "Resource" examples with actual project domain terms.

**Q: What if a checklist item doesn't apply to my task?**
A: Mark it as "N/A" and note why. For example: "N/A — no database changes in this PR".

### Workflow

**Q: How do I handle a task that requires modifying 10+ files?**
A: Break it into multiple focused PRs. Each PR should have a clear scope. If it must be one PR, allocate extra time for thorough verification.

**Q: What if the requirements change mid-implementation?**
A: Stop. Re-read the task, re-assess the design, and if needed, discard the partial implementation and start fresh.

**Q: How do I handle a task with no existing pattern to follow?**
A: This is rare. If truly no analog exists, design from first principles following SOLID_DRY.md and document your design decisions in the PR.

**Q: Should I update .ai/*.md files as I discover gaps?**
A: Yes. If you find a rule is missing, a checklist item is incomplete, or a description is ambiguous, fix it as part of your PR.

## Document Health

### Review Cadence

The `.ai/` directory should be reviewed periodically to ensure accuracy:

| Frequency | Activity | Responsible |
|-----------|----------|-------------|
| Every PR | Ensure changed files have corresponding doc updates | AI Agent |
| Weekly | Spot-check key files for accuracy | Team rotation |
| Monthly | Full review of all .ai/*.md files | Tech Lead |
| Quarterly | Architecture decision review and doc update | Engineering Team |

### Metrics

Health of the documentation can be measured by:

1. **Coverage**: Are all major architectural decisions documented?
2. **Freshness**: When was the last update to each file?
3. **Compliance**: Is the codebase following the documented rules?
4. **Feedback**: Are developers finding the docs useful or confusing?

### Deprecation

When a rule or convention is deprecated:

1. Mark it with a `> **Deprecated**` blockquote at the top of the section
2. Add a link to the replacement rule or convention
3. Keep the deprecated content for 3 months (or 3 releases) before removal
4. Note the deprecation in the file's changelog

## Contributing to This Documentation

### For AI Agents

- Read the docs before every task
- Update docs when you discover gaps
- Follow the citation format when referencing rules
- Flag inconsistencies between docs and codebase
- Keep docs up to date with the patterns you implement

### For Human Developers

- Review AI-generated doc updates as part of code review
- Propose new .ai/*.md files when introducing new technology
- Keep the quick reference table up to date in README.md
- Report confusing or outdated documentation
- Treat documentation quality with the same rigor as code quality

## Appendix A: File Metadata Standards

Each `.ai/*.md` file should begin with the following metadata comment:

```markdown
<!--
  File: AI_RULES.md
  Purpose: Operational rules for AI agents — thinking, analysis, code generation, refactoring
  Last updated: 2026-07-30
  Applies to: All AI agents
  Dependencies: AGENTS.md (parent), AI_WORKFLOW.md (sibling), AI_CHECKLIST.md (sibling)
-->
```

## Appendix B: Documentation Directory Structure Conventions

```
.ai/
├── README.md                    # Entry point, index, navigation
├── AGENTS.md                    # Master instructions
├── AI_RULES.md                  # Operational rules
├── AI_WORKFLOW.md               # Detailed workflow
├── AI_CHECKLIST.md              # Verification checklists
├── DOMAIN_*.md                  # Domain-specific rules (e.g., DOMAIN_API.md)
└── *_RULES.md                   # Technology-specific rules (e.g., REACT_RULES.md)
```

Naming conventions:
- **Entry point**: `README.md` (always)
- **Master instructions**: `AGENTS.md` (always)
- **AI-specific rules**: `AI_*` prefix
- **Domain rules**: `DOMAIN_*` prefix followed by domain name
- **Technology rules**: `*_RULES.md` suffix with technology name

## Appendix C: Common Mistakes and How to Avoid Them

| Mistake | Consequence | How to Avoid |
|---------|-------------|--------------|
| Skipping Discovery phase | Code doesn't fit architecture, gets rejected | Follow AI_WORKFLOW.md strictly |
| Not reading existing implementations | Reinvents patterns, inconsistent code | Search before creating |
| Using `any` type | Type safety lost, bugs surface at runtime | Use `unknown` + narrowing, or proper types |
| Skipping DTO validation | Security vulnerabilities (injection, mass assignment) | Always validate every input field |
| Business logic in controller | Hard to test, violates separation of concerns | Move to service layer |
| No pagination on list endpoints | Performance issues, memory exhaustion | Always paginate list queries |
| Hardcoded configuration | Environment-specific failures | Use ConfigService for all config values |
| Not handling Prisma errors | Exposed database details, poor user experience | Catch PrismaClientKnownRequestError |
| No tests for new code | Regression risk, coverage decreases | Write tests alongside implementation |
| Modifying existing migrations | Data loss, broken migration history | Always create a new migration |

## Appendix D: Quick Reference Commands

```bash
# TypeScript compilation check
npm run typecheck
npx tsc --noEmit

# Lint check
npm run lint
npx eslint . --ext .ts,.tsx

# Run tests
npm run test
npm run test -- --testPathPattern="service-name"
npm run test:e2e

# Format code
npm run format

# Prisma commands
npx prisma generate
npx prisma migrate dev --name migration-name
npx prisma migrate deploy
npx prisma studio
npx prisma db seed

# Build
npm run build

# Start development server
npm run start:dev

# Generate Prisma client after schema changes
npx prisma generate

# Create a new NestJS module
npx @nestjs/cli generate module modules/module-name
npx @nestjs/cli generate service modules/module-name
npx @nestjs/cli generate controller modules/module-name

# Create a new React component
npx generate-react-component ComponentName
```

## Appendix E: Glossary

| Term | Definition |
|------|------------|
| ADR | Architecture Decision Record — a document capturing an architectural decision and its rationale |
| AI Agent | The AI system (this one) reading these docs and generating code |
| API Contract | The formal specification of an API's endpoints, request/response formats, and behavior |
| Breaking Change | A change that requires existing consumers to modify their code |
| Clean Architecture | An architectural pattern emphasizing separation of concerns and dependency inversion |
| DTO | Data Transfer Object — defines the shape of data for API requests/responses |
| DI / Dependency Injection | A pattern where dependencies are provided to a class rather than created internally |
| DRY | Don't Repeat Yourself — a principle against code duplication |
| Guard | NestJS component that implements authentication or authorization logic |
| IDOR | Insecure Direct Object Reference — a vulnerability where users can access resources they shouldn't |
| Monorepo | A single repository containing multiple related projects/packages |
| N+1 Query | A performance issue where one query is followed by N additional queries in a loop |
| ORM | Object-Relational Mapping — a technique for mapping database tables to programming objects |
| Pagination | Dividing a large result set into smaller pages |
| PII | Personally Identifiable Information — data that can identify an individual |
| PR | Pull Request — a proposed set of changes to the codebase |
| Prisma | The ORM used in this project for database access |
| SOLID | Five object-oriented design principles: Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion |
| Swagger | OpenAPI documentation tool that generates API docs from decorators |
| TTL | Time To Live — how long a cached value is considered valid |
| UUID | Universally Unique Identifier — a 128-bit identifier used as primary keys |
