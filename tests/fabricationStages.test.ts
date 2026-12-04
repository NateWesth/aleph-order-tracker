import { expect, test } from "bun:test";
import { FABRICATION_STAGES, stageLabel, stageIndex } from "../src/lib/fabricationPdf";

test("Tilling is a fabrication stage immediately before Ready for collection", () => {
  expect(stageLabel("tilling")).toBe("Tilling");
  expect(stageIndex("tilling")).toBe(FABRICATION_STAGES.length - 3);
  expect(FABRICATION_STAGES[stageIndex("tilling") + 1]).toEqual(["ready_for_collection", "Ready for collection"]);
});
