import { useLayoutEffect, useRef, useState } from "react";
import { ActionIcon, Badge, Checkbox, Group, Modal, Paper, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";
import { IconPencil, IconX } from "@tabler/icons-react";
import type { Area, Person } from "../../shared/types";
import { NOTE_KINDS, findArea, labelOf, newNote, shortDate, toneOf } from "../model";
import type { Update } from "../store";
import { NoteForm } from "./NoteForm";
import { NoteSchedule, useToday } from "./NoteSchedule";
import { EmptyState, confirmDelete } from "./ui";

export type NoteFocus = { id: string };
type NoteFilter = "open" | "resolved";

export function NotesTab({ area, people, update, focusNote, onNoteFocusHandled }: {
  area: Area;
  people: Person[];
  update: Update;
  focusNote: NoteFocus | null;
  onNoteFocusHandled: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = area.notes.find((note) => note.id === editingId);
  const today = useToday();
  const names = new Map(people.map((person) => [person.id, person.name]));
  const [filter, setFilter] = useState<NoteFilter>("open");
  const target = focusNote && area.notes.find((note) => note.id === focusNote.id);
  const targetFilter = target ? (target.resolved ? "resolved" : "open") : null;
  const show = targetFilter ?? filter;
  const targetCard = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!focusNote) return;
    const card = targetCard.current;
    if (targetFilter && card) {
      setFilter(targetFilter);
      card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      card.focus({ preventScroll: true });
    }
    onNoteFocusHandled();
  }, [focusNote, targetFilter, onNoteFocusHandled]);

  const editNote = (id: string, recipe: (notes: Area["notes"], index: number) => void) =>
    update((draft) => {
      const notes = findArea(draft, area.id).notes;
      const index = notes.findIndex((n) => n.id === id);
      if (index >= 0) recipe(notes, index);
    });

  const openCount = area.notes.filter((n) => !n.resolved).length;
  const visible = area.notes.filter((note) => (show === "open" ? !note.resolved : note.resolved));
  const processName = (id?: string) => area.processes.find((p) => p.id === id)?.name;

  return (
    <Stack gap="md" p="md">
      <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-gray-0)">
        <NoteForm area={area} people={people} onSave={({ kind, text, processId, assigneeId, dueDate }) => {
          const note = { ...newNote(kind, text, processId), assigneeId, dueDate };
          update((draft) => void findArea(draft, area.id).notes.unshift(note));
          setFilter("open");
        }} />
      </Paper>

      <SegmentedControl
        size="xs"
        value={show}
        onChange={(value) => setFilter(value as NoteFilter)}
        data={[
          { value: "open", label: `Open (${openCount})` },
          { value: "resolved", label: `Resolved (${area.notes.length - openCount})` },
        ]}
        aria-label="Filter notes"
        style={{ alignSelf: "flex-start" }}
      />

      {visible.length === 0 ? (
        <EmptyState
          title={show === "open" ? "Nothing open" : "Nothing resolved yet"}
          body={show === "open" ? "Capture improvements, issues and things to come back to as you map this area." : "Resolved notes show up here."}
        />
      ) : (
        visible.map((note) => (
          <Paper
            key={note.id}
            ref={note.id === focusNote?.id ? targetCard : undefined}
            className="note-card"
            role="group"
            aria-label={note.text || "Untitled note"}
            tabIndex={-1}
            withBorder
            radius="md"
            p="sm"
          >
            <Group wrap="nowrap" align="flex-start" gap="sm">
              <Checkbox
                mt={2}
                aria-label={note.resolved ? "Reopen note" : "Resolve note"}
                checked={note.resolved}
                onChange={() => editNote(note.id, (notes, i) => void (notes[i].resolved = !notes[i].resolved))}
              />
              <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
                <Group gap={8}>
                  <Badge size="sm" color={toneOf(NOTE_KINDS, note.kind)}>
                    {labelOf(NOTE_KINDS, note.kind)}
                  </Badge>
                  <Text size="xs" c="dimmed">
                    {processName(note.processId) ?? "Whole area"} · {shortDate(note.createdAt)}
                  </Text>
                </Group>
                <Text size="sm" td={note.resolved ? "line-through" : undefined} c={note.resolved ? "dimmed" : undefined} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {note.text}
                </Text>
                <NoteSchedule note={note} assignee={names.get(note.assigneeId ?? "")} today={today} />
              </Stack>
              <Tooltip label="Edit note">
                <ActionIcon variant="subtle" color="gray" aria-label="Edit note" onClick={() => setEditingId(note.id)}>
                  <IconPencil size={15} />
                </ActionIcon>
              </Tooltip>
              <ActionIcon variant="subtle" color="gray" aria-label="Delete note" onClick={() => confirmDelete(
                "Delete this note?",
                note.text,
                () => editNote(note.id, (notes, i) => void notes.splice(i, 1)),
              )}>
                <IconX size={15} />
              </ActionIcon>
            </Group>
          </Paper>
        ))
      )}
      {editing && (
        <Modal opened onClose={() => setEditingId(null)} title="Edit note" size={460} radius="lg">
          <NoteForm area={area} people={people} note={editing} onCancel={() => setEditingId(null)} onSave={(fields) => {
            editNote(editing.id, (notes, i) => void Object.assign(notes[i], fields));
            setEditingId(null);
          }} />
        </Modal>
      )}
    </Stack>
  );
}
