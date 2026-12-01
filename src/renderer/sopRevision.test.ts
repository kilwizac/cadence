import { expect, test } from "bun:test";
import { newFileSop, newWrittenSop, replaceSopAttachment, setSopStatus, setSopText } from "./model";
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

const original = { storedName: "first.txt", originalName: "Inspection.txt", size: 32 };
const replacement = { storedName: "second.pdf", originalName: "New instructions.pdf", size: 128 };

test("replacing a file preserves the SOP and its training until the next approval", () => {
  const sop = newFileSop(original);
  sop.title = "Final inspection";
  sop.reviewEveryMonths = 3;
  setSopStatus(sop, "approved");
  recordTraining(sop, "inspector", "2026-04-01T12:00:00Z");
  const approved = structuredClone(sop);
  replaceSopAttachment(sop, original.storedName, replacement);
  expect(sop).toEqual(approved);

  setSopStatus(sop, "review");
  sop.updatedAt = "2026-04-01T12:00:00Z";
  replaceSopAttachment(sop, original.storedName, replacement);
  expect(sop.updatedAt).not.toBe("2026-04-01T12:00:00Z");
  expect(sop).toEqual({ ...approved, status: "review", attachment: replacement, updatedAt: sop.updatedAt });
  setSopStatus(sop, "approved");
  expect(sop.revision).toBe(2);
  expect(sop.training).toEqual(approved.training);
  expect(trainingStatus(sop.revision, sop.training.inspector)).toBe("outdated");
});

test("a replacement can repair a missing attachment but not overwrite a newer one or a written SOP", () => {
  const sop = newFileSop(original);
  delete sop.attachment;
  replaceSopAttachment(sop, undefined, replacement);
  expect(sop).toMatchObject({ attachment: replacement });
  const repaired = structuredClone(sop);
  replaceSopAttachment(sop, undefined, original);
  expect(sop).toEqual(repaired);

  const written = newWrittenSop();
  const unchanged = structuredClone(written);
  replaceSopAttachment(written, undefined, replacement);
  expect(written).toEqual(unchanged);
});

test("only an adopted replacement authorizes cleanup of the previous copy", () => {
  const sop = newFileSop(original);
  expect(replaceSopAttachment(sop, "no-longer-current.txt", replacement)).toBe(false);
  expect(replaceSopAttachment(sop, original.storedName, replacement)).toBe(true);
  setSopStatus(sop, "approved");
  expect(replaceSopAttachment(sop, replacement.storedName, original)).toBe(false);
});
