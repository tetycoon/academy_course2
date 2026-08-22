import { useEffect, useState } from 'react';
import { CourseCard } from '@/components/ui/CourseCard';
import { CourseCardSkeleton } from '@/components/ui/CourseCardSkeleton';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { useCourseList } from '@/hooks/use-courses';
import type { CourseSort } from '@/types';

const SEARCH_DEBOUNCE_MS = 250;

export default function AvailableCourses() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CourseSort>('newest');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const courses = useCourseList({
    page: 1,
    pageSize: 24,
    search: search || undefined,
    sort,
  });

  const items = courses.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Available courses"
        description="Explore new courses to boost your skills."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <label htmlFor="portal-course-search" className="sr-only">
                Search courses
              </label>
              <Icon
                name="search"
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="portal-course-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search courses…"
                className="input-base w-full pl-10 sm:w-64"
              />
            </div>
            <label htmlFor="portal-course-sort" className="sr-only">
              Sort courses
            </label>
            <select
              id="portal-course-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as CourseSort)}
              className="input-base w-40"
            >
              <option value="newest">Newest</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        }
      />

      {courses.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <CourseCardSkeleton key={index} />
          ))}
        </div>
      ) : items.length > 0 ? (
        <StaggerGroup
          className="grid gap-5 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          step={0.055}
        >
          {items.map((course) => (
            <StaggerItem key={course.id} rotate={8} className="h-full">
              <CourseCard course={course} compact />
            </StaggerItem>
          ))}
        </StaggerGroup>
      ) : (
        <div className="card-surface p-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
            <Icon name="search" size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold text-slate-900">No courses found</p>
          <p className="mt-1.5 text-sm text-slate-500">Try a different search term.</p>
        </div>
      )}
    </div>
  );
}
