import { expect, test } from "bun:test";
import { readBackupWorkspace } from "../../../electron/backup-workspace";
import { emptyWorkspace, migrate, newArea, newNote } from "../model";
import { newPerson } from "../people/model";
import { dueStatus, localDay } from "./schedule";

test("old notes stay unscheduled and unassigned without changing their identity or status", () => {
  const legacy = { id: "old-note", kind: "question", text: "Check the handoff", resolved: true, createdAt: "2026-11-20T12:00:00Z" } as const;
  const raw = { ...emptyWorkspace(), areas: [{ ...newArea("Packing", 20, "shipping", 0, 0), notes: [legacy] }] };
  const workspace = migrate(structuredClone(raw));
  expect(workspace.version).toBe(2);
  expect(workspace.areas[0].notes[0]).toEqual({ ...legacy, assigneeId: null, dueDate: null });
  expect(readBackupWorkspace(JSON.stringify(raw))).toEqual(workspace);
});

test("note schedules survive a backup and impossible dates are rejected", () => {
  const person = newPerson("Casey");
  const note = { ...newNote("issue", "Check the gauge"), dueDate: "2028-02-29", assigneeId: person.id };
  const raw = { ...emptyWorkspace(), people: [person], areas: [{ ...newArea("Quality", 80, "quality", 0, 0), notes: [note] }] };
  expect(readBackupWorkspace(JSON.stringify(raw)).areas[0].notes).toEqual([note]);
  note.dueDate = "2027-02-29";
  expect(() => readBackupWorkspace(JSON.stringify(raw))).toThrow("supported Cadence workspace");
});

test("a due date follows the local calendar, including the full due day", () => {
  const today = localDay(new Date(2028, 1, 29, 23, 59, 59));
  expect(today).toBe("2028-02-29");
  expect(dueStatus("2028-02-28", today)).toBe("overdue");
  expect(dueStatus(today, today)).toBe("today");
  expect(dueStatus("2028-03-01", today)).toBe("upcoming");
  expect(dueStatus(null, today)).toBe("unscheduled");
});
