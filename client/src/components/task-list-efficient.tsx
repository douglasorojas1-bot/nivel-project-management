import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit, ChevronLeft, ChevronRight, Calendar, DollarSign, Clock, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { EditTaskDialog } from "./edit-task-dialog";

interface TaskListEfficientProps {
  tasks: Task[];
  onEditTask?: (task: Task) => void;
  initialFilter?: string;
  onFilterChange?: (filter: string) => void;
}

export function TaskListEfficient({ tasks, onEditTask, initialFilter = "all", onFilterChange }: TaskListEfficientProps) {
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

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

  // Pagination
  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedTasks = filteredTasks.slice(startIndex, startIndex + itemsPerPage);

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
          <span>Tasks ({filteredTasks.length})</span>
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
              {filteredTasks.length === tasks.length ? "" : `of ${tasks.length} total`}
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
            paginatedTasks.map((task) => (
              <div key={task.id} className="group relative overflow-hidden bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-1">
                <div className="p-5">
                  {/* Header with title and status */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900 truncate">{task.name}</h3>
                        <Badge className={`text-xs font-medium ${getStatusColor(task.status)}`}>
                          {task.status}
                        </Badge>
                      </div>
                      
                      {task.description && (
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {task.description}
                        </p>
                      )}
                    </div>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditTask(task)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 p-0 flex-shrink-0 hover:bg-blue-50 hover:text-blue-600 ml-3"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  {/* Task details */}
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-gray-500 mb-1">
                        <Calendar className="h-3 w-3" />
                        <span className="text-xs font-medium">Start Date</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {new Date(task.startDate).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-gray-500 mb-1">
                        <Clock className="h-3 w-3" />
                        <span className="text-xs font-medium">End Date</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {new Date(task.endDate).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-blue-600 mb-1">
                        <DollarSign className="h-3 w-3" />
                        <span className="text-xs font-medium">Budget</span>
                      </div>
                      <div className="text-sm font-semibold text-blue-900">
                        ${parseInt(task.cost).toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-orange-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-orange-600 mb-1">
                        <TrendingUp className="h-3 w-3" />
                        <span className="text-xs font-medium">Actual Cost</span>
                      </div>
                      <div className="text-sm font-semibold text-orange-900">
                        ${parseInt(task.actualCost || "0").toLocaleString()}
                      </div>
                    </div>
                  </div>
                  
                  {/* Progress section */}
                  <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-gray-600" />
                        <span className="text-sm font-semibold text-gray-700">Progress</span>
                      </div>
                      <span className="text-lg font-bold text-gray-900">{task.progressPercent}%</span>
                    </div>
                    <div className="relative">
                      <div className="w-full bg-gray-300 rounded-full h-3 shadow-inner">
                        <div 
                          className={`h-3 rounded-full transition-all duration-500 shadow-sm ${
                            task.status === 'complete' ? 'bg-gradient-to-r from-green-400 to-green-600' :
                            task.status === 'active' ? 'bg-gradient-to-r from-blue-400 to-blue-600' :
                            task.status === 'at-risk' ? 'bg-gradient-to-r from-yellow-400 to-yellow-600' :
                            'bg-gradient-to-r from-gray-400 to-gray-500'
                          }`}
                          style={{ width: `${task.progressPercent}%` }}
                        ></div>
                      </div>
                      {task.progressPercent > 0 && (
                        <div 
                          className="absolute top-0 h-3 w-1 bg-white/30 rounded-full"
                          style={{ left: `${Math.max(0, task.progressPercent - 2)}%` }}
                        ></div>
                      )}
                    </div>
                    
                    {/* Additional progress insights */}
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>
                        {task.progressPercent === 100 ? 'Completed' : 
                         task.progressPercent === 0 ? 'Not started' : 
                         'In progress'}
                      </span>
                      <span>
                        Budget: {Math.round((parseInt(task.actualCost || "0") / parseInt(task.cost)) * 100)}% used
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* Status indicator line */}
                <div className={`absolute top-0 left-0 w-full h-1 ${
                  task.status === 'complete' ? 'bg-green-500' :
                  task.status === 'active' ? 'bg-blue-500' :
                  task.status === 'at-risk' ? 'bg-yellow-500' :
                  'bg-gray-400'
                }`}></div>
              </div>
            ))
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