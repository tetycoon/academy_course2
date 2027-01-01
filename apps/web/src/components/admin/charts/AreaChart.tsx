import { useId } from 'react';

interface AreaChartPoint {
  date: string;
  value: number;
}

interface AreaChartProps {
  data: AreaChartPoint[];
  height?: number;
  formatValue?: (value: number) => string;
  /** Single-series hue. Defaults to the brand blue. */
  color?: string;
}

const WIDTH = 600;
const PADDING_X = 10;
const PADDING_TOP = 14;
const PADDING_BOTTOM = 26;

/**
 * Single-series magnitude-over-time. One hue, 2px line, recessive dashed grid,
 * 8px markers with native tooltips. No legend — the panel title names the series.
 */
export function AreaChart({
  data,
  height = 200,
  formatValue = (value) => String(value),
  color = '#2563eb',
}: AreaChartProps) {
  const gradientId = useId();

  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">No data yet.</p>;
  }

  const max = Math.max(...data.map((point) => point.value), 1);
  const innerHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const step = (WIDTH - PADDING_X * 2) / Math.max(data.length - 1, 1);

  const points = data.map((point, index) => {
    const x = PADDING_X + index * step;
    const y = PADDING_TOP + innerHeight * (1 - point.value / max);
    return { x, y, point };
  });

  const linePath = points
    .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  const last = points[points.length - 1];
  const baseline = height - PADDING_BOTTOM;
  const areaPath = `${linePath} L${last.x.toFixed(1)},${baseline} L${points[0].x.toFixed(1)},${baseline} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Trend from ${points[0].point.date} to ${last.point.date}. Peak ${formatValue(max)}.`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = PADDING_TOP + innerHeight * ratio;
          return (
            <line
              key={ratio}
              x1={PADDING_X}
              x2={WIDTH - PADDING_X}
              y1={y}
              y2={y}
              stroke="#eef2f7"
              strokeDasharray="4 4"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map(({ x, y, point }) => (
          <circle key={point.date} cx={x} cy={y} r="4" fill={color} stroke="#ffffff" strokeWidth="2">
            <title>{`${point.date}: ${formatValue(point.value)}`}</title>
          </circle>
        ))}

        <text x={points[0].x} y={height - 8} className="fill-slate-400" fontSize="10">
          {points[0].point.date}
        </text>
        <text
          x={last.x}
          y={height - 8}
          textAnchor="end"
          className="fill-slate-400"
          fontSize="10"
        >
          {last.point.date}
        </text>
      </svg>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          Total{' '}
          <span className="font-semibold text-slate-900">
            {formatValue(data.reduce((sum, point) => sum + point.value, 0))}
          </span>
        </span>
        <span>
          Peak <span className="font-semibold text-slate-900">{formatValue(max)}</span>
        </span>
      </div>
    </div>
  );
}
