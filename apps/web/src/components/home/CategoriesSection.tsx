import { Link } from 'react-router-dom';
import { useCategories } from '@/hooks/use-categories';
import { Skeleton } from '@/components/ui/Skeleton';

export function CategoriesSection() {
  const { data, isLoading, isError } = useCategories();

  return (
    <section id="categories" className="section-pad bg-slate-50">
      <div className="container-page">
        <div className="text-center">
          <h2 className="section-title">Explore Categories</h2>
          <p className="section-subtitle">
            Find the right track for your career goals.
          </p>
        </div>

        {isLoading && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" variant="rectangular" />
            ))}
          </div>
        )}

        {isError && (
          <p className="mt-10 text-center text-slate-500">
            Failed to load categories.
          </p>
        )}

        {!isLoading && data && data.data.length === 0 && (
          <p className="mt-10 text-center text-slate-500">
            Categories are being added soon.
          </p>
        )}

        {data && data.data.length > 0 && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((category) => (
              <Link
                key={category.id}
                to={`/courses?category=${category.id}`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-2xl text-brand-600">
                  {category.icon || '•'}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-900 transition-colors group-hover:text-brand-700">
                    {category.name}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {category._count?.courses ?? 0} courses
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
