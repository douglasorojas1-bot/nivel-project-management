import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";

interface Metric {
  value: number | string;
  label: string;
  trend: 'up' | 'down' | 'neutral';
}

interface Props {
  metrics: {
    scheduleEfficiency: Metric;
    costEfficiency: Metric;
    projectedDelay: number;
    budgetVariance: number;
    riskLevel: string;
    performanceScore: number;
  };
}

export function ExecutiveMetricsGrid({ metrics }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 p-4 h-full">
      <div className="col-span-2 p-3 bg-slate-50 rounded-lg border border-slate-200/60">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Performance Score</span>
          <span className="font-bold text-slate-900 font-mono text-lg">{metrics.performanceScore}/100</span>
        </div>
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-600 to-indigo-600" style={{ width: `${metrics.performanceScore}%` }} />
        </div>
      </div>

      <div className="p-3 bg-white rounded-lg border border-slate-100 shadow-sm flex flex-col gap-1 relative overflow-hidden group hover:shadow-md transition-all">
        <div className="absolute top-0 right-0 p-2 opacity-5 group-hover:opacity-10 transition-opacity">
           <Activity className="w-8 h-8 text-red-600" />
        </div>
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Schedule Var</span>
        <span className="text-xl font-bold text-red-600 flex items-center gap-1">
          {metrics.projectedDelay}d
          <TrendingDown className="h-4 w-4" />
        </span>
      </div>

      <div className="p-3 bg-white rounded-lg border border-slate-100 shadow-sm flex flex-col gap-1 relative overflow-hidden group hover:shadow-md transition-all">
        <div className="absolute top-0 right-0 p-2 opacity-5 group-hover:opacity-10 transition-opacity">
           <Activity className="w-8 h-8 text-emerald-600" />
        </div>
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Cost Var</span>
        <span className="text-xl font-bold text-emerald-600 flex items-center gap-1">
          {metrics.budgetVariance}%
          <TrendingUp className="h-4 w-4" />
        </span>
      </div>

      <div className="col-span-2 p-3 bg-white rounded-lg border border-slate-100 shadow-sm flex items-center justify-between">
        <span className="text-xs text-slate-500 font-semibold">Risk Assessment</span>
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 font-bold">
          {metrics.riskLevel}
        </Badge>
      </div>
    </div>
  );
}

