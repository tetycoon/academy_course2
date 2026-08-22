import { CountUp } from '@/components/motion/CountUp';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';

type StatTone = 'brand' | 'violet' | 'cyan' | 'emerald' | 'amber' | 'pink';

const TONES: Record<StatTone, { tint: string; text: string; bar: string }> = {
  brand: { tint: 'bg-surface-brand', text: 'text-brand-600', bar: 'from-brand-500 to-brand-600' },
  violet: {
    tint: 'bg-surface-violet',
    text: 'text-violet-600',
    bar: 'from-violet-500 to-violet-600',
  },
  cyan: { tint: 'bg-surface-cyan', text: 'text-cyan-600', bar: 'from-cyan-500 to-sky-500' },
  emerald: { tint: 'bg-emerald-50', text: 'text-emerald-600', bar: 'from-emerald-500 to-teal-500' },
  amber: { tint: 'bg-amber-50', text: 'text-amber-600', bar: 'from-amber-500 to-orange-500' },
  pink: { tint: 'bg-surface-pink', text: 'text-pink-600', bar: 'from-pink-500 to-rose-500' },
};

interface StatTileProps {
  label: string;
  value: number;
  icon: IconName;
  tone?: StatTone;
  suffix?: string;
  isLoading?: boolean;
  /** Optional supporting line under the value. */
  hint?: string;
}

/** KPI tile shared by the learner dashboard and the admin dashboard. */
export function StatTile({
  label,
  value,
  icon,
  tone = 'brand',
  suffix,
  isLoading = false,
  hint,
}: StatTileProps) {
  const style = TONES[tone];

  return (
    <div className="stat-tile">
      <span
        className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${style.bar}`}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {isLoading ? (
            <Skeleton className="h-9 w-16" />
          ) : (
            <p className="text-3xl font-bold tracking-tight text-slate-900">
              <CountUp value={value} suffix={suffix} />
            </p>
          )}
          <p className="mt-1.5 truncate text-sm text-slate-500">{label}</p>
          {hint && <p className="mt-0.5 truncate text-xs text-slate-400">{hint}</p>}
        </div>

        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-panel ${style.tint} ${style.text}`}
        >
          <Icon name={icon} size={20} />
        </span>
      </div>
    </div>
  );
}
