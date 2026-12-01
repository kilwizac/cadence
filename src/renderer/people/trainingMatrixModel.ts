import type { TrainingRegisterRow } from "../../shared/trainingRegister";
import type { Area, Person, Sop, Workspace } from "../../shared/types";
import { recordTraining, trainingStatus } from "./model";

export type TrainingScope = { personId: string | null; areaId: string | null };

const hasApprovedRevision = (sop: Sop) => sop.status === "approved" && sop.revision > 0;

export function getTrainingMatrix(people: Person[], areas: Area[], scope: TrainingScope) {
  const documentedAreas = areas.filter((area) => area.sops.length > 0);
  const person = people.find(({ id }) => id === scope.personId);
  const area = documentedAreas.find(({ id }) => id === scope.areaId);
  const visiblePeople = person ? [person] : people;
  const sops = (area ? [area] : documentedAreas).flatMap((area) => area.sops.map((sop) => ({
    area,
    sop,
    key: `${area.id}:${sop.id}`,
    title: sop.title || "Untitled SOP",
    areaName: area.name || "Untitled area",
    approved: hasApprovedRevision(sop),
  })));
  return { documentedAreas, person, area, visiblePeople, sops, approvedSops: sops.filter(({ approved }) => approved) };
}

export function trainingRegisterRows({ visiblePeople, approvedSops }: Pick<ReturnType<typeof getTrainingMatrix>, "visiblePeople" | "approvedSops">): TrainingRegisterRow[] {
  return visiblePeople.flatMap((person) => approvedSops.map(({ area, sop, title, areaName }) => {
    const record = sop.training[person.id];
    return {
      person: person.name,
      area: areaName,
      title,
      approvedRevision: sop.revision,
      status: trainingStatus(sop.revision, record),
      recordedRevision: record?.revision ?? null,
      recordedAt: record?.trainedAt ?? null,
      personId: person.id,
      sopId: sop.id,
      areaId: area.id,
    };
  }));
}

export interface TrainingGap {
  areaId: string;
  sopId: string;
  personId: string;
  revision: number;
}

export function canRecordTrainingGap(sop: Sop, personId: string) {
  return hasApprovedRevision(sop) && trainingStatus(sop.revision, sop.training[personId]) !== "current";
}

export function findTrainingGap({ areas, people }: Pick<Workspace, "areas" | "people">, gap: TrainingGap) {
  const person = people.find(({ id }) => id === gap.personId);
  const area = areas.find(({ id }) => id === gap.areaId);
  const sop = area?.sops.find(({ id }) => id === gap.sopId);
  if (!person || !area || !sop || sop.revision !== gap.revision || !canRecordTrainingGap(sop, person.id)) return;
  return { person, area, sop };
}

export function recordTrainingGap(draft: Workspace, gap: TrainingGap, trainedAt: string) {
  const target = findTrainingGap(draft, gap);
  if (target) recordTraining(target.sop, target.person.id, trainedAt);
}
