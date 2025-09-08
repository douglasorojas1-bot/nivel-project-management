import React from "react";
import type { Task } from "@shared/schema";

interface GanttPreviewProps {
  tasks: Task[];
}

// Read-only, minimal Gantt preview for marketing pages
// - No editing, drawers, baselines, or risk badges
// - Just timeline bars and a today marker
export function GanttPreview({ tasks }: GanttPreviewProps) {
  if (!tasks || tasks.length === 0) {
    return (
      <div className="w-full p-6 text-center text-sm text-muted-foreground border rounded-lg bg-white">
        No schedule data to display
      </div>
    );
  }

  const starts = tasks.map(t => new Date(t.startDate).getTime());
  const ends = tasks.map(t => new Date(t.endDate).getTime());
  const min = new Date(Math.min(...starts));
  const max = new Date(Math.max(...ends));
  const range = Math.max(1, max.getTime() - min.getTime());

  const months: { label: string; pos: number }[] = [];
  const headerCursor = new Date(min);
  headerCursor.setDate(1);
  while (headerCursor <= max) {
    const pos = (headerCursor.getTime() - min.getTime()) / range * 100;
    months.push({ label: headerCursor.toLocaleDateString('en-US', { month: 'short' }), pos });
    headerCursor.setMonth(headerCursor.getMonth() + 1);
  }

  const today = new Date();
  const todayPos = Math.min(100, Math.max(0, ((today.getTime() - min.getTime()) / range) * 100));

  return (
    <div className="w-full border rounded-xl bg-white p-4">
      {/* Month Header */}
      <div className="relative h-8 border-b border-slate-200">
        {months.map((m, i) => (
          <div key={i} className="absolute top-0 text-[11px] text-slate-500" style={{ left: `${m.pos}%`, transform: 'translateX(-50%)' }}>
            {m.label}
          </div>
        ))}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Today marker */}
        <div className="absolute top-0 bottom-0 w-px bg-red-400" style={{ left: `${todayPos}%` }} />

        <div className="divide-y divide-slate-100">
          {tasks.map((t) => {
            const start = new Date(t.startDate).getTime();
            const end = new Date(t.endDate).getTime();
            const left = ((start - min.getTime()) / range) * 100;
            const width = ((end - start) / range) * 100;

            return (
              <div key={t.id} className="relative h-12 flex items-center">
                <div className="absolute h-2 rounded-full bg-gradient-to-r from-blue-400 to-indigo-500" style={{ left: `${left}%`, width: `${width}%` }} />
                <div className="ml-3 text-[12px] text-slate-600 truncate max-w-[40%]">
                  {t.name}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default GanttPreview;

