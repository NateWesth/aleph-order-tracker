import test from "node:test";
import assert from "node:assert/strict";
const { requiredByInfo, compareRequiredBy, daysUntil, todayDateOnly, isPastRequiredBy } = await import("../src/lib/requiredBy.ts");

// Fixed "now": 8 Dec 2026, late evening - must still count as the 8th, not the 9th.
const now = new Date(2026, 11, 8, 23, 30);

test("no date means no state", () => {
  assert.deepEqual(requiredByInfo(null, now), { state: "none", days: null, label: "" });
  assert.equal(requiredByInfo("garbage", now).state, "none");
});
test("past, today, tomorrow, soon and later", () => {
  assert.deepEqual(requiredByInfo("2026-12-05", now), { state: "overdue", days: -3, label: "3d overdue" });
  assert.deepEqual(requiredByInfo("2026-12-08", now), { state: "today", days: 0, label: "Due today" });
  assert.deepEqual(requiredByInfo("2026-12-09", now), { state: "soon", days: 1, label: "Due tomorrow" });
  assert.equal(requiredByInfo("2026-12-11", now).state, "soon");
  assert.deepEqual(requiredByInfo("2026-12-12", now), { state: "ok", days: 4, label: "Due in 4d" });
});
test("works across month and year ends", () => {
  assert.equal(daysUntil("2027-01-01", now), 24);
  assert.equal(isPastRequiredBy("2026-12-07", now), true);
  assert.equal(isPastRequiredBy("2026-12-08", now), false);
});
test("timestamps with a time part are read as their date", () => {
  assert.equal(daysUntil("2026-12-10T00:00:00+00:00", now), 2);
});
test("sorting puts earliest first and undated last", () => {
  const sorted = [null, "2026-12-20", "2026-12-09", undefined].sort(compareRequiredBy);
  assert.deepEqual(sorted, ["2026-12-09", "2026-12-20", null, undefined]);
});
test("today input value is local YYYY-MM-DD", () => {
  assert.equal(todayDateOnly(now), "2026-12-08");
});
