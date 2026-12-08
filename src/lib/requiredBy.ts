// Required-by (promised) date helpers. Dates are date-only strings ("YYYY-MM-DD") and are
// compared as calendar days in the viewer's local time, so a SAST "today" never flips to
// yesterday/tomorrow because of UTC conversion.

export type RequiredByState = "none" | "overdue" | "today" | "soon" | "ok";

export interface RequiredByInfo {
  state: RequiredByState;
  /** Whole calendar days until the date (negative when overdue). */
  days: number | null;
  /** Short badge text, e.g. "Due today", "Due in 3d", "2d overdue". */
  label: string;
}

const SOON_WINDOW_DAYS = 3;

const parseDateOnly = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function daysUntil(requiredBy: string | null | undefined, now: Date = new Date()): number | null {
  const target = parseDateOnly(requiredBy);
  if (!target) return null;
  return Math.round((target.getTime() - startOfDay(now).getTime()) / 86_400_000);
}

export function requiredByInfo(requiredBy: string | null | undefined, now: Date = new Date()): RequiredByInfo {
  const days = daysUntil(requiredBy, now);
  if (days === null) return { state: "none", days: null, label: "" };
  if (days < 0) return { state: "overdue", days, label: `${-days}d overdue` };
  if (days === 0) return { state: "today", days, label: "Due today" };
  if (days === 1) return { state: "soon", days, label: "Due tomorrow" };
  if (days <= SOON_WINDOW_DAYS) return { state: "soon", days, label: `Due in ${days}d` };
  return { state: "ok", days, label: `Due in ${days}d` };
}

/** "Fri 12 Dec" style label for tooltips and lists. */
export function formatRequiredBy(requiredBy: string | null | undefined): string {
  const date = parseDateOnly(requiredBy);
  return date ? date.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" }) : "";
}

/** Today as "YYYY-MM-DD" in local time, for <input type="date" min=...>. */
export function todayDateOnly(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Sort comparator: earlier dates first, orders without a date after those with one. */
export function compareRequiredBy(a: string | null | undefined, b: string | null | undefined): number {
  const da = parseDateOnly(a)?.getTime();
  const db = parseDateOnly(b)?.getTime();
  if (da === undefined && db === undefined) return 0;
  if (da === undefined) return 1;
  if (db === undefined) return -1;
  return da - db;
}

/** True when the order has a date that is already in the past. */
export const isPastRequiredBy = (requiredBy: string | null | undefined, now: Date = new Date()) =>
  requiredByInfo(requiredBy, now).state === "overdue";
