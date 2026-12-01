import { useState, type FormEvent } from "react";
import { Button, Group, SegmentedControl, Select, Stack, Textarea } from "@mantine/core";
import type { Area, Note } from "../../shared/types";
import { NOTE_KINDS } from "../model";

type NoteFields = Pick<Note, "kind" | "text" | "processId">;

export function NoteForm({ area, note, onSave, onCancel }: {
  area: Area;
  note?: Note;
  onSave: (fields: NoteFields) => void;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<Note["kind"]>(note?.kind ?? "improvement");
  const [text, setText] = useState(note?.text ?? "");
  const [processId, setProcessId] = useState(note?.processId ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    onSave({ kind, text: text.trim(), processId: processId || undefined });
    if (!note) setText("");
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
