import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ActionIcon, Button, Group, Menu, Modal, NumberInput, Paper, Select, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { RichTextEditor } from "@mantine/tiptap";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { IconChevronDown, IconExternalLink, IconFileTypeDocx, IconFileTypePdf, IconFolder, IconLock, IconPaperclip, IconTrash } from "@tabler/icons-react";
import type { Area, Attachment, Person, Sop, SopStatus } from "../../shared/types";
import { DEFAULT_SOP_REVIEW_MONTHS, SOP_STATUSES, findArea, replaceSopAttachment, setSopStatus, setSopText, shortDate, touch } from "../model";
import { SopTraining } from "../people/SopTraining";
import { ATTACH_FILE_HELP, UNUSED_COPY_HELP } from "../sopImport";
import type { Update } from "../store";
import { hasDesktopFiles, storage } from "../storage";
import { confirmDelete, runFileAction } from "./ui";

const formatSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function FileAttachment({ attachment, approved, replace }: {
  attachment?: Attachment;
  approved: boolean;
  replace: (next: Attachment) => boolean;
}) {
  const mounted = useRef(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const pick = async () => {
    setPicking(true);
    setError("");
    try {
      const next = await storage.pickAttachment();
      if (!next) return;
      if (!mounted.current || !replace(next)) {
        await storage.discardUnusedAttachment(next.storedName).catch(() =>
          notifications.show({ color: "red", title: "Couldn't remove the unused copy", message: UNUSED_COPY_HELP }));
        return;
      }
      if (attachment) await storage.deleteAttachment(attachment.storedName).catch(() =>
        notifications.show({ color: "red", title: "Couldn't remove the old file", message: "The replacement was attached. The old copy may remain in the workspace's attachments folder." }));
    } catch {
      if (mounted.current) setError(`Couldn't attach the file. ${ATTACH_FILE_HELP}`);
    } finally {
      if (mounted.current) setPicking(false);
    }
  };

  const showFile = async (reveal: boolean) => {
    if (!attachment) return;
    try {
      const message = reveal ? await storage.revealAttachment(attachment.storedName) : await storage.openAttachment(attachment.storedName);
      if (mounted.current) setError(message || "");
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Paper withBorder p="md" radius="md" bg="var(--mantine-color-gray-0)">
      <Stack gap="sm">
        <Group wrap="nowrap">
          <span className="sop-icon large"><IconPaperclip size={20} /></span>
          <Stack gap={0} flex={1} miw={0}>
            <Text fw={600} truncate title={attachment?.originalName}>{attachment?.originalName || "No file attached"}</Text>
            {attachment && <Text size="xs" c="dimmed">{formatSize(attachment.size)} · stored in the app's library</Text>}
          </Stack>
          {!approved && <Button variant="default" loading={picking} disabled={!hasDesktopFiles} onClick={pick}>
            {attachment ? "Replace file" : "Attach file"}
          </Button>}
          {attachment && <>
            <Button leftSection={<IconExternalLink size={16} />} onClick={() => showFile(false)}>Open</Button>
            <Tooltip label="Show in folder">
              <ActionIcon variant="default" size="lg" aria-label="Show in folder" onClick={() => showFile(true)}>
                <IconFolder size={17} />
              </ActionIcon>
            </Tooltip>
          </>}
        </Group>
        {error && <Text size="sm" c="red" role="alert">{error}</Text>}
      </Stack>
    </Paper>
  );
}

export function SopEditor({ area, sop, people, update, onClose }: { area: Area; sop: Sop; people: Person[]; update: Update; onClose: () => void }) {
  const [reviewMonths, setReviewMonths] = useState<number | string>(sop.reviewEveryMonths ?? DEFAULT_SOP_REVIEW_MONTHS);
  const [exporting, setExporting] = useState(false);
  const approved = sop.status === "approved";

  const edit = (recipe: (draft: Sop) => void) =>
    update((draft) => {
      const target = draft.areas.find((a) => a.id === area.id)?.sops.find((s) => s.id === sop.id);
      if (target) recipe(target);
    });

  const editor = useEditor({
    extensions: [StarterKit],
    content: sop.content,
    editable: !approved,
    editorProps: { attributes: { "aria-label": "SOP instructions" } },
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor: current }) => {
      const html = current.getHTML();
      edit((s) => setSopText(s, "content", html));
    },
  }, [approved]);

  const remove = () =>
    confirmDelete(`Delete ${sop.title || "this SOP"}?`, "It will be unlinked from every process that uses it.", () => {
      if (sop.attachment) storage.deleteAttachment(sop.attachment.storedName);
      update((draft) => {
        const owner = findArea(draft, area.id);
        owner.sops = owner.sops.filter((s) => s.id !== sop.id);
        for (const process of owner.processes) process.sopIds = process.sopIds.filter((id) => id !== sop.id);
      });
      onClose();
    });

  const exportSop = async (format: "pdf" | "docx") => {
    setExporting(true);
    await runFileAction(() => storage.exportSop(sop, area.name, format), "SOP exported.", "Couldn't export the SOP");
    setExporting(false);
  };

  const usedBy = area.processes.filter((process) => process.sopIds.includes(sop.id));

  return (
    <Modal opened onClose={onClose} size={sop.kind === "written" ? 860 : 660} withCloseButton={false} padding="lg" radius="lg"
      attributes={{ content: { "aria-label": sop.title || "Untitled SOP" } }}>
      <Stack gap="md">
        <Group gap="xs" wrap="nowrap">
          <TextInput
            variant="unstyled"
            className="sop-title"
            aria-label="SOP title"
            placeholder="Untitled SOP"
            value={sop.title}
            readOnly={approved}
            onChange={(event) => {
              const title = event.currentTarget.value;
              edit((s) => setSopText(s, "title", title));
            }}
            style={{ flex: 1 }}
          />
          <Select
            aria-label="SOP status"
            w={130}
            data={SOP_STATUSES}
            value={sop.status}
            onChange={(value) => value && edit((s) => setSopStatus(s, value as SopStatus))}
          />
          {hasDesktopFiles && (
            <Menu position="bottom-end" withinPortal={false}>
              <Menu.Target>
                <Button variant="default" rightSection={<IconChevronDown size={14} />} disabled={exporting}>Export</Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconFileTypePdf size={16} />} onClick={() => exportSop("pdf")}>Export as PDF</Menu.Item>
                <Menu.Item leftSection={<IconFileTypeDocx size={16} />} onClick={() => exportSop("docx")}>Export as Word (.docx)</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
          <Tooltip label="Delete SOP">
            <ActionIcon variant="subtle" color="red" size="lg" aria-label="Delete SOP" onClick={remove}>
              <IconTrash size={18} />
            </ActionIcon>
          </Tooltip>
          <Button variant="default" onClick={onClose}>
            Done
          </Button>
        </Group>
        <Text size="xs" c="dimmed" mt={-8}>
          {area.name} · {sop.revision > 0 ? `${approved ? "Rev" : "Last approved: rev"} ${sop.revision}` : "Not yet approved"} · Updated {shortDate(sop.updatedAt)}
          {usedBy.length > 0 && ` · Used in ${usedBy.map((p) => p.name).join(", ")}`}
        </Text>
        <Group align="flex-end" gap="sm">
          <NumberInput
            label="Review interval (months)"
            size="sm"
            w={160}
            value={reviewMonths}
            min={1}
            max={120}
            allowNegative={false}
            allowDecimal={false}
            clampBehavior="strict"
            onChange={(value) => {
              setReviewMonths(value);
              if (typeof value === "number" && value !== sop.reviewEveryMonths) edit((s) => {
                s.reviewEveryMonths = value;
                touch(s);
              });
            }}
            onBlur={() => setReviewMonths(sop.reviewEveryMonths ?? DEFAULT_SOP_REVIEW_MONTHS)}
          />
          {approved && (
            <Button variant="default" onClick={() => edit((s) => {
              touch(s);
              s.lastReviewedAt = s.updatedAt;
            })}>
              Record review
            </Button>
          )}
          {sop.lastReviewedAt && (
            <Text c="dimmed" size="xs" py={8}>
              Last reviewed {new Date(sop.lastReviewedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
            </Text>
          )}
        </Group>
        <SopTraining areaId={area.id} sop={sop} people={people} update={update} />

        {approved && (
          <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-teal-0)">
            <Group wrap="nowrap" gap="sm">
              <IconLock size={18} color="var(--mantine-color-teal-8)" aria-hidden style={{ flexShrink: 0 }} />
              <Stack gap={2} flex={1} miw={0}>
                <Text size="sm" fw={600}>{sop.kind === "written" ? "Approved instructions are read-only" : "Approved title and file are read-only"}</Text>
                <Text size="xs" c="dimmed">Move to draft to edit. Approving revision {sop.revision + 1} will mark earlier training outdated.</Text>
              </Stack>
              <Button size="xs" variant="default" onClick={() => edit((s) => setSopStatus(s, "draft"))}>Move to draft</Button>
            </Group>
          </Paper>
        )}

        {sop.kind === "written" ? (
          <RichTextEditor editor={editor} className="sop-editor">
            {!approved && (
              <RichTextEditor.Toolbar sticky>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.H2 />
                  <RichTextEditor.H3 />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Bold />
                  <RichTextEditor.Italic />
                  <RichTextEditor.Underline />
                  <RichTextEditor.Strikethrough />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.BulletList />
                  <RichTextEditor.OrderedList />
                  <RichTextEditor.Blockquote />
                  <RichTextEditor.Hr />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Link />
                  <RichTextEditor.Unlink />
                </RichTextEditor.ControlsGroup>
                <RichTextEditor.ControlsGroup>
                  <RichTextEditor.Undo />
                  <RichTextEditor.Redo />
                </RichTextEditor.ControlsGroup>
              </RichTextEditor.Toolbar>
            )}
            <RichTextEditor.Content />
          </RichTextEditor>
        ) : (
          <FileAttachment key={JSON.stringify([area.id, approved, sop.revision, sop.attachment?.storedName])}
            attachment={sop.attachment} approved={approved}
            replace={(next) => {
              let adopted = false;
              flushSync(() => edit((s) => { adopted = replaceSopAttachment(s, sop.attachment?.storedName, next); }));
              return adopted;
            }} />
        )}
      </Stack>
    </Modal>
  );
}
