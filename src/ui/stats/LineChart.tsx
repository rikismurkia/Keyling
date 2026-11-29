import { useState } from "react";

export interface Point {
  /** Short x label (a date). */
  label: string;
  value: number;
}

/**
 * Single-series line chart: thin 2px line, ≥8px markers, recessive grid,
 * crosshair + tooltip on hover/focus, and a table view for screen readers.
 */
export function LineChart({ title, points, format, min, max, tableLabel, emptyText, testId }: {
  title: string;
  points: Point[];
  format: (v: number) => string;
  min?: number;
  max?: number;
  tableLabel: string;
  emptyText: string;
  testId?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 180;
  const pad = { l: 44, r: 14, t: 14, b: 26 };
  const values = points.map((p) => p.value);
  let lo = min ?? Math.min(...values);
  let hi = max ?? Math.max(...values);
  if (min === undefined) lo = Math.max(0, lo - (hi - lo) * 0.15);
  if (hi - lo < 1e-9) hi = lo + 1;
  const x = (i: number) => pad.l + (points.length < 2 ? 0 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = [lo, lo + (hi - lo) / 2, hi];
  const path = points.map((p, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const h = hover !== null ? points[hover] : null;

  return (
    <figure className="kl-chart" data-testid={testId}>
      <figcaption>{title}</figcaption>
      {points.length < 2 ? (
        <p className="kl-muted kl-small">{emptyText}</p>
      ) : (
        <div className="kl-chart-plot">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`${title}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(", ")}`}
            onMouseLeave={() => setHover(null)}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const px = ((e.clientX - r.left) / r.width) * W;
              const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (points.length - 1));
              setHover(Math.max(0, Math.min(points.length - 1, i)));
            }}
          >
            {ticks.map((v) => (
              <g key={v}>
                <line className="kl-chart-grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
                <text className="kl-chart-axis" x={pad.l - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text>
              </g>
            ))}
            <text className="kl-chart-axis" x={pad.l} y={H - 6}>{points[0]!.label}</text>
            <text className="kl-chart-axis" x={W - pad.r} y={H - 6} textAnchor="end">{points[points.length - 1]!.label}</text>
            <path className="kl-chart-line" d={path} />
            {h && hover !== null && <line className="kl-chart-cross" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} />}
            {points.map((p, i) => (
              <circle key={i} className={`kl-chart-dot ${i === hover ? "is-on" : ""}`} cx={x(i)} cy={y(p.value)} r={i === hover ? 5.5 : 4} />
            ))}
          </svg>
          {h && hover !== null && (
            <div className="kl-chart-tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.value) / H) * 100}%` }}>
              <span>{h.label}</span>
              <strong>{format(h.value)}</strong>
            </div>
          )}
        </div>
      )}
      {points.length > 0 && (
        <details className="kl-chart-table">
          <summary>{tableLabel}</summary>
          <table>
            <tbody>
              {points.map((p, i) => (
                <tr key={i}><th scope="row">{p.label}</th><td>{format(p.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  );
}
