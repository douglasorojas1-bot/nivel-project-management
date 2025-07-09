import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { getMonthAbbreviation } from "@/lib/date-utils";
import { EditTaskDialog } from "./edit-task-dialog";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { Edit } from "lucide-react";

interface GanttChartProps {
  tasks: Task[];
}

export function GanttChart({ tasks }: GanttChartProps) {
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskDetailOpen, setIsTaskDetailOpen] = useState(false);

  // Generate month headers for the timeline
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsEditDialogOpen(true);
  };

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setIsTaskDetailOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'complete':
        return <Badge className="bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">Complete</Badge>;
      case 'active':
        return <Badge className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">Active</Badge>;
      case 'at-risk':
        return <Badge className="bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200">At Risk</Badge>;
      case 'scheduled':
        return <Badge className="bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200">Scheduled</Badge>;
      default:
        return <Badge className="bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200">{status}</Badge>;
    }
  };

  const getProgressColor = (status: string, progressPercent: number) => {
    if (progressPercent === 100) return 'bg-green-500';
    if (status === 'at-risk') return 'bg-yellow-500';
    if (status === 'active') return 'bg-blue-500';
    return 'bg-gray-300';
  };

  return (
    <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
      <CardHeader className="pb-3">
        <CardTitle className="font-heading text-gray-900 dark:text-gray-100">Project Timeline</CardTitle>
        <p className="text-sm text-gray-444 dark:text-gray-400 font-body">Visual schedule with progress tracking</p>
      </CardHeader>
      <CardContent className="pt-3">
        {/* Timeline Header */}
        <div className="mb-4 grid grid-cols-12 gap-2 text-xs text-gray-444 dark:text-gray-400 font-medium">
          <div className="col-span-3">Task</div>
          {months.map((month, index) => (
            <div key={index} className="col-span-1 text-center">{month}</div>
          ))}
          <div className="col-span-1 text-right">Status</div>
        </div>

        {/* Timeline Rows */}
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task.id} className="grid grid-cols-12 gap-2 items-center group hover:bg-gray-50 dark:hover:bg-gray-700 p-2 rounded-lg transition-colors">
              <div className="col-span-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-gray-100">{task.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {formatCurrency(parseFloat(task.estimatedCost))}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEditTask(task)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0 hover:bg-gray-100 dark:hover:bg-gray-600"
                  >
                    <Edit className="h-3 w-3 text-gray-600 dark:text-gray-300" />
                  </Button>
                </div>
              </div>
              <div className="col-span-8">
                <div className="relative h-8 bg-gray-100 dark:bg-gray-700 rounded cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors" onClick={() => handleTaskClick(task)}>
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
      
      {/* Edit Task Dialog */}
      {editingTask && (
        <EditTaskDialog
          task={editingTask}
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
        />
      )}

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        open={isTaskDetailOpen}
        onOpenChange={setIsTaskDetailOpen}
      />
    </Card>
  );
}
