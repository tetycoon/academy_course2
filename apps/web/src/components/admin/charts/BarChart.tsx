interface BarChartItem {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarChartItem[];
  height?: number;
  formatValue?: (value: number) => string;
}

const WIDTH = 600;
const PADDING_BOTTOM = 24;
const PADDING_TOP = 12;

export function BarChart({
  data,
  height = 200,
  formatValue = (value) => String(value),
}: BarChartProps) {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">No data yet.</p>;
  }

  const max = Math.max(...data.map((item) => item.value), 1);
  const innerHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const slotWidth = WIDTH / data.length;
  const barWidth = Math.max(8, Math.min(28, slotWidth * 0.6));

  return (
    <div>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} className="w-full" role="img" aria-label="Chart">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = PADDING_TOP + innerHeight * ratio;
          return (
            <line
              key={ratio}
              x1="0"
              x2={WIDTH}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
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
                height={Math.max(barHeight, 1)}
                rx="3"
                fill="#3366ff"
                opacity={index % 2 === 0 ? 1 : 0.75}
              >
                <title>{`${item.label}: ${formatValue(item.value)}`}</title>
              </rect>
              {index % Math.ceil(data.length / 6) === 0 && (
                <text
                  x={x + barWidth / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-500"
                  fontSize="10"
                >
                  {item.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs font-medium text-slate-700">
        <span>
          Total: {formatValue(data.reduce((sum, item) => sum + item.value, 0))}
        </span>
        <span>Peak: {formatValue(max)}</span>
      </div>
    </div>
  );
}
