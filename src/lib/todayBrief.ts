import { isActiveOrder } from "./orderLifecycle";
import { daysUntil } from "./requiredBy";

export interface TodayOrder {
  id: string;
  order_number: string | null;
  company_id?: string | null;
  status?: string | null;
  completed_date?: string | null;
  urgency?: string | null;
  required_by?: string | null;
  assigned_to?: string | null;
  created_at?: string | null;
}
export interface TodayJob { status?: string | null; stage?: string | null; completed_at?: string | null; due?: string | null }

export const TODAY_LONG_WAIT_DAYS = 7;
export const TODAY_LOOKAHEAD_DAYS = 7;
const URGENT = ["critical", "urgent", "high"];
const CLOSED = ["completed", "delivered", "cancelled", "canceled", "done", "resolved", "scrapped"];

export type AttentionKind = "overdue" | "today" | "urgent" | "waiting";
export interface AttentionRow { order: TodayOrder; kind: AttentionKind; reason: string }

const ageDays = (order: TodayOrder, now: Date) => {
  const created = order.created_at ? new Date(order.created_at).getTime() : NaN;
  return Number.isNaN(created) ? null : Math.floor((now.getTime() - created) / 86_400_000);
};

/** One reason per order, the most pressing first: overdue, due today, urgent, then waiting too long. */
export function buildTodayBrief(orders: TodayOrder[], now = new Date()) {
  const open = orders.filter(isActiveOrder);
  const attention: (AttentionRow & { rank: number; weight: number })[] = [];
  const comingUp: { order: TodayOrder; days: number }[] = [];
  let overdue = 0, dueToday = 0, urgent = 0, unassigned = 0, waiting = 0;

  for (const order of open) {
    const days = daysUntil(order.required_by, now);
    const age = ageDays(order, now);
    const isUrgent = URGENT.includes((order.urgency ?? "").toLowerCase());
    const isWaiting = age !== null && age > TODAY_LONG_WAIT_DAYS;
    if (isUrgent) urgent++;
    if (!order.assigned_to) unassigned++;
    if (isWaiting) waiting++;
    if (days !== null && days < 0) {
      overdue++;
      attention.push({ order, kind: "overdue", reason: `${-days} day${days === -1 ? "" : "s"} overdue`, rank: 0, weight: days });
    } else if (days === 0) {
      dueToday++;
      attention.push({ order, kind: "today", reason: "Due today", rank: 1, weight: 0 });
    } else if (isUrgent) {
      attention.push({ order, kind: "urgent", reason: "Marked urgent", rank: 2, weight: -(age ?? 0) });
    } else if (isWaiting) {
      attention.push({ order, kind: "waiting", reason: `Open ${age} days`, rank: 3, weight: -(age ?? 0) });
    }
    if (days !== null && days > 0 && days <= TODAY_LOOKAHEAD_DAYS) comingUp.push({ order, days });
  }

  attention.sort((a, b) => a.rank - b.rank || a.weight - b.weight || a.order.id.localeCompare(b.order.id));
  comingUp.sort((a, b) => a.days - b.days || a.order.id.localeCompare(b.order.id));
  return {
    counts: { open: open.length, overdue, dueToday, urgent, unassigned, waiting, attention: attention.length },
    attention: attention.map(({ order, kind, reason }) => ({ order, kind, reason })),
    comingUp,
  };
}
export type TodayBrief = ReturnType<typeof buildTodayBrief>;

/** Open workshop jobs and how many are past their date. */
export function workshopLoad(jobs: TodayJob[], now = new Date()) {
  const open = jobs.filter((job) => !job.completed_at && !CLOSED.includes((job.status ?? job.stage ?? "").toLowerCase()));
  return { open: open.length, overdue: open.filter((job) => { const days = daysUntil(job.due, now); return days !== null && days < 0; }).length };
}

export function greetingFor(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}
