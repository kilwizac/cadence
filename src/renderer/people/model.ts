import type { Area, Person, Raci, RaciRole, Sop, SopTrainingRecord } from "../../shared/types";

export const RACI_ROLES: { value: RaciRole; label: string }[] = [
  { value: "responsible", label: "Responsible" },
  { value: "accountable", label: "Accountable" },
  { value: "consulted", label: "Consulted" },
  { value: "informed", label: "Informed" },
];

export const emptyRaci = (): Raci => ({ responsible: [], accountable: [], consulted: [], informed: [] });

export const newPerson = (name: string, areaIds: string[] = []): Person => ({
  id: crypto.randomUUID(),
  name,
  role: "",
  areaIds,
});

export function processResponsibilities(areas: readonly Area[], personId: string) {
  return areas.flatMap((area) => {
    const names = area.processes.map(({ name }) => name.trim() || "Untitled process");
    const counts = new Map<string, number>();
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);

    const processes = area.processes.flatMap((process, index) => {
      const isOwner = process.ownerId === personId;
      const roles = RACI_ROLES.filter(({ value }) => process.raci[value].includes(personId));
      if (!isOwner && roles.length === 0) return [];

      const name = names[index];
      return [{
        id: process.id,
        name,
        isOwner,
        roles,
        position: (counts.get(name) ?? 0) > 1 ? index + 1 : null,
      }];
    });
    return processes.length ? [{ area, processes }] : [];
  }).sort((a, b) => (a.area.name.trim() || "Untitled area").localeCompare(b.area.name.trim() || "Untitled area"));
}

export const trainingStatus = (revision: number, record?: SopTrainingRecord) =>
  !record ? "missing" : record.revision === revision ? "current" : "outdated";

export function recordTraining(sop: Sop, personId: string, trainedAt: string) {
  if (sop.status === "approved" && sop.revision > 0) {
    sop.training[personId] = { revision: sop.revision, trainedAt };
  }
}
