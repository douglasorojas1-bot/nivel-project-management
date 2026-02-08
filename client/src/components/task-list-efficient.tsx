/**
 * ============================================================================
 * DESIGN SYSTEM NOTE - FUTURE PLATFORM-WIDE IMPLEMENTATION
 * ============================================================================
 * 
 * This component uses a refined design system that should eventually be applied
 * across the entire platform for consistency. Key design tokens:
 * 
 * BUTTONS:
 * - Height: h-8 (standard), h-7 (compact)
 * - Font: text-xs font-semibold tracking-wide
 * - Corners: rounded-lg
 * - Active state: border-blue-300 bg-blue-100 text-blue-700
 * - Inactive state: border-slate-200 bg-white text-slate-600
 * - Hover: hover:bg-slate-50 hover:border-slate-300
 * - Focus: focus-visible:ring-2 focus-visible:ring-{color}-200
 * 
 * STAT BOXES:
 * - rounded-lg border border-{color}-300 bg-{color}-100
 * - Labels: text-[10px] font-medium tracking-wide text-{color}-600
 * - Values: font-semibold tabular-nums text-{color}-800
 * 
 * STATUS BADGES:
 * - rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wide
 * - Complete: border-emerald-300 bg-emerald-100 text-emerald-700
 * - At Risk: border-red-300 bg-red-100 text-red-700
 * - Active: border-blue-300 bg-blue-100 text-blue-700
 * - Scheduled: border-slate-300 bg-slate-100 text-slate-600
 * 
 * THREE-BAR PROGRESS VISUALIZATION:
 * - Progress (blue), Budget (slate), Actual (emerald/red)
 * - Indicator dots: h-2 w-2 rounded-full
 * - Bars: h-2 rounded-full with 10% opacity tinted backgrounds
 * - Values: font-semibold tabular-nums
 * 
 * TODO: Apply this design system to schedule.tsx views, CalendarView, 
 *       SplitView, ProgressView, and all other platform components.
 * ============================================================================
 */

import { useState, useMemo, useEffect } from "react";
import { Task, ChangeOrder } from "@shared/schema";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit, ChevronLeft, ChevronRight, Calendar, DollarSign, Clock, TrendingUp, ArrowRight, CalendarX2, Filter, BarChart3, Link2 } from "lucide-react";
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
  changeOrders?: ChangeOrder[];
}

type TaskChangeOrderSummary = {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
};

export function TaskListEfficient({
  tasks,
  onEditTask,
  initialFilter = "all",
  onFilterChange,
  projectEndDate,
  tradeFilter,
  onTradeFilterChange,
  variant = "card",
  changeOrders,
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

  const changeOrderSummaryByTask = useMemo(() => {
    if (!changeOrders || changeOrders.length === 0) {
      return new Map<number, TaskChangeOrderSummary>();
    }
    const summaryMap = new Map<number, TaskChangeOrderSummary>();
    changeOrders.forEach((order) => {
      if (!order.taskId) return;
      const normalizedStatus = (order.status ?? "pending").toString().toLowerCase();
      const current = summaryMap.get(order.taskId) ?? { total: 0, approved: 0, pending: 0, rejected: 0 };
      current.total += 1;
      if (normalizedStatus === "approved") {
        current.approved += 1;
      } else if (normalizedStatus === "rejected") {
        current.rejected += 1;
      } else {
        current.pending += 1;
      }
      summaryMap.set(order.taskId, current);
    });
    return summaryMap;
  }, [changeOrders]);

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
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-lg font-semibold text-foreground tracking-tight">Activities</span>
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600">
            {filteredTasks.length}
          </span>
          {(statusFilter !== "all" || tradeFilter) && (
            <button
              onClick={() => {
                handleStatusChange("all");
                onTradeFilterChange?.(null);
              }}
              className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {tradeFilter && (
            <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
              {tradeFilter} Trade
            </span>
          )}
          {filteredTasks.length !== tasks.length && (
            <span className="text-muted-foreground">of {tasks.length} total</span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-slate-400" />
          <input
            type="text"
            placeholder="Search activities..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
          />
        </div>
        <Select value={statusFilter} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-[140px] rounded-lg border-slate-200 bg-white text-sm font-medium focus:border-blue-300 focus:ring-2 focus:ring-blue-100">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="rounded-lg border-slate-200">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="at-risk">At Risk</SelectItem>
            <SelectItem value="complete">Complete</SelectItem>
          </SelectContent>
        </Select>
        <Select value={viewDensity} onValueChange={(value: 'normal' | 'compact') => setViewDensity(value)}>
          <SelectTrigger className="w-[130px] rounded-lg border-slate-200 bg-white text-sm font-medium focus:border-blue-300 focus:ring-2 focus:ring-blue-100">
            <SelectValue placeholder="View density" />
          </SelectTrigger>
          <SelectContent className="rounded-lg border-slate-200">
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="compact">Compact</SelectItem>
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
            const changeOrderSummary = changeOrderSummaryByTask.get(task.id);
            const statusToneClass =
              currentStatus === 'complete'
                ? 'border border-emerald-200 hover:border-emerald-300 hover:ring-2 hover:ring-emerald-100/70'
                : currentStatus === 'at-risk'
                ? 'border border-red-200 hover:border-red-300 hover:ring-2 hover:ring-red-100/70'
                : currentStatus === 'active'
                ? 'border border-blue-200 hover:border-blue-300 hover:ring-2 hover:ring-blue-100/70'
                : 'border border-slate-200 hover:border-slate-300 hover:ring-2 hover:ring-slate-100/70';

            return (
              <div
                key={`${task.id}-${currentStatus}`}
                className={`group relative cursor-pointer overflow-hidden rounded-lg bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${statusToneClass}`}
                onClick={() => handleTaskClick(task)}
              >
                <div className="absolute right-3 top-3 flex items-center gap-1 text-[10px] font-semibold text-muted-foreground/70">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full shadow-sm ${
                      currentStatus === 'complete'
                        ? 'bg-emerald-500/80'
                        : currentStatus === 'at-risk'
                        ? 'bg-red-500/80'
                        : currentStatus === 'active'
                        ? 'bg-blue-500/80'
                        : 'bg-slate-500/70'
                    }`}
                  />
                </div>
                <div className="p-4">
                  <div className="mb-3 flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-start gap-2">
                        <h3 className="text-base font-semibold leading-tight text-card-foreground">{task.name}</h3>
                        <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wide flex-shrink-0 ${
                          currentStatus === 'complete' 
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-700' 
                            : currentStatus === 'at-risk'
                            ? 'border-red-300 bg-red-100 text-red-700'
                            : currentStatus === 'active'
                            ? 'border-blue-300 bg-blue-100 text-blue-700'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}>
                          {currentStatus === 'at-risk' ? 'At Risk' : currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                        </span>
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
                      {changeOrderSummary && changeOrderSummary.total > 0 && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
                          <BarChart3 className="h-3.5 w-3.5" />
                          <span className="font-semibold text-foreground">
                            Change Orders: {changeOrderSummary.total}
                          </span>
                          <span className="text-muted-foreground">
                            (Approved {changeOrderSummary.approved}
                            {changeOrderSummary.pending > 0 ? ` · Pending ${changeOrderSummary.pending}` : ""})
                          </span>
                        </div>
                      )}
                      {task.dependencies && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Link2 className="h-3 w-3 flex-shrink-0" />
                          <span className="font-medium">Predecessors:</span>
                          <div className="flex flex-wrap gap-1">
                            {task.dependencies.split(",").map((depId) => {
                              const id = parseInt(depId.trim());
                              if (isNaN(id)) return null;
                              const depTask = tasks.find((t) => t.id === id);
                              return (
                                <Badge key={id} variant="secondary" className="rounded-full px-2 py-0 text-[10px]">
                                  {depTask?.name || `#${id}`}
                                </Badge>
                              );
                            })}
                          </div>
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
                    <div className="rounded-lg border border-slate-200 bg-slate-100 p-2">
                      <div className="flex items-center gap-1 text-slate-600">
                        <Calendar className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Start</span>
                      </div>
                      <div className="font-semibold tabular-nums text-slate-800">
                        {new Date(task.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-100 p-2">
                      <div className="flex items-center gap-1 text-slate-600">
                        <Clock className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Duration</span>
                      </div>
                      <div className="font-semibold tabular-nums text-slate-800">{taskDurationDays} days</div>
                    </div>
                    <div className="rounded-lg border border-blue-300 bg-blue-100 p-2">
                      <div className="flex items-center gap-1 text-blue-600">
                        <Clock className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Days Left</span>
                      </div>
                      <div className="font-semibold tabular-nums text-blue-800">
                        {daysRemaining > 0 ? `${daysRemaining}` : currentStatus === 'complete' ? 'Done' : 'Overdue'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-100 p-2">
                      <div className="flex items-center gap-1 text-slate-600">
                        <DollarSign className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Est. Budget</span>
                      </div>
                      <div className="font-semibold tabular-nums text-slate-800">
                        ${budgetCost >= 1000 ? `${(budgetCost / 1000).toFixed(0)}k` : budgetCost.toFixed(0)}
                      </div>
                    </div>
                    <div className={`rounded-lg border p-2 ${budgetUsedPercent > 100 ? 'border-red-300 bg-red-100' : 'border-emerald-300 bg-emerald-100'}`}>
                      <div className={`flex items-center gap-1 ${budgetUsedPercent > 100 ? 'text-red-600' : 'text-emerald-600'}`}>
                        <TrendingUp className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Actual Cost</span>
                      </div>
                      <div className={`font-semibold tabular-nums ${budgetUsedPercent > 100 ? 'text-red-800' : 'text-emerald-800'}`}>
                        ${actualCost >= 1000 ? `${(actualCost / 1000).toFixed(0)}k` : actualCost.toFixed(0)}
                      </div>
                    </div>
                    <div className={`rounded-lg border p-2 ${budgetUsedPercent > 100 ? 'border-red-300 bg-red-100' : 'border-emerald-300 bg-emerald-100'}`}>
                      <div className={`flex items-center gap-1 ${budgetUsedPercent > 100 ? 'text-red-600' : 'text-emerald-600'}`}>
                        <TrendingUp className="h-3 w-3" />
                        <span className="text-[10px] font-medium tracking-wide">Budget Var</span>
                      </div>
                      <div className={`font-semibold tabular-nums ${budgetUsedPercent > 100 ? 'text-red-800' : 'text-emerald-800'}`}>
                        {budgetUsedPercent}%
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 mt-2 border-t border-border/40 space-y-1.5">
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                      <span className="w-14 text-muted-foreground tracking-wide">Progress</span>
                      <div className="flex-1 h-2 rounded-full bg-blue-500/10">
                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${task.progressPercent}%` }} />
                      </div>
                      <span className="w-12 text-right font-semibold tabular-nums text-foreground">{task.progressPercent}%</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <span className="h-2 w-2 rounded-full bg-slate-400 shrink-0" />
                      <span className="w-14 text-muted-foreground tracking-wide">Budget</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-400/10">
                        <div className="h-full rounded-full bg-slate-400" style={{ width: '100%' }} />
                      </div>
                      <span className="w-12 text-right font-semibold tabular-nums text-foreground">
                        {budgetCost >= 1000 ? `$${(budgetCost / 1000).toFixed(0)}k` : `$${budgetCost.toFixed(0)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${budgetUsedPercent > 100 ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      <span className="w-14 text-muted-foreground tracking-wide">Actual</span>
                      <div className={`flex-1 h-2 rounded-full ${budgetUsedPercent > 100 ? 'bg-red-500/10' : 'bg-emerald-500/10'}`}>
                        <div 
                          className={`h-full rounded-full ${budgetUsedPercent > 100 ? 'bg-red-500' : 'bg-emerald-500'}`} 
                          style={{ width: `${Math.min(budgetUsedPercent, 100)}%` }} 
                        />
                      </div>
                      <span className={`w-12 text-right font-semibold tabular-nums ${budgetUsedPercent > 100 ? 'text-red-600' : 'text-foreground'}`}>
                        {actualCost >= 1000 ? `$${(actualCost / 1000).toFixed(0)}k` : `$${actualCost.toFixed(0)}`}
                      </span>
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