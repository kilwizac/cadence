import type { Area } from "../../shared/types";
import { dueStatus } from "./schedule";

export type DueFilter = "all" | ReturnType<typeof dueStatus>;

export function followUpQueue(areas: Area[], assignee: string | null | undefined, due: DueFilter, today: string) {
  const open = areas.flatMap((area) => area.notes.filter((note) => !note.resolved).map((note) => ({ area, note })));
  const visible = open.filter(({ note }) => (
    (assignee === undefined || note.assigneeId === assignee) && (due === "all" || dueStatus(note.dueDate, today) === due)
  )).sort((a, b) => {
    if (!a.note.dueDate || !b.note.dueDate) return Number(!a.note.dueDate) - Number(!b.note.dueDate);
    return a.note.dueDate.localeCompare(b.note.dueDate);
  });
  return { total: open.length, visible };
}
