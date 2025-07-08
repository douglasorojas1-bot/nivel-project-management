import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit, ChevronLeft, ChevronRight, Calendar, DollarSign, Clock, TrendingUp, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { EditTaskDialog } from "./edit-task-dialog";
import { identifyCriticalPath, getCriticalPathStyles, getCriticalPathBadge } from "@/lib/critical-path";

interface TaskListEfficientProps {
  tasks: Task[];
  onEditTask?: (task: Task) => void;
  initialFilter?: string;
  onFilterChange?: (filter: string) => void;
  projectEndDate?: Date | string;
}

export function TaskListEfficient({ tasks, onEditTask, initialFilter = "all", onFilterChange, projectEndDate }: TaskListEfficientProps) {
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewDensity, setViewDensity] = useState<'normal' | 'compact'>('normal');
  const itemsPerPage = viewDensity === 'compact' ? 20 : 15;

  // Handle task editing
  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsEditDialogOpen(true);
    onEditTask?.(task);
  };

  // Filter tasks based on search and status
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const matchesSearch = task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || task.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tasks, searchTerm, statusFilter]);

  // Critical path analysis  
  const criticalPathTasks = useMemo(() => {
    if (!projectEndDate) return filteredTasks;
    return identifyCriticalPath(filteredTasks, projectEndDate);
  }, [filteredTasks, projectEndDate]);

  // Pagination
  const totalPages = Math.ceil(criticalPathTasks.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedTasks = criticalPathTasks.slice(startIndex, startIndex + itemsPerPage);

  // Reset to first page when filters change
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
    onFilterChange?.(value); // Notify parent component
  };

  // Update filter when initialFilter changes (from parent)
  useEffect(() => {
    if (initialFilter !== statusFilter) {
      setStatusFilter(initialFilter);
      setCurrentPage(1);
    }
  }, [initialFilter, statusFilter]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-100 text-green-800';
      case 'active': return 'bg-blue-100 text-blue-800';
      case 'at-risk': return 'bg-yellow-100 text-yellow-800';
      case 'scheduled': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span>Tasks ({criticalPathTasks.length})</span>
          <div className="flex items-center gap-2">
            {statusFilter !== "all" && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => handleStatusChange("all")}
                className="text-xs"
              >
                Clear Filter
              </Button>
            )}
            <div className="text-sm text-gray-500">
              {criticalPathTasks.length === tasks.length ? "" : `of ${tasks.length} total`}
            </div>
          </div>
        </CardTitle>
        
        {/* Search and Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-2 pt-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="at-risk">At Risk</SelectItem>
              <SelectItem value="complete">Complete</SelectItem>
            </SelectContent>
          </Select>
          <Select value={viewDensity} onValueChange={(value: 'normal' | 'compact') => setViewDensity(value)}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="View density" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal ({15} per page)</SelectItem>
              <SelectItem value="compact">Compact ({20} per page)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      
      <CardContent className="pt-3">
        {/* Task List */}
        <div className="grid gap-3">
          {paginatedTasks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchTerm || statusFilter !== "all" ? "No tasks match your filters" : "No tasks found"}
            </div>
          ) : (
            paginatedTasks.map((task) => {
              const actualCost = parseInt(task.actualCost || "0");
              const budgetCost = parseInt(task.estimatedCost || task.cost || "0");
              const budgetUsedPercent = budgetCost > 0 ? Math.round((actualCost / budgetCost) * 100) : 0;
              
              const criticalPathStyle = getCriticalPathStyles(task.isCritical);
              const criticalBadge = getCriticalPathBadge(task.isCritical);
              
              // Debug critical path detection
              if (task.name === "Interior Finishes") {
                console.log("🔍 Interior Finishes Critical Path Debug:", {
                  name: task.name,
                  isCritical: task.isCritical,
                  endDate: task.endDate,
                  status: task.status,
                  criticalPathStyle,
                  criticalBadge
                });
              }
              
              return (
                <div key={task.id} className={`group relative overflow-hidden bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-1 ${criticalPathStyle}`}>
                  <div className="p-3">
                    {/* Compact header */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-base font-semibold text-gray-900 truncate">{task.name}</h3>
                          {task.isCritical && (
                            <AlertTriangle className="h-3 w-3 text-red-500 flex-shrink-0" />
                          )}
                          <Badge className={`text-xs font-medium ${getStatusColor(task.status)}`}>
                            {task.status}
                          </Badge>
                          {criticalBadge.show && (
                            <span className={criticalBadge.className}>
                              {criticalBadge.text}
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="text-xs text-gray-600 line-clamp-1">
                            {task.description}
                          </p>
                        )}
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditTask(task)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 p-0 flex-shrink-0 hover:bg-blue-50 hover:text-blue-600 ml-2"
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                    </div>
                    
                    {/* Compact info grid */}
                    <div className="grid grid-cols-4 gap-2 mb-2 text-xs">
                      <div className="bg-gray-50 rounded p-2">
                        <div className="flex items-center gap-1 text-gray-500 mb-1">
                          <Calendar className="h-2.5 w-2.5" />
                          <span className="font-medium">Start</span>
                        </div>
                        <div className="font-semibold text-gray-900">
                          {new Date(task.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <div className="flex items-center gap-1 text-gray-500 mb-1">
                          <Clock className="h-2.5 w-2.5" />
                          <span className="font-medium">End</span>
                        </div>
                        <div className="font-semibold text-gray-900">
                          {new Date(task.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div className="bg-blue-50 rounded p-2">
                        <div className="flex items-center gap-1 text-blue-600 mb-1">
                          <DollarSign className="h-2.5 w-2.5" />
                          <span className="font-medium">Budget</span>
                        </div>
                        <div className="font-semibold text-blue-900">
                          ${(budgetCost / 1000).toFixed(0)}k
                        </div>
                      </div>
                      <div className="bg-orange-50 rounded p-2">
                        <div className="flex items-center gap-1 text-orange-600 mb-1">
                          <TrendingUp className="h-2.5 w-2.5" />
                          <span className="font-medium">Spent</span>
                        </div>
                        <div className="font-semibold text-orange-900">
                          ${(actualCost / 1000).toFixed(0)}k
                        </div>
                      </div>
                    </div>
                    
                    {/* Compact progress section */}
                    <div className="bg-gray-50 rounded p-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-gray-700">Progress: {task.progressPercent}%</span>
                        <span className="text-xs text-gray-600">
                          Budget: {budgetUsedPercent}% used
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full transition-all duration-300 ${
                            task.status === 'complete' ? 'bg-green-500' :
                            task.status === 'active' ? 'bg-blue-500' :
                            task.status === 'at-risk' ? 'bg-yellow-500' :
                            'bg-gray-400'
                          }`}
                          style={{ width: `${task.progressPercent}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Status indicator line */}
                  <div className={`absolute top-0 left-0 w-full h-0.5 ${
                    task.status === 'complete' ? 'bg-green-500' :
                    task.status === 'active' ? 'bg-blue-500' :
                    task.status === 'at-risk' ? 'bg-yellow-500' :
                    'bg-gray-400'
                  }`}></div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t">
            <div className="text-sm text-gray-500">
              Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredTasks.length)} of {filteredTasks.length} tasks
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center space-x-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(page)}
                    className="h-8 w-8 p-0"
                  >
                    {page}
                  </Button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
      
      {/* Edit Task Dialog */}
      {editingTask && (
        <EditTaskDialog
          task={editingTask}
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
        />
      )}
    </Card>
  );
}