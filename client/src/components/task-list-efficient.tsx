import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit, ChevronLeft, ChevronRight, Calendar, DollarSign, Clock, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { calculateTaskStatus, getStatusBadgeVariant } from '@/lib/task-status';


interface TaskListEfficientProps {
  tasks: Task[];
  onEditTask?: (task: Task) => void;
  initialFilter?: "all" | "active" | "completed" | "at-risk" | "scheduled";
  onFilterChange?: (filter: "all" | "active" | "completed" | "at-risk" | "scheduled") => void;
  projectEndDate?: Date | string;
  tradeFilter?: string;
  onTradeFilterChange?: (trade: string | null) => void;
}

export function TaskListEfficient({ tasks, onEditTask, initialFilter = "all", onFilterChange, projectEndDate, tradeFilter, onTradeFilterChange }: TaskListEfficientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed" | "at-risk" | "scheduled">(initialFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewDensity, setViewDensity] = useState<'normal' | 'compact'>('normal');
  const itemsPerPage = viewDensity === 'compact' ? 20 : 15;

  // Handle task click - opens unified task detail drawer managed by Dashboard
  const handleTaskClick = (task: Task) => {
    onEditTask?.(task);
  };

  // Trade classification function
  const getTaskTrade = (taskName: string): string => {
    const name = taskName.toLowerCase();
    if (name.includes('permit') || name.includes('planning') || name.includes('approval')) return 'Permits';
    if (name.includes('demolition') || name.includes('demo') || name.includes('remove')) return 'Demolition';
    if (name.includes('structural') || name.includes('foundation') || name.includes('framing')) return 'Structural';
    if (name.includes('mep') || name.includes('electrical') || name.includes('plumbing') || name.includes('hvac') || name.includes('mechanical')) return 'MEP';
    if (name.includes('interior') || name.includes('finish') || name.includes('flooring') || name.includes('paint') || name.includes('drywall')) return 'Interior Finishes';
    return 'General';
  };

  // Filter tasks based on search, status, and trade using centralized status
  const filteredTasks = useMemo(() => {
    const today = new Date();
    return tasks.filter(task => {
      const matchesSearch = task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      const currentStatus = calculateTaskStatus(task, today);
      const matchesStatus = statusFilter === "all" || currentStatus === statusFilter;
      const matchesTrade = !tradeFilter || getTaskTrade(task.name) === tradeFilter;
      return matchesSearch && matchesStatus && matchesTrade;
    });
  }, [tasks, searchTerm, statusFilter, tradeFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedTasks = filteredTasks.slice(startIndex, startIndex + itemsPerPage);

  // Reset to first page when filters change
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value: "scheduled" | "active" | "at-risk" | "completed" | "all") => {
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



  return (
    <Card className="card-depth scrollbar-dark">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-hierarchy-primary">
          <span>Tasks ({filteredTasks.length})</span>
          <div className="flex items-center gap-2">
            {(statusFilter !== "all" || tradeFilter) && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => {
                  handleStatusChange("all");
                  onTradeFilterChange?.(null);
                }}
                className="text-xs btn-secondary-depth"
              >
                Clear Filters
              </Button>
            )}
            {tradeFilter && (
              <Badge variant="outline" className="text-xs">
                {tradeFilter} Trade
              </Badge>
            )}
            <div className="text-sm text-hierarchy-tertiary">
              {filteredTasks.length === tasks.length ? "" : `of ${tasks.length} total`}
            </div>
          </div>
        </CardTitle>
        
        {/* Search and Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-2 pt-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-10 input-depth"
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
            <div className="text-center py-8 text-muted-foreground">
              {searchTerm || statusFilter !== "all" ? "No tasks match your filters" : "No tasks found"}
            </div>
          ) : (
            paginatedTasks.map((task) => {
              // Fix budget calculations with proper number parsing
              const actualCost = typeof task.actualCost === 'string' ? parseFloat(task.actualCost) || 0 : task.actualCost || 0;
              const budgetCost = typeof task.estimatedCost === 'string' ? parseFloat(task.estimatedCost) || 0 : task.estimatedCost || 0;
              const budgetUsedPercent = budgetCost > 0 ? Math.round((actualCost / budgetCost) * 100) : 0;
              
              // Calculate task duration in days
              const startDate = new Date(task.startDate);
              const endDate = new Date(task.endDate);
              const taskDurationDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
              
              // Calculate days remaining and centralized status
              const today = new Date();
              const daysRemaining = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              const currentStatus = calculateTaskStatus(task, today);
              

              
              return (
                <div key={`${task.id}-${currentStatus}`} className="group relative overflow-hidden bg-card rounded-lg shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-1 cursor-pointer" onClick={() => handleTaskClick(task)}>
                  <div className="p-4">
                    {/* Task header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2 mb-1">
                          <h3 className="text-base font-semibold text-card-foreground leading-tight">{task.name}</h3>
                          <Badge className={`text-xs font-medium ${getStatusBadgeVariant(currentStatus)} flex-shrink-0`}>
                            {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                          </Badge>
                        </div>
                        {task.description && (
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {task.description}
                          </p>
                        )}
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTaskClick(task);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 p-0 flex-shrink-0 hover:bg-primary/10 hover:text-primary ml-2"
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                    </div>
                    
                    {/* Task info grid - Enhanced with duration columns */}
                    <div className="grid grid-cols-6 gap-2 mb-3 text-xs">
                      <div className="bg-neutral-subtle rounded p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Calendar className="h-3 w-3" />
                          <span className="font-medium">Start</span>
                        </div>
                        <div className="font-semibold text-foreground">
                          {new Date(task.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div className="bg-neutral-subtle rounded p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Clock className="h-3 w-3" />
                          <span className="font-medium">Duration</span>
                        </div>
                        <div className="font-semibold text-foreground">
                          {taskDurationDays} days
                        </div>
                      </div>
                      <div className="rounded p-2" style={{ backgroundColor: "hsl(var(--info-surface))" }}>
                        <div className="flex items-center gap-1" style={{ color: "hsl(var(--info-text))" }}>
                          <Clock className="h-3 w-3" />
                          <span className="font-medium">Days Left</span>
                        </div>
                        <div className="font-semibold" style={{ color: "hsl(var(--info-text))" }}>
                          {daysRemaining > 0 ? `${daysRemaining}` : currentStatus === 'complete' ? 'Done' : 'Overdue'}
                        </div>
                      </div>
                      <div className="rounded p-2" style={{ backgroundColor: "hsl(var(--primary-surface))" }}>
                        <div className="flex items-center gap-1" style={{ color: "hsl(var(--primary))" }}>
                          <DollarSign className="h-3 w-3" />
                          <span className="font-medium">Est. Budget</span>
                        </div>
                        <div className="font-semibold" style={{ color: "hsl(var(--primary))" }}>
                          ${budgetCost >= 1000 ? `${(budgetCost / 1000).toFixed(0)}k` : budgetCost.toFixed(0)}
                        </div>
                      </div>
                      <div className="rounded p-2" style={{ backgroundColor: "hsl(var(--warning-surface))" }}>
                        <div className="flex items-center gap-1" style={{ color: "hsl(var(--warning-text))" }}>
                          <TrendingUp className="h-3 w-3" />
                          <span className="font-medium">Actual Cost</span>
                        </div>
                        <div className="font-semibold" style={{ color: "hsl(var(--warning-text))" }}>
                          ${actualCost >= 1000 ? `${(actualCost / 1000).toFixed(0)}k` : actualCost.toFixed(0)}
                        </div>
                      </div>
                      <div className="rounded p-2" style={{ backgroundColor: "hsl(var(--success-surface))" }}>
                        <div className="flex items-center gap-1" style={{ color: "hsl(var(--success-text))" }}>
                          <TrendingUp className="h-3 w-3" />
                          <span className="font-medium">Budget Var</span>
                        </div>
                        <div className={`font-semibold ${budgetUsedPercent > 100 ? 'text-error' : 'text-success'}`}>
                          {budgetUsedPercent}%
                        </div>
                      </div>
                    </div>
                    
                    {/* Progress section */}
                    <div className="bg-neutral-subtle rounded p-2.5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-muted-foreground">Progress: {task.progressPercent}%</span>
                        <span className="text-xs text-muted-foreground">
                          Budget: {budgetUsedPercent}% used
                        </span>
                      </div>
                      <div className="w-full rounded-full h-2" style={{ backgroundColor: "hsl(var(--neutral-200))" }}>
                        <div 
                          className={`h-2 rounded-full transition-all duration-300 ${
                            currentStatus === 'complete' ? 'bg-success' :
                            currentStatus === 'active' ? 'bg-primary' :
                            currentStatus === 'at-risk' ? 'bg-error' :
                            'bg-neutral-400'
                          }`}
                          style={{ width: `${task.progressPercent}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Status indicator line */}
                  <div className={`absolute top-0 left-0 w-full h-0.5 ${
                    currentStatus === 'complete' ? 'bg-success' :
                    currentStatus === 'active' ? 'bg-primary' :
                    currentStatus === 'at-risk' ? 'bg-error' :
                    'bg-[hsl(var(--neutral-400))]'
                  }`}></div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t">
            <div className="text-sm text-muted-foreground">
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
    </Card>
  );
}