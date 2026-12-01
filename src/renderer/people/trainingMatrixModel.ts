import type { Sop, Workspace } from "../../shared/types";
import { recordTraining, trainingStatus } from "./model";

export interface TrainingGap {
  areaId: string;
  sopId: string;
  personId: string;
  revision: number;
}

export function canRecordTrainingGap(sop: Sop, personId: string) {
  return sop.status === "approved" && sop.revision > 0 && trainingStatus(sop.revision, sop.training[personId]) !== "current";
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
