import { useMemo, useRef, useEffect, useState, useCallback } from "react";
import type { Task } from "@shared/schema";
import { calculateCPM } from "@/lib/cpm-calculations";
import { resolveCPMRequiredFinishDate } from "@/lib/cpm-deadline";

interface Props {
  tasks: Task[];
}

const ROW_H = 30;
const BAR_H = 10;
const BAR_PAD_TOP = 15;
const HEADER_H = 24;
const NAME_W = 140;

export function GanttPreview({ tasks }: Props) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [chartW, setChartW] = useState(0);

  const measure = useCallback(() => {
    if (chartRef.current) {
      setChartW(chartRef.current.offsetWidth);
    }
  }, []);

  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (chartRef.current) ro.observe(chartRef.current);
    return () => ro.disconnect();
  }, [measure]);

  const data = useMemo(() => {
    const safe = tasks.filter((t) => {
      const s = new Date(t.startDate).getTime();
      const e = new Date(t.endDate).getTime();
      return Number.isFinite(s) && Number.isFinite(e) && e > s;
    });
    if (!safe.length) return null;

    const sorted = safe
      .slice()
      .sort(
        (a, b) =>
          new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
      )
      .slice(0, 6);

    const requiredFinishDate = resolveCPMRequiredFinishDate({ tasks: sorted });
    const cpm = calculateCPM(sorted, { requiredFinishDate }).tasks;
    const cpmById = new Map(cpm.map((t) => [t.id, t]));

    const minMs = Math.min(
      ...sorted.map((t) => new Date(t.startDate).getTime()),
    );
    const maxMs = Math.max(
      ...sorted.map((t) => new Date(t.endDate).getTime()),
    );
    const span = maxMs - minMs || 1;

    const rows = sorted.map((t, i) => {
      const s = new Date(t.startDate).getTime();
      const e = new Date(t.endDate).getTime();
      return {
        id: t.id,
        name: t.name,
        startFrac: (s - minMs) / span,
        endFrac: (e - minMs) / span,
        isCritical: Boolean(cpmById.get(t.id)?.isCritical),
        deps: (t.dependencies || "")
          .split(",")
          .map((d) => parseInt(d.trim(), 10))
          .filter((id) => Number.isFinite(id)),
        idx: i,
      };
    });

    const months: { label: string; frac: number }[] = [];
    const firstMonth = new Date(minMs);
    firstMonth.setDate(1);
    let cursor = firstMonth.getTime();
    while (cursor <= maxMs + 30 * 24 * 3600 * 1000) {
      const frac = (cursor - minMs) / span;
      if (frac >= -0.05 && frac <= 1.05) {
        months.push({
          label: new Date(cursor).toLocaleDateString("en-US", {
            month: "short",
          }),
          frac: Math.max(0, Math.min(1, frac)),
        });
      }
      const d = new Date(cursor);
      d.setMonth(d.getMonth() + 1);
      cursor = d.getTime();
    }

    return { rows, months, minMs, maxMs, span };
  }, [tasks]);

  if (!data) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        No schedule data
      </div>
    );
  }

  const rowById = new Map(data.rows.map((r) => [r.id, r]));

  const links: {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    isCritical: boolean;
  }[] = [];

  if (chartW > 0) {
    for (const row of data.rows) {
      for (const depId of row.deps) {
        const from = rowById.get(depId);
        if (!from) continue;
        links.push({
          fromX: from.endFrac * chartW,
          fromY: HEADER_H + from.idx * ROW_H + BAR_PAD_TOP + BAR_H / 2,
          toX: row.startFrac * chartW,
          toY: HEADER_H + row.idx * ROW_H + BAR_PAD_TOP + BAR_H / 2,
          isCritical: from.isCritical && row.isCritical,
        });
      }
    }
  }

  const totalH = HEADER_H + data.rows.length * ROW_H;

  return (
    <div className="h-full flex overflow-hidden select-none font-sans">
      {/* Left: task names */}
      <div
        className="shrink-0 border-r border-slate-200/60"
        style={{ width: NAME_W }}
      >
        <div
          className="flex items-end px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400 border-b border-slate-200/60"
          style={{ height: HEADER_H }}
        >
          Activity
        </div>
        {data.rows.map((row) => (
          <div
            key={row.id}
            className="flex items-center px-3 border-b border-slate-100/60"
            style={{ height: ROW_H }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <div
                className="shrink-0 w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: row.isCritical ? "#ef4444" : "#3b82f6",
                }}
              />
              <span
                className="text-[10.5px] font-medium text-slate-600 truncate leading-none"
                title={row.name}
              >
                {row.name}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Right: timeline */}
      <div className="flex-1 min-w-0 relative" ref={chartRef}>
        {/* Month header labels */}
        <div
          className="relative border-b border-slate-200/60"
          style={{ height: HEADER_H }}
        >
          {chartW > 0 &&
            data.months.map((m, i) => (
              <span
                key={`${m.label}-${i}`}
                className="absolute text-[9px] font-bold text-slate-400 uppercase tracking-[0.1em]"
                style={{
                  left: m.frac * chartW,
                  bottom: 4,
                  transform: "translateX(-50%)",
                  whiteSpace: "nowrap",
                }}
              >
                {m.label}
              </span>
            ))}
        </div>

        {/* Rows background */}
        {data.rows.map((row) => (
          <div
            key={`rowbg-${row.id}`}
            className="border-b border-slate-100/60"
            style={{ height: ROW_H }}
          />
        ))}

        {/* SVG overlay for gridlines, bars, and dependency lines */}
        {chartW > 0 && (
          <svg
            className="absolute top-0 left-0 pointer-events-none"
            width={chartW}
            height={totalH}
            style={{ overflow: "visible" }}
          >
            <defs>
              <marker
                id="dep-arrow-critical"
                markerWidth="4"
                markerHeight="3"
                refX="3.5"
                refY="1.5"
                orient="auto"
              >
                <polygon points="0 0, 4 1.5, 0 3" fill="#ef4444" opacity="0.7" />
              </marker>
              <marker
                id="dep-arrow-normal"
                markerWidth="4"
                markerHeight="3"
                refX="3.5"
                refY="1.5"
                orient="auto"
              >
                <polygon points="0 0, 4 1.5, 0 3" fill="#94a3b8" opacity="0.7" />
              </marker>
            </defs>

            {/* Vertical month gridlines */}
            {data.months.map((m, i) => (
              <line
                key={`vg-${i}`}
                x1={m.frac * chartW}
                x2={m.frac * chartW}
                y1={HEADER_H}
                y2={totalH}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray="3,3"
                opacity="0.5"
              />
            ))}

            {/* Dependency lines — finish-to-start elbow connectors */}
            {links.map((link, i) => {
              const gap = 8;
              const midX = link.fromX + gap;
              const strokeColor = link.isCritical ? "#ef4444" : "#94a3b8";
              const markerId = link.isCritical
                ? "url(#dep-arrow-critical)"
                : "url(#dep-arrow-normal)";
              const d = `M ${link.fromX} ${link.fromY} L ${midX} ${link.fromY} L ${midX} ${link.toY} L ${link.toX} ${link.toY}`;
              return (
                <path
                  key={`dep-${i}`}
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="1.2"
                  opacity="0.7"
                  markerEnd={markerId}
                />
              );
            })}

            {/* Task bars with shadow */}
            {data.rows.map((row) => {
              const x = row.startFrac * chartW;
              const w = Math.max(6, (row.endFrac - row.startFrac) * chartW);
              const y = HEADER_H + row.idx * ROW_H + BAR_PAD_TOP;
              const fill = row.isCritical ? "#ef4444" : "#3b82f6";
              return (
                <g key={`bar-${row.id}`}>
                  <rect
                    x={x + 0.5}
                    y={y + 0.5}
                    width={w}
                    height={BAR_H}
                    rx={2}
                    fill="black"
                    opacity="0.06"
                  />
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={BAR_H}
                    rx={2}
                    fill={fill}
                    opacity="0.85"
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
