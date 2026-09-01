import { Icon } from '@/components/ui/Icon';
import type { PaginationMeta } from '@/types';

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

export function Pagination({ meta, onPageChange }: PaginationProps) {
  if (meta.pageCount <= 1) {
    return null;
  }

  const pages: number[] = [];
  const start = Math.max(1, meta.page - 2);
  const end = Math.min(meta.pageCount, start + 4);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-5 py-3.5"
    >
      <p className="text-sm text-slate-500">
        Page <span className="font-semibold text-slate-700">{meta.page}</span> of {meta.pageCount} ·{' '}
        {meta.total} total
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(meta.page - 1)}
          disabled={meta.page <= 1}
          aria-label="Previous page"
          className="btn h-9 w-9 rounded-soft border border-slate-200 p-0 text-slate-600 transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-40"
        >
          <Icon name="arrow-right" size={15} className="rotate-180" />
        </button>

        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-current={page === meta.page ? 'page' : undefined}
            className={`btn h-9 min-w-9 rounded-soft px-3 text-sm font-semibold transition-all duration-200 ${
              page === meta.page
                ? 'bg-brand-600 text-white shadow-[0_6px_14px_rgba(37,99,235,0.26)]'
                : 'border border-slate-200 text-slate-600 hover:border-brand-200 hover:text-brand-700'
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(meta.page + 1)}
          disabled={meta.page >= meta.pageCount}
          aria-label="Next page"
          className="btn h-9 w-9 rounded-soft border border-slate-200 p-0 text-slate-600 transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-40"
        >
          <Icon name="arrow-right" size={15} />
        </button>
      </div>
    </nav>
  );
}
