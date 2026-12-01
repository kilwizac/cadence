import { describe, expect, test } from "bun:test";
import { produce } from "immer";
import { emptyWorkspace, newArea, newWrittenSop, setSopStatus } from "../model";
import { newPerson } from "./model";
import { canRecordTrainingGap, findTrainingGap, getTrainingMatrix, recordTrainingGap, trainingRegisterRows } from "./trainingMatrixModel";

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

describe("matrix training register", () => {
  test("uses the matrix's person and area filters, approval, and recorded training", () => {
    const { workspace: { people, areas }, sop, gap } = fixture();
    const [quality] = areas;
    const [avery, morgan] = people;
    morgan.name = avery.name;
    const shipping = newArea("Shipping", 212, "shipping", 0, 0);
    areas.push(shipping);
    avery.areaIds = [shipping.id];
    shipping.sops.push({ ...newWrittenSop(), id: sop.id, title: "Other area's SOP", status: "approved", revision: 1 });
    sop.training[avery.id] = { revision: 2, trainedAt };
    sop.training[morgan.id] = previousTraining;
    sop.training["removed-person"] = { revision: 2, trainedAt };
    const duplicate = quality.sops[1];
    sop.title = duplicate.title = "Inspect parts";
    quality.sops.push(
      { ...newWrittenSop(), title: "Draft", revision: 3 },
      { ...newWrittenSop(), title: "In review", status: "review", revision: 2 },
      { ...newWrittenSop(), title: "No revision", status: "approved", revision: 0 },
    );

    const matrix = getTrainingMatrix(people, areas, { personId: avery.id, areaId: gap.areaId });
    expect(matrix.sops).toHaveLength(5);
    expect(trainingRegisterRows(matrix)).toEqual([
      { person: avery.name, area: quality.name, title: sop.title, approvedRevision: 2, status: "current", recordedRevision: 2, recordedAt: trainedAt, personId: avery.id, sopId: sop.id, areaId: quality.id },
      { person: avery.name, area: quality.name, title: duplicate.title, approvedRevision: 2, status: "missing", recordedRevision: null, recordedAt: null, personId: avery.id, sopId: duplicate.id, areaId: quality.id },
    ]);

    const allPeople = trainingRegisterRows(getTrainingMatrix(people, areas, { personId: null, areaId: quality.id }));
    expect(allPeople).toHaveLength(4);
    expect(allPeople[2]).toMatchObject({ person: morgan.name, personId: morgan.id, status: "outdated", recordedRevision: 1, recordedAt: previousTraining.trainedAt });
    const all = trainingRegisterRows(getTrainingMatrix(people, areas, { personId: null, areaId: null }));
    expect(all).toHaveLength(6);
    expect(all[2]).toMatchObject({ sopId: sop.id, areaId: shipping.id });
  });

  test("has no records without visible people or approved SOPs", () => {
    const { workspace: { people, areas } } = fixture();
    const scope = { personId: null, areaId: areas[0].id };
    expect(trainingRegisterRows(getTrainingMatrix([], areas, scope))).toEqual([]);
    for (const sop of areas[0].sops) setSopStatus(sop, "draft");
    expect(trainingRegisterRows(getTrainingMatrix(people, areas, scope))).toEqual([]);
  });
});
