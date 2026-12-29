import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

function load(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, Set, Map, Math, Number, String });
  return exports;
}
const app = load('../src/lib/poTracking.ts');
const server = load('../supabase/functions/_shared/po-number.ts');
const line = (quantity, quantityReceived = 0, quantityBilled = 0) => ({ quantity, quantityReceived, quantityBilled });

test('a PO number is the same purchase order with or without the dash', () => {
  for (const rules of [app, server]) {
    assert.equal(rules.normalizePONumber('PO-4630'), rules.normalizePONumber('PO4630'));
    assert.equal(rules.normalizePONumber('po 4630'), 'PO4630');
    assert.ok(rules.poReferenceKeys('PO4630 / INV 9912').includes('PO4630'));
    assert.ok(rules.poReferenceKeys('Ref: PO 4630').includes('PO4630'));
    assert.ok(!rules.poReferenceKeys('INV-4631').includes('PO4630'));
    assert.deepEqual([...rules.poReferenceKeys('')], []);
  }
});

test('a captured supplier invoice completes the purchase order', () => {
  assert.equal(app.poProgress({ billedStatus: 'billed', lines: [line(10)] }), 'complete');
  assert.equal(app.poProgress({ billedStatus: 'to_be_billed', matchedBill: 'INV-77', lines: [line(10)] }), 'complete');
  assert.equal(app.poProgress({ billedStatus: '', lines: [line(10, 0, 10), line(4, 4, 0)] }), 'complete');
});

test('partly invoiced or received purchase orders stay open as partial', () => {
  assert.equal(app.poProgress({ billedStatus: 'partially_billed', lines: [line(10)] }), 'partial');
  assert.equal(app.poProgress({ billedStatus: 'to_be_billed', lines: [line(10, 3, 0), line(5)] }), 'partial');
});

test('a purchase order with no invoice and no receipt is awaiting stock', () => {
  assert.equal(app.poProgress({ billedStatus: 'to_be_billed', lines: [line(10), line(5)] }), 'awaiting');
  assert.equal(app.poProgress({ lines: [] }), 'awaiting');
});
