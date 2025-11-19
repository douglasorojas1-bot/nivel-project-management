import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { Task } from "@shared/schema";

interface Props {
  tasks: Task[];
}

export function EarnedValueDashboardStatic({ tasks }: Props) {
  const data = [
    { month: 'Jan', pv: 4000, ev: 2400, ac: 2400 },
    { month: 'Feb', pv: 3000, ev: 1398, ac: 2210 },
    { month: 'Mar', pv: 2000, ev: 9800, ac: 2290 },
    { month: 'Apr', pv: 2780, ev: 3908, ac: 2000 },
    { month: 'May', pv: 1890, ev: 4800, ac: 2181 },
    { month: 'Jun', pv: 2390, ev: 3800, ac: 2500 },
  ];

  return (
    <Card className="h-full bg-transparent border-0 shadow-none">
      <CardHeader className="p-4 pb-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-slate-600 uppercase tracking-wider">EVM Performance</CardTitle>
          <div className="flex gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-blue-600" />
              <span className="text-[10px] font-medium text-slate-500">PV</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-medium text-slate-500">EV</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorPvLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorEvLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#64748b', fontWeight: 500}} />
            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#64748b', fontWeight: 500}} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', color: '#0f172a' }}
              itemStyle={{ fontSize: '12px', fontWeight: 600 }}
            />
            <Area type="monotone" dataKey="pv" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill="url(#colorPvLight)" />
            <Area type="monotone" dataKey="ev" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorEvLight)" />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

