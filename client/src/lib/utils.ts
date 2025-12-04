import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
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

type MinimalUser = { 
  id?: number | null; 
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
} | null | undefined;
type MinimalUserInput = MinimalUser | number | string;

/**
 * Displays the best available identifier for a user.
 * Prefers firstName + lastName, then name, then falls back to a stable ID-based placeholder.
 */
export function formatUserDisplay(
  user: MinimalUserInput,
  userId?: number | null,
  fallback: string | null = null
): string | null {
  const defaultLabel = fallback ?? "System";
  const fallbackLabel = (preferredId?: number | null) => {
    if (typeof preferredId === "number" && Number.isFinite(preferredId)) {
      return `User #${preferredId}`;
    }
    return defaultLabel;
  };

  if (user === null || user === undefined) {
    return fallbackLabel(userId);
  }

  if (typeof user === "number") {
    return fallbackLabel(user);
  }

  if (typeof user === "string") {
    const trimmed = user.trim();
    return trimmed || fallbackLabel(userId);
  }

  // Prefer firstName + lastName over generic name
  const firstName = user.firstName;
  const lastName = user.lastName;
  if (typeof firstName === "string" && typeof lastName === "string") {
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (fullName) {
      return fullName;
    }
  }

  const name = user.name;
  if (typeof name === "string") {
    const trimmed = name.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return fallbackLabel(user.id ?? userId);
}
