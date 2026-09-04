import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useBundleBySlug } from '@/hooks/use-bundles';
import { Price } from '@/components/ui/Price';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { resolveMediaUrl } from '@/lib/format';
import Checkout from '@/pages/Checkout';
import { Modal } from '@/components/ui/Modal';

export default function BundleDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: bundle, isLoading, isError } = useBundleBySlug(slug);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-aurora">
        <div className="container-page py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
            <div>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-5 h-12 w-3/4" />
              <Skeleton className="mt-4 h-5 w-full" />
              <Skeleton className="mt-8 h-12 w-52 rounded-soft" variant="rectangular" />
            </div>
            <Skeleton className="aspect-[4/3] w-full rounded-hero" variant="rectangular" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !bundle) {
    return (
      <div className="container-page py-28 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-panel bg-slate-50 text-slate-400">
          <Icon name="search" size={28} />
        </span>
        <h1 className="mt-6 text-2xl font-bold text-slate-900">Bundle not found</h1>
        <p className="mt-2 text-slate-500">
          The bundle you are looking for does not exist or has been removed.
        </p>
        <Link to="/bundles" className="btn-primary mt-8 px-6 py-3">
          Browse all bundles
          <Icon name="arrow-right" size={16} />
        </Link>
      </div>
    );
  }

  const savings = Number(bundle.originalPrice) - Number(bundle.offerPrice);
  const hasCertificate = bundle.items.some((item) => item.plan.certAvailable);

  return (
    <>
      <Seo
        title={`${bundle.name} — Tech Tycoon Academy`}
        description={bundle.description ?? undefined}
      />

      {/* ================= Hero ================= */}
      <section className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-violet-200/20 blur-3xl" />

        <div className="container-page relative grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.8fr)] lg:gap-14">
          <Reveal className="min-w-0">
            <span className="eyebrow">
              <Icon name="layers" size={14} />
              Course bundle
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-[-0.035em] text-slate-900 sm:text-5xl">
              {bundle.name}
            </h1>

            {bundle.description && (
              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                {bundle.description}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setIsCheckoutOpen(true)} className="btn-primary px-6 py-3 text-base">
                Enroll now
                <Icon name="arrow-right" size={16} />
              </button>
              <span className="inline-flex items-center gap-2 rounded-soft bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700">
                <Icon name="check" size={14} />
                {bundle.items.length} {bundle.items.length === 1 ? 'course' : 'courses'} included
              </span>
              {hasCertificate && (
                <span className="inline-flex items-center gap-2 rounded-soft bg-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-700">
                  <Icon name="award" size={14} />
                  Certificates
                </span>
              )}
            </div>
          </Reveal>

          <Reveal delay={0.08} className="w-full">
            <div className="relative w-full lg:ml-auto lg:max-w-md">
              <div className="card-elevated overflow-hidden">
                <div className="relative h-52 w-full overflow-hidden bg-gradient-brand sm:h-60">
                  {bundle.banner ? (
                    <img src={resolveMediaUrl(bundle.banner)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-8">
                      <span className="max-w-md text-center text-2xl font-bold leading-snug text-white/95">
                        {bundle.name}
                      </span>
                    </div>
                  )}
                  {savings > 0 && (
                    <span className="absolute left-4 top-4 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-soft">
                      Save <Price value={savings} />
                    </span>
                  )}
                </div>

                <div className="p-5 sm:p-7">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Bundle price</p>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <Price value={bundle.offerPrice} className="text-4xl font-extrabold text-brand-700" />
                    <Price value={bundle.originalPrice} className="text-lg text-slate-400 line-through" />
                  </div>

                  {bundle.validity && (
                    <p className="mt-2 text-sm text-slate-500">
                      Lifetime access to the materials for {bundle.validity} {bundle.validity === 1 ? 'month' : 'months'}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsCheckoutOpen(true)}
                    className="btn-primary mt-6 w-full py-3.5 text-base"
                  >
                    Get this bundle
                    <Icon name="arrow-right" size={16} />
                  </button>

                  {bundle.features && bundle.features.length > 0 && (
                    <ul className="mt-6 space-y-2.5 border-t border-slate-200/70 pt-5 text-sm text-slate-600">
                      {bundle.features.slice(0, 6).map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Icon name="check-circle" size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= What's included ================= */}
      <section className="section-pad bg-aurora">
        <div className="container-page">
          <Reveal>
            <span className="eyebrow">What you get</span>
            <h2 className="mt-4 text-3xl font-bold tracking-[-0.025em] text-slate-900 sm:text-4xl">
              Courses in this bundle
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">
              One payment unlocks plan-level access to each course below.
            </p>
          </Reveal>

          <div className="mt-10 space-y-4">
            {bundle.items.map((item, index) => (
              <Reveal key={item.id} delay={Math.min(index, 5) * 0.05}>
                <Link
                  to={`/courses/${item.course.slug}`}
                  className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-surface border border-slate-200/70 bg-white p-4 shadow-soft transition-[box-shadow,border-color] duration-300 hover:border-brand-200 hover:shadow-[0_18px_40px_rgba(37,99,235,0.12)] sm:gap-5 sm:p-5"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-panel bg-brand-50 text-sm font-bold text-brand-700">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900 group-hover:text-brand-700">
                      {item.course.title}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Icon name="layers" size={12} />
                        {item.plan.planName}
                      </span>
                      {item.course.duration && (
                        <span className="inline-flex items-center gap-1">
                          <Icon name="calendar" size={12} />
                          {item.course.duration}
                        </span>
                      )}
                      {item.plan.certAvailable && (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <Icon name="award" size={12} />
                          Certificate
                        </span>
                      )}
                    </span>
                  </span>
                  <Icon
                    name="arrow-right"
                    size={16}
                    className="shrink-0 text-slate-300 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-brand-600"
                  />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Modal open={isCheckoutOpen} onClose={() => setIsCheckoutOpen(false)} title="Complete your enrollment" maxWidth="max-w-6xl">
        <Checkout purchaseKind="bundle" purchaseSlug={bundle.slug} embedded onClose={() => setIsCheckoutOpen(false)} />
      </Modal>
    </>
  );
}
