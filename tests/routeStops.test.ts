import { describe, expect, test } from "bun:test";
import type { DispatchDocument } from "../src/lib/dispatchDocuments";
import { groupByParty, routeStopsFromParties } from "../src/lib/routeStops";

const doc = (id: string, kind: "collection" | "delivery", reference: string): DispatchDocument => ({
  id, kind, source_id: id, reference, contact_name: "Aleph Client", address: "1 Main Road",
  source_created_at: "2026-12-01T08:00:00+02:00", document_date: "2026-12-01", source_status: "open", source_closed: false,
  lines: [], completed_quantities: {}, status: "scheduled", assigned_to: null, scheduled_for: "2026-12-03",
  urgent: false, method: kind, notes: "", revision: 1, review_required: false, updated_at: "2026-12-01T08:00:00+02:00",
});

describe("client and supplier route stops", () => {
  test("one party stop retains every collection and delivery document", () => {
    const stops = [doc("1", "collection", "PO-1"), doc("2", "delivery", "INV-2")].map((document) => ({ doc: document, addr: "1 Main Road" }));
    const parties = groupByParty(stops);
    expect(parties).toHaveLength(1);
    expect(parties[0].collections).toBe(1);
    expect(parties[0].deliveries).toBe(1);
    expect(routeStopsFromParties(parties).map((stop) => stop.entityId)).toEqual(["1", "2"]);
  });

  test("the same party at a different address remains a separate stop", () => {
    const parties = groupByParty([
      { doc: doc("1", "delivery", "INV-1"), addr: "1 Main Road" },
      { doc: doc("2", "delivery", "INV-2"), addr: "2 Side Road" },
    ]);
    expect(parties).toHaveLength(2);
  });
});
