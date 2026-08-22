interface HorizontalBarsItem {
  label: string;
  value: number;
  sub?: string;
}

interface HorizontalBarsProps {
  items: HorizontalBarsItem[];
  formatValue?: (value: number) => string;
  /**
   * Colour bars by payment/enrolment state instead of the single brand hue.
   * Status colours are reserved — they always ship beside a visible label,
   * never as colour alone.
   */
  colorByStatus?: boolean;
}

/** Reserved status palette (validated for CVD separation). */
const STATUS_COLORS: Record<string, string> = {
  captured: '#22c55e',
  completed: '#22c55e',
  active: '#22c55e',
  sent: '#22c55e',
  pending: '#f59e0b',
  created: '#64748b',
  refunded: '#f59e0b',
  failed: '#ef4444',
  cancelled: '#ef4444',
  revoked: '#ef4444',
};

export function HorizontalBars({
  items,
  formatValue = (value) => String(value),
  colorByStatus = false,
}: HorizontalBarsProps) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">No data yet.</p>;
  }

  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="space-y-4">
      {items.map((item) => {
        const color = colorByStatus
          ? (STATUS_COLORS[item.label.toLowerCase()] ?? '#64748b')
          : '#2563eb';

        return (
          <li key={item.label}>
            <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
              <span className="min-w-0 truncate font-medium capitalize text-slate-700">
                {item.label.toLowerCase()}
              </span>
              <span className="shrink-0 font-semibold text-slate-900">
                {formatValue(item.value)}
                {item.sub && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">{item.sub}</span>
                )}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-emphasized"
                style={{
                  width: `${Math.max((item.value / max) * 100, 2)}%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
