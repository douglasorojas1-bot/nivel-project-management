import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Safely converts a value to a number with consistent handling of edge cases
 * @param value - The value to convert (string, number, null, undefined)
 * @param defaultValue - Default value to return if conversion fails (default: 0)
 * @returns A valid number
 */
export function toNumber(value: string | number | null | undefined, defaultValue: number = 0): number {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }

  if (typeof value === 'number') {
    return isNaN(value) ? defaultValue : value;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return defaultValue;
    }

    // Remove currency symbols and commas for cost parsing
    const cleaned = trimmed.replace(/[$,]/g, '');
    const parsed = parseFloat(cleaned);

    return isNaN(parsed) ? defaultValue : parsed;
  }

  return defaultValue;
}
