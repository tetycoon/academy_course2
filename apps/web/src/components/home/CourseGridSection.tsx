import { Link } from 'react-router-dom';
import { CourseCard } from '@/components/ui/CourseCard';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CourseCard as CourseCardType } from '@/types';

const SKELETON_COUNT = 6;

interface CourseGridSectionProps {
  title: string;
  subtitle?: string;
  courses?: CourseCardType[];
  isLoading?: boolean;
  isError?: boolean;
  viewAllTo?: string;
}

export function CourseGridSection({
  title,
  subtitle,
  courses = [],
  isLoading = false,
  isError = false,
  viewAllTo,
}: CourseGridSectionProps) {
  return (
    <section className="section-pad">
      <div className="container-page">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">{title}</h2>
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          {viewAllTo && courses.length > 0 && (
            <Link
              to={viewAllTo}
              className="shrink-0 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700"
            >
              View all &rarr;
            </Link>
          )}
        </div>

        {isLoading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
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

        {!isLoading && isError && (
          <p className="py-8 text-center text-slate-500">
            Failed to load courses. Please try again later.
          </p>
        )}

        {!isLoading && !isError && courses.length === 0 && (
          <p className="py-8 text-center text-slate-500">
            No courses available yet.
          </p>
        )}

        {!isLoading && courses.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
