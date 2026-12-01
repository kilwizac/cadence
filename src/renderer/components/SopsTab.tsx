import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Badge, Button, Group, NativeSelect, Paper, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { Dropzone } from "@mantine/dropzone";
import { notifications } from "@mantine/notifications";
import { IconFileText, IconPaperclip, IconPencil, IconSearch, IconUpload } from "@tabler/icons-react";
import type { Area } from "../../shared/types";
import { SOP_STATUSES, findArea, labelOf, newFileSop, newWrittenSop, plural, shortDate, toneOf } from "../model";
import type { Update } from "../store";
import { hasDesktopFiles, storage } from "../storage";
import { importSopFiles } from "../sopImport";
import { EmptyState } from "./ui";

const statusOptions = [{ value: "all", label: "All statuses" }, ...SOP_STATUSES.map(({ value, label }) => ({ value, label }))];

export function SopsTab({ area, update, onOpenSop }: { area: Area; update: Update; onOpenSop: (sopId: string) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [importing, setImporting] = useState(false);
  const available = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    const destination = new AbortController();
    available.current = destination;
    return () => {
      destination.abort();
      available.current = null;
    };
  }, []);
  const search = useRef<HTMLInputElement>(null);
  const term = query.trim().toLowerCase();
  const filtering = Boolean(term || status !== "all");
  const visible = area.sops.filter((sop) => (status === "all" || sop.status === status) && (
    (sop.title || "Untitled SOP").toLowerCase().includes(term) || sop.attachment?.originalName.toLowerCase().includes(term)
  ));
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
  };

  const write = () => {
    const sop = newWrittenSop();
    update((draft) => void findArea(draft, area.id).sops.push(sop));
    resetFilters();
    onOpenSop(sop.id);
  };

  const attach = async (files: File[] | null) => {
    const destination = available.current;
    if (!destination) return;
    available.current = null;
    setImporting(true);
    try {
      await importSopFiles(files, storage, destination.signal, (attachment) => {
        const sop = newFileSop(attachment);
        let adopted = false;
        flushSync(() => update((draft) => {
          const owner = draft.areas.find((item) => item.id === area.id);
          if (!owner || destination.signal.aborted) return;
          owner.sops.push(sop);
          adopted = true;
        }));
        if (adopted) resetFilters();
        return adopted;
      }, (title, message) => notifications.show({ color: "red", title, message }));
    } finally {
      if (!destination.signal.aborted) {
        available.current = destination;
        setImporting(false);
      }
    }
  };

  return (
    <Stack gap="md" p="md">
      <Group gap="xs" grow>
        <Button variant="default" leftSection={<IconPencil size={16} />} onClick={write}>
          Write an SOP
        </Button>
        <Button variant="default" leftSection={<IconPaperclip size={16} />} onClick={() => attach(null)} loading={importing} disabled={!hasDesktopFiles}>
          Attach a file
        </Button>
      </Group>

      <Dropzone onDrop={attach} disabled={!hasDesktopFiles || importing} radius="md" p="md" className="sop-dropzone">
        <Group gap="sm" justify="center" wrap="nowrap" mih={area.sops.length ? 40 : 110} style={{ pointerEvents: "none" }}>
          <IconUpload size={22} stroke={1.6} color="var(--mantine-color-dimmed)" />
          <Stack gap={0}>
            <Text size="sm" fw={500}>
              {area.sops.length ? "Drop files to attach more SOPs" : "Drop your existing SOPs here"}
            </Text>
            {!area.sops.length && (
              <Text size="xs" c="dimmed">
                Word, Excel, PDF or images. Files are copied into the app's library.
              </Text>
            )}
          </Stack>
        </Group>
      </Dropzone>

      {area.sops.length > 0 && (
        <Stack gap="xs">
          <Group justify="space-between" wrap="nowrap" mih={24}>
            <Group gap="xs" align="baseline">
              <Text fw={600}>SOP library</Text>
              <Text size="xs" c="dimmed" role="status">{filtering ? `${visible.length} of ` : ""}{plural(area.sops.length, "SOP")}</Text>
            </Group>
            {filtering && (
              <Button size="compact-xs" variant="subtle" onClick={() => { resetFilters(); search.current?.focus(); }}>Clear filters</Button>
            )}
          </Group>
          <Group gap="xs" wrap="nowrap">
            <TextInput ref={search} aria-label="Search SOPs" placeholder="Search title or filename" leftSection={<IconSearch size={15} aria-hidden />}
              value={query} onChange={(event) => setQuery(event.currentTarget.value)} flex={1} miw={0} />
            <NativeSelect aria-label="Filter SOPs by status" data={statusOptions} value={status} onChange={(event) => setStatus(event.currentTarget.value)} />
          </Group>
        </Stack>
      )}
      {area.sops.length > 0 && filtering && !visible.length && <EmptyState title="No matching SOPs" body="Try another title or filename, or clear the filters to see all SOPs in this area." />}
      {visible.map((sop) => {
        const usedBy = area.processes.filter((process) => process.sopIds.includes(sop.id)).length;
        return (
          <UnstyledButton key={sop.id} onClick={() => onOpenSop(sop.id)} className="sop-row">
            <Paper withBorder p="sm" radius="md">
              <Group wrap="nowrap" gap="sm">
                <span className="sop-icon">{sop.kind === "file" ? <IconPaperclip size={17} /> : <IconFileText size={17} />}</span>
                <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                  <Text fw={600} truncate title={sop.title || "Untitled SOP"}>
                    {sop.title || "Untitled SOP"}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {sop.status === "approved" && sop.revision > 0 && `Rev ${sop.revision} · `}{sop.kind === "file" ? sop.attachment?.originalName : "Written in app"} · Updated {shortDate(sop.updatedAt)}
                    {usedBy > 0 && ` · Used by ${plural(usedBy, "process", "processes")}`}
                  </Text>
                </Stack>
                <Badge color={toneOf(SOP_STATUSES, sop.status)} style={{ flex: "none" }}>
                  {labelOf(SOP_STATUSES, sop.status)}
                </Badge>
              </Group>
            </Paper>
          </UnstyledButton>
        );
      })}
    </Stack>
  );
}
