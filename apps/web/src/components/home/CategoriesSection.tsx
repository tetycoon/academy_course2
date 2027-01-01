import { Link } from 'react-router-dom';
import { useCategories } from '@/hooks/use-categories';
import { Skeleton } from '@/components/ui/Skeleton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon, type IconName } from '@/components/ui/Icon';

/** Maps a category name to an icon + tint. Falls back to the API-supplied icon. */
const CATEGORY_STYLES: Array<{
  match: RegExp;
  icon: IconName;
  tint: string;
  iconTint: string;
}> = [
  { match: /web|frontend|front-end|full.?stack/i, icon: 'code', tint: 'bg-surface-brand', iconTint: 'text-brand-600' },
  { match: /app|mobile|android|ios|flutter/i, icon: 'video', tint: 'bg-surface-cyan', iconTint: 'text-cyan-600' },
  { match: /data|analytic|science|python/i, icon: 'chart', tint: 'bg-surface-violet', iconTint: 'text-violet-600' },
  { match: /\bai\b|machine|ml|deep|intelligence/i, icon: 'brain', tint: 'bg-indigo-50', iconTint: 'text-indigo-600' },
  { match: /security|cyber|ethical/i, icon: 'shield', tint: 'bg-emerald-50', iconTint: 'text-emerald-600' },
  { match: /ui|ux|design|figma/i, icon: 'palette', tint: 'bg-surface-pink', iconTint: 'text-pink-600' },
  { match: /business|market|management|finance/i, icon: 'briefcase', tint: 'bg-amber-50', iconTint: 'text-amber-600' },
  { match: /cloud|devops|aws|azure/i, icon: 'cloud', tint: 'bg-sky-50', iconTint: 'text-sky-600' },
];

function styleFor(name: string) {
  return (
    CATEGORY_STYLES.find((style) => style.match.test(name)) ?? {
      icon: 'book' as IconName,
      tint: 'bg-slate-100',
      iconTint: 'text-slate-600',
    }
  );
}

export function CategoriesSection() {
  const { data, isLoading, isError } = useCategories();
  const categories = data?.data ?? [];

  return (
    <section id="categories" className="section-pad bg-aurora">
      <div className="container-page">
        <SectionHeading
          eyebrow="Browse"
          title="Explore categories"
          subtitle="Find the right track for your career goals."
        />

        {isLoading && (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-surface" variant="rectangular" />
            ))}
          </div>
        )}

        {isError && <p className="mt-12 text-center text-slate-500">Failed to load categories.</p>}

        {!isLoading && !isError && categories.length === 0 && (
          <p className="mt-12 text-center text-slate-500">Categories are being added soon.</p>
        )}

        {categories.length > 0 && (
          <Scroll3D preset="swing" className="mt-12">
            <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
              const style = styleFor(category.name);
              return (
                <StaggerItem key={category.id}>
                  <TiltCard intensity={4} lift={5} scale={1.02} className="h-full">
                    <Link
                      to={`/courses?category=${category.id}`}
                      className="group flex h-full items-center gap-4 rounded-surface border border-slate-200/70 bg-white p-5 shadow-soft transition-[border-color,box-shadow] duration-300 hover:border-brand-200 hover:shadow-lift"
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-panel ${style.tint} ${style.iconTint} text-xl transition-transform duration-300 group-hover:[transform:translateZ(15px)]`}
                      >
                        {category.icon && category.icon.trim().length <= 3 ? (
                          <span aria-hidden="true">{category.icon}</span>
                        ) : (
                          <Icon name={style.icon} size={22} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-900 transition-colors group-hover:text-brand-700">
                          {category.name}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {category._count?.courses ?? 0} courses
                        </p>
                      </div>
                      <Icon
                        name="arrow-right"
                        size={18}
                        className="ml-auto shrink-0 text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-brand-500"
                      />
                    </Link>
                  </TiltCard>
                </StaggerItem>
                );
              })}
            </StaggerGroup>
          </Scroll3D>
        )}
      </div>
    </section>
  );
}
