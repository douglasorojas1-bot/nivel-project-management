"use client"

import * as React from "react"
import { Check, ChevronsUpDown, X, Link2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useToast } from "@/hooks/use-toast"
import { wouldCreateCycle } from "@/lib/cpm-calculations"
import type { Task } from "@shared/schema"

interface PredecessorSelectProps {
  tasks: Task[]
  currentTaskId?: number
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
}

/**
 * Multi-select combobox for choosing predecessor tasks (Finish-to-Start).
 * Modeled after TradeCombobox. Stores/returns comma-separated task IDs.
 */
export function PredecessorSelect({
  tasks,
  currentTaskId,
  value,
  onValueChange,
  placeholder = "Select predecessors...",
  disabled = false,
}: PredecessorSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [inputValue, setInputValue] = React.useState("")
  const { toast } = useToast()

  // Parse comma-separated IDs into number[]
  const selectedIds = React.useMemo(() => {
    if (!value) return [] as number[]
    return value
      .split(",")
      .map((s) => parseInt(s.trim()))
      .filter((id) => !isNaN(id))
  }, [value])

  // Available tasks: exclude self
  const availableTasks = React.useMemo(() => {
    return tasks.filter((t) => t.id !== currentTaskId)
  }, [tasks, currentTaskId])

  // Filtered by search input
  const filteredTasks = React.useMemo(() => {
    if (!inputValue) return availableTasks
    const lower = inputValue.toLowerCase()
    return availableTasks.filter((t) =>
      t.name.toLowerCase().includes(lower),
    )
  }, [availableTasks, inputValue])

  // Map for resolving IDs to names
  const taskMap = React.useMemo(() => {
    const map = new Map<number, Task>()
    for (const t of tasks) map.set(t.id, t)
    return map
  }, [tasks])

  const handleToggle = (taskId: number) => {
    if (selectedIds.includes(taskId)) {
      // Deselect
      const next = selectedIds.filter((id) => id !== taskId)
      onValueChange(next.join(","))
    } else {
      // Cycle check only when editing an existing task
      if (currentTaskId != null) {
        const wouldCycle = wouldCreateCycle(currentTaskId, taskId, tasks)
        if (wouldCycle) {
          const taskName = taskMap.get(taskId)?.name || `Task #${taskId}`
          toast({
            title: "Circular dependency",
            description: `Cannot add "${taskName}" — this would create a circular dependency.`,
            variant: "destructive",
          })
          return
        }
      }
      const next = [...selectedIds, taskId]
      onValueChange(next.join(","))
    }
  }

  const handleRemove = (taskId: number) => {
    const next = selectedIds.filter((id) => id !== taskId)
    onValueChange(next.join(","))
  }

  const triggerLabel = React.useMemo(() => {
    if (selectedIds.length === 0) return placeholder
    if (selectedIds.length === 1) {
      const name = taskMap.get(selectedIds[0])?.name
      return name ? `1 predecessor: ${name}` : "1 predecessor"
    }
    return `${selectedIds.length} predecessors selected`
  }, [selectedIds, taskMap, placeholder])

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "w-full justify-between h-10 rounded-full font-normal",
              selectedIds.length === 0 && "text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-2 truncate">
              <Link2 className="h-4 w-4 shrink-0 opacity-50" />
              <span className="truncate">{triggerLabel}</span>
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[350px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search tasks..."
              value={inputValue}
              onValueChange={setInputValue}
            />
            <CommandList>
              <CommandEmpty>No tasks found.</CommandEmpty>
              <CommandGroup heading="Project Tasks">
                {filteredTasks.map((t) => (
                  <CommandItem
                    key={t.id}
                    value={String(t.id)}
                    onSelect={() => handleToggle(t.id)}
                    className="cursor-pointer"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedIds.includes(t.id) ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="truncate">{t.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected predecessors as removable chips */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedIds.map((id) => {
            const name = taskMap.get(id)?.name || `Task #${id}`
            return (
              <Badge
                key={id}
                variant="secondary"
                className="text-xs gap-1 pr-1"
              >
                <span className="truncate max-w-[160px]">{name}</span>
                <button
                  type="button"
                  className="ml-0.5 rounded-full hover:bg-muted-foreground/20 p-0.5"
                  onClick={() => handleRemove(id)}
                  aria-label={`Remove ${name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )
          })}
        </div>
      )}
    </div>
  )
}
