import { Link } from 'react-router-dom';
import { BundleCard } from '@/components/ui/BundleCard';
import { CourseCardSkeleton } from '@/components/ui/CourseCardSkeleton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { Icon } from '@/components/ui/Icon';
import type { CourseBundle } from '@/types';

interface BundleGridSectionProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  bundles?: CourseBundle[];
  isLoading?: boolean;
  isError?: boolean;
  viewAllTo?: string;
  tone?: 'plain' | 'tinted';
}

export function BundleGridSection({
  title,
  eyebrow,
  subtitle,
  bundles,
  isLoading = false,
  isError = false,
  viewAllTo,
  tone = 'plain',
}: BundleGridSectionProps) {
  const safeBundles = Array.isArray(bundles) ? bundles : [];
  return (
    <section className={`section-pad ${tone === 'tinted' ? 'bg-aurora' : ''}`}>
      <div className="container-page">
        <SectionHeading
          align="left"
          eyebrow={eyebrow}
          title={title}
          subtitle={subtitle}
          action={
            viewAllTo && safeBundles.length > 0 ? (
              <Link to={viewAllTo} className="link-arrow">
                View all
                <Icon name="arrow-right" size={16} />
              </Link>
            ) : undefined
          }
        />

        {isLoading && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <CourseCardSkeleton key={index} />
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="mt-10 py-8 text-center text-slate-500">
            Failed to load bundles. Please try again later.
          </p>
        )}

        {!isLoading && !isError && safeBundles.length === 0 && (
          <p className="mt-10 py-8 text-center text-slate-500">No bundle offers available yet.</p>
        )}

        {!isLoading && safeBundles.length > 0 && (
          <Scroll3D preset="rise" className="mt-10">
            <StaggerGroup
              className="grid gap-6 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3"
              step={0.065}
            >
              {safeBundles.map((bundle) => (
                <StaggerItem key={bundle.id} rotate={8} scaleFrom={0.92} className="h-full">
                  <BundleCard bundle={bundle} />
                </StaggerItem>
              ))}
            </StaggerGroup>
          </Scroll3D>
        )}
      </div>
    </section>
  );
}