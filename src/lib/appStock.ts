export type AppStockBalance = { sku: string; item_name: string; available: number; initialized: boolean; revision: number; updated_at: string };

/** A maintained ledger does not expire like an external inventory snapshot. */
export function appStockQuantity(balance?: AppStockBalance): number | null {
  if (!balance?.initialized || !Number.isFinite(Number(balance.available)) || Number(balance.available) < 0) return null;
  return Number(balance.available);
}

export function appStockMap(balances: AppStockBalance[]) {
  return Object.fromEntries(balances.map(balance => [balance.sku.trim().toUpperCase(), balance]));
}