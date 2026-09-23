import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useBundles } from '@/hooks/use-bundles';
import { BundleCard } from '@/components/ui/BundleCard';
import { CourseCardSkeleton } from '@/components/ui/CourseCardSkeleton';
import { Seo } from '@/components/ui/Seo';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const PAGE_SIZE = 9;
const SEARCH_DEBOUNCE_MS = 250;

export default function Bundles() {
  const reducedMotion = useReducedMotion();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const bundles = useBundles();

  useEffect(() => {
    setPage(1);
  }, [search]);

  const items = useMemo(() => {
    const list = Array.isArray(bundles.data) ? bundles.data : [];
    const filtered = search.trim()
      ? list.filter(
          (bundle) =>
            (bundle.name ?? '').toLowerCase().includes(search.trim().toLowerCase()) ||
            (bundle.description ?? '').toLowerCase().includes(search.trim().toLowerCase()),
        )
      : list;
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [bundles.data, search, page]);

  const total = useMemo(() => {
    const list = Array.isArray(bundles.data) ? bundles.data : [];
    if (search.trim()) {
      return list.filter(
        (bundle) =>
          (bundle.name ?? '').toLowerCase().includes(search.trim().toLowerCase()) ||
          (bundle.description ?? '').toLowerCase().includes(search.trim().toLowerCase()),
      ).length;
    }
    return list.length;
  }, [bundles.data, search]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageButtons = useMemo(() => {
    if (pageCount <= 1) return [];
    const buttons = new Set<number>([1, pageCount, page - 1, page, page + 1]);
    return Array.from(buttons)
      .filter((value) => value >= 1 && value <= pageCount)
      .sort((a, b) => a - b);
  }, [page, pageCount]);

  const goToPage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <>
      <Seo
        title="Course Bundles — Tech Tycoon Academy"
        description="Save more with combined course offers. Pick a bundle of related skills at a single offer price."
      />

      <section className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-violet-200/20 blur-3xl" />

        <div className="container-page relative py-10 sm:py-12">
          <Reveal className="max-w-2xl">
            <span className="eyebrow">
              <Icon name="sparkles" size={14} />
              Save while you learn
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-[-0.035em] text-slate-900 sm:text-5xl">
              Course bundles
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Related skills, one price. Bundle a set of courses together and unlock everything at a
              single offer price.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="bg-aurora pb-12 sm:pb-16">
        <div className="container-page">
          <div className="relative sm:-mt-5">
            <div className="relative">
              <label htmlFor="bundle-search" className="sr-only">
                Search bundles
              </label>
              <Icon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="bundle-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search bundles…"
                className="input-base py-3 pl-11"
              />
            </div>
          </div>

          <div className="mt-6">
            <p className="text-sm text-slate-500" aria-live="polite">
              {bundles.isLoading ? (
                'Loading bundles…'
              ) : (
                <>
                  <span className="font-semibold text-slate-900">{total}</span>{' '}
                  {total === 1 ? 'bundle' : 'bundles'}
                  {search.trim() && (
                    <>
                      {' '}
                      matching <span className="font-medium text-slate-700">“{search.trim()}”</span>
                    </>
                  )}
                </>
              )}
            </p>
          </div>

          {bundles.isLoading && (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <CourseCardSkeleton key={index} />
              ))}
            </div>
          )}

          {bundles.isError && (
            <div className="mt-5 rounded-panel border border-red-200 bg-red-50 p-8 text-center">
              <p className="font-medium text-red-700">
                Failed to load bundles. Please try again later.
              </p>
            </div>
          )}

          {!bundles.isLoading && !bundles.isError && items.length === 0 && (
            <div className="mt-5 rounded-surface border border-slate-200/70 bg-white p-10 text-center shadow-soft sm:p-12">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-400">
                <Icon name="layers" size={26} />
              </span>
              <h2 className="mt-5 text-lg font-semibold text-slate-900">No bundles found</h2>
              <p className="mt-2 text-sm text-slate-500">
                Try adjusting your search, or check back soon for new offers.
              </p>
            </div>
          )}

          {!bundles.isLoading && items.length > 0 && (
            <div className="mt-5 grid gap-5 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {items.map((bundle, index) => (
                  <motion.div
                    key={bundle.id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? false : { opacity: 0, y: 40, rotateX: 8 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.5,
                      delay: reducedMotion ? 0 : Math.min(index, 8) * 0.055,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="h-full"
                  >
                    <BundleCard bundle={bundle} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="btn-secondary h-10 w-10 rounded-full p-0 disabled:opacity-40"
                aria-label="Previous page"
              >
                <Icon name="arrow-right" size={16} className="rotate-180" />
              </button>

              {pageButtons.map((buttonPage, index) => {
                const previous = pageButtons[index - 1];
                const showGap = previous !== undefined && buttonPage - previous > 1;

                return (
                  <span key={buttonPage} className="flex items-center gap-2">
                    {showGap && <span className="px-1 text-slate-400">&hellip;</span>}
                    <button
                      type="button"
                      onClick={() => goToPage(buttonPage)}
                      aria-current={buttonPage === page ? 'page' : undefined}
                      className={`h-10 min-w-10 rounded-full px-3 text-sm font-semibold transition-all duration-200 ${
                        buttonPage === page
                          ? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
                      }`}
                    >
                      {buttonPage}
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                onClick={() => goToPage(Math.min(pageCount, page + 1))}
                disabled={page === pageCount}
                className="btn-secondary h-10 w-10 rounded-full p-0 disabled:opacity-40"
                aria-label="Next page"
              >
                <Icon name="arrow-right" size={16} />
              </button>
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
