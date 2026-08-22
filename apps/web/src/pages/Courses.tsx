import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCourseList } from '@/hooks/use-courses';
import { useCategories } from '@/hooks/use-categories';
import { CourseCard } from '@/components/ui/CourseCard';
import { CourseCardSkeleton } from '@/components/ui/CourseCardSkeleton';
import { Seo } from '@/components/ui/Seo';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import type { CourseSort } from '@/types';

const PAGE_SIZE = 9;
const SEARCH_DEBOUNCE_MS = 250;

const SORT_OPTIONS: Array<{ value: CourseSort; label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

export default function Courses() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryId = searchParams.get('category') ?? '';
  const sortParam = searchParams.get('sort');
  const reducedMotion = useReducedMotion();

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const sort: CourseSort = ['popular', 'price-asc', 'price-desc'].includes(sortParam ?? '')
    ? (sortParam as CourseSort)
    : 'newest';

  // Debounce typing so a fast typist doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const categories = useCategories();
  const courses = useCourseList({
    page,
    pageSize: PAGE_SIZE,
    categoryId: categoryId || undefined,
    search: search.trim() || undefined,
    sort,
  });

  useEffect(() => {
    setPage(1);
  }, [categoryId, search, sort]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const meta = courses.data?.meta;
  const pageCount = meta?.pageCount ?? 0;
  const total = meta?.total ?? 0;
  const items = courses.data?.data ?? [];
  const categoryList = categories.data?.data ?? [];
  const activeCategory = categoryList.find((category) => category.id === categoryId);
  const hasFilters = Boolean(categoryId || search.trim());

  const pageButtons = useMemo(() => {
    if (pageCount <= 1) return [];
    const buttons = new Set<number>([1, pageCount, page - 1, page, page + 1]);
    return Array.from(buttons)
      .filter((value) => value >= 1 && value <= pageCount)
      .sort((a, b) => a - b);
  }, [page, pageCount]);

  const goToPage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <>
      <Seo
        title="All Courses — Antony Online Courses"
        description="Browse our catalog of expert-led online courses. Search, filter by category and enroll today."
      />

      {/* ---------------- Header band ---------------- */}
      <section className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-violet-200/20 blur-3xl" />

        <div className="container-page relative py-14 sm:py-16">
          <Reveal className="max-w-2xl">
            <span className="eyebrow">
              <Icon name="sparkles" size={14} />
              Find your next skill
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-[-0.035em] text-slate-900 sm:text-5xl">
              All courses
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Search, filter and find the course that fits your goals — every one taught live by a
              working professional.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="bg-aurora pb-20">
        <div className="container-page">
          {/* ---------------- Filter bar ---------------- */}
          <div className="card-glass -mt-8 relative z-10 p-4 sm:p-5">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="relative">
                <label htmlFor="course-search" className="sr-only">
                  Search courses
                </label>
                <Icon
                  name="search"
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="course-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search courses, topics or trainers…"
                  className="input-base py-3 pl-11"
                />
              </div>

              <div className="flex items-center gap-3">
                <label htmlFor="course-sort" className="sr-only">
                  Sort by
                </label>
                <select
                  id="course-sort"
                  value={sort}
                  onChange={(event) => setParam('sort', event.target.value)}
                  className="input-base py-3 lg:w-56"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category chips */}
            {categoryList.length > 0 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Filter by category">
                <button
                  type="button"
                  onClick={() => setParam('category', '')}
                  aria-pressed={!categoryId}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                    !categoryId
                      ? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
                  }`}
                >
                  All categories
                </button>
                {categoryList.map((category) => {
                  const isActive = category.id === categoryId;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setParam('category', isActive ? '' : category.id)}
                      aria-pressed={isActive}
                      className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
                      }`}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ---------------- Result summary ---------------- */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500" aria-live="polite">
              {courses.isLoading ? (
                'Loading courses…'
              ) : (
                <>
                  <span className="font-semibold text-slate-900">{total}</span>{' '}
                  {total === 1 ? 'course' : 'courses'}
                  {activeCategory && (
                    <>
                      {' '}
                      in <span className="font-medium text-brand-700">{activeCategory.name}</span>
                    </>
                  )}
                  {search.trim() && (
                    <>
                      {' '}
                      matching <span className="font-medium text-slate-700">“{search.trim()}”</span>
                    </>
                  )}
                </>
              )}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setParam('category', '');
                }}
                className="link-arrow"
              >
                Clear filters
                <Icon name="x" size={14} />
              </button>
            )}
          </div>

          {/* ---------------- Grid ---------------- */}
          {courses.isLoading && (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: PAGE_SIZE }).map((_, index) => (
                <CourseCardSkeleton key={index} />
              ))}
            </div>
          )}

          {courses.isError && (
            <div className="mt-6 rounded-panel border border-red-200 bg-red-50 p-8 text-center">
              <p className="font-medium text-red-700">
                Failed to load courses. Please try again later.
              </p>
            </div>
          )}

          {!courses.isLoading && !courses.isError && items.length === 0 && (
            <div className="mt-6 rounded-surface border border-slate-200/70 bg-white p-14 text-center shadow-soft">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-400">
                <Icon name="search" size={26} />
              </span>
              <h2 className="mt-5 text-lg font-semibold text-slate-900">No courses found</h2>
              <p className="mt-2 text-sm text-slate-500">
                Try adjusting your search or filter selections.
              </p>
            </div>
          )}

          {!courses.isLoading && items.length > 0 && (
            <div className="mt-6 grid gap-6 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {items.map((course, index) => (
                  <motion.div
                    key={course.id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? false : { opacity: 0, y: 40, rotateX: 8 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.5,
                      delay: reducedMotion ? 0 : Math.min(index, 8) * 0.055,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="h-full"
                  >
                    <CourseCard course={course} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* ---------------- Pagination ---------------- */}
          {pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="btn-secondary h-10 w-10 rounded-full p-0 disabled:opacity-40"
                aria-label="Previous page"
              >
                <Icon name="arrow-right" size={16} className="rotate-180" />
              </button>

              {pageButtons.map((buttonPage, index) => {
                const previous = pageButtons[index - 1];
                const showGap = previous !== undefined && buttonPage - previous > 1;

                return (
                  <span key={buttonPage} className="flex items-center gap-2">
                    {showGap && <span className="px-1 text-slate-400">&hellip;</span>}
                    <button
                      type="button"
                      onClick={() => goToPage(buttonPage)}
                      aria-current={buttonPage === page ? 'page' : undefined}
                      className={`h-10 min-w-10 rounded-full px-3 text-sm font-semibold transition-all duration-200 ${
                        buttonPage === page
                          ? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
                      }`}
                    >
                      {buttonPage}
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                onClick={() => goToPage(Math.min(pageCount, page + 1))}
                disabled={page === pageCount}
                className="btn-secondary h-10 w-10 rounded-full p-0 disabled:opacity-40"
                aria-label="Next page"
              >
                <Icon name="arrow-right" size={16} />
              </button>
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
