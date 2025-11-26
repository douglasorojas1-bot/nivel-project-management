"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

// Standard construction trades based on CSI MasterFormat divisions
export const CONSTRUCTION_TRADES = [
  "General Requirements",
  "Site Work",
  "Concrete",
  "Masonry",
  "Metals",
  "Carpentry",
  "Thermal & Moisture",
  "Doors & Windows",
  "Finishes",
  "Specialties",
  "Equipment",
  "Furnishings",
  "Special Construction",
  "Conveying Systems",
  "Mechanical",
  "Electrical",
  "Plumbing",
  "HVAC",
  "Fire Suppression",
] as const

interface TradeComboboxProps {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  className?: string
}

export function TradeCombobox({
  value,
  onValueChange,
  placeholder = "Select or type a trade...",
  className,
}: TradeComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [inputValue, setInputValue] = React.useState("")

  // Combine standard trades with the current value if it's custom
  const allTrades = React.useMemo(() => {
    const trades = [...CONSTRUCTION_TRADES]
    if (value && !trades.includes(value as any)) {
      trades.push(value as any)
    }
    return trades
  }, [value])

  // Filter trades based on input
  const filteredTrades = React.useMemo(() => {
    if (!inputValue) return allTrades
    return allTrades.filter((trade) =>
      trade.toLowerCase().includes(inputValue.toLowerCase())
    )
  }, [allTrades, inputValue])

  // Check if input is a new custom value
  const isNewValue = React.useMemo(() => {
    if (!inputValue) return false
    return !allTrades.some(
      (trade) => trade.toLowerCase() === inputValue.toLowerCase()
    )
  }, [allTrades, inputValue])

  const handleSelect = (selectedValue: string) => {
    onValueChange(selectedValue)
    setInputValue("")
    setOpen(false)
  }

  const handleAddCustom = () => {
    if (inputValue.trim()) {
      onValueChange(inputValue.trim())
      setInputValue("")
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between h-10 rounded-full font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          {value || placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search or type custom trade..."
            value={inputValue}
            onValueChange={setInputValue}
          />
          <CommandList>
            <CommandEmpty>
              {inputValue ? (
                <div className="py-2 px-2">
                  <p className="text-sm text-muted-foreground mb-2">
                    No matching trade found.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full justify-start"
                    onClick={handleAddCustom}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add "{inputValue}"
                  </Button>
                </div>
              ) : (
                "No trades found."
              )}
            </CommandEmpty>
            <CommandGroup heading="Construction Trades">
              {filteredTrades.map((trade) => (
                <CommandItem
                  key={trade}
                  value={trade}
                  onSelect={() => handleSelect(trade)}
                  className="cursor-pointer"
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === trade ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {trade}
                </CommandItem>
              ))}
            </CommandGroup>
            {isNewValue && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Custom">
                  <CommandItem
                    value={inputValue}
                    onSelect={handleAddCustom}
                    className="cursor-pointer"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add "{inputValue}"
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}





