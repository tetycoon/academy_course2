# Architecture

## Overview

- **Monorepo**: Turborepo v2 + pnpm v9
- **Frontend**: React 19 (Vite 6)
- **Backend**: NestJS 10
- **Database**: PostgreSQL 16 (Prisma ORM v5)
- **Cache/Queue**: Redis 7
- **Email (Dev)**: MailHog
- **Reverse Proxy**: Nginx (Production)
- **Container**: Docker + Docker Compose

## Architecture Diagram

```
                           Internet
                              |
                              v
                    Nginx (Production only)
                              |
                     +--------+--------+
                     |                  |
                     v                  v
              React (Vite)        NestJS (API)
              :3000                :4000
                     |                  |
                     |           +------+------+
                     |           |             |
                     v           v             v
               Axios/HTTP   PostgreSQL      Redis
                               :5432        :6379
```

## Layer Architecture

### Frontend Layers (apps/web)

| Layer | Directory | Responsibility |
|-------|-----------|----------------|
| Pages | `pages/` | Route entry points, lazy-loaded |
| Components | `components/` | Reusable UI (layout/, ui/, auth/) |
| Hooks | `hooks/` | Custom React hooks for reusable logic |
| Store | `store/` | Zustand global state management |
| Lib | `lib/` | Axios instance, React Query client |
| Types | `types/` | Re-exports from @antony/types |

### Backend Layers (apps/api)

| Layer | Directory | Responsibility |
|-------|-----------|----------------|
| Controllers | `modules/*/` | HTTP routing, delegation to services |
| Services | `modules/*/` | Business logic, single responsibility |
| Prisma | `prisma/` | Database access, ORM |
| Guards | `common/guards/` | Auth & role verification |
| Interceptors | `common/interceptors/` | Request/response transformation |
| Filters | `common/filters/` | Global error handling |
| DTOs | `modules/*/dto/` | Request validation & Swagger docs |

## Dependency Flow

### Request Flow (API)

```
HTTP Request
  -> Guards (JWT auth)
    -> Interceptors (logging, transform)
      -> Controller (route, delegate)
        -> Service (business logic)
          -> PrismaService (data access)
            -> PostgreSQL
```

### Response Flow (API)

```
PostgreSQL
  -> PrismaService
    -> Service
      -> Controller
        -> TransformInterceptor (standardize shape)
          -> HTTP Response
```

### Data Flow (Frontend)

```
Page
  -> Hook (useQuery/useMutation)
    -> Axios Instance (with interceptors)
      -> API
```

### Module Dependency Graph

```
AppModule
  ├── PrismaModule (global)
  ├── AuthModule
  │     └── UsersModule (for user CRUD)
  ├── UsersModule
  ├── CoursesModule
  │     └── CategoriesModule
  ├── CategoriesModule
  ├── EnrollmentsModule
  │     └── CoursesModule
  ├── PaymentsModule
  │     └── EnrollmentsModule
  ├── ReviewsModule
  │     └── EnrollmentsModule, CoursesModule
  └── CertificatesModule
        └── EnrollmentsModule
```

## Module Boundary Rules

### Frontend Boundaries
- Feature directories cannot import from other feature directories directly
- Shared components belong in `components/ui/` or `@antony/ui`
- Shared types belong in `@antony/types`
- API calls go through `lib/axios.ts` instance
- Global state goes through `store/` (Zustand)
- Server state goes through hooks (React Query)

### Backend Boundaries
- Modules can only import from their own module, `common/`, or `prisma/`
- No circular imports between modules
- `PrismaService` is the sole data access layer
- Controllers import Services, Services import PrismaService
- DTOs are self-contained (no cross-module DTO imports)
- Shared decorators/guards/filters in `common/`

## Package Responsibilities

| Package | Type | Responsibility |
|---------|------|----------------|
| `@antony/web` | App | React frontend |
| `@antony/api` | App | NestJS backend API |
| `@antony/ui` | Internal | Shared UI component library |
| `@antony/types` | Internal | TypeScript type definitions |
| `@antony/config` | Internal | Environment-based configuration |
| `@antony/eslint-config` | Internal | Shared ESLint configuration |
| `@antony/tsconfig` | Internal | Shared TypeScript configurations |

## Infrastructure Architecture

### Development
```
Host Machine
  ├── Docker: PostgreSQL :5432
  ├── Docker: Redis :6379
  ├── Docker: MailHog :1025 (SMTP) :8025 (UI)
  ├── Process: Vite Dev Server :3000
  └── Process: NestJS Watch :4000
```

### Production
```
AWS Lightsail Instance
  ├── Docker: Nginx :80/443
  ├── Docker: API :4000 (internal)
  ├── Docker: Web (nginx) :3000 (internal)
  ├── Docker: PostgreSQL :5432 (internal)
  └── Docker: Redis :6379 (internal)
```

## Decision Records

### Why Monorepo?
- Shared types between frontend and backend
- Single source of truth for configuration
- Atomic commits across stack
- Simplified dependency management
- Unified CI/CD pipeline

### Why Turborepo?
- Parallel task execution
- Smart caching for builds
- Dependency graph resolution
- Minimal configuration overhead

### Why Prisma?
- Type-safe database access
- Auto-generated TypeScript types
- Migration management
- Query optimization (N+1 prevention)
- Schema-first approach

### Why pnpm?
- Disk space efficiency (content-addressable store)
- Strict dependency isolation
- Workspace protocol for monorepo
- Fast installation

## Related Documents

- [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) - Complete folder tree
- [MONOREPO_RULES.md](./MONOREPO_RULES.md) - Monorepo conventions
- [DOCKER_RULES.md](./DOCKER_RULES.md) - Container architecture
- [DOCKER_COMPOSE_RULES.md](./DOCKER_COMPOSE_RULES.md) - Compose configuration
