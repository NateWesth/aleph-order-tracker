import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const moduleUrl = (source) => "data:text/javascript;base64," + Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64");
const core = moduleUrl(await readFile(new URL("../src/lib/versionedSnapshot.ts", import.meta.url), "utf8"));
const client = moduleUrl(`
export const state = { row: null, requests: [], bytes: 0, error: null, signedIn: true };
export const supabase = {
  auth: { getSession: async () => ({ data: { session: state.signedIn ? { access_token: "fixture-session" } : null }, error: null }) },
  from(table) {
    let fields, id, signal;
    const query = {
      select(value) { fields = value; return query; },
      eq(key, value) { if (key === "id") id = value; return query; },
      order() { return query; }, limit() { return query; },
      abortSignal(value) { signal = value; return query; },
      async maybeSingle() {
        signal?.throwIfAborted(); state.requests.push({table, fields, id});
        const row = state.row && (!id || state.row.id === id) ? state.row : null;
        const data = row && Object.fromEntries(fields.split(",").map(key => [key, row[key]]));
        state.bytes += Buffer.byteLength(JSON.stringify(data));
        return { data, error: state.error };
      },
    }; return query;
  },
};
`);
const mock = await import(client);
const source = (await readFile(new URL("../src/lib/savedSnapshot.ts", import.meta.url), "utf8"))
  .replace('"@/integrations/supabase/client"', JSON.stringify(client))
  .replace('"./versionedSnapshot"', JSON.stringify(core));
const { createSavedSnapshotReader, PO_SNAPSHOT_ID } = await import(moduleUrl(source));
function reset(row) { Object.assign(mock.state, { row, requests: [], bytes: 0, error: null, signedIn: true }); }

test("real snapshot adapter selects only metadata on repeat reads and preserves full buying data", async () => {
  const row = { id: "buying-sheet", fetched_at: "2026-12-11T05:00:00Z", payload: { SKU: { stock: 23, cost: 17, notes: "x".repeat(10000) } } };
  reset(row); const read = createSavedSnapshotReader("buying_sheet_cache", row.id);
  const first = await read(); assert.deepEqual(first, row);
  await read(); await read();
  assert.deepEqual(mock.state.requests.map(request => request.fields), ["id,fetched_at", "id,payload,fetched_at", "id,fetched_at", "id,fetched_at"]);
  assert.ok(mock.state.requests.every(request => request.id === row.id));
  const oldBytes = 3 * Buffer.byteLength(JSON.stringify(row));
  assert.ok(mock.state.bytes < oldBytes, "unchanged reads must send fewer fixture response bytes than three full downloads");
});
test("PO adapter downloads changed versions but never submits a supplier order", async () => {
  reset({ id: PO_SNAPSHOT_ID, fetched_at: "v1", payload: [{ lines: [{ outstanding: 7 }] }] });
  const read = createSavedSnapshotReader("po_tracking_cache", PO_SNAPSHOT_ID);
  await read(); mock.state.row = { ...mock.state.row, fetched_at: "v2", payload: [{ lines: [{ outstanding: 3 }] }] };
  assert.deepEqual((await read()).payload, mock.state.row.payload);
  assert.equal(mock.state.requests.filter(request => request.fields.includes("payload")).length, 2);
  assert.ok(mock.state.requests.every(request => request.table === "po_tracking_cache"));
});
test("adapter surfaces access failures even when its previous payload exists", async () => {
  reset({ id: PO_SNAPSHOT_ID, fetched_at: "v1", payload: [] });
  const read = createSavedSnapshotReader("po_tracking_cache", PO_SNAPSHOT_ID); await read();
  mock.state.error = new Error("Permission denied"); await assert.rejects(read(), /Permission denied/);
  mock.state.error = null; mock.state.signedIn = false; await assert.rejects(read(), /Sign in again/);
});