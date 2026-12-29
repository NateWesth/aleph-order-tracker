/** Pages an admin can hide from a user. "users" is never listed: it is admin-only already. */
export const PAGE_OPTIONS: { id: string; label: string }[] = [
  { id: "home", label: "Today" },
  { id: "my-work", label: "My Work" },
  { id: "orders", label: "Orders" },
  { id: "fulfillment", label: "Delivery & Collection" },
  { id: "sharpening", label: "Sharpening" },
  { id: "repairs", label: "Repairs" },
  { id: "fabrication", label: "Fabrication" },
  { id: "service-desk", label: "Assets & Service" },
  { id: "order-lab", label: "Order Lab" },
  { id: "scenario-planner", label: "Scenario Planner" },
  { id: "buying-sheet", label: "Buying" },
  { id: "control-tower", label: "Control Tower" },
  { id: "intelligence", label: "Operations Intelligence" },
  { id: "history", label: "History" },
  { id: "clients", label: "Clients" },
  { id: "suppliers", label: "Suppliers" },
  { id: "po-tracking", label: "PO Tracking" },
  { id: "items", label: "Items" },
  { id: "stats", label: "Stats" },
  { id: "commission", label: "Commission" },
];

/** Admins always see every page; everyone else sees a page unless it is on their hidden list. */
export function canSeePage(page: string, hidden: Iterable<string>, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  for (const id of hidden) if (id === page) return false;
  return true;
}

/** The page to show: the requested one when allowed, else the first allowed page, else null. */
export function resolveVisiblePage(requested: string, orderedPages: string[], hidden: Iterable<string>, isAdmin: boolean): string | null {
  const blocked = new Set(hidden);
  if (canSeePage(requested, blocked, isAdmin)) return requested;
  return orderedPages.find((page) => canSeePage(page, blocked, isAdmin)) ?? null;
}

/** An admin may not hide every page: at least one must stay visible. */
export function canHideAnother(hiddenCount: number, total = PAGE_OPTIONS.length): boolean {
  return hiddenCount < total - 1;
}
