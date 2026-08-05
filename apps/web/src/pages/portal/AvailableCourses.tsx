import { useState } from 'react';
import { CourseCard } from '@/components/ui/CourseCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCourseList } from '@/hooks/use-courses';
import type { CourseSort } from '@/types';

export default function AvailableCourses() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CourseSort>('newest');

  const courses = useCourseList({
    page: 1,
    pageSize: 24,
    search: search || undefined,
    sort,
  });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Available Courses
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Explore new courses to boost your skills.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search courses…"
            className="input-base w-64"
          />
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as CourseSort)}
            className="input-base w-36"
          >
            <option value="newest">Newest</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>
      </section>

      {courses.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-80 w-full rounded-2xl" />
          ))}
        </div>
      ) : courses.data && courses.data.data.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses.data.data.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
          No courses found.
        </p>
      )}
    </div>
  );
}
