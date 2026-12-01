import { useLayoutEffect, useRef, useState } from "react";
import { ActionIcon, Badge, Button, Checkbox, Group, NativeSelect, Paper, ScrollArea, Select, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import type { Workspace } from "../../shared/types";
import { NOTE_KINDS, hueColor, plural, shortDate } from "../model";
import { followUpQueue, type DueFilter } from "../notes/followUps";
import type { Update } from "../store";
import { NoteSchedule, useToday } from "./NoteSchedule";
import { EmptyState } from "./ui";

export function FollowUps({ workspace, update, onOpenNote, onClose }: { workspace: Workspace; update: Update; onOpenNote: (areaId: string, noteId: string) => void; onClose: () => void }) {
  const [owner, setOwner] = useState<string | null>(null);
  const [due, setDue] = useState<DueFilter>("all");
  const title = useRef<HTMLHeadingElement>(null);
  const ownerInput = useRef<HTMLInputElement>(null);
  const today = useToday();
  const people = new Map(workspace.people.map((person) => [person.id, person.name]));
  const assignee = owner === "unassigned" ? null : owner?.slice(3);
  const { total, visible } = followUpQueue(workspace.areas, assignee, due, today);
  const filtered = owner !== null || due !== "all";

  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }); }, []);

  const resolve = (areaId: string, noteId: string) =>
    update((draft) => {
      const note = draft.areas.find((a) => a.id === areaId)?.notes.find((n) => n.id === noteId);
      if (note) note.resolved = true;
    });

  return (
    <Paper component="section" id="follow-ups" aria-labelledby="follow-ups-title" className="followups" shadow="lg" withBorder radius="lg">
      <Group justify="space-between" px="md" py="sm" className="followups-header">
        <Title order={2} size="h4" id="follow-ups-title" ref={title} tabIndex={-1}>Follow-ups</Title>
        <ActionIcon variant="subtle" color="gray" aria-label="Close follow-ups" onClick={onClose}>
          <IconX size={16} />
        </ActionIcon>
      </Group>
      {total > 0 && (
        <Stack px="md" py="xs" gap={6} className="followups-header">
          <Group gap="xs" grow wrap="nowrap">
            <Select ref={ownerInput} label="Assigned to" size="xs" placeholder="Anyone" searchable clearable
              clearButtonProps={{ "aria-label": "Clear assignee filter", "aria-hidden": false, tabIndex: 0 }}
              onClear={() => ownerInput.current?.focus()} nothingFoundMessage="No matching people"
              onKeyDown={(event) => {
                if (event.key === "Escape" && event.currentTarget.getAttribute("aria-expanded") === "true") event.stopPropagation();
              }}
              data={[{ value: "unassigned", label: "Unassigned" }, ...workspace.people.map((person) => ({ value: `id:${person.id}`, label: person.name }))]}
              value={owner} onChange={setOwner} />
            <NativeSelect label="Due" size="xs" value={due} onChange={(event) => setDue(event.currentTarget.value as DueFilter)}
              data={[{ value: "all", label: "Any date" }, { value: "overdue", label: "Overdue" }, { value: "today", label: "Due today" },
                { value: "upcoming", label: "Upcoming" }, { value: "unscheduled", label: "No due date" }]} />
          </Group>
          <Group justify="space-between" mih={22}>
            <Text size="xs" c="dimmed" role="status">{filtered && `${visible.length} of `}{plural(total, "open note")}</Text>
            {filtered && <Button size="compact-xs" variant="subtle" onClick={() => { setOwner(null); setDue("all"); title.current?.focus(); }}>Clear filters</Button>}
          </Group>
        </Stack>
      )}
      <ScrollArea style={{ flex: 1, minHeight: 0 }} type="auto">
        <Stack gap="md" p="sm">
          {!total && <EmptyState title="All clear" body="Open notes from every area collect here so nothing slips." />}
          {total > 0 && !visible.length && <EmptyState title="No matching follow-ups" body="Change the assignee or due date filter to see other open notes." />}
          {NOTE_KINDS.map((kind) => {
            const items = visible.filter(({ note }) => note.kind === kind.value);
            if (items.length === 0) return null;
            return (
              <Stack key={kind.value} gap={2}>
                <Group gap={6} px={6} pb={4}>
                  <Badge size="sm" color={kind.tone}>
                    {kind.label}
                  </Badge>
                  <Text size="xs" c="dimmed">
                    {items.length}
                  </Text>
                </Group>
                {items.map(({ area, note }) => (
                  <Group key={note.id} gap="sm" wrap="nowrap" align="flex-start" className="followup">
                    <Checkbox size="xs" mt={3} aria-label={`Resolve note: ${note.text}`} onChange={() => {
                      title.current?.focus({ preventScroll: true });
                      resolve(area.id, note.id);
                    }} />
                    <UnstyledButton onClick={() => onOpenNote(area.id, note.id)} style={{ flex: 1, minWidth: 0 }}>
                      <Text size="sm" style={{ overflowWrap: "anywhere" }}>
                        {note.text}
                      </Text>
                      <Group gap={5} wrap="nowrap">
                        <span className="area-dot" style={{ background: hueColor(area.hue) }} />
                        <Text size="xs" c="dimmed" truncate>
                          {area.name || "Untitled area"}
                          {note.processId && ` · ${area.processes.find((p) => p.id === note.processId)?.name ?? ""}`} · {shortDate(note.createdAt)}
                        </Text>
                      </Group>
                      <NoteSchedule note={note} assignee={people.get(note.assigneeId ?? "")} today={today} />
                    </UnstyledButton>
                  </Group>
                ))}
              </Stack>
            );
          })}
        </Stack>
      </ScrollArea>
    </Paper>
  );
}
