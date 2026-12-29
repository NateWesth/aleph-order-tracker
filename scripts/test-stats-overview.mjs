import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

function load(path, imports = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, require: name => imports[name], Date, Map, Set, Math, Number, Array });
  return exports;
}
const lifecycle = load('../src/lib/orderLifecycle.ts');
const { buildStatsOverview } = load('../src/lib/statsOverview.ts', { '@/lib/orderLifecycle': lifecycle });

const now = new Date('2026-12-29T10:00:00Z');
const range = { from: new Date('2026-11-29T10:00:00Z'), to: now };
const order = (id, patch) => ({ id, order_number: id, status: 'ordered', urgency: 'normal', created_at: '2026-12-27T08:00:00Z', completed_date: null, total_amount: 0, company_id: 'c1', assigned_to: null, ...patch });
const orders = [
  order('OPEN-NEW', { total_amount: 1000, assigned_to: 'u1' }),
  order('OPEN-OLD', { created_at: '2026-12-10T08:00:00Z', urgency: 'urgent', total_amount: 500, assigned_to: 'u1' }),
  order('DONE-FAST', { status: 'delivered', created_at: '2026-12-01T08:00:00Z', completed_date: '2026-12-03T08:00:00Z', total_amount: 2000, company_id: 'c2' }),
  order('DONE-SLOW', { status: 'delivered', created_at: '2026-12-01T08:00:00Z', completed_date: '2026-12-07T08:00:00Z', total_amount: 300, company_id: 'c2' }),
  order('DONE-BEFORE', { status: 'delivered', created_at: '2026-10-01T08:00:00Z', completed_date: '2026-10-05T08:00:00Z', total_amount: 9000 }),
  order('CANCELLED', { status: 'cancelled', created_at: '2026-12-02T08:00:00Z' }),
];
const items = [
  { order_id: 'OPEN-NEW', quantity: 10, qty_on_po: 6, qty_received: 4, qty_invoiced: 1, qty_completed: 0 },
  { order_id: 'DONE-FAST', quantity: 50, qty_on_po: 0, qty_received: 0, qty_invoiced: 0, qty_completed: 0 },
];
const stats = buildStatsOverview(orders, items, range, now);

test('completed and cancelled orders never count as open work', () => {
  assert.equal(stats.open.count, 2);
  assert.equal(stats.open.value, 1500);
  assert.deepEqual(stats.workload.map(w => [w.userId, w.open]), [['u1', 2]]);
});

test('an open order is waiting too long only after more than a week', () => {
  assert.equal(stats.open.waitingLong, 1);
  assert.equal(stats.open.urgent, 1);
  assert.deepEqual(stats.open.oldest.map(o => [o.orderNumber, o.daysOpen]), [['OPEN-OLD', 19], ['OPEN-NEW', 2]]);
});

test('unit stages come from open orders only', () => {
  assert.deepEqual({ ...stats.pipeline }, { awaitingStock: 4, onOrder: 2, toInvoice: 3, readyToDeliver: 1 });
});

test('period figures use the chosen dates and real completion times', () => {
  assert.equal(stats.period.received, 5);
  assert.equal(stats.period.completed, 2);
  assert.equal(stats.period.avgTurnaroundDays, 4);
  assert.equal(stats.period.receivedValue, 3800);
  assert.deepEqual(stats.clients.map(c => [c.companyId, c.orders, c.value]), [['c2', 2, 2300], ['c1', 3, 1500]]);
  assert.equal(stats.weekly.reduce((sum, week) => sum + week.completed, 0), 2);
});
