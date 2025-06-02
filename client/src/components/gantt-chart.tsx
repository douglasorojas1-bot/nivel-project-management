import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/earned-value";
import { getMonthAbbreviation } from "@/lib/date-utils";

interface GanttChartProps {
  tasks: Task[];
}

export function GanttChart({ tasks }: GanttChartProps) {
  // Generate month headers for the timeline
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'complete':
        return <Badge className="bg-green-100 text-green-800">Complete</Badge>;
      case 'active':
        return <Badge className="bg-blue-100 text-blue-800">Active</Badge>;
      case 'at-risk':
        return <Badge className="bg-yellow-100 text-yellow-800">At Risk</Badge>;
      case 'scheduled':
        return <Badge className="bg-gray-100 text-gray-800">Scheduled</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>;
    }
  };

  const getProgressColor = (status: string, progressPercent: number) => {
    if (progressPercent === 100) return 'bg-green-500';
    if (status === 'at-risk') return 'bg-yellow-500';
    if (status === 'active') return 'bg-blue-500';
    return 'bg-gray-300';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Project Timeline</CardTitle>
        <p className="text-sm text-gray-500">Visual schedule with progress tracking</p>
      </CardHeader>
      <CardContent>
        {/* Timeline Header */}
        <div className="mb-4 grid grid-cols-12 gap-2 text-xs text-gray-500 font-medium">
          <div className="col-span-3">Task</div>
          {months.map((month, index) => (
            <div key={index} className="col-span-1 text-center">{month}</div>
          ))}
          <div className="col-span-1 text-right">Status</div>
        </div>

        {/* Timeline Rows */}
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task.id} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-3">
                <div className="text-sm font-medium text-gray-900">{task.name}</div>
                <div className="text-xs text-gray-500">
                  {formatCurrency(parseFloat(task.estimatedCost))}
                </div>
              </div>
              <div className="col-span-8">
                <div className="relative h-8 bg-gray-100 rounded">
                  <div
                    className={`absolute left-0 top-0 h-full rounded ${getProgressColor(task.status, task.progressPercent)}`}
                    style={{ width: `${task.progressPercent}%` }}
                  ></div>
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className={`text-xs font-medium ${
                      task.progressPercent > 50 ? 'text-white' : 'text-gray-700'
                    }`}>
                      {task.progressPercent > 0 ? `${task.progressPercent}%` : 'Pending'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="col-span-1 text-right">
                {getStatusBadge(task.status)}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
