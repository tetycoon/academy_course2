# Monorepo Rules

## Package Manager

### pnpm is the ONLY package manager
- **Rule**: Never use npm, yarn, or any other package manager
- **Why**: pnpm's workspace protocol, content-addressable store, and strict dependency isolation are required by the monorepo architecture
- **Enforcement**: CI pipeline checks for lockfile type

```bash
# ✅ Correct
pnpm install
pnpm add -D typescript --filter @antony/web
pnpm add @antony/types@workspace:* --filter @antony/api

# ❌ Wrong
npm install
yarn add
```

### Workspace Protocol
- Internal dependencies use `workspace:*` protocol
- This ensures the local version is always used during development
- Semver ranges NOT used for internal packages

```json
// ✅ Correct
{
  "dependencies": {
    "@antony/types": "workspace:*",
    "@antony/ui": "workspace:*"
  }
}

// ❌ Wrong
{
  "dependencies": {
    "@antony/types": "^1.0.0",
    "@antony/ui": "~1.0.0"
  }
}
```

## Workspace Configuration

### pnpm-workspace.yaml
```yaml
# ✅ Correct - all apps and packages included
packages:
  - "apps/*"
  - "packages/*"
```

- All application packages must be under `apps/`
- All shared packages must be under `packages/`
- No new top-level directories for packages

## Turborepo Configuration

### turbo.json Conventions
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "build/**"]
    }
  }
}
```

### Task Pipeline Rules
| Task | Cache | Depends On | Persistent |
|------|-------|------------|------------|
| `dev` | No | `^build` | Yes |
| `build` | Yes | `^build` | No |
| `lint` | Yes | `^build` | No |
| `test` | Yes | `build` | No |
| `typecheck` | No | `^build` | No |

### Global Environment Variables
All env vars must be declared in `turbo.json` `globalEnv` array:
```json
{
  "globalEnv": [
    "NODE_ENV",
    "DATABASE_URL",
    "REDIS_URL",
    "JWT_SECRET",
    "VITE_API_URL"
  ]
}
```

## Package Naming

### Naming Convention
```
@antony/<package-name>
```

### Registered Packages
| Package Name | Location | Description |
|-------------|----------|-------------|
| `@antony/web` | `apps/web` | React frontend |
| `@antony/api` | `apps/api` | NestJS backend |
| `@antony/ui` | `packages/ui` | Shared UI components |
| `@antony/types` | `packages/types` | Shared TypeScript types |
| `@antony/config` | `packages/config` | Shared configuration |
| `@antony/eslint-config` | `packages/eslint-config` | ESLint configuration |
| `@antony/tsconfig` | `packages/tsconfig` | TypeScript configs |

## Import Rules

### Internal Package Imports
```typescript
// ✅ Correct - workspace protocol
import { User } from '@antony/types';
import { Button } from '@antony/ui';
import { config } from '@antony/config';

// ❌ Wrong - relative paths to other packages
import { User } from '../../packages/types/src';
```

### Application Internal Imports
```typescript
// ✅ Correct - @/ alias
import { PrismaService } from '@/prisma/prisma.service';
import { AuthGuard } from '@/common/guards/jwt-auth.guard';

// ❌ Wrong - deep relative paths
import { PrismaService } from '../../../prisma/prisma.service';
```

### Import Restrictions
- Never import from `dist/` or `build/` directories
- Never import from `node_modules/` of another package
- Shared types must come from `@antony/types`
- Shared UI must come from `@antony/ui`

## Dependency Rules

### Dependency Placement
```json
// Root package.json - shared dev tools only
{
  "devDependencies": {
    "turbo": "^2.0.0",
    "husky": "^9.0.0",
    "prettier": "^3.0.0"
  }
}

// App package.json - app-specific deps
{
  "dependencies": {
    "@nestjs/core": "^10.0.0",
    "@prisma/client": "^5.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0"
  }
}
```

### Rules
- **Production dependencies**: In the specific app's `package.json`
- **Dev dependencies**: Shared tools at root, specific per package
- **Type definitions**: `@types/*` must be `devDependencies`
- **Prisma**: `prisma` CLI at root, `@prisma/client` in `api` package
- **React**: Only in `web` and `ui` packages
- **NestJS**: Only in `api` package

## Script Conventions

### Root Scripts
```json
{
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "docker:up": "docker compose -p antony -f infrastructure/compose/docker-compose.dev.yml up -d",
    "docker:down": "docker compose -p antony -f infrastructure/compose/docker-compose.dev.yml down",
    "prisma:generate": "pnpm --filter @antony/api prisma:generate",
    "prisma:migrate": "pnpm --filter @antony/api prisma:migrate"
  }
}
```

### Package Filtering
```bash
# Run command in specific package
pnpm --filter @antony/api <command>

# Run across workspace
pnpm -r <command>
```

## Development Workflow

### Standard Commands
```bash
# Install everything
pnpm install

# Start infrastructure (Docker)
pnpm docker:up

# Generate Prisma client
pnpm prisma:generate

# Run migrations
pnpm prisma:migrate

# Seed database
pnpm prisma:seed

# Start all apps
npx turbo dev
```

### Workflow Rules
1. Always run `pnpm install` first (new clone or after pulling changes)
2. Infrastructure (Docker) must be running before apps
3. Prisma client must be generated after schema changes
4. Migrations must be run before seeding
5. Run `turbo build` to verify all packages build

## Version Management

### Package Version Strategy
- All internal packages share the same version (currently `1.0.0`)
- Versions are bumped together for releases
- No semantic versioning differences between internal packages

### Lockfile
- `pnpm-lock.yaml` must be committed to version control
- Lockfile conflicts must be resolved by re-running `pnpm install`
- Never manually edit the lockfile

## Common Mistakes

### Not Using Workspace Protocol
```json
// ❌ Wrong - resolves to npm registry, not local
{
  "dependencies": {
    "@antony/types": "^1.0.0"
  }
}

// ✅ Correct
{
  "dependencies": {
    "@antony/types": "workspace:*"
  }
}
```

### Installing in Wrong Location
```bash
# ❌ Wrong - installs in current directory, not workspace
cd apps/api && pnpm add express

# ✅ Correct - uses workspace filter
pnpm add express --filter @antony/api
```

### Missing Package in Workspace Config
```yaml
# ❌ Wrong - package not discoverable
packages:
  - "apps/*"
  # forgot packages/*

# ✅ Correct
packages:
  - "apps/*"
  - "packages/*"
```

## Enforcement

### CI Checks
- Lockfile integrity
- No extraneous package manager usage
- Workspace protocol compliance
- Dependency version consistency
- No circular dependencies

### Pre-commit Hooks
- `lint-staged` runs on staged files
- `husky` manages git hooks
- Conventional commit message format enforced

## Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture & dependencies
- [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) - Complete folder tree
- [GIT_RULES.md](./GIT_RULES.md) - Git workflow conventions
- [COMMIT_RULES.md](./COMMIT_RULES.md) - Commit message format
