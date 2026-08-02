import { Link } from 'react-router-dom';
import type { CourseCard as CourseCardType } from '@/types';
import { Price } from './Price';

interface CourseCardProps {
  course: CourseCardType;
}

export function CourseCard({ course }: CourseCardProps) {
  const minPrice = course.plans.length
    ? Math.min(...course.plans.map((plan) => Number(plan.price)))
    : 0;

  return (
    <Link
      to={`/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-brand-600 to-indigo-700">
        {course.banner ? (
          <img
            src={course.banner}
            alt={course.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6">
            <span className="text-center text-lg font-bold text-white/90">
              {course.title}
            </span>
          </div>
        )}
        {course.category && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-brand-700">
            {course.category.name}
          </span>
        )}
        {course.isFree && (
          <span className="absolute right-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white">
            Free
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-brand-700">
          {course.title}
        </h3>
        {course.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
            {course.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-slate-500">
              {course.trainer
                ? course.trainer.name
                : 'Expert trainer'}
            </p>
            <Price value={minPrice} isFree={course.isFree} className="text-base" />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>{course._count?.enrollments ?? 0} students</span>
            {course.duration && <span>{course.duration}</span>}
          </div>
        </div>
      </div>
    </Link>
  );
}
