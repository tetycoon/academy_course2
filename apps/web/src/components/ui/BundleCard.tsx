import { Link } from 'react-router-dom';
import type { CourseBundle } from '@/types';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { resolveMediaUrl } from '@/lib/format';

interface BundleCardProps {
  bundle: CourseBundle;
}

const COVER_GRADIENTS = [
  'from-brand-600 via-indigo-600 to-violet-600',
  'from-fuchsia-600 via-pink-600 to-rose-600',
  'from-emerald-500 via-teal-600 to-cyan-600',
  'from-amber-500 via-orange-600 to-rose-600',
];

function gradientFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash + id.charCodeAt(index)) % 997;
  }
  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

export function BundleCard({ bundle }: BundleCardProps) {
  const offerRatio =
    Number(bundle.originalPrice) > 0
      ? Math.round((1 - Number(bundle.offerPrice) / Number(bundle.originalPrice)) * 100)
      : 0;

  return (
    <TiltCard intensity={4} lift={8} scale={1.03} glare className="h-full rounded-surface">
      <Link
        to={`/bundles/${bundle.slug}`}
        className="group relative flex h-full flex-col overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-soft transition-[box-shadow,border-color] duration-300 hover:border-brand-200 hover:shadow-[0_24px_50px_rgba(37,99,235,0.16)]"
      >
        {/* ---------- Cover ---------- */}
        <div
          className={`relative overflow-hidden bg-gradient-to-br ${gradientFor(bundle.id)} h-44 sm:h-48 depth-2`}
        >
          {bundle.banner ? (
            <img
              src={resolveMediaUrl(bundle.banner)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-emphasized group-hover:scale-[1.06]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-6">
              <span className="line-clamp-3 text-center text-lg font-bold leading-tight text-white/95">
                {bundle.name}
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-white/10" />

          {offerRatio > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-soft">
              {offerRatio}% off
            </span>
          )}

          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-700 shadow-soft backdrop-blur">
            <Icon name="layers" size={12} />
            Bundle
          </span>
        </div>

        {/* ---------- Body ---------- */}
        <div className="relative z-10 flex flex-1 flex-col p-5 depth-1">
          <h3 className="line-clamp-2 text-base font-semibold leading-6 text-slate-900 transition-colors group-hover:text-brand-700">
            {bundle.name}
          </h3>

          {bundle.description && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{bundle.description}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(bundle.items ?? []).slice(0, 3).map((item) => (
              <span
                key={item.id}
                className="max-w-full truncate rounded-soft bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600"
              >
                {item.course?.title}
              </span>
            ))}
            {(bundle.items ?? []).length > 3 && (
              <span className="rounded-soft bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500">
                +{(bundle.items ?? []).length - 3} more
              </span>
            )}
          </div>

          <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="min-w-0">
              <p className="flex items-baseline gap-2">
                <Price value={bundle.offerPrice} className="text-lg text-brand-700" />
                <Price value={bundle.originalPrice} className="text-xs text-slate-400 line-through" />
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-soft bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition-all duration-300 group-hover:bg-brand-600 group-hover:text-white depth-3">
              View offer
              <Icon
                name="arrow-right"
                size={14}
                className="transition-transform duration-300 group-hover:translate-x-0.5"
              />
            </span>
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}