/**
 * Only units not yet received from the supplier AND not yet invoiced to the
 * customer belong in the procurement requirement. Invoiced units have already
 * left the building, so they can never need purchasing again.
 */
export function buyingRequirement(line: { quantity: number; qty_received?: number | null; qty_on_po?: number | null; qty_invoiced?: number | null; qty_completed?: number | null; progress_stage?: string | null }, invoiced = 0) {
  const quantity = Math.max(0, line.quantity || 0);
  const received = Math.min(quantity, Math.max(0, line.qty_received || 0));
  const fulfilled = line.progress_stage === 'completed' ? quantity : Math.max(received, Math.min(quantity, Math.max(0, invoiced || 0, line.qty_invoiced || 0, line.qty_completed || 0)));
  const totalNeeded = quantity - fulfilled;
  return { totalNeeded, allocatedOnPurchaseOrder: Math.min(totalNeeded, Math.max(0, (line.qty_on_po || 0) - fulfilled)) };
}

/** A shared quantity pool (invoiced units per order+SKU, or open PO units per SKU) consumed line by line so nothing is counted twice. */
export function createQuantityPool(entries: Iterable<[string, number]>) {
  const remaining = new Map<string, number>();
  for (const [key, qty] of entries) remaining.set(key, (remaining.get(key) || 0) + Math.max(0, Number(qty) || 0));
  return {
    take(key: string, wanted: number) {
      const available = remaining.get(key) || 0;
      const taken = Math.min(available, Math.max(0, wanted));
      if (taken > 0) remaining.set(key, available - taken);
      return taken;
    },
    left: (key: string) => remaining.get(key) || 0,
  };
}

export function isOpenBuyingOrder(order: { status?: string | null; completed_date?: string | null }) {
  return !order.completed_date && !["delivered", "completed", "cancelled", "canceled"].includes((order.status || "").toLowerCase());
}

/** Unknown stock is never invented; stale/missing snapshots are flagged separately. */
export function buyingShortfall(needed: number, stock: number, allocated: number) {
  return Math.max(0, needed - Math.max(0, stock || 0) - Math.max(0, allocated || 0));
}

export function buyingOrderQuantity(row: { rowKey: string; recommendedOrderQty: number }, overrides: Record<string, number>) {
  return overrides[row.rowKey] ?? row.recommendedOrderQty;
}

export function allocateBuyingQuantity(lines: Array<{ id: string; quantity: number; qty_on_po: number }>, purchased: number) {
  let remaining = Math.max(0, purchased);
  return lines.flatMap(line => {
    const added = Math.min(Math.max(0, line.quantity - line.qty_on_po), remaining);
    remaining -= added;
    return added > 0 ? [{ ...line, nextQtyOnPO: line.qty_on_po + added }] : [];
  });
}

/** Quote embedded commas, newlines and double quotes for spreadsheet exports. */
export function buyingCsvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function buyingSelectedKeys(rows: Array<{ rowKey: string }>, selected: Set<string>) {
  return rows.filter(row => selected.has(row.rowKey)).map(row => row.rowKey);
}

/** Saved open PO quantities already include linked allocations; do not add the same units again. */
export function buyingPOCoverage(needed: number, linked: number, available: number, miscellaneous = false) {
  return Math.min(Math.max(0, needed), Math.max(0, miscellaneous ? linked : available));
}

export interface RestockHistoryLine { code: string | null; name: string; description?: string | null; quantity: number | null; completed_at: string | null; order_id: string | null; ordered_at?: string | null }
export interface RestockSuggestion { rowKey: string; sku: string; itemName: string; isMiscellaneous: boolean; monthsAppeared: number; avgMonthlyQty: number; totalOrders: number; lastOrderedDate: string }

/**
 * Items bought in at least two different months, one row per product. Shared
 * SKUs such as M-MISCELLANEOUS are split by description (via `identityOf`), so
 * unrelated one-off lines never add up to one oversized suggestion. Rank by
 * distinct customer orders, never by line count or bulk quantities.
 */
export function buildSuggestedRestock<T extends RestockHistoryLine>(
  items: T[],
  activeKeys: Set<string>,
  identityOf: (item: T) => string,
  describe: (item: T) => { itemName: string; isMiscellaneous: boolean },
): RestockSuggestion[] {
  const products = new Map<string, { sku: string; itemName: string; isMiscellaneous: boolean; months: Map<string, number>; orderIds: Set<string>; lastDate: string }>();
  for (const item of items) {
    const sku = (item.code || "").trim().toUpperCase();
    const date = item.ordered_at || item.completed_at || "";
    const month = date.substring(0, 7);
    if (!sku || !month || !item.order_id) continue;
    const rowKey = identityOf(item);
    if (activeKeys.has(rowKey)) continue;
    const quantity = item.quantity || 1;
    const existing = products.get(rowKey);
    if (existing) {
      existing.months.set(month, (existing.months.get(month) || 0) + quantity);
      existing.orderIds.add(item.order_id);
      if (date > existing.lastDate) existing.lastDate = date;
    } else {
      products.set(rowKey, { sku, ...describe(item), months: new Map([[month, quantity]]), orderIds: new Set([item.order_id]), lastDate: date });
    }
  }
  return Array.from(products.entries())
    .filter(([, product]) => product.months.size >= 2)
    .map(([rowKey, product]) => ({
      rowKey, sku: product.sku, itemName: product.itemName, isMiscellaneous: product.isMiscellaneous,
      monthsAppeared: product.months.size,
      avgMonthlyQty: Math.round(Array.from(product.months.values()).reduce((a, b) => a + b, 0) / product.months.size),
      totalOrders: product.orderIds.size, lastOrderedDate: product.lastDate,
    }))
    .sort((a, b) => b.totalOrders - a.totalOrders || b.monthsAppeared - a.monthsAppeared || b.lastOrderedDate.localeCompare(a.lastOrderedDate) || a.rowKey.localeCompare(b.rowKey));
}
