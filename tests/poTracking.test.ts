import { describe, expect, test } from "bun:test";
import { applyLocalPOCollectionProgress } from "../src/lib/poTracking";

const po = {
  purchaseOrderId: "po-1",
  outstandingValue: 300,
  lines: [{ sku: "ABC", name: "Part", description: "", quantity: 3, quantityReceived: 0, quantityBilled: 0, outstanding: 3, rate: 100 }],
};

describe("PO Tracker confirmed collection progress", () => {
  test("a partial app receipt reduces pending units and outstanding value", () => {
    const result = applyLocalPOCollectionProgress(po, { lines: { "sku:abc": 1 } });
    expect(result.lines[0].quantityReceived).toBe(1);
    expect(result.lines[0].outstanding).toBe(2);
    expect(result.outstandingValue).toBe(200);
  });

  test("a full app receipt leaves zero pending without changing the ordered quantity", () => {
    const result = applyLocalPOCollectionProgress(po, { lines: { "sku:abc": 3 } });
    expect(result.lines[0].quantity).toBe(3);
    expect(result.lines[0].outstanding).toBe(0);
    expect(result.outstandingValue).toBe(0);
  });

  test("Zoho's greater received quantity is never overwritten by older app progress", () => {
    const source = { ...po, lines: [{ ...po.lines[0], quantityReceived: 2, outstanding: 1 }] };
    const result = applyLocalPOCollectionProgress(source, { lines: { "sku:abc": 1 } });
    expect(result.lines[0].quantityReceived).toBe(2);
    expect(result.lines[0].outstanding).toBe(1);
  });
});
