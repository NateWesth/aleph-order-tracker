import { isActiveOrder, orderItemBuckets, type QuantityLine } from "@/lib/orderLifecycle";

export interface StatsOrder {
  id: string;
  order_number: string;
  status: string | null;
  urgency: string | null;
  created_at: string | null;
  completed_date: string | null;
  total_amount: number | null;
  company_id: string | null;
  assigned_to: string | null;
}
export interface StatsItem extends QuantityLine { order_id: string }

const DAY = 86_400_000;
/** An open order is "waiting too long" once it is more than a week old. */
export const LONG_WAIT_DAYS = 7;

const time = (value: string | null | undefined) => (value ? new Date(value).getTime() : Number.NaN);
const weekStart = (ms: number) => {
  const day = new Date(ms);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
};

/** Everything the Stats page shows about orders, worked out from saved orders and their item counters. */
export function buildStatsOverview(orders: StatsOrder[], items: StatsItem[], range: { from: Date; to: Date }, now = new Date()) {
  const nowMs = now.getTime();
  const from = range.from.getTime();
  const to = range.to.getTime();
  const within = (value: string | null | undefined) => { const ms = time(value); return ms >= from && ms <= to; };

  const open = orders.filter(isActiveOrder);
  const openIds = new Set(open.map((order) => order.id));
  const daysOpen = (order: StatsOrder) => Math.max(0, Math.floor((nowMs - time(order.created_at)) / DAY) || 0);

  const pipeline = { awaitingStock: 0, onOrder: 0, toInvoice: 0, readyToDeliver: 0 };
  for (const item of items) {
    if (!openIds.has(item.order_id)) continue;
    const buckets = orderItemBuckets(item);
    pipeline.awaitingStock += buckets["awaiting-stock"];
    pipeline.onOrder += buckets.ordered;
    pipeline.toInvoice += buckets["in-stock"];
    pipeline.readyToDeliver += buckets["ready-for-delivery"];
  }

  const received = orders.filter((order) => within(order.created_at));
  const completed = orders.filter((order) => !isActiveOrder(order) && within(order.completed_date));
  const turnarounds = completed
    .map((order) => (time(order.completed_date) - time(order.created_at)) / DAY)
    .filter((days) => Number.isFinite(days) && days >= 0);
  const sortedTurnarounds = [...turnarounds].sort((a, b) => a - b);
  const median = sortedTurnarounds.length ? (sortedTurnarounds[Math.floor((sortedTurnarounds.length - 1) / 2)] + sortedTurnarounds[Math.ceil((sortedTurnarounds.length - 1) / 2)]) / 2 : null;
  const clientExposure = new Map<string, { companyId: string | null; orders: number; value: number; longWaiting: number }>();
  for (const order of open) {
    const key = order.company_id ?? "";
    const entry = clientExposure.get(key) ?? { companyId: order.company_id, orders: 0, value: 0, longWaiting: 0 };
    entry.orders += 1;
    entry.value += Number(order.total_amount) || 0;
    if (daysOpen(order) > LONG_WAIT_DAYS) entry.longWaiting += 1;
    clientExposure.set(key, entry);
  }

  const weeks = Math.min(12, Math.max(4, Math.ceil((to - from) / (7 * DAY))));
  const firstWeek = weekStart(to) - (weeks - 1) * 7 * DAY;
  const weekly = Array.from({ length: weeks }, (_, index) => {
    const start = new Date(firstWeek);
    start.setDate(start.getDate() + index * 7);
    return { start: start.getTime(), received: 0, completed: 0 };
  });
  const bump = (value: string | null | undefined, key: "received" | "completed") => {
    const ms = time(value);
    if (!Number.isFinite(ms)) return;
    const week = weekly.find((entry) => entry.start === weekStart(ms));
    if (week) week[key] += 1;
  };
  for (const order of orders) {
    bump(order.created_at, "received");
    if (!isActiveOrder(order)) bump(order.completed_date, "completed");
  }

  const clients = new Map<string, { companyId: string | null; orders: number; value: number }>();
  for (const order of received) {
    const key = order.company_id ?? "";
    const entry = clients.get(key) ?? { companyId: order.company_id, orders: 0, value: 0 };
    entry.orders += 1;
    entry.value += Number(order.total_amount) || 0;
    clients.set(key, entry);
  }

  const workload = new Map<string, { userId: string | null; open: number }>();
  for (const order of open) {
    const key = order.assigned_to ?? "";
    const entry = workload.get(key) ?? { userId: order.assigned_to, open: 0 };
    entry.open += 1;
    workload.set(key, entry);
  }

  const aging = [
    { label: "0–7 days", min: 0, max: 7, count: 0, value: 0 },
    { label: "8–14 days", min: 8, max: 14, count: 0, value: 0 },
    { label: "15–30 days", min: 15, max: 30, count: 0, value: 0 },
    { label: "Over 30 days", min: 31, max: Infinity, count: 0, value: 0 },
    { label: "Date unknown", min: -1, max: -1, count: 0, value: 0 },
  ];
  for (const order of open) {
    const age = Number.isFinite(time(order.created_at)) ? daysOpen(order) : -1;
    const band = aging.find((entry) => age >= entry.min && age <= entry.max)!;
    band.count += 1;
    band.value += Number(order.total_amount) || 0;
  }
  const unassigned = open.filter((order) => !order.assigned_to);

  return {
    aging: aging.filter((entry) => entry.min !== -1 || entry.count > 0),
    open: {
      count: open.length,
      waitingLong: open.filter((order) => daysOpen(order) > LONG_WAIT_DAYS).length,
      urgent: open.filter((order) => ["urgent", "critical", "high"].includes((order.urgency ?? "").toLowerCase())).length,
      value: open.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
      unassigned: unassigned.length,
      unassignedValue: unassigned.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
      waitingValue: open.filter((order) => daysOpen(order) > LONG_WAIT_DAYS).reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
      urgentUnassigned: unassigned.filter((order) => ["urgent", "critical", "high"].includes((order.urgency ?? "").toLowerCase())).length,
      oldest: Array.from(open)
        .sort((a, b) => daysOpen(b) - daysOpen(a) || a.order_number.localeCompare(b.order_number))
        .slice(0, 8)
        .map((order) => ({ id: order.id, orderNumber: order.order_number, companyId: order.company_id, urgency: order.urgency, daysOpen: daysOpen(order) })),
    },
    pipeline,
    period: {
      received: received.length,
      completed: completed.length,
      receivedValue: received.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
      completedValue: completed.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
      medianTurnaroundDays: median === null ? null : Math.round(median * 10) / 10,
      turnaroundSample: turnarounds.length,
      p90TurnaroundDays: sortedTurnarounds.length ? Math.round(sortedTurnarounds[Math.ceil(sortedTurnarounds.length * 0.9) - 1] * 10) / 10 : null,
      avgTurnaroundDays: turnarounds.length ? Math.round((turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length) * 10) / 10 : null,
    },
    weekly,
    activity: buildOrderActivity(orders, now),
    clients: Array.from(clients.values()).sort((a, b) => b.value - a.value || b.orders - a.orders).slice(0, 6),
    clientExposure: Array.from(clientExposure.values()).sort((a, b) => b.value - a.value || b.orders - a.orders).slice(0, 6),
    workload: Array.from(workload.values()).sort((a, b) => b.open - a.open),
  };
}

export type StatsOverview = ReturnType<typeof buildStatsOverview>;

/** Creation activity, not staff productivity; UTC+2 has no daylight-saving shift. */
export function buildOrderActivity(orders: StatsOrder[], now = new Date()) {
  const cells = Array.from({ length: 168 }, (_, index) => ({ day: Math.floor(index / 24), hour: index % 24, count: 0 }));
  const seen = new Set<string>();
  const from = now.getTime() - 90 * DAY;
  for (const order of orders) {
    const ms = time(order.created_at);
    if (!Number.isFinite(ms) || ms < from || ms > now.getTime() || seen.has(order.id)) continue;
    seen.add(order.id);
    const local = new Date(ms + 2 * 60 * 60 * 1000);
    const day = (local.getUTCDay() + 6) % 7;
    cells[day * 24 + local.getUTCHours()].count += 1;
  }
  const total = cells.reduce((sum, cell) => sum + cell.count, 0);
  const peak = total ? [...cells].sort((a, b) => b.count - a.count || a.day - b.day || a.hour - b.hour)[0] : null;
  return { cells, total, max: Math.max(1, ...cells.map(cell => cell.count)), peak };
}
