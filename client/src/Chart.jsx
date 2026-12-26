import { formatDate } from './dates.js';

// Plot day-level averages rather than interpreting readings medically.
export default function Chart({ report }) {
  const groups = new Map();
  for (const reading of report.readings) {
    const list = groups.get(reading.date) || [];
    list.push(reading.value);
    groups.set(reading.date, list);
  }

  const points = [...groups].map(([date, values]) => ({
    date,
    value: values.reduce((a, b) => a + b, 0) / values.length,
  }));
  if (!points.length) return null;

  const width = 700;
  const height = 185;
  const pad = 38;
  const max = Math.max(...points.map((p) => p.value));
  const min = Math.min(...points.map((p) => p.value));
  const lo = Math.max(0, Math.floor(min / 20) * 20 - 20);
  const hi = Math.ceil(max / 20) * 20 + 20;

  const x = (i) =>
    points.length === 1
      ? width / 2
      : pad + (i * (width - pad * 2)) / (points.length - 1);
  const y = (v) =>
    height - pad - ((v - lo) / (hi - lo)) * (height - pad * 1.6);
  const graph = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');

  return (
    <section className="chart-card">
      <div className="chart-heading">
        <div>
          <h3>Daily averages</h3>
          <p>Average recorded glucose per day · mg/dl</p>
        </div>
        <span className="chart-legend">
          <span /> Your readings
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Line chart of recorded daily glucose averages"
        preserveAspectRatio="xMidYMid meet"
      >
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line
              x1={pad}
              x2={width - pad}
              y1={y(v)}
              y2={y(v)}
              stroke="#e4ebe5"
            />
            <text x={3} y={y(v) + 4} className="axis-label">
              {v}
            </text>
          </g>
        ))}
        <polyline
          points={graph}
          fill="none"
          stroke="#39775d"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={p.date}
            cx={x(i)}
            cy={y(p.value)}
            r="4.5"
            fill="#39775d"
            stroke="white"
            strokeWidth="1.5"
          >
            <title>
              {formatDate(p.date)}: {p.value.toFixed(1)} mg/dl
            </title>
          </circle>
        ))}
        <text x={pad} y={height - 7} className="axis-label">
          {formatDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text
            x={width - pad}
            y={height - 7}
            textAnchor="end"
            className="axis-label"
          >
            {formatDate(points.at(-1).date)}
          </text>
        )}
      </svg>
    </section>
  );
}
