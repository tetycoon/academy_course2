interface HorizontalBarsItem {
  label: string;
  value: number;
  sub?: string;
}

interface HorizontalBarsProps {
  items: HorizontalBarsItem[];
  formatValue?: (value: number) => string;
}

export function HorizontalBars({
  items,
  formatValue = (value) => String(value),
}: HorizontalBarsProps) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">No data yet.</p>;
  }

  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-4 text-sm">
            <span className="min-w-0 truncate font-medium text-slate-700">
              {item.label}
            </span>
            <span className="shrink-0 text-slate-900">
              {formatValue(item.value)}
              {item.sub && (
                <span className="ml-1 text-xs text-slate-500">{item.sub}</span>
              )}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${Math.max((item.value / max) * 100, 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
