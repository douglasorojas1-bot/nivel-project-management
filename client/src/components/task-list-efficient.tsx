import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit, ChevronLeft, ChevronRight, Calendar, DollarSign, Clock, TrendingUp, ArrowRight, CalendarX2, Filter } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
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
  variant?: "card" | "embedded";
}

export function TaskListEfficient({
  tasks,
  onEditTask,
  initialFilter = "all",
  onFilterChange,
  projectEndDate,
  tradeFilter,
  onTradeFilterChange,
  variant = "card",
}: TaskListEfficientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed" | "at-risk" | "scheduled">(initialFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewDensity, setViewDensity] = useState<'normal' | 'compact'>('normal');
  const isEmbedded = variant === "embedded";
  const itemsPerPage = viewDensity === 'compact' ? 20 : 15;

  // Handle task click - opens unified task detail drawer managed by Dashboard
  const handleTaskClick = (task: Task) => {
    onEditTask?.(task);
  };

  const deriveTradeFromName = (taskName: string): string => {
    const name = taskName.toLowerCase();
    if (name.includes('permit') || name.includes('planning') || name.includes('approval')) return 'Permits';
    if (name.includes('demolition') || name.includes('demo') || name.includes('remove')) return 'Demolition';
    if (name.includes('structural') || name.includes('foundation') || name.includes('framing')) return 'Structural';
    if (name.includes('mep') || name.includes('electrical') || name.includes('plumbing') || name.includes('hvac') || name.includes('mechanical')) return 'MEP';
    if (name.includes('interior') || name.includes('finish') || name.includes('flooring') || name.includes('paint') || name.includes('drywall')) return 'Interior Finishes';
    return 'General';
  };

  const getTaskTrade = (task: Task): string => {
    if (task.phase && task.phase.trim().length > 0) {
      return task.phase;
    }
    return deriveTradeFromName(task.name);
  };

  // Filter tasks based on search, status, and trade using centralized status
  const filteredTasks = useMemo(() => {
    const today = new Date();
    return tasks.filter(task => {
      const matchesSearch = task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      const currentStatus = calculateTaskStatus(task, today);
      const matchesStatus = statusFilter === "all" || currentStatus === statusFilter;
      const matchesTrade = !tradeFilter || getTaskTrade(task) === tradeFilter;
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



  const headerSection = (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-hierarchy-primary">
          <span className="text-base font-semibold">Activities ({filteredTasks.length})</span>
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
              Clear filters
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-hierarchy-tertiary">
          {tradeFilter && (
            <Badge variant="outline" className="text-xs">
              {tradeFilter} Trade
            </Badge>
          )}
          <div>{filteredTasks.length === tasks.length ? "" : `of ${tasks.length} total`}</div>
        </div>
      </div>
      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
          <Input
            placeholder="Search activities..."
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
    </div>
  );

  const listSection = (
    <>
      <div className="grid gap-3">
        {paginatedTasks.length === 0 ? (
          tasks.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="No Activities Scheduled"
              description="Start building your project schedule by adding activities with dates, budgets, and progress tracking."
              size="compact"
            />
          ) : (
            <EmptyState
              icon={Filter}
              title="No Activities Match Your Filters"
              description="Try adjusting your search or filter criteria to find activities."
              size="compact"
            />
          )
        ) : (
          paginatedTasks.map((task) => {
            const actualCost = typeof task.actualCost === 'string' ? parseFloat(task.actualCost) || 0 : task.actualCost || 0;
            const budgetCost = typeof task.estimatedCost === 'string' ? parseFloat(task.estimatedCost) || 0 : task.estimatedCost || 0;
            const budgetUsedPercent = budgetCost > 0 ? Math.round((actualCost / budgetCost) * 100) : 0;
            const startDate = new Date(task.startDate);
            const endDate = new Date(task.endDate);
            const taskDurationDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
            const today = new Date();
            const daysRemaining = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            const currentStatus = calculateTaskStatus(task, today);
            const tradeLabel = getTaskTrade(task);
            const contractorLabel = task.contractor?.trim();
            const subcontractorLabel = task.subcontractor?.trim();

            return (
              <div
                key={`${task.id}-${currentStatus}`}
                className="group relative cursor-pointer overflow-hidden rounded-lg bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
                onClick={() => handleTaskClick(task)}
              >
                <div className="p-4">
                  <div className="mb-3 flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-start gap-2">
                        <h3 className="text-base font-semibold leading-tight text-card-foreground">{task.name}</h3>
                        <Badge className={`text-xs font-medium ${getStatusBadgeVariant(currentStatus)} flex-shrink-0`}>
                          {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                        </Badge>
                      </div>
                      {task.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed">{task.description}</p>
                      )}
                      {(tradeLabel || contractorLabel || subcontractorLabel) && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                          {tradeLabel && (
                            <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px] uppercase tracking-wide">
                              {tradeLabel}
                            </Badge>
                          )}
                          {contractorLabel && (
                            <Badge variant="secondary" className="rounded-full px-2 py-0 text-[10px] font-medium text-foreground">
                              GC: {contractorLabel}
                            </Badge>
                          )}
                          {subcontractorLabel && (
                            <span className="inline-flex items-center gap-1">
                              <ArrowRight className="h-3 w-3" />
                              {subcontractorLabel}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTaskClick(task);
                      }}
                      className="ml-2 flex h-7 w-7 flex-shrink-0 items-center justify-center p-0 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-primary/10 hover:text-primary"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  </div>

                  <div className="mb-3 grid grid-cols-6 gap-2 text-xs">
                    <div className="rounded bg-neutral-subtle p-2">
                      <div className="mb-1 flex items-center gap-1 text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span className="font-medium">Start</span>
                      </div>
                      <div className="font-semibold text-foreground">
                        {new Date(task.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <div className="rounded bg-neutral-subtle p-2">
                      <div className="mb-1 flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span className="font-medium">Duration</span>
                      </div>
                      <div className="font-semibold text-foreground">{taskDurationDays} days</div>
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

                  <div className="rounded bg-neutral-subtle p-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">Progress: {task.progressPercent}%</span>
                      <span className="text-xs text-muted-foreground">Budget: {budgetUsedPercent}% used</span>
                    </div>
                    <div className="h-2 w-full rounded-full" style={{ backgroundColor: "hsl(var(--neutral-200))" }}>
                      <div
                        className={`h-2 rounded-full transition-all duration-300 ${
                          currentStatus === 'complete'
                            ? 'bg-success'
                            : currentStatus === 'active'
                            ? 'bg-primary'
                            : currentStatus === 'at-risk'
                            ? 'bg-error'
                            : 'bg-neutral-400'
                        }`}
                        style={{ width: `${task.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div
                  className={`absolute left-0 top-0 h-0.5 w-full ${
                    currentStatus === 'complete'
                      ? 'bg-success'
                      : currentStatus === 'active'
                      ? 'bg-primary'
                      : currentStatus === 'at-risk'
                      ? 'bg-error'
                      : 'bg-[hsl(var(--neutral-400))]'
                  }`}
                />
              </div>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t pt-4">
          <div className="text-sm text-muted-foreground">
            Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredTasks.length)} of {filteredTasks.length} activities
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
    </>
  );

  if (isEmbedded) {
    return (
      <div className="space-y-4">
        <div className="px-4">
          {headerSection}
        </div>
        {listSection}
      </div>
    );
  }

  return (
    <Card className="card-depth scrollbar-dark">
      <CardHeader className="pb-3">{headerSection}</CardHeader>
      <CardContent className="pt-3">{listSection}</CardContent>
    </Card>
  );
}