# Antony Course Learning & Certification Platform

Enterprise-grade monorepo for online course delivery with certification.

## Architecture

```
Internet
    │
    ▼
  Nginx
    │
 ┌──┴──┐
 │     │
 ▼     ▼
React  NestJS
          │
    ┌─────┴─────┐
    ▼           ▼
 PostgreSQL   Redis
```

## Tech Stack

| Layer       | Technology             |
| ----------- | ---------------------- |
| Frontend    | React 19, Vite, TanStack Query, Zustand |
| Backend     | NestJS 10, Prisma ORM  |
| Database    | PostgreSQL 16          |
| Cache/Queue | Redis 7                |
| Proxy       | Nginx                  |
| Container   | Docker + Compose       |
| Email (Dev) | MailHog                |
| Monorepo    | Turborepo + pnpm       |

## Prerequisites

- Node.js >= 20
- pnpm >= 9
- Docker Desktop

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Start infrastructure (PostgreSQL, Redis, MailHog)
pnpm docker:up

# 3. Generate Prisma client
pnpm prisma:generate

# 4. Run migrations
pnpm prisma:migrate

# 5. Seed database
pnpm prisma:seed

# 6. Start all apps (API + Web)
npx turbo dev
```

## Services

| Service    | URL                        |
| ---------- | -------------------------- |
| Web App    | http://localhost:3000      |
| API        | http://localhost:4000/api  |
| Swagger    | http://localhost:4000/api/docs |
| MailHog UI | http://localhost:8025      |
| PostgreSQL | localhost:5432             |
| Redis      | localhost:6379             |

## Production Deployment

```bash
pnpm docker:prod:up
```

Uses Nginx reverse proxy with:
- Rate limiting
- CSP headers
- Gzip compression
- SSL ready

## Project Structure

```
apps/
  web/          # React frontend (Vite)
  api/          # NestJS backend
packages/
  ui/           # Shared UI components
  types/        # Shared TypeScript types
  config/       # Shared configuration
  eslint-config/# Shared ESLint config
  tsconfig/     # Shared TypeScript configs
infrastructure/
  compose/      # Docker Compose files
  docker/       # Dockerfiles
  nginx/        # Nginx configuration
prisma/         # Database schema & migrations
```

## Authentication

- JWT access tokens (15m)
- Refresh tokens (7d) with rotation
- httpOnly secure cookies
- bcrypt password hashing
- Role-based access (Student, Instructor, Admin)

## Available Scripts

| Command               | Description                       |
| --------------------- | --------------------------------- |
| `pnpm dev`            | Start all apps in dev mode        |
| `pnpm build`          | Build all apps                    |
| `pnpm lint`           | Lint all packages                 |
| `pnpm format`         | Format code with Prettier         |
| `pnpm docker:up`      | Start dev infrastructure          |
| `pnpm docker:down`    | Stop dev infrastructure           |
| `pnpm docker:prod:up` | Start production stack            |
| `pnpm prisma:studio`  | Open Prisma Studio                |
