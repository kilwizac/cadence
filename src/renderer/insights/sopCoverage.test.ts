import { expect, test } from "bun:test";
import { newArea, newProcess, newWrittenSop } from "../model";
import { getSopCoverage } from "./sopCoverage";

test("distinguishes empty lots from uncovered processes and counts each covered process once", () => {
  const area = newArea("Bindery", 152, "production", 0, 0);
  const approved = { ...newWrittenSop(), status: "approved" as const };
  const draft = newWrittenSop();
  area.sops.push(approved, draft);
  expect(getSopCoverage(area)).toMatchObject({ covered: 0, total: 0, gaps: [] });

  const prepare = { ...newProcess("Fold"), sopIds: ["foreign", draft.id] };
  const bind = newProcess("Bind");
  area.processes.push(prepare, bind);
  expect(getSopCoverage(area)).toMatchObject({ covered: 0, total: 2 });

  prepare.sopIds.push(approved.id, approved.id);
  expect(getSopCoverage(area)).toMatchObject({ covered: 1, total: 2, gaps: [{ process: bind, reason: "no-linked-sop" }] });
  bind.sopIds.push(approved.id);
  expect(getSopCoverage(area)).toEqual({ covered: 2, total: 2, gaps: [] });
});
