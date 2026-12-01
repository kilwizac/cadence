import { describe, expect, test } from "bun:test";
import { produce } from "immer";
import { emptyWorkspace, newArea, newWrittenSop, setSopStatus } from "../model";
import { newPerson } from "./model";
import { canRecordTrainingGap, findTrainingGap, recordTrainingGap } from "./trainingMatrixModel";

const trainedAt = "2026-11-30T12:00:00.000Z";
const previousTraining = { revision: 1, trainedAt: "2026-11-22T18:00:00.000Z" };

function fixture() {
  const workspace = emptyWorkspace();
  const person = newPerson("Avery Smith");
  const another = newPerson("Morgan Lee");
  const area = newArea("Quality", 152, "quality", 0, 0);
  const sop = { ...newWrittenSop(), status: "approved" as const, revision: 2 };
  const otherSop = { ...newWrittenSop(), status: "approved" as const, revision: 2 };
  area.sops.push(sop, otherSop);
  workspace.areas.push(area);
  workspace.people.push(person, another);
  return { workspace, gap: { personId: person.id, areaId: area.id, sopId: sop.id, revision: sop.revision }, sop, another };
}

describe("matrix training signoff", () => {
  test.each(["missing", "outdated"])("records the exact person and revision when the cell is %s", (status) => {
    const { workspace, gap, sop, another } = fixture();
    if (status === "outdated") sop.training[gap.personId] = previousTraining;
    sop.training[another.id] = previousTraining;

    expect(findTrainingGap(workspace, gap)?.sop).toBe(sop);
    const result = produce(workspace, (draft) => recordTrainingGap(draft, gap, trainedAt));

    expect(result.areas[0].sops[0].training).toEqual({
      [gap.personId]: { revision: 2, trainedAt },
      [another.id]: previousTraining,
    });
    expect(result.areas[0].sops[1]).toBe(workspace.areas[0].sops[1]);
  });

  test("does not replace the timestamp when confirmation repeats", () => {
    const { workspace, gap } = fixture();
    const recorded = produce(workspace, (draft) => recordTrainingGap(draft, gap, trainedAt));
    expect(findTrainingGap(recorded, gap)).toBeUndefined();
    expect(produce(recorded, (draft) => recordTrainingGap(draft, gap, "2026-12-01T12:00:00.000Z"))).toBe(recorded);
  });

  test.each(["draft", "review", "never approved"] as const)("does not offer or record training when the SOP is %s", (state) => {
    const { workspace, gap, sop } = fixture();
    if (state === "never approved") {
      sop.revision = 0;
      gap.revision = 0;
    } else {
      setSopStatus(sop, state);
    }
    expect(canRecordTrainingGap(sop, gap.personId)).toBe(false);
    expect(produce(workspace, (draft) => recordTrainingGap(draft, gap, trainedAt))).toBe(workspace);
  });

  test("does not silently sign off a newer approved revision", () => {
    const { workspace, gap, sop } = fixture();
    sop.training[gap.personId] = previousTraining;
    setSopStatus(sop, "review");
    setSopStatus(sop, "approved");

    expect(sop.revision).toBe(3);
    expect(findTrainingGap(workspace, gap)).toBeUndefined();
    expect(produce(workspace, (draft) => recordTrainingGap(draft, gap, trainedAt))).toBe(workspace);
  });

  test.each(["person", "SOP", "area"])("does nothing when the %s was removed after opening confirmation", (removed) => {
    const { workspace, gap } = fixture();
    if (removed === "person") workspace.people.shift();
    else if (removed === "SOP") workspace.areas[0].sops.shift();
    else workspace.areas = [];

    expect(findTrainingGap(workspace, gap)).toBeUndefined();
    expect(produce(workspace, (draft) => recordTrainingGap(draft, gap, trainedAt))).toBe(workspace);
  });
});
