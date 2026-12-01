import type { Area, Process } from "../../shared/types";

export function getSopCoverage(area: Area) {
  const approved = new Set(area.sops.filter((sop) => sop.status === "approved").map((sop) => sop.id));
  const sopIds = new Set(area.sops.map((sop) => sop.id));
  const gaps: { area: Area; process: Process; reason: "no-linked-sop" | "only-unapproved-sops" }[] = [];
  for (const process of area.processes) {
    if (!process.sopIds.some((id) => approved.has(id))) {
      gaps.push({ area, process, reason: process.sopIds.some((id) => sopIds.has(id)) ? "only-unapproved-sops" : "no-linked-sop" });
    }
  }
  const total = area.processes.length;
  return { covered: total - gaps.length, total, gaps };
}
