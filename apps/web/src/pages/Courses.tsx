import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCourseList } from '@/hooks/use-courses';
import { useCategories } from '@/hooks/use-categories';
import { CourseCard } from '@/components/ui/CourseCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Seo } from '@/components/ui/Seo';
import type { CourseSort } from '@/types';

const PAGE_SIZE = 9;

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

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const sort: CourseSort = ['popular', 'price-asc', 'price-desc'].includes(
    sortParam ?? '',
  )
    ? (sortParam as CourseSort)
    : 'newest';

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

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
  };

  const handleCategoryChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = new URLSearchParams(searchParams);
    if (event.target.value) {
      next.set('category', event.target.value);
    } else {
      next.delete('category');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSortChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = new URLSearchParams(searchParams);
    if (event.target.value) {
      next.set('sort', event.target.value);
    } else {
      next.delete('sort');
    }
    setSearchParams(next, { replace: true });
  };

  const meta = courses.data?.meta;
  const pageCount = meta?.pageCount ?? 0;

  const pageButtons = useMemo(() => {
    if (pageCount <= 1) {
      return [];
    }
    const buttons = new Set<number>([1, pageCount, page - 1, page, page + 1]);
    return Array.from(buttons)
      .filter((value) => value >= 1 && value <= pageCount)
      .sort((a, b) => a - b);
  }, [page, pageCount]);

  return (
    <>
      <Seo
        title="All Courses — Antony Online Courses"
        description="Browse our catalog of expert-led online courses. Search, filter by category and enroll today."
      />
      <div className="min-h-[calc(100vh-4rem)] bg-aurora">
      <div className="container-page py-12 sm:py-16">
        <div className="mb-10 max-w-2xl">
          <span className="inline-flex rounded-full border border-brand-100 bg-white/80 px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            Find your next skill
          </span>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            All Courses
          </h1>
          <p className="mt-2 text-slate-500">
            Search, filter and find the course that fits your goals.
          </p>
        </div>

        <div className="surface-glass mb-10 grid gap-4 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="course-search" className="sr-only">
              Search courses
            </label>
            <input
              id="course-search"
              type="text"
              value={search}
              onChange={handleSearchChange}
              placeholder="Search courses..."
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="course-category" className="sr-only">
              Category
            </label>
            <select
              id="course-category"
              value={categoryId}
              onChange={handleCategoryChange}
              className="input-base"
            >
              <option value="">All categories</option>
              {categories.data?.data.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-sort" className="sr-only">
              Sort by
            </label>
            <select
              id="course-sort"
              value={sort}
              onChange={handleSortChange}
              className="input-base"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {courses.isLoading && (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: PAGE_SIZE }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-slate-200"
              >
                <Skeleton className="h-44 w-full" variant="rectangular" />
                <div className="p-5">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="mt-2 h-4 w-full" />
                  <Skeleton className="mt-1 h-4 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {courses.isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-red-700">
              Failed to load courses. Please try again later.
            </p>
          </div>
        )}

        {!courses.isLoading && !courses.isError && courses.data?.data.length === 0 && (
          <div className="rounded-xl border border-slate-200 p-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900">
              No courses found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search or filter selections.
            </p>
          </div>
        )}

        {!courses.isLoading && courses.data && courses.data.data.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.data.data.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}

        {pageCount > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-10 flex items-center justify-center gap-2"
          >
            {pageButtons.map((buttonPage) => {
              const isGap =
                buttonPage !== pageButtons[0] &&
                buttonPage - 1 !== pageButtons[pageButtons.indexOf(buttonPage) - 1];
              if (isGap) {
                return (
                  <span
                    key={`gap-${buttonPage}`}
                    className="px-1 text-slate-400"
                  >
                    &hellip;
                  </span>
                );
              }
              return (
                <button
                  key={buttonPage}
                  type="button"
                  onClick={() => setPage(buttonPage)}
                  aria-current={buttonPage === page ? 'page' : undefined}
                  className={`min-w-10 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    buttonPage === page
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {buttonPage}
                </button>
              );
            })}
          </nav>
        )}
      </div>
      </div>
    </>
  );
}
