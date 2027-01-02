import { Link } from 'react-router-dom';
import { CourseCard } from '@/components/ui/CourseCard';
import { CourseCardSkeleton } from '@/components/ui/CourseCardSkeleton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { Icon } from '@/components/ui/Icon';
import type { CourseCard as CourseCardType } from '@/types';

const SKELETON_COUNT = 6;

interface CourseGridSectionProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  courses?: CourseCardType[];
  isLoading?: boolean;
  isError?: boolean;
  viewAllTo?: string;
  /** Alternates the section background so consecutive grids stay distinct. */
  tone?: 'plain' | 'tinted';
  /** Optional cap on rendered courses (e.g. 1 for Featured Courses). */
  maxItems?: number;
  /** Cards show only title, trainer, price and button. */
  minimalCards?: boolean;
}

export function CourseGridSection({
  title,
  eyebrow,
  subtitle,
  courses,
  isLoading = false,
  isError = false,
  viewAllTo,
  tone = 'plain',
  maxItems,
  minimalCards = false,
}: CourseGridSectionProps) {
  const rawCourses = Array.isArray(courses) ? courses : [];
  const safeCourses =
    typeof maxItems === 'number' && maxItems >= 0
      ? rawCourses.slice(0, maxItems)
      : rawCourses;
  const isSingleCard = maxItems === 1 || (!isLoading && safeCourses.length === 1);
  const gridClass = isSingleCard
    ? 'mx-auto grid max-w-md grid-cols-1 gap-6 [perspective:1200px]'
    : 'grid gap-6 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3';
  const skeletonCount = maxItems === 1 ? 1 : SKELETON_COUNT;

  return (
    <section className={`section-pad ${tone === 'tinted' ? 'bg-aurora' : ''}`}>
      <div className="container-page">
        <SectionHeading
          align={isSingleCard ? 'center' : 'left'}
          eyebrow={eyebrow}
          title={title}
          subtitle={subtitle}
          action={
            viewAllTo && safeCourses.length > 0 ? (
              <Link to={viewAllTo} className="link-arrow">
                View all
                <Icon name="arrow-right" size={16} />
              </Link>
            ) : undefined
          }
        />

        {isLoading && (
          <div className={`mt-10 ${gridClass}`}>
            {Array.from({ length: skeletonCount }).map((_, index) => (
              <CourseCardSkeleton key={index} />
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="mt-10 py-8 text-center text-slate-500">
            Failed to load courses. Please try again later.
          </p>
        )}

        {!isLoading && !isError && safeCourses.length === 0 && (
          <p className="mt-10 py-8 text-center text-slate-500">No courses available yet.</p>
        )}

        {!isLoading && safeCourses.length > 0 && (
          <Scroll3D preset="rise" className="mt-10">
            <StaggerGroup className={gridClass} step={0.065}>
              {safeCourses.map((course) => (
                <StaggerItem key={course.id} rotate={8} scaleFrom={0.92} className="h-full">
                  <CourseCard course={course} minimal={minimalCards} />
                </StaggerItem>
              ))}
            </StaggerGroup>
          </Scroll3D>
        )}
      </div>
    </section>
  );
}
