import { expect, test } from "bun:test";
import { newWrittenSop, setSopStatus, setSopText } from "./model";
import { recordTraining, trainingStatus } from "./people/model";

test("approved SOP text cannot change under a current training record", () => {
  const sop = newWrittenSop();
  setSopText(sop, "title", "Final inspection");
  setSopText(sop, "content", "<p>Inspect the first part.</p>");
  setSopStatus(sop, "approved");
  recordTraining(sop, "inspector", "2026-04-01T12:00:00Z");
  const approved = structuredClone(sop);
  setSopText(sop, "title", "Changed title");
  setSopText(sop, "content", "<p>Inspect every part.</p>");
  expect(sop).toEqual(approved);

  setSopStatus(sop, "draft");
  setSopText(sop, "content", "<p>Inspect every part.</p>");
  expect(sop.content).toBe("<p>Inspect every part.</p>");
  expect(sop.revision).toBe(1);
  setSopStatus(sop, "approved");
  expect(sop.revision).toBe(2);
  expect(sop.training).toEqual(approved.training);
  expect(trainingStatus(sop.revision, sop.training.inspector)).toBe("outdated");
});
