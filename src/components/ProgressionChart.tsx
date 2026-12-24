import { useMemo, useState } from 'react';
import type { ChartMetric, ProgressionPoint, WeightUnit } from '../types/workout';
import { kgToDisplay } from '../utils/strength';

interface ProgressionChartProps {
  points: ProgressionPoint[];
  metric: ChartMetric;
  unit: WeightUnit;
  height?: number;
  emptyLabel?: string;
}

const METRIC_LABELS: Record<ChartMetric, string> = {
  e1rm: 'Est. 1RM',
  weight: 'Top weight',
  volume: 'Session volume',
};

export function ProgressionChart({
  points,
  metric,
  unit,
  height = 260,
  emptyLabel = 'Log at least one working set for this exercise to chart progression.',
}: ProgressionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    return points.map((p) => {
      const rawKg =
        metric === 'e1rm'
          ? p.bestE1rmKg
          : metric === 'weight'
            ? p.topWeightKg
            : p.sessionVolumeKg;
      const value =
        metric === 'volume'
          ? Math.round(unit === 'kg' ? rawKg : rawKg * 2.2046226218)
          : kgToDisplay(rawKg, unit);
      return { ...p, value };
    });
  }, [points, metric, unit]);

  if (series.length === 0) {
    return (
      <div
        style={{ height }}
        className="w-full flex items-center justify-center rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-6 text-center"
      >
        <p className="text-sm text-[#667085] max-w-sm">{emptyLabel}</p>
      </div>
    );
  }

  const width = 760;
  const padTop = 26;
  const padRight = 24;
  const padBottom = 38;
  const padLeft = 58;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = series.map((s) => s.value);
  const minRaw = Math.min(...values);
  const maxRaw = Math.max(...values);
  const spread = Math.max(maxRaw - minRaw, metric === 'volume' ? 200 : 10);
  const yMin = Math.max(0, Math.floor((minRaw - spread * 0.22) / 5) * 5);
  const yMax = Math.ceil((maxRaw + spread * 0.2) / 5) * 5;
  const yRange = Math.max(yMax - yMin, 1);

  const coords = series.map((item, idx) => {
    const x =
      series.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (series.length - 1)) * plotW;
    const y = padTop + plotH - ((item.value - yMin) / yRange) * plotH;
    return { x, y, item, idx };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const tickCount = 4;
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const ratio = i / tickCount;
    const val = yMin + ratio * yRange;
    const y = padTop + plotH - ratio * plotH;
    return { val: Math.round(val), y };
  });

  // Avoid crowded x-axis labels
  const maxXLabels = 7;
  const step = Math.max(1, Math.ceil(coords.length / maxXLabels));
  const xLabelIndices = new Set<number>();
  for (let i = 0; i < coords.length; i += step) {
    xLabelIndices.add(i);
  }
  xLabelIndices.add(coords.length - 1);

  const activeCoord = hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null;
  const formatVal = (v: number) =>
    metric === 'volume' ? `${v.toLocaleString('en-US')} ${unit}` : `${v} ${unit}`;

  return (
    <div className="relative w-full" onMouseLeave={() => setHoveredIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label={`${METRIC_LABELS[metric]} progression chart`}
      >
        <defs>
          <linearGradient id="progressAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((t) => (
          <g key={t.val}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="#EAECF0"
              strokeWidth="1"
            />
            <text
              x={padLeft - 10}
              y={t.y + 4}
              textAnchor="end"
              className="fill-[#667085] text-[11px]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {metric === 'volume' && t.val >= 1000
                ? `${(t.val / 1000).toFixed(1).replace(/\.0$/, '')}k`
                : t.val}
            </text>
          </g>
        ))}

        {/* Area fill */}
        {areaPath && <path d={areaPath} fill="url(#progressAreaGrad)" />}

        {/* Main line */}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Active vertical guide */}
        {activeCoord && (
          <line
            x1={activeCoord.x}
            y1={padTop}
            x2={activeCoord.x}
            y2={padTop + plotH}
            stroke="#98A2B3"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* Data points */}
        {coords.map((c) => {
          const isHovered = hoveredIdx === c.idx;
          return (
            <g key={c.item.workoutId}>
              {/* Outer highlight ring for PR milestones */}
              {c.item.isPR && metric === 'e1rm' && (
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 8 : 6.5}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="1.5"
                />
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r={isHovered ? 4.5 : c.item.isPR && metric === 'e1rm' ? 3.5 : 3}
                fill={c.item.isPR && metric === 'e1rm' ? '#0F766E' : '#FFFFFF'}
                stroke={c.item.isPR && metric === 'e1rm' ? '#0F766E' : '#1D4ED8'}
                strokeWidth="2"
              />
              {/* Wide invisible hover/focus target */}
              <circle
                cx={c.x}
                cy={c.y}
                r={16}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(c.idx)}
                onFocus={() => setHoveredIdx(c.idx)}
                tabIndex={0}
                aria-label={`${c.item.label}: ${formatVal(c.item.value)}${c.item.isPR && metric === 'e1rm' ? ', personal record' : ''}`}
              />
            </g>
          );
        })}

        {/* X axis labels */}
        {coords.map((c) =>
          xLabelIndices.has(c.idx) ? (
            <text
              key={`lbl-${c.item.workoutId}`}
              x={c.x}
              y={height - 12}
              textAnchor="middle"
              className="fill-[#667085] text-[11px]"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {c.item.label}
            </text>
          ) : null,
        )}
      </svg>

      {/* Hover Tooltip */}
      {activeCoord && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-lg bg-[#111827] px-3 py-2 text-xs text-white shadow-md"
          style={{
            left: `${Math.min(Math.max((activeCoord.x / width) * 100, 12), 78)}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="flex items-center gap-2 text-[#D1D5DB]">
            <span>{activeCoord.item.label}</span>
            {activeCoord.item.isPR && metric === 'e1rm' && (
              <span className="text-[#5EEAD4] font-medium">· PR</span>
            )}
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
            {formatVal(activeCoord.item.value)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#9CA3AF] tabular-nums">
            Top set: {kgToDisplay(activeCoord.item.topWeightKg, unit)} {unit} ×{' '}
            {activeCoord.item.topSetReps}
          </div>
        </div>
      )}
    </div>
  );
}
