import { useTrainers } from '@/hooks/use-trainers';
import { Skeleton } from '@/components/ui/Skeleton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { resolveMediaUrl } from '@/lib/format';

const AVATAR_GRADIENTS = [
  'from-brand-500 to-brand-700',
  'from-violet-500 to-violet-700',
  'from-cyan-500 to-sky-600',
  'from-pink-500 to-rose-600',
];

export function TrainersSection() {
  const { data, isLoading, isError } = useTrainers();
  const trainers = data?.data ?? [];

  return (
    <section id="trainers" className="section-pad">
      <div className="container-page">
        <SectionHeading
          eyebrow="Mentors"
          title="Meet our trainers"
          subtitle="Passionate educators committed to your success."
        />

        {isLoading && (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-64 w-full rounded-surface" variant="rectangular" />
            ))}
          </div>
        )}

        {isError && <p className="mt-12 text-center text-slate-500">Failed to load trainers.</p>}

        {!isLoading && !isError && trainers.length === 0 && (
          <p className="mt-12 text-center text-slate-500">Trainer profiles are coming soon.</p>
        )}

        {trainers.length > 0 && (
          <Scroll3D preset="rise" className="mt-12">
            <StaggerGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {trainers.map((trainer, index) => (
                <StaggerItem key={trainer.id}>
                <TiltCard
                  intensity={2.5}
                  lift={18}
                  scale={1.02}
                  className="group relative h-full overflow-hidden rounded-surface border border-slate-200/70 bg-white p-6 text-center shadow-soft transition-shadow duration-300 hover:shadow-lift"
                >
                  <span className="pointer-events-none absolute inset-x-0 -top-16 h-32 bg-gradient-to-b from-brand-50 to-transparent" />

                  <div className="relative">
                    {trainer.image ? (
                      <img
                        src={resolveMediaUrl(trainer.image)}
                        alt={trainer.name}
                        loading="lazy"
                        className="mx-auto h-20 w-20 rounded-full object-cover shadow-lift ring-4 ring-white"
                      />
                    ) : (
                      <div
                        className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br ${
                          AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length]
                        } text-2xl font-bold text-white shadow-lift ring-4 ring-white`}
                      >
                        {trainer.name.charAt(0)}
                      </div>
                    )}

                    <h3 className="mt-4 truncate font-semibold text-slate-900">{trainer.name}</h3>
                    {trainer.specialization && (
                      <p className="mt-1 truncate text-sm font-medium text-brand-600">
                        {trainer.specialization}
                      </p>
                    )}
                    {trainer.experience && (
                      <p className="mt-3 inline-flex rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-500">
                        {trainer.experience}
                      </p>
                    )}
                  </div>
                  </TiltCard>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </Scroll3D>
        )}
      </div>
    </section>
  );
}
