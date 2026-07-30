# React 19 Rules

## Overview

This document defines the standards for writing React code in this project. All React code MUST follow these rules to ensure consistency, performance, and maintainability.

## Table of Contents

1. [React 19 Features](#1-react-19-features)
2. [Functional Components Only](#2-functional-components-only)
3. [Hooks-First Approach](#3-hooks-first-approach)
4. [Custom Hooks for Reusable Logic](#4-custom-hooks-for-reusable-logic)
5. [React Query for Server State](#5-react-query-for-server-state)
6. [Zustand for Global Client State](#6-zustand-for-global-client-state)
7. [Axios Instance with Interceptors](#7-axios-instance-with-interceptors)
8. [Route-Based Code Splitting](#8-route-based-code-splitting)
9. [Feature-Based Folder Structure](#9-feature-based-folder-structure)
10. [Absolute Imports with @/ Alias](#10-absolute-imports-with--alias)
11. [Barrel Exports](#11-barrel-exports)
12. [Mobile-First Responsive Design](#12-mobile-first-responsive-design)
13. [Accessibility](#13-accessibility)
14. [Error Boundaries](#14-error-boundaries)
15. [Skeleton Loaders](#15-skeleton-loaders)
16. [Environment Variables](#16-environment-variables)
17. [No Inline Business Logic](#17-no-inline-business-logic)
18. [No Secrets in Frontend Code](#18-no-secrets-in-frontend-code)
19. [No Hardcoded URLs](#19-no-hardcoded-urls)
20. [TypeScript Strict Mode](#20-typescript-strict-mode)
21. [Component Naming Conventions](#21-component-naming-conventions)
22. [File Naming](#22-file-naming)
23. [Props Interface Naming](#23-props-interface-naming)
24. [Event Handler Naming](#24-event-handler-naming)
25. [Form Handling Patterns](#25-form-handling-patterns)
26. [Never Duplicate Components](#26-never-duplicate-components)
27. [Checklist](#27-checklist)

---

## 1. React 19 Features

### Available React 19 Features

React 19 is the current major version. The following features are available and SHOULD be used where appropriate:

- **React Server Components (RSC)** — Available but use ONLY in routes/pages that need server-side rendering. All interactive components remain client components.
- **Actions (`useActionState`)** — Use for form submissions and mutations. Preferred over manual `onSubmit` + `useState` patterns.
- **`use()` Hook** — Use for reading resources (promises, context) directly. Simplifies data fetching in combination with Suspense.
- **`useOptimistic`** — Use for optimistic UI updates on mutations.
- **`useFormStatus`** — Use within forms to track pending state without prop drilling.
- **`useTransition`** — Use for non-urgent state updates to keep UI responsive.
- **Server Actions** — Use in server components for direct database operations (only in routes that opt into server components).
- **Enhanced `ref` Prop** — Functional components can now receive `ref` directly without `forwardRef`.
- **Improved `<Context>` as Provider** — `<Context>` can be used directly as the provider component.

### What NOT to Use

- **Class components** — Forbidden. All components must be functional.
- **Legacy context** — Use `createContext` + `useContext`.
- **`componentDidCatch`** — Use `error boundaries` with class component wrappers OR use the new React 19 error boundary APIs.
- **`findDOMNode`** — Forbidden.
- **`UNSAFE_*` lifecycle methods** — Forbidden.
- **`defaultProps` on functional components** — Use default parameter values instead.

### Good Example

```tsx
// Using useActionState for form handling (React 19)
import { useActionState } from 'react';
import { createCourse } from '@/lib/actions/course';

function CourseForm() {
  const [state, formAction, isPending] = useActionState(createCourse, { errors: {} });

  return (
    <form action={formAction}>
      <input name="title" />
      {state.errors.title && <span>{state.errors.title}</span>}
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create Course'}
      </button>
    </form>
  );
}
```

### Bad Example

```tsx
// BAD: Class component, legacy pattern
class CourseForm extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { title: '', errors: {} };
  }

  componentDidMount() {
    // ...
  }

  render() {
    return <form onSubmit={this.handleSubmit}>...</form>;
  }
}
```

---

## 2. Functional Components Only

### Rule

ALL components MUST be functional components. Class components are forbidden.

### Good Example

```tsx
function CourseCard({ course }: CourseCardProps) {
  return (
    <div className="course-card">
      <h2>{course.title}</h2>
      <p>{course.description}</p>
    </div>
  );
}
```

### Bad Example

```tsx
// BAD: Class component
class CourseCard extends React.Component<CourseCardProps> {
  render() {
    return (
      <div className="course-card">
        <h2>{this.props.course.title}</h2>
        <p>{this.props.course.description}</p>
      </div>
    );
  }
}
```

---

## 3. Hooks-First Approach

### Rule

Use hooks for all stateful logic, side effects, and lifecycle needs. Follow the Rules of Hooks.

### Rules of Hooks

1. Call hooks only at the top level — NEVER inside conditions, loops, or nested functions.
2. Call hooks only from React function components or custom hooks.
3. Avoid stale closures — ensure dependency arrays are exhaustive.

### Good Example

```tsx
function CourseList() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    document.title = `Courses - ${search || 'All'}`;
  }, [search]);

  return (
    <div>
      <input value={search} onChange={(e) => setSearch(e.target.value)} />
      <CourseResults search={debouncedSearch} />
    </div>
  );
}
```

### Bad Example

```tsx
// BAD: Hook inside condition
function CourseList() {
  const [search, setSearch] = useState('');

  if (search) {
    useEffect(() => { // ❌ Hook inside condition
      document.title = `Search: ${search}`;
    }, [search]);
  }

  // BAD: Missing dependency
  useEffect(() => {
    fetchCourses(search).then(setCourses);
  }, []); // ❌ Missing 'search' dependency

  return ...
}
```

---

## 4. Custom Hooks for Reusable Logic

### Rule

Extract reusable stateful logic into custom hooks. Custom hooks MUST:
- Start with `use` prefix
- Be placed in `hooks/` directory within the feature folder
- Return a well-typed interface (object or tuple)
- Have a single responsibility

### Good Example

```tsx
// hooks/useDebounce.ts
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

// hooks/useCourse.ts
export function useCourse(courseId: string) {
  const query = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => courseService.getById(courseId),
    enabled: !!courseId,
  });

  return {
    course: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
```

### Bad Example

```tsx
// BAD: Not a custom hook, duplicated logic
function CourseList() {
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => { // ❌ Debounce logic duplicated everywhere
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  return ...;
}

function UserList() {
  const [debouncedSearch, setDebouncedSearch] = useState(''); // ❌ Duplicated
  const [search, setSearch] = useState('');

  useEffect(() => { // ❌ Duplicated
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  return ...;
}
```

---

## 5. React Query for Server State

### Rule

All server state (data from the API) MUST be managed with `@tanstack/react-query`. Do NOT use Zustand for server state.

### Patterns

- `useQuery` — For fetching data (GET requests)
- `useMutation` — For creating, updating, deleting data (POST, PUT, PATCH, DELETE)
- `queryClient.invalidateQueries` — For cache invalidation after mutations
- `queryClient.setQueryData` — For optimistic updates
- Query keys MUST be arrays with a string identifier and relevant params

### Good Example

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { courseService } from '@/services/course';
import type { Course } from '@/types/course';

const COURSE_KEYS = {
  all: ['courses'] as const,
  list: (params: CourseListParams) => ['courses', 'list', params] as const,
  detail: (id: string) => ['courses', 'detail', id] as const,
};

export function useCourseList(params: CourseListParams) {
  return useQuery({
    queryKey: COURSE_KEYS.list(params),
    queryFn: () => courseService.getList(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCourseDto) => courseService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COURSE_KEYS.all });
    },
  });
}
```

### Bad Example

```tsx
// BAD: Using Zustand for server state
interface CourseStore {
  courses: Course[];
  loading: boolean;
  fetchCourses: () => Promise<void>;
}

const useCourseStore = create<CourseStore>((set) => ({
  courses: [],
  loading: false,
  fetchCourses: async () => {
    set({ loading: true });
    const res = await fetch('/api/courses');
    const data = await res.json();
    set({ courses: data, loading: false });
  },
}));
// ❌ No caching, no deduplication, no background refetching
```

---

## 6. Zustand for Global Client State

### Rule

Use Zustand ONLY for global client-side state that is NOT server data. Examples:

- UI state (sidebar open/closed, theme)
- Form wizard state
- Multi-step flow state
- Client-side preferences

### Good Example

```tsx
import { create } from 'zustand';

interface UIStore {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  toggleSidebar: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: false,
  theme: 'light',
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setTheme: (theme) => set({ theme }),
}));
```

### Bad Example

```tsx
// BAD: Zustand for server data
import { create } from 'zustand';

interface CourseStore {
  courses: Course[];
  fetchCourses: () => void;
}

// ❌ Should use React Query for this
const useCourseStore = create<CourseStore>((set) => ({
  courses: [],
  fetchCourses: async () => {
    const res = await fetch('/api/courses');
    set({ courses: await res.json() });
  },
}));
```

---

## 7. Axios Instance with Interceptors

### Rule

All HTTP requests MUST go through a single Axios instance defined in `lib/axios.ts`. This instance MUST include:

- Base URL from environment variable
- Request interceptor to attach auth token
- Response interceptor for error handling (401 redirect, logging)
- Timeout configuration

### Good Example

```tsx
// lib/axios.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export { apiClient };
```

### Bad Example

```tsx
// BAD: Direct fetch calls scattered everywhere
async function fetchCourses() {
  const token = localStorage.getItem('token');
  const res = await fetch('http://localhost:3000/api/courses', { // ❌ Hardcoded URL
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

// BAD: Multiple axios instances
const api1 = axios.create({ baseURL: '/api' });
const api2 = axios.create({ baseURL: '/api' }); // ❌ Duplicated
```

---

## 8. Route-Based Code Splitting

### Rule

Use `React.lazy` and `Suspense` for route-level code splitting. Every route/page MUST be lazy-loaded unless it is the entry point.

### Good Example

```tsx
// src/router.tsx
import { createBrowserRouter } from 'react-router-dom';

const CoursesPage = lazy(() => import('@/features/courses/pages/CoursesPage'));
const CourseDetailPage = lazy(() => import('@/features/courses/pages/CourseDetailPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const NotFoundPage = lazy(() => import('@/features/errors/pages/NotFoundPage'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        path: 'dashboard',
        element: (
          <Suspense fallback={<PageSkeleton />}>
            <DashboardPage />
          </Suspense>
        ),
      },
      {
        path: 'courses',
        children: [
          {
            index: true,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <CoursesPage />
              </Suspense>
            ),
          },
          {
            path: ':courseId',
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <CourseDetailPage />
              </Suspense>
            ),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
```

### Bad Example

```tsx
// BAD: Direct imports — no code splitting
import CoursesPage from '@/features/courses/pages/CoursesPage';
import CourseDetailPage from '@/features/courses/pages/CourseDetailPage';
import DashboardPage from '@/features/dashboard/pages/DashboardPage';
// ❌ All components loaded upfront — larger bundle
```

---

## 9. Feature-Based Folder Structure

### Rule

Organize code by feature, not by type. Each feature is self-contained with its own components, hooks, services, and types.

### Structure

```
src/
├── features/
│   ├── courses/
│   │   ├── components/
│   │   │   ├── CourseCard.tsx
│   │   │   ├── CourseList.tsx
│   │   │   └── index.ts
│   │   ├── hooks/
│   │   │   ├── useCourse.ts
│   │   │   ├── useCourseList.ts
│   │   │   └── index.ts
│   │   ├── pages/
│   │   │   ├── CoursesPage.tsx
│   │   │   ├── CourseDetailPage.tsx
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── courseService.ts
│   │   │   └── index.ts
│   │   ├── types/
│   │   │   ├── course.ts
│   │   │   └── index.ts
│   │   └── index.ts
│   ├── auth/
│   ├── dashboard/
│   └── users/
├── lib/
│   ├── axios.ts
│   └── utils.ts
├── stores/
│   ├── uiStore.ts
│   └── index.ts
├── components/
│   ├── ui/          # Shared UI components (Button, Input, Modal)
│   ├── layouts/     # Layout components
│   └── feedback/    # ErrorBoundary, Skeleton, Toast
└── router.tsx
```

### Good Example

```tsx
// ✅ Feature directory with barrel export
// features/courses/index.ts
export { CoursesPage, CourseDetailPage } from './pages';
export { CourseCard, CourseList } from './components';
export { useCourse, useCourseList } from './hooks';
export type { Course, CourseListParams, CreateCourseDto } from './types';
```

### Bad Example

```tsx
// BAD: Type-based folder structure
src/
├── components/
│   ├── CourseCard.tsx
│   ├── CourseList.tsx
│   ├── Header.tsx
│   └── LoginForm.tsx
├── hooks/
│   ├── useCourse.ts
│   └── useAuth.ts
├── pages/
│   ├── CoursesPage.tsx
│   └── LoginPage.tsx
├── services/
│   ├── courseService.ts
│   └── authService.ts
// ❌ Unrelated things mixed together, hard to find code
```

---

## 10. Absolute Imports with @/ Alias

### Rule

All imports MUST use the `@/` alias that maps to `src/`. Relative imports are STRONGLY DISCOURAGED (only allowed for sibling imports within the same directory in rare cases).

### Configuration

```json
// tsconfig.json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

```ts
// vite.config.ts
resolve: {
  alias: {
    '@': path.resolve(__dirname, './src'),
  },
},
```

### Good Example

```tsx
import { Button } from '@/components/ui/Button';
import { useCourse } from '@/features/courses/hooks/useCourse';
import { apiClient } from '@/lib/axios';
import type { Course } from '@/features/courses/types/course';
```

### Bad Example

```tsx
// BAD: Relative imports
import { Button } from '../../../components/ui/Button'; // ❌ Fragile, hard to refactor
import { useCourse } from '../../hooks/useCourse';       // ❌ Unclear depth
```

---

## 11. Barrel Exports

### Rule

Every directory MUST have an `index.ts` barrel file that re-exports all public members. This enables clean imports.

### Good Example

```tsx
// features/courses/components/index.ts
export { CourseCard } from './CourseCard';
export { CourseList } from './CourseList';
export { CourseFilters } from './CourseFilters';

// Usage:
import { CourseCard, CourseList } from '@/features/courses/components';
```

### Bad Example

```tsx
// ❌ No barrel file — deep, ugly imports
import { CourseCard } from '@/features/courses/components/CourseCard';
import { CourseList } from '@/features/courses/components/CourseList';
```

---

## 12. Mobile-First Responsive Design

### Rule

All UI MUST be designed mobile-first. Use Tailwind CSS breakpoints: `sm:`, `md:`, `lg:`, `xl:`. Start with the mobile layout and progressively enhance for larger screens.

### Good Example

```tsx
function CourseGrid({ courses }: CourseGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  );
}
```

### Bad Example

```tsx
// BAD: Desktop-first
<div className="grid grid-cols-4 gap-4 max-sm:grid-cols-1"> // ❌ Wrong breakpoint logic
```

---

## 13. Accessibility

### Rule

All components MUST be accessible. Follow WCAG 2.1 AA standards.

### Requirements

- Use semantic HTML (`<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<button>`, `<a>`)
- All images MUST have `alt` text
- All interactive elements MUST be keyboard navigable
- Use `aria-label`, `aria-labelledby`, `aria-describedby` where visual labels are absent
- Use `aria-expanded`, `aria-controls` for toggle elements
- Use `role` attributes only when semantic HTML is insufficient
- Form inputs MUST have associated `<label>` elements
- Color contrast MUST meet WCAG AA (4.5:1 for normal text, 3:1 for large text)
- Focus indicators MUST be visible (never set `outline: none` without replacement)
- Use `sr-only` utility for screen-reader-only content

### Good Example

```tsx
function SearchInput({ onSearch }: SearchInputProps) {
  return (
    <div role="search">
      <label htmlFor="search-input" className="sr-only">
        Search courses
      </label>
      <input
        id="search-input"
        type="search"
        placeholder="Search courses..."
        onChange={(e) => onSearch(e.target.value)}
        aria-describedby="search-hint"
      />
      <span id="search-hint" className="sr-only">
        Type to filter courses by title or description
      </span>
    </div>
  );
}
```

### Bad Example

```tsx
// BAD: Non-semantic, no labels
<div onClick={handleClick}>Click me</div>          // ❌ Not keyboard accessible
<input placeholder="Search" />                     // ❌ No label
<img src="/logo.png" />                            // ❌ No alt text
<button style={{ outline: 'none' }}>Submit</button> // ❌ Removed focus indicator
```

---

## 14. Error Boundaries

### Rule

Use error boundaries to catch rendering errors and display fallback UI. Wrap each route segment and major feature with an error boundary.

### Good Example

```tsx
// components/feedback/ErrorBoundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorFallback } from './ErrorFallback';
import { logError } from '@/lib/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logError(error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || <ErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

// Usage
<ErrorBoundary>
  <CourseDetailPage />
</ErrorBoundary>
```

### Bad Example

```tsx
// BAD: No error boundary — entire app crashes on error
function App() {
  return (
    <Router>
      <Routes>
        <Route path="/courses" element={<CoursesPage />} /> // ❌ Unprotected
      </Routes>
    </Router>
  );
}
```

---

## 15. Skeleton Loaders

### Rule

All pages and lists MUST show skeleton loaders while data is loading. Never show a blank screen or a generic "Loading..." text.

### Good Example

```tsx
function CourseCardSkeleton() {
  return (
    <div className="animate-pulse rounded-lg border p-4">
      <div className="mb-2 h-4 w-3/4 rounded bg-gray-200" />
      <div className="mb-1 h-3 w-full rounded bg-gray-200" />
      <div className="mb-1 h-3 w-5/6 rounded bg-gray-200" />
      <div className="mt-3 h-8 w-1/3 rounded bg-gray-200" />
    </div>
  );
}

function CourseListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}

// Usage in page
function CoursesPage() {
  const { courses, isLoading } = useCourseList({ page: 1 });

  if (isLoading) return <CourseListSkeleton />;
  return <CourseList courses={courses} />;
}
```

### Bad Example

```tsx
// BAD: Generic loading text
function CoursesPage() {
  const { data, isLoading } = useCourseList();

  if (isLoading) return <div>Loading...</div>; // ❌ Bad UX
  return <CourseList courses={data} />;
}
```

---

## 16. Environment Variables

### Rule

All environment variables MUST be accessed through `import.meta.env` and validated at the app entry point.

### Good Example

```tsx
// lib/env.ts
export const env = {
  apiUrl: import.meta.env.VITE_API_URL as string,
  appName: import.meta.env.VITE_APP_NAME as string,
  sentryDsn: import.meta.env.VITE_SENTRY_DSN as string,
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
} as const;

// Validate required vars at startup
const requiredVars = ['VITE_API_URL'] as const;
for (const key of requiredVars) {
  if (!import.meta.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
}
```

### Bad Example

```tsx
// BAD: No validation, magic strings
const API_URL = 'http://localhost:3000/api'; // ❌ Should be env var
const apiUrl = import.meta.env.REACT_APP_API_URL || ''; // ❌ Wrong prefix (VITE_)
```

---

## 17. No Inline Business Logic

### Rule

Business logic MUST NOT be placed inside components. Extract into services, hooks, or utility functions.

### Good Example

```tsx
// services/courseService.ts
export async function publishCourse(courseId: string): Promise<Course> {
  const { data } = await apiClient.patch(`/courses/${courseId}`, { status: 'published' });
  return data;
}

// Component
function PublishButton({ courseId }: { courseId: string }) {
  const mutation = useMutation({
    mutationFn: () => courseService.publishCourse(courseId),
    onSuccess: () => toast.success('Course published!'),
  });

  return (
    <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
      {mutation.isPending ? 'Publishing...' : 'Publish'}
    </Button>
  );
}
```

### Bad Example

```tsx
// BAD: Business logic in component
function PublishButton({ courseId }: { courseId: string }) {
  const handlePublish = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/courses/${courseId}`, { // ❌ Logic in component
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'published' }),
    });
    if (!res.ok) throw new Error('Failed to publish');
    const data = await res.json();
    if (data.status === 'published') {
      alert('Published!'); // ❌ Alert in business logic
    }
  };

  return <button onClick={handlePublish}>Publish</button>;
}
```

---

## 18. No Secrets in Frontend Code

### Rule

Never hardcode API keys, tokens, or any secrets in the frontend code. Environment variables prefixed with `VITE_` are public and bundled into the build — they are NOT secrets.

### Good Example

```tsx
// ✅ API keys are handled server-side
// Frontend sends request -> Backend uses API key
apiClient.post('/payments/create-intent', { amount });

// ✅ OAuth redirect URLs are public by nature
const OAUTH_REDIRECT_URL = import.meta.env.VITE_OAUTH_REDIRECT_URL;
```

### Bad Example

```tsx
// BAD: Exposed secret in frontend code
const STRIPE_SECRET_KEY = 'sk_live_abc123'; // ❌ Exposed in client bundle
const JWT_SECRET = 'my-super-secret-key';     // ❌ Never do this
const API_KEY = '1234567890abcdef';           // ❌ Publicly visible in source maps
```

---

## 19. No Hardcoded URLs

### Rule

All URLs MUST come from environment variables, configuration objects, or constants. Never hardcode URLs in components.

### Good Example

```tsx
// lib/config.ts
export const config = {
  apiUrl: import.meta.env.VITE_API_URL,
  webUrl: import.meta.env.VITE_WEB_URL,
  stripePublicKey: import.meta.env.VITE_STRIPE_PUBLIC_KEY,
} as const;

// Usage
apiClient.post(`${config.apiUrl}/courses`);
```

### Bad Example

```tsx
fetch('http://localhost:3000/api/courses');      // ❌ Hardcoded
fetch('https://production-api.example.com/api');  // ❌ Hardcoded
```

---

## 20. TypeScript Strict Mode

### Rule

TypeScript MUST be configured with strict mode enabled. All code must be fully typed.

### Configuration

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": false
  }
}
```

### Good Example

```tsx
interface User {
  id: string;
  email: string;
  name?: string; // optional
}

function getUserName(user: User): string {
  return user.name ?? 'Anonymous'; // ✅ Handles undefined
}
```

### Bad Example

```tsx
// BAD: strict mode violations
function getLength(arr) { // ❌ No type — implicit any
  return arr.length;
}

const user: any = { name: 'John' }; // ❌ Using any
```

---

## 21. Component Naming Conventions

### Rule

All component names MUST be PascalCase. The filename MUST match the component name.

### Good Example

```tsx
// CourseCard.tsx
export function CourseCard({ course }: CourseCardProps) { ... }

// CourseList.tsx
export function CourseList({ courses }: CourseListProps) { ... }
```

### Bad Example

```tsx
// courseCard.tsx ❌ Wrong file name
export function courseCard() { ... } // ❌ Wrong function name

// my-component.tsx ❌ Kebab-case
export function MyComponent() { ... } // ❌ Mismatch between file and component
```

---

## 22. File Naming

### Rule

- **Components**: PascalCase (e.g., `CourseCard.tsx`)
- **Hooks**: camelCase with `use` prefix (e.g., `useCourseList.ts`)
- **Utilities**: camelCase (e.g., `formatDate.ts`)
- **Services**: camelCase (e.g., `courseService.ts`)
- **Types**: camelCase (e.g., `course.ts`)
- **Stores**: camelCase (e.g., `uiStore.ts`)
- **Constants**: camelCase (e.g., `constants.ts`)

### Good Example

```
CourseCard.tsx          ✅
useCourseList.ts       ✅
formatDate.ts          ✅
courseService.ts       ✅
course.ts              ✅
uiStore.ts             ✅
```

### Bad Example

```
course-card.tsx        ❌ Kebab-case
CourseService.ts       ❌ PascalCase for non-component
use_course_list.ts     ❌ Snake case
```

---

## 23. Props Interface Naming

### Rule

Props interfaces MUST be named `ComponentNameProps` and defined in the same file as the component (or co-located).

### Good Example

```tsx
// CourseCard.tsx
interface CourseCardProps {
  course: Course;
  onEnroll?: (courseId: string) => void;
  className?: string;
}

export function CourseCard({ course, onEnroll, className }: CourseCardProps) {
  return (
    <div className={className}>
      <h2>{course.title}</h2>
      {onEnroll && <button onClick={() => onEnroll(course.id)}>Enroll</button>}
    </div>
  );
}
```

### Bad Example

```tsx
// ❌ Wrong naming
interface Props { ... }                           // Too generic
interface ICourseCardProps { ... }               // Hungarian notation
interface CourseCardInterface { ... }             // Wrong suffix
function CourseCard(props: { course: Course }) { } // Inline type — not reusable
```

---

## 24. Event Handler Naming

### Rule

Event handlers MUST follow the `handle` + `EventName` pattern. Pass them as `on` + `EventName` prop names.

### Good Example

```tsx
function CourseForm() {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // ...
  };

  const handleTitleChange = (e: ChangeEvent<HTMLInputElement>) => {
    // ...
  };

  return (
    <form onSubmit={handleSubmit}>
      <input onChange={handleTitleChange} />
      <button type="submit">Save</button>
    </form>
  );
}

// For callbacks passed as props:
interface CourseCardProps {
  onEnroll: (courseId: string) => void;
}
```

### Bad Example

```tsx
function CourseForm() {
  const submit = (e) => { ... };      // ❌ Not descriptive
  const onChange = (e) => { ... };     // ❌ Too generic
  const titleChanged = (e) => { ... }; // ❌ Wrong tense

  return <form onSubmit={submit}>...</form>;
}
```

---

## 25. Form Handling Patterns

### Rule

- Use `useActionState` (React 19) for forms when possible
- For complex forms, use React Hook Form with Zod validation
- Always validate both client-side (Zod) and server-side (class-validator)
- Show inline validation errors
- Disable submit button while submitting

### Good Example

```tsx
// With useActionState (React 19)
import { useActionState } from 'react';
import { createCourseAction } from '@/lib/actions/course';

interface CourseFormState {
  errors: Partial<Record<keyof CreateCourseDto, string>>;
  success?: boolean;
}

export function CreateCourseForm() {
  const [state, formAction, isPending] = useActionState<CourseFormState, FormData>(
    createCourseAction,
    { errors: {} },
  );

  return (
    <form action={formAction} noValidate>
      <div>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          name="title"
          required
          aria-invalid={!!state.errors.title}
          aria-describedby={state.errors.title ? 'title-error' : undefined}
        />
        {state.errors.title && (
          <span id="title-error" role="alert">{state.errors.title}</span>
        )}
      </div>
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create Course'}
      </button>
    </form>
  );
}

// With React Hook Form + Zod (for complex forms)
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const courseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().min(10).max(2000),
  price: z.number().positive('Price must be positive'),
});

type CourseFormData = z.infer<typeof courseSchema>;

export function CourseForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormData>({
    resolver: zodResolver(courseSchema),
  });

  const mutation = useMutation({
    mutationFn: (data: CourseFormData) => courseService.create(data),
  });

  const onSubmit: SubmitHandler<CourseFormData> = (data) => {
    mutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div>
        <label htmlFor="title">Title</label>
        <input id="title" {...register('title')} aria-invalid={!!errors.title} />
        {errors.title && <span role="alert">{errors.title.message}</span>}
      </div>
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving...' : 'Save'}
      </button>
    </form>
  );
}
```

### Bad Example

```tsx
// BAD: Uncontrolled, no validation, no accessibility
function CreateCourseForm() {
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    await fetch('/api/courses', { // ❌ Direct fetch
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} /> {/* ❌ No label */}
      <button type="submit">{loading ? '...' : 'Submit'}</button> {/* ❌ No disabled state */}
    </form>
  );
}
```

---

## 26. Never Duplicate Components

### Rule

If a component pattern appears more than once, extract it into a shared component. Check existing components in `src/components/ui/` and `src/components/` before creating new ones.

### Good Example

```tsx
// ✅ Reusable Button component
// src/components/ui/Button.tsx
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', isLoading, children, ...props }: ButtonProps) {
  return (
    <button className={`btn btn-${variant} btn-${size}`} disabled={isLoading || props.disabled} {...props}>
      {isLoading ? <Spinner /> : children}
    </button>
  );
}

// ✅ Used everywhere
import { Button } from '@/components/ui/Button';
```

### Bad Example

```tsx
// ❌ Same button style duplicated across files

// features/courses/components/CourseCard.tsx
<button className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600">Enroll</button>

// features/auth/components/LoginForm.tsx
<button className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600">Login</button>

// features/dashboard/components/ActionPanel.tsx
<button className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600">Save</button>
```

---

## 27. Checklist

Before submitting React code for review, ensure:

- [ ] Component is functional (not a class)
- [ ] No hooks called inside conditions or loops
- [ ] Dependency arrays are exhaustive
- [ ] Custom hooks start with `use`
- [ ] Server state uses React Query, not Zustand
- [ ] Axios instance from `@/lib/axios` used for all HTTP calls
- [ ] Route pages are lazy-loaded with `React.lazy` + `Suspense`
- [ ] Feature-based folder structure is followed
- [ ] Imports use `@/` alias
- [ ] Barrel `index.ts` files exist in every directory
- [ ] Mobile-first responsive design
- [ ] Semantic HTML used; `alt` text on images
- [ ] Keyboard navigation works
- [ ] Error boundary wraps the route/feature
- [ ] Skeleton loaders shown during loading
- [ ] Env vars accessed via `import.meta.env` and validated
- [ ] No business logic in component
- [ ] No secrets or hardcoded URLs
- [ ] TypeScript strict mode violations resolved
- [ ] Props interface named `ComponentNameProps`
- [ ] Event handlers follow `handleEvent` naming
- [ ] Form validation (client + server side)
- [ ] No duplicate components — reused from shared library
- [ ] No `any` types used
- [ ] All `eslint` and `prettier` checks pass
