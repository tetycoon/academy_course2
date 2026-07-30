# Project Structure

## Root Structure

```
root/
│
├── apps/                  # Application packages
│   ├── web/               # React frontend (Vite + React 19)
│   └── api/               # NestJS backend
│
├── packages/              # Shared packages
│   ├── ui/                # Shared React UI components
│   ├── types/             # Shared TypeScript types
│   ├── config/            # Shared configuration
│   ├── eslint-config/     # Shared ESLint configuration
│   └── tsconfig/          # Shared TypeScript configurations
│
├── infrastructure/        # Docker & deployment
│   ├── compose/           # Docker Compose files
│   │   ├── docker-compose.dev.yml
│   │   └── docker-compose.prod.yml
│   ├── docker/            # Dockerfiles
│   │   ├── web.Dockerfile
│   │   └── api.Dockerfile
│   └── nginx/             # Nginx configuration
│       └── nginx.conf
│
├── prisma/                # Database schema & migrations
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
│
├── .ai/                   # AI documentation & rules
│
├── .husky/                # Git hooks
│   └── pre-commit
│
├── turbo.json             # Turborepo configuration
├── package.json           # Root workspace config
├── pnpm-workspace.yaml    # pnpm workspace definition
├── tsconfig.json          # Root TypeScript config
├── .env.example           # Environment template
├── .env.development       # Development environment
├── .eslintrc.js           # Root ESLint config
├── .prettierrc            # Prettier configuration
├── .lintstagedrc.json     # lint-staged configuration
├── .gitignore
└── README.md
```

## apps/web/ Structure

```
apps/web/
├── index.html              # Vite entry HTML
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
│
└── src/
    ├── main.tsx            # App entry (React Query, Router, ErrorBoundary)
    ├── App.tsx             # Root component with routes
    │
    ├── components/
    │   ├── auth/
    │   │   ├── ProtectedRoute.tsx
    │   │   └── AdminRoute.tsx
    │   │
    │   ├── layout/
    │   │   ├── RootLayout.tsx      # Header + Outlet + Footer
    │   │   ├── DashboardLayout.tsx # Sidebar + Outlet
    │   │   ├── Header.tsx          # Navigation + auth state
    │   │   └── Footer.tsx
    │   │
    │   └── ui/
    │       ├── Button.tsx
    │       ├── Input.tsx
    │       ├── Loading.tsx
    │       ├── Skeleton.tsx
    │       └── ErrorBoundary.tsx
    │
    ├── hooks/
    │   ├── use-auth.ts       # Auth state & actions
    │   ├── use-courses.ts    # Course queries & mutations
    │   └── use-users.ts      # User queries & mutations
    │
    ├── lib/
    │   ├── axios.ts          # Axios instance with interceptors
    │   └── query-client.ts   # React Query client config
    │
    ├── pages/
    │   ├── Home.tsx
    │   ├── Courses.tsx
    │   ├── CourseDetail.tsx
    │   ├── Login.tsx
    │   ├── Register.tsx
    │   ├── Dashboard.tsx
    │   └── NotFound.tsx
    │
    ├── store/
    │   └── auth-store.ts     # Zustand auth store
    │
    ├── styles/
    │   └── globals.css       # CSS reset, variables, utilities
    │
    └── types/
        └── index.ts          # Re-exports from @antony/types
```

## apps/api/ Structure (NestJS)

```
apps/api/
├── package.json
├── tsconfig.json
├── nest-cli.json
│
└── src/
    ├── main.ts              # Bootstrap (Swagger, Helmet, CORS, ValidationPipe)
    ├── app.module.ts        # Root module
    │
    ├── prisma/
    │   ├── prisma.module.ts    # Global Prisma module
    │   └── prisma.service.ts   # PrismaClient wrapper
    │
    ├── common/
    │   ├── decorators/
    │   │   ├── public.decorator.ts      # @Public() - skip auth
    │   │   ├── current-user.decorator.ts # @CurrentUser() - extract user
    │   │   └── roles.decorator.ts       # @Roles() - role-based access
    │   │
    │   ├── guards/
    │   │   ├── jwt-auth.guard.ts  # Global JWT guard
    │   │   └── roles.guard.ts     # Role authorization
    │   │
    │   ├── interceptors/
    │   │   ├── transform.interceptor.ts  # Standard API response
    │   │   └── logging.interceptor.ts    # Request logging
    │   │
    │   └── filters/
    │       ├── http-exception.filter.ts        # HTTP errors
    │       └── prisma-client-exception.filter.ts # DB errors
    │
    └── modules/
        ├── auth/
        │   ├── auth.module.ts
        │   ├── auth.controller.ts     # /api/auth/*
        │   ├── auth.service.ts
        │   ├── dto/
        │   │   ├── register.dto.ts
        │   │   └── login.dto.ts
        │   └── strategies/
        │       └── jwt.strategy.ts
        │
        ├── users/
        │   ├── users.module.ts
        │   ├── users.controller.ts   # /api/users/*
        │   ├── users.service.ts
        │   └── dto/
        │       ├── create-user.dto.ts
        │       └── update-user.dto.ts
        │
        ├── courses/
        │   ├── courses.module.ts
        │   ├── courses.controller.ts # /api/courses/*
        │   ├── courses.service.ts
        │   └── dto/
        │       ├── create-course.dto.ts
        │       └── update-course.dto.ts
        │
        ├── categories/
        │   ├── categories.module.ts
        │   ├── categories.controller.ts
        │   ├── categories.service.ts
        │   └── dto/
        │       ├── create-category.dto.ts
        │       └── update-category.dto.ts
        │
        ├── enrollments/
        │   ├── enrollments.module.ts
        │   ├── enrollments.controller.ts
        │   ├── enrollments.service.ts
        │   └── dto/
        │       └── create-enrollment.dto.ts
        │
        ├── payments/
        │   ├── payments.module.ts
        │   ├── payments.controller.ts
        │   ├── payments.service.ts
        │   └── dto/
        │       └── create-payment.dto.ts
        │
        ├── reviews/
        │   ├── reviews.module.ts
        │   ├── reviews.controller.ts
        │   ├── reviews.service.ts
        │   └── dto/
        │       ├── create-review.dto.ts
        │       └── update-review.dto.ts
        │
        └── certificates/
            ├── certificates.module.ts
            ├── certificates.controller.ts
            ├── certificates.service.ts
            └── dto/
                └── create-certificate.dto.ts
```

## packages/ Structure

```
packages/
├── tsconfig/
│   ├── base.json          # Base TS config (strict, ES2022, bundler)
│   ├── nextjs.json        # React/Next.js config (+ jsx, DOM lib)
│   ├── nestjs.json        # NestJS config (+ decorators, commonjs)
│   └── package.json
│
├── eslint-config/
│   ├── index.js           # Shared ESLint rules
│   └── package.json
│
├── config/
│   ├── src/
│   │   └── index.ts       # Env-based app configuration
│   ├── package.json
│   └── tsconfig.json
│
├── types/
│   ├── src/
│   │   └── index.ts       # User, Pagination, ApiResponse types
│   ├── package.json
│   └── tsconfig.json
│
└── ui/
    ├── src/
    │   └── index.ts       # Shared component exports
    ├── package.json
    └── tsconfig.json
```

## infrastructure/ Structure

```
infrastructure/
├── compose/
│   ├── docker-compose.dev.yml     # Development: postgres, redis, mailhog
│   └── docker-compose.prod.yml    # Production: all services + nginx
│
├── docker/
│   ├── api.Dockerfile             # Multi-stage NestJS build
│   └── web.Dockerfile             # Multi-stage Vite build
│
└── nginx/
    └── nginx.conf                 # Reverse proxy, SPA, SSL, CSP
```

## prisma/ Structure

```
prisma/
├── schema.prisma         # All models, enums, relations
├── seed.ts                # Development seed data
└── migrations/            # Auto-generated migrations
```

## .ai/ Structure

```
.ai/
├── README.md              # Entry point & index
├── AGENTS.md              # Master AI agent instructions
├── AI_RULES.md            # AI thinking & behavior rules
├── AI_WORKFLOW.md         # Step-by-step AI workflow
├── AI_CHECKLIST.md        # Pre/post coding checklists
│
├── ARCHITECTURE.md        # System architecture
├── PROJECT_STRUCTURE.md   # Complete folder tree
├── MONOREPO_RULES.md      # Monorepo conventions
│
├── REACT_RULES.md          # React 19 rules
├── NEST_RULES.md           # NestJS 10 rules
├── TYPESCRIPT_RULES.md     # TypeScript strict rules
├── PRISMA_RULES.md         # Prisma ORM rules
├── POSTGRES_RULES.md       # PostgreSQL rules
├── REDIS_RULES.md          # Redis rules
├── DOCKER_RULES.md         # Docker rules
├── DOCKER_COMPOSE_RULES.md # Compose rules
├── MAILHOG_RULES.md        # MailHog rules
│
├── API_RULES.md            # API design standards
├── DATABASE_RULES.md       # Database management
├── AUTH_RULES.md           # Authentication & authorization
├── SECURITY_RULES.md       # Security best practices
│
├── SOLID_DRY.md            # SOLID, DRY, KISS, YAGNI
├── CLEAN_CODE.md           # Clean code practices
├── DESIGN_PATTERNS.md      # Design patterns used
├── PERFORMANCE.md          # Performance optimization
├── ERROR_HANDLING.md       # Error handling strategy
│
├── GIT_RULES.md            # Git workflow
├── COMMIT_RULES.md         # Conventional commits
├── BRANCHING.md            # Branching strategy
├── TESTING_RULES.md        # Testing strategy
├── DOCUMENTATION_RULES.md  # Documentation standards
├── DEPLOYMENT_RULES.md     # Deployment procedures
│
├── REVIEW_CHECKLIST.md     # Code review checklist
├── CODING_CHECKLIST.md     # Pre-submission checklist
└── PROMPTS.md              # Reusable AI prompts
```

## Naming Conventions

| Element | Convention | Example |
|---------|-----------|---------|
| Directories | kebab-case | `course-detail/`, `use-auth/` |
| React components | PascalCase | `Button.tsx`, `ProtectedRoute.tsx` |
| Hooks | camelCase with `use-` | `use-auth.ts`, `use-courses.ts` |
| NestJS modules | kebab-case | `auth.module.ts` |
| Controllers | PascalCase | `AuthController` |
| Services | PascalCase | `AuthService` |
| DTOs | PascalCase | `CreateUserDto` |
| Types/Interfaces | PascalCase | `User`, `ApiResponse<T>` |
| Functions | camelCase | `findAll`, `create` |
| Files (components) | PascalCase | `Button.tsx` |
| Files (utilities) | camelCase | `axios.ts` |
| Test files | `.spec.ts` | `auth.service.spec.ts` |

## Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Layer architecture & dependencies
- [MONOREPO_RULES.md](./MONOREPO_RULES.md) - Package & import conventions
- [NEST_RULES.md](./NEST_RULES.md) - NestJS module structure details
- [REACT_RULES.md](./REACT_RULES.md) - React component structure details
