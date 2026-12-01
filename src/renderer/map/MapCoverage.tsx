import type { Area } from "../../shared/types";
import { getSopCoverage } from "../insights/sopCoverage";
import { plural } from "../model";

export function describeCoverage(area: Area) {
  const { covered, total } = getSopCoverage(area);
  return {
    color: !total ? "#596667" : !covered ? "#934c39" : covered < total ? "#815e23" : "#326c59",
    label: total ? `${covered}/${total} covered` : "No processes",
    detail: total ? `${covered} of ${plural(total, "process", "processes")} linked to an approved SOP` : "No processes to measure",
  };
}

export type MapCoverage = ReturnType<typeof describeCoverage>;

export function CoverageBadge({ coverage }: { coverage: MapCoverage }) {
  return <span className="map-coverage-badge" style={{ color: coverage.color }}>{coverage.label}</span>;
}
