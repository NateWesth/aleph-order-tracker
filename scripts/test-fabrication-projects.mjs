import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/fabricationProjects.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exports = {};
vm.runInNewContext(js, { exports });
const { fabricationProjectsForView } = exports;

const projects = [
  { id: "strip", name: "Tank", client_name: "Alpha", project_number: "FAB-1", project_type: "new_build", stage: "stripping" },
  { id: "weld", name: "Frame", client_name: "Beta", project_number: "FAB-2", project_type: "repair", stage: "welding" },
  { id: "done", name: "Old tank", client_name: "Alpha", project_number: "FAB-3", project_type: "new_build", stage: "completed" },
];
const filters = { tab: "active", stageFilter: "all", typeFilter: "all", query: "" };
const ids = (rows) => rows.map((row) => row.id);

test("the initial fabrication view contains every open project and no completed projects", () => {
  assert.deepEqual(ids(fabricationProjectsForView(projects, filters)), ["strip", "weld"]);
});

test("choosing Stripping shows only open projects currently in Stripping", () => {
  assert.deepEqual(ids(fabricationProjectsForView(projects, { ...filters, stageFilter: "stripping" })), ["strip"]);
});

test("choosing a stage never pulls a completed project back into the open list", () => {
  assert.deepEqual(fabricationProjectsForView(projects, { ...filters, stageFilter: "completed" }), []);
});

test("History remains completed-only when an active pipeline stage was previously selected", () => {
  assert.deepEqual(ids(fabricationProjectsForView(projects, { ...filters, tab: "history", stageFilter: "stripping" })), ["done"]);
});

test("stage filtering keeps the existing project type and search filters", () => {
  assert.deepEqual(ids(fabricationProjectsForView(projects, { ...filters, stageFilter: "welding", typeFilter: "repair", query: "beta" })), ["weld"]);
  assert.deepEqual(fabricationProjectsForView(projects, { ...filters, stageFilter: "welding", typeFilter: "new_build", query: "beta" }), []);
});
