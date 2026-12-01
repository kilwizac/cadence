import { expect, test } from "bun:test";
import { newArea, newNote } from "../model";
import { followUpQueue } from "./followUps";

test("the queue intersects person and due filters while leaving resolved notes out", () => {
  const a = newArea("Receiving", 45, "shipping", 0, 0);
  const b = newArea("Receiving", 80, "production", 2, 0);
  a.notes = [
    { ...newNote("issue", "Inspect"), assigneeId: "casey" },
    { ...newNote("issue", "Inspect"), assigneeId: "casey", dueDate: "2026-12-01" },
    { ...newNote("question", "Inspect"), assigneeId: "casey", dueDate: "2026-11-20", resolved: true },
  ];
  b.notes = [
    { ...newNote("question", "Inspect"), assigneeId: "robin", dueDate: "2026-11-30" },
    { ...newNote("issue", "Inspect"), assigneeId: "casey", dueDate: "2026-11-29" },
    { ...newNote("revisit", "Inspect"), dueDate: "2026-12-02" },
  ];
  const today = "2026-12-01";
  const areas = [a, b];
  const queue = followUpQueue(areas, undefined, "all", today);
  expect(queue.total).toBe(5);
  expect(queue.visible.map(({ note }) => note.id)).toEqual([b.notes[1], b.notes[0], a.notes[1], b.notes[2], a.notes[0]].map((n) => n.id));
  expect(followUpQueue(areas, "casey", "overdue", today).visible).toEqual([{ area: b, note: b.notes[1] }]);
  expect(followUpQueue(areas, "casey", "today", today).visible).toEqual([{ area: a, note: a.notes[1] }]);
  expect(followUpQueue(areas, "casey", "unscheduled", today).visible).toEqual([{ area: a, note: a.notes[0] }]);
  expect(followUpQueue(areas, null, "upcoming", today).visible).toEqual([{ area: b, note: b.notes[2] }]);
  expect(followUpQueue(areas, null, "overdue", today).visible).toEqual([]);
});
