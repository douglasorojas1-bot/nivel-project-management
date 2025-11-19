import { Card, CardContent } from "@/components/ui/card";
import { ArrowUpRight, ArrowDownRight, AlertTriangle, Activity } from "lucide-react";

interface Props {
  totalProjects: number;
  activeProjects: number;
  highRiskCount: number;
  averageSPI: number;
  averageCPI: number;
  averageProgress: number;
}

export function PortfolioTeaser({ totalProjects, activeProjects, highRiskCount, averageSPI, averageCPI }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 p-4 h-full">
      <Card className="bg-slate-50 border-slate-200/50 shadow-sm hover:bg-white hover:shadow-md transition-all duration-300">
        <CardContent className="p-4 flex flex-col justify-between h-full">
          <div className="flex items-center gap-2 text-slate-500">
            <Activity className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Active</span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900">{activeProjects}</span>
            <span className="text-xs text-slate-400 font-mono font-medium">/ {totalProjects}</span>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-amber-50 border-amber-100 shadow-sm hover:bg-amber-50/80 transition-all">
        <CardContent className="p-4 flex flex-col justify-between h-full">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Risks</span>
          </div>
          <span className="text-2xl font-bold text-amber-900 mt-2">{highRiskCount}</span>
        </CardContent>
      </Card>

      <Card className="bg-emerald-50 border-emerald-100 shadow-sm">
        <CardContent className="p-4 flex flex-col justify-between h-full">
          <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">Avg CPI</span>
          <div className="flex items-center gap-1 mt-2">
            <span className="text-xl font-bold text-emerald-900">{averageCPI}</span>
            <ArrowUpRight className="h-3 w-3 text-emerald-600" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 border-blue-100 shadow-sm">
        <CardContent className="p-4 flex flex-col justify-between h-full">
          <span className="text-[10px] text-blue-700 font-bold uppercase tracking-wider">Avg SPI</span>
          <div className="flex items-center gap-1 mt-2">
            <span className="text-xl font-bold text-blue-900">{averageSPI}</span>
            <ArrowDownRight className="h-3 w-3 text-blue-600" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

