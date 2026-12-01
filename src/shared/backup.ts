import type { Workspace } from "./types";

export function summarizeWorkspace(workspace: Workspace) {
  return {
    name: workspace.name.trim() || "Unnamed workspace",
    areas: workspace.areas.length,
    processes: workspace.areas.reduce((n, area) => n + area.processes.length, 0),
    sops: workspace.areas.reduce((n, area) => n + area.sops.length, 0),
    people: workspace.people.length,
  };
}

export interface BackupPreview {
  selectionId: string;
  fileName: string;
  workspace: ReturnType<typeof summarizeWorkspace>;
  attachmentCount: number;
}
