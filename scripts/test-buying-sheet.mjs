import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";
const source = await readFile(new URL("../src/lib/buyingSheet.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { buyingRequirement, buyingShortfall, isOpenBuyingOrder, buyingOrderQuantity, allocateBuyingQuantity } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const { buyingCsvCell, buyingSelectedKeys } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
test("export preserves quoted product names and multiline notes", () => {
  assert.equal(buyingCsvCell('Blade 12"\nHeavy, duty'), '"Blade 12""\nHeavy, duty"');
});
test("quick actions target only selected rows visible in the queue", () => {
  assert.deepEqual(buyingSelectedKeys([{rowKey:"visible"}], new Set(["hidden", "visible"])), ["visible"]);
});
test("partial receipt is not purchased twice", () => {
  const r = buyingRequirement({ quantity: 10, qty_received: 4, qty_on_po: 7 });
  assert.deepEqual(r, { totalNeeded: 6, allocatedOnPurchaseOrder: 3 });
  assert.equal(buyingShortfall(r.totalNeeded, 1, r.allocatedOnPurchaseOrder), 2);
});
test("fully received lines have no requirement", () => assert.deepEqual(buyingRequirement({ quantity: 10, qty_received: 10, qty_on_po: 10 }), { totalNeeded: 0, allocatedOnPurchaseOrder: 0 }));
test("closed orders never enter procurement", () => {
  assert.equal(isOpenBuyingOrder({ status: "delivered" }), false);
  assert.equal(isOpenBuyingOrder({ status: "ordered", completed_date: "2026-09-30" }), false);
  assert.equal(isOpenBuyingOrder({ status: "ordered", completed_date: null }), true);
});
test("negative stock never inflates purchases", () => assert.equal(buyingShortfall(10, -5, 3), 7));
test("a partial purchase never fully marks every demand line ordered", () => {
  assert.deepEqual(allocateBuyingQuantity([{id:"a",quantity:10,qty_on_po:3},{id:"b",quantity:8,qty_on_po:0}], 9).map(l => [l.id,l.nextQtyOnPO]), [["a",10],["b",2]]);
});
test("custom row identities keep quantity overrides separate", () => {
  assert.equal(buyingOrderQuantity({ rowKey: "M-MISC:one", recommendedOrderQty: 8 }, { "M-MISC:one": 2 }), 2);
  assert.equal(buyingOrderQuantity({ rowKey: "M-MISC:two", recommendedOrderQty: 8 }, { "M-MISC:one": 2 }), 8);
});const { createQuantityPool } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
test("units already invoiced to the customer are not purchased", () => {
  assert.equal(buyingRequirement({ quantity: 10, qty_received: 0, qty_on_po: 0 }, 6).totalNeeded, 4);
  assert.equal(buyingRequirement({ quantity: 10, qty_received: 0, qty_on_po: 0 }, 12).totalNeeded, 0);
});
test("received and invoiced units are not subtracted twice", () => {
  assert.equal(buyingRequirement({ quantity: 10, qty_received: 5, qty_on_po: 5 }, 5).totalNeeded, 5);
});
test("an open supplier PO covers demand only once across lines", () => {
  const pool = createQuantityPool([["SKU-A", 12]]);
  assert.equal(pool.take("SKU-A", 10), 10);
  assert.equal(pool.take("SKU-A", 10), 2);
  assert.equal(pool.take("SKU-A", 10), 0);
});

test("M-MISCELLANEOUS restock suggestions are split by description, never added up as one SKU", async () => {
  const line = (name, quantity, completed_at, code = 'M-MISCELLANEOUS') => ({ code, name, quantity, completed_at, order_id: `${name}-${completed_at}` });
  const identity = item => item.code === 'M-MISCELLANEOUS' ? `${item.code}::${item.name.toLowerCase()}` : item.code;
  const describe = item => ({ itemName: item.name, isMiscellaneous: item.code === 'M-MISCELLANEOUS' });
  const history = [
    line('Air horn', 2, '2026-10-03'), line('Core cable', 100, '2026-11-04'), line('Carbon brush', 3, '2026-12-05'),
    line('Cut off wheel', 10, '2026-10-10'), line('Cut off wheel', 20, '2026-11-12'),
    line('Glove', 50, '2026-10-01', 'PA56'), line('Glove', 70, '2026-12-01', 'PA56'),
  ];
  const buying = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
  const suggestions = [...buying.buildSuggestedRestock(history, new Set(), identity, describe)];
  assert.deepEqual(suggestions.map(row => [row.itemName, row.avgMonthlyQty]), [['Glove', 60], ['Cut off wheel', 15]]);
  assert.equal(suggestions.find(row => row.itemName === 'Cut off wheel').isMiscellaneous, true);
  const open = [...buying.buildSuggestedRestock(history, new Set(['M-MISCELLANEOUS::cut off wheel']), identity, describe)];
  assert.deepEqual(open.map(row => row.itemName), ['Glove']);
});

test("restock ranks distinct order frequency above bulk quantities and months", async () => {
  const buying = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
  const line = (code, order_id, ordered_at, quantity) => ({ code, name: code, order_id, ordered_at, completed_at: null, quantity });
  const rows = buying.buildSuggestedRestock([
    line('FREQUENT', 'a', '2026-10-01', 1), line('FREQUENT', 'b', '2026-10-02', 1), line('FREQUENT', 'c', '2026-11-01', 1), line('FREQUENT', 'd', '2026-11-02', 1),
    line('BULK', 'x', '2026-10-01', 10000), line('BULK', 'y', '2026-11-01', 10000), line('BULK', 'z', '2026-12-01', 10000),
  ], new Set(), item => item.code, item => ({itemName:item.name,isMiscellaneous:false}));
  assert.deepEqual(rows.map(row => [row.sku, row.totalOrders]), [['FREQUENT', 4], ['BULK', 3]]);
});

test("repeated product lines on one order count once and use order dates", async () => {
  const buying = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
  const line = (order_id, ordered_at, quantity) => ({code:'SKU',name:'Product',order_id,ordered_at,completed_at:'2026-12-20',quantity});
  const rows = buying.buildSuggestedRestock([line('a','2026-10-01',2),line('a','2026-10-01',3),line('b','2026-11-01',5)],new Set(),item=>item.code,item=>({itemName:item.name,isMiscellaneous:false}));
  assert.equal(rows[0].totalOrders, 2);
  assert.equal(rows[0].monthsAppeared, 2);
  assert.equal(rows[0].avgMonthlyQty, 5);
  assert.equal(rows[0].lastOrderedDate, '2026-11-01');
});
