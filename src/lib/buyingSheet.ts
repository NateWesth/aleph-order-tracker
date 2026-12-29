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

export interface RestockHistoryLine { code: string | null; name: string; description?: string | null; quantity: number | null; completed_at: string | null; order_id: string | null; ordered_at?: string | null; order_number?: string | null }
/** One of the three back-to-back monthly periods ending now; index 0 is the most recent. */
export interface RestockPeriod { from: string; to: string; quantity: number; orders: number }
export interface RestockOrderEvidence { orderId: string; orderNumber: string | null; date: string; quantity: number }
export interface RestockSuggestion {
  rowKey: string; sku: string; itemName: string; isMiscellaneous: boolean;
  /** How many of the three monthly periods had at least one order. Never above 3. */
  monthsAppeared: number;
  /** Total units over the whole window divided by 3, to one decimal. */
  avgMonthlyQty: number;
  totalQuantity: number; totalOrders: number; lastOrderedDate: string;
  periods: RestockPeriod[]; orders: RestockOrderEvidence[];
}

export const RESTOCK_WINDOW_MONTHS = 3;
export const RESTOCK_MIN_PERIODS = 2;

/** The same clock time `months` calendar months earlier; the day is clamped (31 May -> 28/29 Feb). */
export function monthsBefore(now: Date, months: number) {
  const day = now.getDate();
  const result = new Date(now.getTime());
  result.setDate(1);
  result.setMonth(result.getMonth() - months);
  result.setDate(Math.min(day, new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()));
  return result;
}

/** Start of the three-month window; the query and the calculation must share it. */
export const restockWindowStart = (now: Date) => monthsBefore(now, RESTOCK_WINDOW_MONTHS);

/**
 * Products ordered in at least two of the three monthly periods ending now,
 * one row per product. Shared SKUs such as M-MISCELLANEOUS are split by
 * description (via `identityOf`). Ranked by distinct customer orders, never by
 * line count or bulk quantities. Lines outside the window, without an order,
 * or without a positive quantity are ignored rather than guessed.
 */
export function buildSuggestedRestock<T extends RestockHistoryLine>(
  items: T[],
  activeKeys: Set<string>,
  identityOf: (item: T) => string,
  describe: (item: T) => { itemName: string; isMiscellaneous: boolean },
  now: Date = new Date(),
): RestockSuggestion[] {
  // bounds[0] = now, bounds[3] = window start.
  const bounds = [0, 1, 2, 3].map(months => monthsBefore(now, months).getTime());
  const products = new Map<string, { sku: string; itemName: string; isMiscellaneous: boolean; orders: Map<string, RestockOrderEvidence & { time: number }> }>();
  for (const item of items) {
    const sku = (item.code || "").trim().toUpperCase();
    const date = item.ordered_at || item.completed_at || "";
    const time = Date.parse(date);
    const quantity = Number(item.quantity);
    if (!sku || !item.order_id || !Number.isFinite(time) || time < bounds[3] || time > bounds[0]) continue;
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    const rowKey = identityOf(item);
    if (activeKeys.has(rowKey)) continue;
    let product = products.get(rowKey);
    if (!product) { product = { sku, ...describe(item), orders: new Map() }; products.set(rowKey, product); }
    const order = product.orders.get(item.order_id);
    if (order) order.quantity += quantity;
    else product.orders.set(item.order_id, { orderId: item.order_id, orderNumber: item.order_number ?? null, date, quantity, time });
  }
  const round1 = (value: number) => Math.round(value * 10) / 10;
  return Array.from(products.entries())
    .map(([rowKey, product]) => {
      const orders = Array.from(product.orders.values()).sort((a, b) => b.time - a.time || a.orderId.localeCompare(b.orderId));
      const periods: RestockPeriod[] = [0, 1, 2].map(index => {
        // The most recent period includes `now`; older ones stop just before the next period starts.
        const inPeriod = orders.filter(order => order.time >= bounds[index + 1] && (index === 0 ? order.time <= bounds[0] : order.time < bounds[index]));
        return { from: new Date(bounds[index + 1]).toISOString(), to: new Date(bounds[index]).toISOString(), quantity: round1(inPeriod.reduce((sum, order) => sum + order.quantity, 0)), orders: inPeriod.length };
      });
      const totalQuantity = round1(orders.reduce((sum, order) => sum + order.quantity, 0));
      return {
        rowKey, sku: product.sku, itemName: product.itemName, isMiscellaneous: product.isMiscellaneous,
        monthsAppeared: periods.filter(period => period.orders > 0).length,
        avgMonthlyQty: round1(totalQuantity / RESTOCK_WINDOW_MONTHS),
        totalQuantity, totalOrders: orders.length, lastOrderedDate: orders[0].date, periods,
        orders: orders.map(({ time: _time, ...order }) => ({ ...order, quantity: round1(order.quantity) })),
      };
    })
    .filter(row => row.monthsAppeared >= RESTOCK_MIN_PERIODS)
    .sort((a, b) => b.totalOrders - a.totalOrders || b.monthsAppeared - a.monthsAppeared || b.lastOrderedDate.localeCompare(a.lastOrderedDate) || a.rowKey.localeCompare(b.rowKey));
}
