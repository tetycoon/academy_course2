interface BarChartItem {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarChartItem[];
  height?: number;
  formatValue?: (value: number) => string;
  color?: string;
}

const WIDTH = 600;
const PADDING_BOTTOM = 26;
const PADDING_TOP = 14;

/**
 * Single-series counts over time. One hue at one opacity (rank is carried by
 * bar height, never by tint), 4px rounded tops anchored to the baseline, and a
 * 2px surface gap between adjacent bars.
 */
export function BarChart({
  data,
  height = 200,
  formatValue = (value) => String(value),
  color = '#2563eb',
}: BarChartProps) {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">No data yet.</p>;
  }

  const max = Math.max(...data.map((item) => item.value), 1);
  const innerHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const slotWidth = WIDTH / data.length;
  const barWidth = Math.max(6, Math.min(26, slotWidth - 2));
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Bar chart of ${data.length} periods. Peak ${formatValue(max)}.`}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = PADDING_TOP + innerHeight * ratio;
          return (
            <line
              key={ratio}
              x1="0"
              x2={WIDTH}
              y1={y}
              y2={y}
              stroke="#eef2f7"
              strokeDasharray="4 4"
            />
          );
        })}

        {data.map((item, index) => {
          const barHeight = (item.value / max) * innerHeight;
          const x = index * slotWidth + (slotWidth - barWidth) / 2;
          const y = PADDING_TOP + innerHeight - barHeight;

          return (
            <g key={item.label}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 2)}
                rx="4"
                fill={color}
              >
                <title>{`${item.label}: ${formatValue(item.value)}`}</title>
              </rect>
              {index % labelEvery === 0 && (
                <text
                  x={x + barWidth / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400"
                  fontSize="10"
                >
                  {item.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          Total{' '}
          <span className="font-semibold text-slate-900">
            {formatValue(data.reduce((sum, item) => sum + item.value, 0))}
          </span>
        </span>
        <span>
          Peak <span className="font-semibold text-slate-900">{formatValue(max)}</span>
        </span>
      </div>
    </div>
  );
}
