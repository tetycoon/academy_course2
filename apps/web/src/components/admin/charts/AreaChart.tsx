interface AreaChartPoint {
  date: string;
  value: number;
}

interface AreaChartProps {
  data: AreaChartPoint[];
  height?: number;
  formatValue?: (value: number) => string;
}

const WIDTH = 600;
const PADDING_X = 8;
const PADDING_TOP = 12;
const PADDING_BOTTOM = 24;

export function AreaChart({
  data,
  height = 200,
  formatValue = (value) => String(value),
}: AreaChartProps) {
  if (data.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500">No data yet.</p>
    );
  }

  const max = Math.max(...data.map((point) => point.value), 1);
  const innerHeight = height - PADDING_TOP - PADDING_BOTTOM;
  const step = WIDTH / Math.max(data.length - 1, 1);

  const points = data.map((point, index) => {
    const x = PADDING_X + index * step;
    const y = PADDING_TOP + innerHeight * (1 - point.value / max);
    return { x, y, point };
  });

  const linePath = points
    .map(
      ({ x, y }, index) =>
        `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`,
    )
    .join(' ');

  const last = points[points.length - 1];
  const areaPath = `${linePath} L${last.x.toFixed(1)},${height - PADDING_BOTTOM} L${points[0].x.toFixed(1)},${height - PADDING_BOTTOM} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label="Chart"
      >
        <defs>
          <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3366ff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3366ff" stopOpacity="0.02" />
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
              stroke="#e2e8f0"
              strokeDasharray="4 4"
            />
          );
        })}
        <path d={areaPath} fill="url(#area-fill)" />
        <path d={linePath} fill="none" stroke="#3366ff" strokeWidth="2" />
        {points.map(({ x, y, point }) => (
          <circle key={point.date} cx={x} cy={y} r="3" fill="#3366ff">
            <title>{`${point.date}: ${formatValue(point.value)}`}</title>
          </circle>
        ))}
        <text
          x={points[0].x}
          y={height - 8}
          className="fill-slate-500"
          fontSize="10"
        >
          {points[0].point.date}
        </text>
        <text
          x={last.x}
          y={height - 8}
          textAnchor="end"
          className="fill-slate-500"
          fontSize="10"
        >
          {last.point.date}
        </text>
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs font-medium text-slate-700">
        <span>
          Total:{' '}
          {formatValue(data.reduce((sum, point) => sum + point.value, 0))}
        </span>
        <span>Peak: {formatValue(max)}</span>
      </div>
    </div>
  );
}
