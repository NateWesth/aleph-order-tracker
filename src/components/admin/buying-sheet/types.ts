export interface BuyingSheetRow {
  /** Stable UI/workflow identity. Differs from sku for shared M-MISC lines. */
  rowKey: string;
  sku: string;
  itemName: string;
  isMiscellaneous: boolean;
  orderItemIds: string[];
  totalNeeded: number;
  stockOnHand: number;
  stockVerified?: boolean;
  /** Quantity allocated by PO webhooks to the exact awaiting order lines in this row. */
  allocatedOnPurchaseOrder: number;
  /** Open quantity reported by the shared Zoho purchase-order cache for this SKU. */
  zohoOnPurchaseOrder: number;
  /** Absolute difference between demand-linked allocations and Zoho's open PO total. */
  poVariance: number;
  onPurchaseOrder: number;
  toOrder: number;
  orders: { orderNumber: string; customerName: string; quantity: number; urgency?: string }[];
  supplierName: string;
  supplierId: string | null;
  supplierEmail?: string;
  daysWaiting: number;
  waitingSince: string;
  priorityScore: number;
  coveragePercent: number;
  hasUrgent: boolean;
  demandTrend: "up" | "down" | "stable" | "new";
  lastMonthQty: number;
  prevMonthQty: number;
  stockoutRiskDays: number | null;
  lastPurchasedDate: string | null;
  seasonalPattern: "peak" | "low" | "normal" | null;
  avgLeadTimeDays: number | null;
  // Functional fields
  safetyStock: number;
  dailyBurnRate: number;
  demandVariability: "stable" | "moderate" | "erratic";
  distinctCustomers: number;
  recommendedOrderQty: number;
  // New analytical fields
  abcClass: "A" | "B" | "C";
  reorderPoint: number;
  forecastNextMonth: number;
  supplierReliability: number | null; // 0-100%
  supplierSafetyDays?: number;
  supplierDeliverySamples?: number;
  velocityScore: number; // orders per week
  ageEscalation: "green" | "yellow" | "orange" | "red";
  conflictingUrgency: boolean; // same SKU has both normal & urgent orders
  adjustedOrderQty: number; // user-adjustable qty (defaults to recommendedOrderQty)
  estimatedCost: number | null; // toOrder x unit cost
  unitCost: number | null; // last vendor-bill unit cost
  costSource: "bill" | "item" | null;
  weeklyTrend: number; // % change week over week
}

export interface SuggestedRestockRow {
  /** One row per product; differs from sku for shared M-MISC lines. */
  rowKey: string;
  isMiscellaneous: boolean;
  sku: string;
  itemName: string;
  monthsAppeared: number;
  avgMonthlyQty: number;
  totalOrders: number;
  lastOrderedDate: string;
}

export interface ZohoStockData {
  [sku: string]: {
    stockOnHand: number | null;
    stockUpdatedAt?: string | null;
    itemName?: string;
    onPurchaseOrder: number;
    vendorName?: string;
    vendorEmail?: string;
    /** Real unit purchase cost from the latest Zoho vendor bill (fallback: item purchase rate) */
    unitCost?: number | null;
    /** Date of the latest vendor bill containing this SKU */
    lastPurchasedDate?: string | null;
    lastPurchasedQty?: number | null;
    costSource?: "bill" | "item" | null;
  };
}

export type SortField = "sku" | "itemName" | "totalNeeded" | "stockOnHand" | "onPurchaseOrder" | "toOrder" | "supplierName" | "daysWaiting" | "priorityScore" | "stockoutRiskDays";
export type SortDirection = "asc" | "desc";
export type PriorityFilter = "all" | "critical" | "high" | "medium" | "low";
export type ViewMode = "table" | "suppliers" | "quick";
export type ViewDensity = "compact" | "comfortable";

export const PINNED_KEY = "buying-sheet-pinned";
export const DENSITY_KEY = "buying-sheet-density";
export const RECENTLY_ORDERED_KEY = "buying-sheet-recently-ordered";

export const loadPinned = (): string[] => {
  try { return JSON.parse(localStorage.getItem(PINNED_KEY) || "[]"); } catch { return []; }
};
export const savePinned = (pinned: string[]) => {
  localStorage.setItem(PINNED_KEY, JSON.stringify(pinned));
};
export const loadDensity = (): ViewDensity => {
  return (localStorage.getItem(DENSITY_KEY) as ViewDensity) || "comfortable";
};
export const saveDensity = (density: ViewDensity) => {
  localStorage.setItem(DENSITY_KEY, density);
};

export interface RecentlyOrderedItem {
  sku: string;
  itemName: string;
  quantity: number;
  orderedAt: string;
  supplier: string;
}

export const loadRecentlyOrdered = (): RecentlyOrderedItem[] => {
  try { return JSON.parse(localStorage.getItem(RECENTLY_ORDERED_KEY) || "[]"); } catch { return []; }
};
export const saveRecentlyOrdered = (items: RecentlyOrderedItem[]) => {
  localStorage.setItem(RECENTLY_ORDERED_KEY, JSON.stringify(items.slice(0, 50)));
};

export const getPriorityLevel = (score: number): PriorityFilter => {
  if (score >= 70) return "critical";
  if (score >= 50) return "high";
  if (score >= 30) return "medium";
  return "low";
};

export const NOTES_KEY = "buying-sheet-notes";
export const SNAPSHOT_KEY = "buying-sheet-snapshot";

export const loadNotes = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(NOTES_KEY) || "{}"); } catch { return {}; }
};
export const saveNotes = (notes: Record<string, string>) => {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
};
