import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const load = (name, context = {}) => {
  const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: (id) => context[id], Date });
  return exports;
};
const { buildTodayBrief, workshopLoad, greetingFor } = load("todayBrief", { "./orderLifecycle": load("orderLifecycle"), "./requiredBy": load("requiredBy") });

const now = new Date(2026, 11, 29, 9, 0, 0);
const daysAgo = (n) => new Date(now.getTime() - n * 86_400_000).toISOString();
const orders = [
  { id: "a", order_number: "A", required_by: "2026-12-20", created_at: daysAgo(20), assigned_to: "u" },
  { id: "b", order_number: "B", required_by: "2026-12-28", created_at: daysAgo(2), assigned_to: "u", urgency: "urgent" },
  { id: "c", order_number: "C", required_by: "2026-12-29", created_at: daysAgo(1), assigned_to: "u" },
  { id: "d", order_number: "D", urgency: "urgent", created_at: daysAgo(1) },
  { id: "e", order_number: "E", created_at: daysAgo(8), assigned_to: "u" },
  { id: "f", order_number: "F", created_at: daysAgo(7), assigned_to: "u" },
  { id: "g", order_number: "G", required_by: "2027-01-02", created_at: daysAgo(1), assigned_to: "u" },
  { id: "h", order_number: "H", required_by: "2026-12-01", status: "delivered", created_at: daysAgo(40) },
  { id: "i", order_number: "I", required_by: "2026-12-01", status: "cancelled", created_at: daysAgo(40) },
  { id: "j", order_number: "J", required_by: "2026-12-01", completed_date: daysAgo(3), created_at: daysAgo(40) },
];

test("completed, delivered and cancelled orders are never counted or listed", () => {
  const brief = buildTodayBrief(orders, now);
  assert.equal(brief.counts.open, 7);
  assert.equal(brief.attention.some((row) => ["h", "i", "j"].includes(row.order.id)), false);
});

test("attention lists the most overdue first, then due today, urgent, then open over 7 days", () => {
  const brief = buildTodayBrief(orders, now);
  assert.deepEqual(Array.from(brief.attention, (row) => row.order.id), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(Array.from(brief.attention, (row) => row.reason), ["9 days overdue", "1 day overdue", "Due today", "Marked urgent", "Open 8 days"]);
});

test("counts: an order open exactly 7 days is not yet waiting too long", () => {
  const { counts } = buildTodayBrief(orders, now);
  assert.deepEqual({ ...counts }, { open: 7, overdue: 2, dueToday: 1, urgent: 2, unassigned: 1, waiting: 2, attention: 5 });
});

test("coming up holds only orders due in the next 7 days, soonest first", () => {
  const brief = buildTodayBrief([...orders, { id: "k", order_number: "K", required_by: "2027-01-06", created_at: daysAgo(1) }], now);
  assert.deepEqual(Array.from(brief.comingUp, (row) => [row.order.id, row.days]), [["g", 4]]);
});

test("workshop load counts open jobs and those past their date", () => {
  const load = workshopLoad([
    { status: "in_progress", due: "2026-12-20" },
    { status: "received", due: "2026-12-29" },
    { status: "completed", due: "2026-12-01" },
    { stage: "welding", completed_at: daysAgo(1), due: "2026-12-01" },
    { stage: "welding" },
  ], now);
  assert.deepEqual({ ...load }, { open: 3, overdue: 1 });
});

test("greeting follows the time of day", () => {
  assert.equal(greetingFor(new Date(2026, 0, 1, 8)), "Good morning");
  assert.equal(greetingFor(new Date(2026, 0, 1, 13)), "Good afternoon");
  assert.equal(greetingFor(new Date(2026, 0, 1, 18)), "Good evening");
});
