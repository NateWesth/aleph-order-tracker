import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/pageAccess.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exports = {};
vm.runInNewContext(js, { exports });
const { canSeePage, resolveVisiblePage, canHideAnother, PAGE_OPTIONS } = exports;
const order = ["home", "orders", "stats"];

test("a user with nothing hidden sees every page", () => {
  for (const page of PAGE_OPTIONS) assert.equal(canSeePage(page.id, [], false), true);
});

test("a hidden page is not visible to that user, other pages still are", () => {
  assert.equal(canSeePage("stats", ["stats"], false), false);
  assert.equal(canSeePage("orders", ["stats"], false), true);
});

test("admins see every page even when pages are on their hidden list", () => {
  assert.equal(canSeePage("stats", ["stats"], true), true);
  assert.equal(resolveVisiblePage("stats", order, ["stats"], true), "stats");
});

test("opening a hidden page lands on the first page the user may see", () => {
  assert.equal(resolveVisiblePage("stats", order, ["stats", "home"], false), "orders");
  assert.equal(resolveVisiblePage("orders", order, ["stats"], false), "orders");
});

test("a user with every page hidden is shown no page", () => {
  assert.equal(resolveVisiblePage("home", order, order, false), null);
});

test("the Users page cannot be hidden and the last visible page cannot be hidden", () => {
  assert.equal(PAGE_OPTIONS.some((page) => page.id === "users"), false);
  assert.equal(canHideAnother(PAGE_OPTIONS.length - 2), true);
  assert.equal(canHideAnother(PAGE_OPTIONS.length - 1), false);
});
