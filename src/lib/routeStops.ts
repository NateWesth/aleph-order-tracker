import type { DispatchDocument } from "@/lib/dispatchDocuments";

export type PartyStop<T extends { doc: DispatchDocument; addr: string }> = {
  key: string; name: string; addr: string; docs: T[]; collections: number; deliveries: number;
};
const norm = (v: string | null | undefined) => (v || "").toLowerCase().replace(/\s+/g, " ").trim();
/** One stop per client/supplier site: same contact name and same address share a stop. */
export const partyKey = (doc: DispatchDocument, addr: string) => norm(doc.contact_name) + "|" + norm(addr);

export function groupByParty<T extends { doc: DispatchDocument; addr: string }>(stops: T[]): PartyStop<T>[] {
  const map = new Map<string, PartyStop<T>>();
  for (const s of stops) {
    const key = partyKey(s.doc, s.addr);
    let p = map.get(key);
    if (!p) { p = { key, name: s.doc.contact_name || "Unknown", addr: s.addr, docs: [], collections: 0, deliveries: 0 }; map.set(key, p); }
    p.docs.push(s);
    if (s.doc.kind === "collection") p.collections++; else p.deliveries++;
  }
  return [...map.values()];
}

/** Rebuild a saved run's per-document stops from an ordered party list; documents in a party stay together. */
export type SavedRouteStop = { entityId?: string; stopType?: string; type?: string; sequence?: number };

/** New routes save dispatch document IDs; older routes saved their source order/PO ID. */
export function routeDocumentForStop(docs: DispatchDocument[], stop: SavedRouteStop) {
  const kind = stop.stopType || stop.type;
  return docs.find((doc) => doc.id === stop.entityId)
    || docs.find((doc) => doc.source_id === stop.entityId && (!kind || doc.kind === kind));
}

export function routeStopsFromParties(parties: { docs: { doc: DispatchDocument; addr: string }[] }[]) {
  let seq = 0;
  return parties.flatMap(p => p.docs.map(s => ({
    sequence: ++seq, stopType: s.doc.kind, entityId: s.doc.id, reference: s.doc.reference,
    label: s.doc.contact_name, address: s.addr, completed: false,
  })));
}

/** Closing a saved run does not fabricate receipts or modify its documents. */
export const isOpenRoute = (route: { status: string }) => !["completed", "cancelled"].includes(route.status);
export async function saveRouteStatus(db: any, route: { id: string; updated_at: string }, status: string) {
  const { data, error } = await db.from("dispatch_routes").update({ status })
    .eq("id", route.id).eq("updated_at", route.updated_at).select("id,status");
  if (error) throw new Error(error.message);
  if (!data?.some((r: any) => r.id === route.id && r.status === status)) throw new Error("Route changed or could not be saved. Refresh and try again.");
}
