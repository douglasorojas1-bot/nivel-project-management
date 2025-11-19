import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface Props {
  spi: number;
  cpi: number;
  percentComplete: number;
  timelineProgress: number;
  projectName: string;
}

export function PerformanceAlertSystem({ spi, cpi, timelineProgress, projectName }: Props) {
  return (
    <div className="p-5 space-y-5 h-full">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-900 text-sm">{projectName}</h3>
        <span className="text-[10px] font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-slate-500 font-medium">P-1024</span>
      </div>
      
      <div className="space-y-2">
        <div className="flex justify-between text-[10px] uppercase tracking-wider font-bold">
          <span className="text-slate-500">Timeline Progress</span>
          <span className="text-slate-700">{timelineProgress}%</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-100">
          <div className="h-full bg-blue-600 rounded-full w-[55%]" />
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-red-50 border border-red-100 rounded-lg p-3 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-red-600 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-red-900">Schedule Variance</h4>
              <p className="text-xs text-red-700 mt-1 leading-relaxed font-medium">
                SPI {spi} - Critical path delay detected in Foundation phase. Action required.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 shadow-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-emerald-900">Budget Health</h4>
              <p className="text-xs text-emerald-700 mt-1 leading-relaxed font-medium">
                CPI {cpi} - Project is operating efficiently under budget constraints.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
