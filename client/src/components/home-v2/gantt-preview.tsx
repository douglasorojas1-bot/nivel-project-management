import { Card, CardContent } from "@/components/ui/card";
import type { Task } from "@shared/schema";

interface Props {
  tasks: Task[];
}

export function GanttPreview({ tasks }: Props) {
  return (
    <Card className="h-full bg-transparent border-0 shadow-none">
      <CardContent className="p-4">
        <div className="space-y-5">
          <div className="flex justify-between text-xs text-slate-400 border-b border-slate-100 pb-2 font-semibold tracking-wide uppercase">
            <span>Activity</span>
            <div className="flex gap-8">
              <span>Q1</span>
              <span>Q2</span>
              <span>Q3</span>
            </div>
          </div>
          {tasks.map((task, i) => (
            <div key={task.id} className="group">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-semibold text-slate-700 w-32 truncate group-hover:text-blue-600 transition-colors">{task.name}</span>
                <span className="text-[10px] text-slate-400 font-mono bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">{task.progressPercent}%</span>
              </div>
              <div className="relative h-2.5 bg-slate-100 rounded-full w-full overflow-hidden">
                <div 
                  className={`absolute top-0 bottom-0 rounded-full shadow-sm ${
                    task.status === 'at-risk' ? 'bg-amber-500' : 
                    task.status === 'complete' ? 'bg-emerald-500' : 'bg-blue-600'
                  }`}
                  style={{ 
                    left: `${(i * 15) + 5}%`, 
                    width: `${20 + (i * 5)}%` 
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

