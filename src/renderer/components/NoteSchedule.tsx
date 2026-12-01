import { useEffect, useState } from "react";
import { Group, Text } from "@mantine/core";
import { IconCalendarDue, IconUser } from "@tabler/icons-react";
import type { Note } from "../../shared/types";
import { dueStatus, localDay } from "../notes/schedule";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

export function useToday() {
  const [today, setToday] = useState(() => localDay(new Date()));
  useEffect(() => {
    const sync = () => setToday(localDay(new Date()));
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    const timer = setTimeout(sync, next.getTime() - Date.now());
    window.addEventListener("focus", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", sync);
    };
  }, [today]);
  return today;
}

export function NoteSchedule({ note, assignee, today }: { note: Note; assignee?: string; today: string }) {
  if (!assignee && !note.dueDate) return null;
  const date = note.dueDate && new Date(note.dueDate + "T00:00:00Z");
  const label = date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : null;
  const status = note.resolved ? null : dueStatus(note.dueDate, today);
  return (
    <Group gap="xs" style={{ rowGap: 2 }}>
      {assignee && <Group gap={3} wrap="nowrap" c="dimmed" miw={0}>
        <IconUser size={13} aria-hidden style={{ flex: "none" }} />
        <Text component="span" size="xs" truncate title={assignee}>{assignee}</Text>
      </Group>}
      {label && <Group gap={3} wrap="nowrap" c={status === "overdue" ? "red.8" : status === "today" ? "blue.8" : "dimmed"}>
        <IconCalendarDue size={13} aria-hidden />
        <Text component="time" dateTime={note.dueDate!} size="xs">
          {status === "today" ? "Due today" : status === "overdue" ? `Overdue · ${label}` : `Due ${label}`}
        </Text>
      </Group>}
    </Group>
  );
}
