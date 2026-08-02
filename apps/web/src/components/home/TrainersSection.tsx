import { useTrainers } from '@/hooks/use-trainers';
import { Skeleton } from '@/components/ui/Skeleton';

export function TrainersSection() {
  const { data, isLoading, isError } = useTrainers();

  return (
    <section className="section-pad bg-slate-50">
      <div className="container-page">
        <div className="text-center">
          <h2 className="section-title">Meet Our Trainers</h2>
          <p className="section-subtitle">
            Passionate educators committed to your success.
          </p>
        </div>

        {isLoading && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-64 w-full" variant="rectangular" />
            ))}
          </div>
        )}

        {isError && (
          <p className="mt-10 text-center text-slate-500">
            Failed to load trainers.
          </p>
        )}

        {!isLoading && data && data.data.length === 0 && (
          <p className="mt-10 text-center text-slate-500">
            Trainer profiles are coming soon.
          </p>
        )}

        {data && data.data.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {data.data.map((trainer) => (
              <div
                key={trainer.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-2xl font-bold text-brand-700">
                  {trainer.name.charAt(0)}
                </div>
                <h3 className="mt-4 truncate font-semibold text-slate-900">
                  {trainer.name}
                </h3>
                <p className="mt-1 text-sm text-brand-600">
                  {trainer.specialization}
                </p>
                {trainer.experience && (
                  <p className="mt-2 text-xs text-slate-500">
                    {trainer.experience}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
