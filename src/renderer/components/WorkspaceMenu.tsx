import { useState } from "react";
import { ActionIcon, Button, Group, Menu, Modal, Stack, Table, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconArchive, IconDots, IconFileTypePdf, IconFolder, IconRestore } from "@tabler/icons-react";
import { summarizeWorkspace, type BackupPreview } from "../../shared/backup";
import { storage } from "../storage";
import { useWorkspace } from "../store";
import { runFileAction } from "./ui";

export function WorkspaceMenu() {
  const { workspace, restoreBackup } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState<BackupPreview | null>(null);

  const run = async (action: () => Promise<boolean>, success: string, failure: string) => {
    setBusy(true);
    await runFileAction(action, success, failure);
    setBusy(false);
  };

  const chooseBackup = async () => {
    setBusy(true);
    try {
      setBackup(await storage.pickBackup());
    } catch (error) {
      notifications.show({ color: "red", title: "Couldn't choose a backup", message: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  const cancelBackup = async () => {
    if (!backup || busy) return;
    setBackup(null);
    try {
      await storage.cancelBackup(backup.selectionId);
    } catch (error) {
      notifications.show({ color: "red", title: "Couldn't dismiss the backup selection", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const showDataFolder = async () => {
    try {
      const error = await storage.revealDataFolder();
      if (error) throw new Error(error);
    } catch (error) {
      notifications.show({ color: "red", title: "Couldn't show the data folder", message: error instanceof Error ? error.message : String(error) });
    }
  };

  if (!workspace) return null;
  const current = backup && summarizeWorkspace(workspace);
  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <ActionIcon size="lg" variant="default" aria-label="Workspace actions" disabled={busy}>
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {workspace.companyProfile && (
            <>
              <Menu.Item leftSection={<IconFileTypePdf size={16} />} onClick={() => run(() => storage.exportManual(workspace), "Operations manual exported.", "Couldn't export the operations manual")}>
                Export manual
              </Menu.Item>
              <Menu.Item leftSection={<IconArchive size={16} />} onClick={() => run(() => storage.backupWorkspace(workspace), "Workspace backup saved.", "Couldn't back up the workspace")}>
                Backup
              </Menu.Item>
            </>
          )}
          <Menu.Item leftSection={<IconRestore size={16} />} onClick={chooseBackup}>Restore</Menu.Item>
          <Menu.Divider />
          <Menu.Item leftSection={<IconFolder size={16} />} onClick={showDataFolder}>Show data folder</Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Modal opened={backup !== null} onClose={cancelBackup} title="Replace this workspace?" size="lg" centered withCloseButton={!busy} closeOnClickOutside={!busy} closeOnEscape={!busy}>
        {backup && current && <Stack gap="md" style={{ overflowWrap: "anywhere" }}>
          <Group gap="sm" wrap="nowrap">
            <IconArchive size={22} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>
              <Text size="sm" fw={600}>{backup.fileName}</Text>
              <Text size="xs" c="dimmed">{backup.attachmentCount} attachment {backup.attachmentCount === 1 ? "file" : "files"} in backup</Text>
            </div>
          </Group>
          <Table layout="fixed" aria-label="Workspace comparison" verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th scope="col" w="24%">Workspace</Table.Th>
                <Table.Th scope="col">Will be replaced</Table.Th>
                <Table.Th scope="col">From backup</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {([["Name", "name"], ["Areas", "areas"], ["Processes", "processes"], ["SOPs", "sops"], ["People", "people"]] as const).map(([label, key]) => (
                <Table.Tr key={key}>
                  <Table.Th scope="row" fw={400}>{label}</Table.Th>
                  <Table.Td fw={key === "name" ? 600 : undefined}>{current[key]}</Table.Td>
                  <Table.Td fw={key === "name" ? 600 : undefined}>{backup.workspace[key]}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
          <Text size="sm">Restoring will replace the current workspace and all its attachments. Cadence will first save a safety copy in the backups folder.</Text>
          <Group justify="flex-end">
            <Button variant="default" disabled={busy} data-autofocus onClick={cancelBackup}>Cancel</Button>
            <Button color="red" loading={busy} onClick={async () => {
              await run(() => restoreBackup(backup.selectionId), "Workspace restored. The previous workspace is in the backups folder.", "Couldn't restore the workspace");
              setBackup(null);
            }}>Restore workspace</Button>
          </Group>
        </Stack>}
      </Modal>
    </>
  );
}
