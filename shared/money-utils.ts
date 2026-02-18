export const MONEY_SCALE = 100;

export function parseMoneyToCents(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.round(value * MONEY_SCALE) : 0;
  }

  if (typeof value === "string") {
    const cleaned = value.trim().replace(/[$,]/g, "");
    if (!cleaned) return 0;
    const parsed = Number.parseFloat(cleaned);
    return Number.isFinite(parsed) ? Math.round(parsed * MONEY_SCALE) : 0;
  }

  return 0;
}

export function centsToMoney(cents: number): number {
  return cents / MONEY_SCALE;
}
