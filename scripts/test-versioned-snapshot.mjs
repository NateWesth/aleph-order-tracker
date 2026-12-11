import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";
const source = await readFile(new URL("../src/lib/versionedSnapshot.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { createVersionedSnapshotReader } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

function setup() {
  const state = { scope: "staff-session", row: { id: "buying-sheet", fetched_at: "v1", payload: { qty: 17 } }, metadataCalls: 0, payloadCalls: 0, error: null };
  const read = createVersionedSnapshotReader({
    scope: async () => state.scope,
    metadata: async () => { state.metadataCalls++; if (state.error) throw state.error; return state.row && { id: state.row.id, fetched_at: state.row.fetched_at }; },
    payload: async () => { state.payloadCalls++; return state.row; },
  });
  return { state, read };
}
test("unchanged snapshots check metadata every time but download the exact payload once", async () => {
  const { state, read } = setup(); const first = await read();
  assert.equal(await read(), first); assert.equal(await read(), first);
  assert.equal(state.metadataCalls, 3); assert.equal(state.payloadCalls, 1);
  assert.deepEqual(first.payload, { qty: 17 });
});
test("changed versions download the new quantities immediately", async () => {
  const { state, read } = setup(); await read();
  state.row = { ...state.row, fetched_at: "v2", payload: { qty: 29 } };
  assert.deepEqual((await read()).payload, { qty: 29 }); assert.equal(state.payloadCalls, 2);
});
test("a different snapshot identity cannot reuse matching timestamps", async () => {
  const { state, read } = setup(); await read(); state.row = { ...state.row, id: "another-po-cache" };
  assert.equal((await read()).id, "another-po-cache"); assert.equal(state.payloadCalls, 2);
});
test("overlapping recovery reads serialize and avoid duplicate payloads", async () => {
  const { state, read } = setup(); const results = await Promise.all([read(), read(), read()]);
  assert.equal(state.payloadCalls, 1); assert.equal(state.metadataCalls, 3); assert.equal(results[0], results[2]);
});
test("failed checks throw, recover and never claim stale data is current", async () => {
  const { state, read } = setup(); await read(); state.error = new Error("Access denied");
  await assert.rejects(read(), /Access denied/); state.error = null;
  state.row = { ...state.row, fetched_at: "v2" }; await read(); assert.equal(state.payloadCalls, 2);
});
test("deleted or no-longer-readable rows clear reuse", async () => {
  const { state, read } = setup(); const old = state.row; await read(); state.row = null;
  assert.equal(await read(), null); state.row = old; await read(); assert.equal(state.payloadCalls, 2);
});
test("unknown versions are always downloaded instead of assumed unchanged", async () => {
  const { state, read } = setup(); state.row.fetched_at = null; await read(); await read();
  assert.equal(state.payloadCalls, 2);
});
test("sign-out and a different session cannot reuse a previous session's data", async () => {
  const { state, read } = setup(); await read(); state.scope = null;
  await assert.rejects(read(), /Sign in again/); state.scope = "other-staff-session";
  await read(); assert.equal(state.payloadCalls, 2);
});
test("aborted checks do not download or certify a snapshot", async () => {
  const { state, read } = setup(); const controller = new AbortController(); controller.abort();
  await assert.rejects(read(controller.signal), { name: "AbortError" });
  assert.equal(state.metadataCalls, 0); assert.equal(state.payloadCalls, 0);
  await read(); assert.equal(state.payloadCalls, 1);
});
test("session changes during a read reject its result", async () => {
  let scope = "first"; let calls = 0;
  const read = createVersionedSnapshotReader({ scope: async () => scope,
    metadata: async () => ({ id: "po", fetched_at: "v1" }),
    payload: async () => { calls++; scope = "second"; return { id: "po", fetched_at: "v1", payload: [] }; },
  });
  await assert.rejects(read(), /session changed/); await read(); assert.equal(calls, 2);
});
test("failed payload downloads retry the new version rather than retaining a false version", async () => {
  let version = "v1"; let fail = false; let downloads = 0;
  const read = createVersionedSnapshotReader({ scope: async () => "staff",
    metadata: async () => ({ id: "po", fetched_at: version }),
    payload: async () => { downloads++; if (fail) throw new Error("Download failed"); return { id: "po", fetched_at: version, payload: [version] }; },
  });
  await read(); version = "v2"; fail = true;
  await assert.rejects(read(), /Download failed/); fail = false;
  assert.deepEqual((await read()).payload, ["v2"]); assert.equal(downloads, 3);
});
test("a newer version arriving between metadata and payload is retained accurately", async () => {
  let downloads = 0;
  const read = createVersionedSnapshotReader({ scope: async () => "staff",
    metadata: async () => ({ id: "po", fetched_at: downloads ? "v2" : "v1" }),
    payload: async () => { downloads++; return { id: "po", fetched_at: "v2", payload: [23] }; },
  });
  assert.equal((await read()).fetched_at, "v2"); await read(); assert.equal(downloads, 1);
});