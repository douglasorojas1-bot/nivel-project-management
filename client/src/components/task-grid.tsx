import React, { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Task, Project } from "@shared/schema";

import { useToast } from "@/hooks/use-toast";
import { FEATURE_FLAGS, QUERY_KEYS, VALIDATION_RULES } from "@/lib/constants";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { calculateTaskStatus, EnhancedTask } from "@/lib/task-status";
import { toNumber } from "@/lib/utils";

export interface TaskGridColumn {
  key: string;
  label: string;
  type: string;
  editable: boolean;
  locked: boolean;
  readOnly: boolean;
}

interface EditingCell {
  taskId: number;
  field: string;
}

export interface TaskGridProps {
  project: Project;
  tasks: Task[];
  filteredTasks: EnhancedTask[];
  allColumns: TaskGridColumn[];
  visibleColumns: Set<string>;
  cpmOverlay: boolean;
  criticalSet: Set<number>;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  updateTaskProgress?: (taskId: number, progress: number) => Promise<void>;
}

export const TaskGrid: React.FC<TaskGridProps> = ({
  project,
  tasks,
  filteredTasks,
  allColumns,
  visibleColumns,
  cpmOverlay,
  criticalSet,
  updateTask,
  updateTaskProgress
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [editValue, setEditValue] = useState<string>("");
  const now = useMemo(() => new Date(), [filteredTasks]);

  const visibleColumnsArray = useMemo(
    () => allColumns.filter((col) => visibleColumns.has(col.key)),
    [allColumns, visibleColumns]
  );

  const dataColumns = useMemo(
    () => visibleColumnsArray.filter((col) => col.key !== "name"),
    [visibleColumnsArray]
  );

  const handleCellEdit = useCallback(
    async (taskId: number, field: string, value: string) => {
      try {
        const task = tasks.find((t) => t.id === taskId);
        if (!task) return;

        const updateData: Record<string, unknown> = {};
        let hasWarning = false;
        let warningMessage = "";

        if (field === "progressPercent") {
          const sanitizedProgress = Math.max(0, Math.min(100, parseFloat(value) || 0));
          if (updateTaskProgress) {
            await updateTaskProgress(taskId, sanitizedProgress);
            toast({
              title: "Progress Updated",
              description: `Task progress set to ${sanitizedProgress}%`,
              variant: "default"
            });
            setEditingCell(null);
            return;
          }
          updateData[field] = sanitizedProgress;
        } else if (field === "startDate" || field === "endDate") {
          const newDate = new Date(value);
          if (isNaN(newDate.getTime())) {
            toast({
              title: "Invalid Date",
              description: "Please enter a valid date.",
              variant: "destructive"
            });
            return;
          }

          if (field === "startDate" && task.endDate) {
            const endDate = new Date(task.endDate);
            if (newDate > endDate) {
              toast({
                title: "Date Conflict",
                description: "Start date cannot be after end date.",
                variant: "destructive"
              });
              return;
            }
          } else if (field === "endDate" && task.startDate) {
            const startDate = new Date(task.startDate);
            if (newDate < startDate) {
              toast({
                title: "Date Conflict",
                description: "End date cannot be before start date.",
                variant: "destructive"
              });
              return;
            }
          }

          updateData[field] = newDate.toISOString();
        } else if (field === "estimatedCost" || field === "actualCost") {
          const min = VALIDATION_RULES.MIN_COST;
          const max = VALIDATION_RULES.MAX_COST;
          const num = parseFloat(value.replace(/[^\d.]/g, "")) || 0;
          updateData[field] = Math.max(min, Math.min(max, num));

          if (field === "actualCost") {
            const estimatedCost = task.estimatedCost || 0;
            const numericEstimated = typeof estimatedCost === 'string' ? parseFloat(estimatedCost) : estimatedCost;
            if (num > numericEstimated) {
              hasWarning = true;
              warningMessage = `Actual cost ($${num.toFixed(2)}) exceeds estimated cost ($${numericEstimated.toFixed(2)})`;
            }
          }
        } else {
          if (field === "status") {
            updateData["statusOverride"] = value;
          } else {
            updateData[field] = value;
          }
        }

        if (updateTask) {
          await updateTask(taskId, updateData);

          if (hasWarning) {
            toast({
              title: "Cost Warning",
              description: warningMessage,
              variant: "default"
            });
          } else if (field !== "startDate" && field !== "endDate") {
            const fieldDisplayName =
              field === "progressPercent"
                ? "Progress"
                : field === "estimatedCost"
                ? "Estimated Cost"
                : field === "actualCost"
                ? "Actual Cost"
                : field === "name"
                ? "Activity Name"
                : field === "statusOverride"
                ? "Status"
                : field.charAt(0).toUpperCase() + field.slice(1);

            toast({
              title: "Activity Updated",
              description: `${fieldDisplayName} has been updated successfully.`,
              variant: "default"
            });
          }

          await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ALL_PROJECTS });
          await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(project.id) });
          await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(project.id) });
        }

        setEditingCell(null);
      } catch (error) {
        console.error("Failed to update task:", error);
        toast({
          title: "Update Failed",
          description: "Failed to update activity. Please try again.",
          variant: "destructive"
        });
      }
    },
    [project.id, queryClient, tasks, toast, updateTask]
  );

  const handleCellClick = useCallback(
    (taskId: number, field: string, currentValue: unknown) => {
      const editableFields = ["name", "startDate", "endDate", "progressPercent", "estimatedCost", "actualCost"] as const;
      const canEditStatus = FEATURE_FLAGS.ALLOW_STATUS_EDIT && field === "status";
      if (![...editableFields, ...(canEditStatus ? ["status"] : [])].includes(field as any)) {
        return;
      }

      setEditingCell({ taskId, field });

      if (field === "startDate" || field === "endDate") {
        const dateValue = currentValue ? new Date(currentValue as string).toISOString().split("T")[0] : "";
        setEditValue(dateValue);
      } else if (field === "estimatedCost" || field === "actualCost") {
        const numericValue = currentValue !== undefined && currentValue !== null ? toNumber(currentValue as string | number) : undefined;
        setEditValue(
          numericValue !== undefined && Number.isFinite(numericValue)
            ? numericValue.toString()
            : ""
        );
      } else if (field === "progressPercent") {
        setEditValue(currentValue !== undefined && currentValue !== null ? String(currentValue) : "");
      } else {
        setEditValue((currentValue as string | undefined)?.toString() || "");
      }
    },
    []
  );

  const handleKeyPress = useCallback(
    (event: React.KeyboardEvent, taskId: number, field: string) => {
      if (event.key === "Enter") {
        handleCellEdit(taskId, field, editValue);
      } else if (event.key === "Escape") {
        setEditingCell(null);
      }
    },
    [editValue, handleCellEdit]
  );

  const renderCellContent = useCallback(
    (task: EnhancedTask, field: string) => {
      const value = task[field as keyof EnhancedTask] as unknown;
      const isEditing = editingCell?.taskId === task.id && editingCell?.field === field;
      const isEditable = ["name", "startDate", "endDate", "progressPercent", "estimatedCost", "actualCost"]
        .concat(FEATURE_FLAGS.ALLOW_STATUS_EDIT ? ["status"] : [])
        .includes(field);

      if (isEditing) {
        if (field === "status") {
          return (
            <select
              value={editValue}
              onChange={(event) => setEditValue(event.target.value)}
              onBlur={() => handleCellEdit(task.id, field, editValue)}
              onKeyDown={(event) => handleKeyPress(event, task.id, field)}
              onClick={(event) => event.stopPropagation()}
              className="w-full p-1 text-sm border rounded"
              autoFocus
            >
              <option value="scheduled">Scheduled</option>
              <option value="active">Active</option>
              <option value="complete">Complete</option>
              <option value="at-risk">At Risk</option>
            </select>
          );
        }

        if (field === "startDate" || field === "endDate") {
          return (
            <input
              type="date"
              value={editValue}
              onChange={(event) => setEditValue(event.target.value)}
              onBlur={() => handleCellEdit(task.id, field, editValue)}
              onKeyDown={(event) => handleKeyPress(event, task.id, field)}
              onClick={(event) => event.stopPropagation()}
              className="w-full p-2 text-sm border-2 border-blue-300 rounded-md focus:border-blue-500 focus:outline-none bg-blue-50 font-medium"
              autoFocus
              min="2020-01-01"
              max="2030-12-31"
            />
          );
        }

        return (
          <input
            type={field === "progressPercent" || field === "estimatedCost" || field === "actualCost" ? "number" : "text"}
            value={editValue}
            onChange={(event) => setEditValue(event.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(event) => handleKeyPress(event, task.id, field)}
            onClick={(event) => event.stopPropagation()}
            className="w-full p-1 text-sm border rounded"
            autoFocus
            min={field === "progressPercent" || field === "estimatedCost" || field === "actualCost" ? 0 : undefined}
            max={field === "progressPercent" ? 100 : undefined}
            step={field === "estimatedCost" || field === "actualCost" ? "0.01" : field === "progressPercent" ? "1" : undefined}
          />
        );
      }

      if (field === "progressPercent") {
        const percent = Math.min(100, (value as number) || 0);
        const status = calculateTaskStatus(task, now);

        return (
          <div className="flex items-center space-x-2">
            <div className="w-16 h-3 bg-muted rounded overflow-hidden">
              <div
                className={`h-full rounded transition-all duration-300 ${
                  status === "complete"
                    ? "bg-green-500"
                    : status === "active"
                    ? "bg-blue-500"
                    : status === "at-risk"
                    ? "bg-red-500"
                    : "bg-gray-400"
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="text-xs font-medium">{percent}%</span>
          </div>
        );
      }

      if (field === "status") {
        const status = calculateTaskStatus(task, now);
        return (
          <button
            onClick={() => handleCellClick(task.id, field, value)}
            className={`inline-block px-3 py-1 rounded-full text-xs font-medium border cursor-pointer hover:opacity-80 transition-opacity ${
              status === "complete"
                ? "bg-success/10 text-success border-success/20 hover:bg-success/20"
                : status === "active"
                ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                : status === "at-risk"
                ? "bg-error/10 text-error border-error/20 hover:bg-error/20"
                : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
            }`}
            title="Click to change status"
          >
            {status}
          </button>
        );
      }

      if (field === "estimatedCost" || field === "actualCost") {
        const numericValue = (value as number) || 0;
        const isOverBudget = field === "actualCost" && (task.budgetVariance ?? 0) > 0;
        return (
          <span className={isOverBudget ? "text-red-600 font-semibold" : ""}>
            {formatCurrency(numericValue)}
          </span>
        );
      }

      if (field === "daysRemaining") {
        const remaining = Number(value ?? 0);
        const dayColor =
          remaining < 0 ? "text-red-600 font-bold" : remaining < 3 ? "text-warning font-semibold" : "text-foreground";
        return <span className={dayColor}>{remaining}</span>;
      }

      if (field === "budgetVariance") {
        const variance = Number(value ?? 0);
        const varianceColor =
          variance > 20
            ? "text-red-600 font-bold"
            : variance > 0
            ? "text-yellow-600"
            : variance < -10
            ? "text-success"
            : "text-foreground";
        return <span className={varianceColor}>{variance.toFixed(1)}%</span>;
      }

      if (field === "scheduleVariance") {
        const variance = Number(value ?? 0);
        const scheduleColor =
          variance < -15
            ? "text-red-600 font-bold"
            : variance < -5
            ? "text-yellow-600"
            : variance > 10
            ? "text-success"
            : "text-foreground";
        return <span className={scheduleColor}>{variance.toFixed(1)}%</span>;
      }

      if (field === "riskLevel") {
        const risk = String(value ?? "");
        return (
          <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${
              risk === "high"
                ? "bg-error/10 text-error border-error/20"
                : risk === "medium"
                ? "bg-warning/10 text-warning border-warning/20"
                : "bg-success/10 text-success border-success/20"
            }`}
          >
            {risk}
          </span>
        );
      }

      if (field === "startDate" || field === "endDate") {
        return <span className="text-sm text-muted-foreground">{formatDate(value as string)}</span>;
      }

      if (field === "duration") {
        const duration = Number(value ?? 0);
        return <span className="text-sm">{duration} days</span>;
      }

      return <span className={`text-sm ${isEditable ? "cursor-pointer hover:bg-muted/50" : ""}`}>{value as React.ReactNode}</span>;
    },
    [editValue, editingCell, handleCellClick, handleCellEdit, handleKeyPress, now]
  );

  return (
    <div className="h-full flex flex-col">
      <div className="bg-muted border-b" style={{ height: "48px" }}>
        <div className="flex h-full">
          <div className="w-64 p-3 border-r bg-card font-medium flex items-center">Activity Name</div>
          <div className="flex-1 relative p-3 flex items-center">
            {dataColumns.length > 0 ? (
              <div className="w-full grid gap-0" style={{ gridTemplateColumns: `repeat(${dataColumns.length}, 1fr)` }}>
                {dataColumns.map((column, index) => (
                  <div
                    key={column.key}
                    className={`text-sm font-medium px-3 ${index < dataColumns.length - 1 ? "border-r border-border" : ""}`}
                  >
                    {column.label}
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full flex items-center justify-center text-muted-foreground text-sm">
                No columns selected
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-card">
        {filteredTasks.map((task) => {
          const status = calculateTaskStatus(task, now);
          const isCritical = criticalSet.has(task.id);

          let baseClass = "";
          if (status === "complete") {
            baseClass = "bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900";
          } else if (status === "active") {
            baseClass = "bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900";
          } else if (status === "at-risk") {
            baseClass = "bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900";
          } else if (status === "scheduled") {
            baseClass = "bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800";
          } else {
            baseClass = "hover:bg-muted/20";
          }

          const rowClassName =
            cpmOverlay && isCritical
              ? `${baseClass} border-l-4 border-l-red-500 shadow-sm`
              : cpmOverlay && !isCritical
              ? `${baseClass} opacity-60 hover:opacity-80`
              : baseClass;

          return (
            <div key={task.id} className={`flex border-b border-border ${rowClassName}`} style={{ height: "60px" }}>
              <div className="w-64 py-3 px-4 border-r border-border flex flex-col justify-center">
                {editingCell?.taskId === task.id && editingCell?.field === "name" ? (
                  <input
                    type="text"
                    value={editValue}
                    onChange={(event) => setEditValue(event.target.value)}
                    onBlur={() => handleCellEdit(task.id, "name", editValue)}
                    onKeyDown={(event) => handleKeyPress(event, task.id, "name")}
                    className="w-full p-1 text-sm border rounded font-medium"
                    autoFocus
                  />
                ) : (
                  <div
                    className="cursor-pointer hover:bg-muted/50 p-1 rounded"
                    onClick={() => handleCellClick(task.id, "name", task.name)}
                  >
                    <div className="font-medium text-sm truncate">{task.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {formatDate(task.startDate)} - {formatDate(task.endDate)}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 relative flex items-center" style={{ height: "60px" }}>
                {dataColumns.length > 0 ? (
                  <div className="w-full grid gap-0 px-3" style={{ gridTemplateColumns: `repeat(${dataColumns.length}, 1fr)` }}>
                    {dataColumns.map((column, index) => {
                      const columnConfig = allColumns.find((col) => col.key === column.key);
                      const isEditable = columnConfig?.editable && !columnConfig?.locked && !columnConfig?.readOnly;

                      return (
                        <div
                          key={column.key}
                          className={`text-sm px-3 ${index < dataColumns.length - 1 ? "border-r border-border" : ""} ${
                            isEditable ? "cursor-pointer hover:bg-muted/50 p-1 rounded" : ""
                          }`}
                          onClick={
                            isEditable
                              ? () => handleCellClick(task.id, column.key, task[column.key as keyof EnhancedTask])
                              : undefined
                          }
                        >
                          {renderCellContent(task, column.key)}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="w-full flex items-center justify-center text-muted-foreground text-sm px-3">
                    No data columns visible
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {filteredTasks.length === 0 && (
          <div className="flex items-center justify-center h-32 text-muted-foreground">
            No activities match the current filters
          </div>
        )}
      </div>
    </div>
  );
};

TaskGrid.displayName = "TaskGrid";

export default TaskGrid;
