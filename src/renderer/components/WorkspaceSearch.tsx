import { useMemo, useRef, useState } from "react";
import { Spotlight, type SpotlightActionData, type SpotlightActionGroupData } from "@mantine/spotlight";
import { IconFileText, IconListCheck, IconMapPin, IconNote, IconSearch } from "@tabler/icons-react";
import type { Area } from "../../shared/types";
import { lotAddress } from "../map/mapAreaListModel";
import { plural } from "../model";

const limit = 30;

export function WorkspaceSearch({ areas, onOpenArea, onOpenProcess, onOpenSop, onOpenNote }: {
  areas: Area[];
  onOpenArea: (areaId: string) => void;
  onOpenProcess: (areaId: string, processId: string, stepId?: string) => void;
  onOpenSop: (areaId: string, sopId: string) => void;
  onOpenNote: (areaId: string, noteId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const afterClose = useRef<(() => void) | null>(null);
  const actions = useMemo<SpotlightActionGroupData[]>(() => {
    const open = (action: () => void) => () => { afterClose.current = action; };
    const areaActions: SpotlightActionData[] = [];
    const processes: SpotlightActionData[] = [];
    const steps: SpotlightActionData[] = [];
    const sops: SpotlightActionData[] = [];
    const notes: SpotlightActionData[] = [];
    const term = query.trim().toLowerCase();
    for (const area of areas) {
      const name = area.name || "Untitled area";
      const location = `${name} · ${lotAddress(area)}`;
      areaActions.push({
        id: `area-${area.id}`,
        label: name,
        description: `${lotAddress(area)} · ${plural(area.processes.length, "process", "processes")}`,
        leftSection: <IconMapPin size={18} />,
        onClick: open(() => onOpenArea(area.id)),
      });
      for (const process of area.processes) {
        const title = process.name || "Untitled process";
        processes.push({
          id: `process-${process.id}`,
          label: title,
          description: `${location} · ${plural(process.steps.length, "step")}`,
          leftSection: <IconListCheck size={18} />,
          onClick: open(() => onOpenProcess(area.id, process.id)),
        });
        if (!term || steps.length >= limit) continue;
        for (const [index, step] of process.steps.entries()) {
          if (!step.text.toLowerCase().includes(term)) continue;
          steps.push({
            id: `step-${step.id}`,
            label: step.text,
            description: `${location} · ${title} · Step ${index + 1}`,
            leftSection: <IconListCheck size={18} />,
            onClick: open(() => onOpenProcess(area.id, process.id, step.id)),
          });
          if (steps.length >= limit) break;
        }
      }
      for (const sop of area.sops) {
        sops.push({
          id: `sop-${sop.id}`,
          label: sop.title || "Untitled SOP",
          description: `${name} · ${sop.kind === "file" ? sop.attachment?.originalName ?? "File SOP" : "Written SOP"}`,
          leftSection: <IconFileText size={18} />,
          onClick: open(() => onOpenSop(area.id, sop.id)),
        });
      }
      for (const note of area.notes) {
        if (note.resolved) continue;
        notes.push({
          id: `note-${note.id}`,
          label: note.text,
          description: name,
          leftSection: <IconNote size={18} />,
          onClick: open(() => onOpenNote(area.id, note.id)),
        });
      }
    }
    return [
      { group: "Areas", actions: areaActions },
      { group: "Processes", actions: processes },
      { group: "Steps", actions: steps },
      { group: "SOPs", actions: sops },
      { group: "Open notes", actions: notes },
    ].filter((group) => group.actions.length > 0);
  }, [areas, query, onOpenArea, onOpenProcess, onOpenSop, onOpenNote]);

  return (
    <Spotlight
      actions={actions}
      query={query}
      onQueryChange={setQuery}
      onSpotlightOpen={() => { afterClose.current = null; }}
      onExitTransitionEnd={() => {
        const action = afterClose.current;
        afterClose.current = null;
        action?.();
      }}
      shortcut="mod + K"
      tagsToIgnore={[]}
      limit={limit}
      scrollable
      highlightQuery
      nothingFound="Nothing matches"
      searchProps={{ leftSection: <IconSearch size={18} />, placeholder: "Search areas, processes, SOPs and notes" }}
    />
  );
}
