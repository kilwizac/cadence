import { useState, type FormEvent } from "react";
import { Button, Group, SegmentedControl, Select, Stack, TextInput, Textarea } from "@mantine/core";
import type { Area, Note, Person } from "../../shared/types";
import { NOTE_KINDS } from "../model";

type NoteFields = Pick<Note, "kind" | "text" | "processId" | "assigneeId" | "dueDate">;

export function NoteForm({ area, people, note, onSave, onCancel }: {
  area: Area;
  people: Person[];
  note?: Note;
  onSave: (fields: NoteFields) => void;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<Note["kind"]>(note?.kind ?? "improvement");
  const [text, setText] = useState(note?.text ?? "");
  const [processId, setProcessId] = useState(note?.processId ?? "");
  const [assigneeId, setAssigneeId] = useState(note?.assigneeId ?? null);
  const [dueDate, setDueDate] = useState(note?.dueDate ?? "");
  const [planning, setPlanning] = useState(Boolean(note));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    onSave({ kind, text: text.trim(), processId: processId || undefined, assigneeId, dueDate: dueDate || null });
    if (!note) {
      setText("");
      setAssigneeId(null);
      setDueDate("");
      setPlanning(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Stack gap="xs">
        <SegmentedControl<Note["kind"]> size="xs" aria-label="Note kind" value={kind} onChange={setKind} data={NOTE_KINDS} />
        <Textarea
          autosize
          minRows={note ? 3 : 2}
          maxRows={8}
          value={text}
          aria-label="Note"
          data-autofocus={note ? true : undefined}
          placeholder="What could be better, or what do you need to come back to?"
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {planning ? (
          <Group gap="xs" grow align="flex-end">
            <Select
              label="Assignee" placeholder={people.length ? "Unassigned" : "No people yet"} searchable clearable
              clearButtonProps={{ "aria-label": "Clear assignee" }} nothingFoundMessage="No matching people"
              data={people.map((person) => ({ value: person.id, label: person.name }))}
              disabled={people.length === 0} value={assigneeId} onChange={setAssigneeId}
            />
            <TextInput label="Due date" type="date" min="0001-01-01" max="9999-12-31" value={dueDate} onChange={(event) => setDueDate(event.currentTarget.value)} />
          </Group>
        ) : (
          <Button size="compact-xs" variant="subtle" style={{ alignSelf: "flex-start" }} onClick={() => setPlanning(true)}>Add assignee or due date</Button>
        )}
        <Group gap="xs" wrap="nowrap">
          <Select
            style={{ flex: 1, minWidth: 0 }}
            aria-label="Related process"
            data={[{ value: "", label: "Whole area" }, ...area.processes.map((p) => ({ value: p.id, label: p.name || "Untitled process" }))]}
            value={processId}
            onChange={(value) => setProcessId(value ?? "")}
          />
          {onCancel && <Button variant="default" onClick={onCancel}>Cancel</Button>}
          <Button type="submit" disabled={!text.trim()}>{note ? "Save note" : "Add note"}</Button>
        </Group>
      </Stack>
    </form>
  );
}
