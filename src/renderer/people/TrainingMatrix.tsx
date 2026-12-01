import { useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Button, Group, Modal, Paper, Select, Stack, Table, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDownload } from "@tabler/icons-react";
import type { Area, Person } from "../../shared/types";
import { EmptyState } from "../components/ui";
import { SOP_STATUSES, labelOf, plural } from "../model";
import { hasDesktopFiles, storage } from "../storage";
import type { Update } from "../store";
import { TrainingBadge } from "./TrainingBadge";
import { trainingStatus } from "./model";
import { canRecordTrainingGap, findTrainingGap, getTrainingMatrix, recordTrainingGap, trainingRegisterRows, type TrainingGap, type TrainingScope } from "./trainingMatrixModel";

const rowHeader = { position: "sticky", insetInlineStart: 0, background: "var(--mantine-color-body)", zIndex: 1 } as const;
const wrapLabel = { overflowWrap: "anywhere" } as const;

export type { TrainingScope } from "./trainingMatrixModel";

export function TrainingMatrix({ people, areas, update, scope, onScope, titleRef }: {
  people: Person[];
  areas: Area[];
  update: Update;
  scope: TrainingScope;
  onScope: (scope: TrainingScope) => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const [gap, setGap] = useState<TrainingGap | null>(null);
  const [exporting, setExporting] = useState(false);
  const exportDescription = useId();
  const personFilter = useRef<HTMLInputElement>(null);
  const areaFilter = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<{ button: HTMLButtonElement; cell: HTMLTableCellElement | null } | null>(null);
  const matrix = getTrainingMatrix(people, areas, scope);
  const { documentedAreas, person, area, visiblePeople, sops, approvedSops } = matrix;
  const canExport = visiblePeople.length > 0 && approvedSops.length > 0;
  const target = gap && findTrainingGap({ people, areas }, gap);

  useLayoutEffect(() => {
    if (gap && !target) cancelRef.current?.focus();
    if (gap || !origin.current) return;
    const { button, cell } = origin.current;
    const focusTarget = button.isConnected ? button : cell?.isConnected ? cell : titleRef.current;
    focusTarget?.focus({ preventScroll: true });
    origin.current = null;
  }, [gap, target, titleRef]);

  const close = () => setGap(null);
  const confirm = () => {
    if (!gap || !target) return;
    const trainedAt = new Date().toISOString();
    update((draft) => recordTrainingGap(draft, gap, trainedAt));
    close();
  };

  const exportCsv = async () => {
    if (!canExport || exporting) return;
    setExporting(true);
    try {
      if (await storage.exportTrainingRegister(trainingRegisterRows(matrix))) {
        notifications.show({ color: "green", role: "status", message: "Training register exported.", withCloseButton: false });
      }
    } catch {
      notifications.show({
        color: "red",
        title: "Couldn't export the training register",
        message: "Try again and choose a writable location.",
        closeButtonProps: { "aria-label": "Dismiss export error" },
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Stack gap="sm">
      <Group align="flex-start" justify="space-between" gap="sm">
        <Stack gap={4} style={{ flex: "1 1 28rem" }}>
          <Title ref={titleRef} tabIndex={-1} order={2} size="h3">SOP training matrix</Title>
          <Text c="dimmed" size="sm">Training is current when it matches the latest approved revision. Select Record on a missing or outdated cell to confirm training.</Text>
          {hasDesktopFiles && (
            <Text id={exportDescription} c="dimmed" size="xs">
              {canExport ? "CSV export includes only approved SOPs for the current filters." : "CSV export requires at least one person and one approved SOP in the current filters."}
            </Text>
          )}
        </Stack>
        {hasDesktopFiles && (
          <Button type="button" variant="default" leftSection={<IconDownload size={16} aria-hidden="true" />}
            aria-haspopup="dialog" aria-describedby={exportDescription} aria-disabled={exporting || undefined}
            aria-busy={exporting || undefined} data-disabled={exporting || undefined} disabled={!canExport} onClick={exportCsv}>
            Export CSV
          </Button>
        )}
      </Group>
      {people.length > 0 && documentedAreas.length > 0 && (
        <Group align="flex-end" gap="sm" role="group" aria-label="Training filters">
          <Select ref={personFilter} label="Person" placeholder="All people" w={220} searchable clearable
            clearButtonProps={{ "aria-label": "Clear person filter", "aria-hidden": false, tabIndex: 0 }}
            onClear={() => personFilter.current?.focus()} nothingFoundMessage="No matching people"
            data={people.map((item) => ({ value: item.id, label: item.name }))}
            value={person?.id ?? null} onChange={(personId) => onScope({ ...scope, personId })} />
          <Select ref={areaFilter} label="SOP area" placeholder="All areas" w={200} searchable clearable
            clearButtonProps={{ "aria-label": "Clear SOP area filter", "aria-hidden": false, tabIndex: 0 }}
            onClear={() => areaFilter.current?.focus()} nothingFoundMessage="No matching areas"
            data={documentedAreas.map((item) => ({ value: item.id, label: item.name || "Untitled area" }))}
            value={area?.id ?? null} onChange={(areaId) => onScope({ ...scope, areaId })} />
          <Text role="status" size="xs" c="dimmed" mb={8}>{plural(visiblePeople.length, "person", "people")} · {plural(sops.length, "SOP")}</Text>
        </Group>
      )}
      <Paper withBorder radius="md">
        {people.length === 0 || sops.length === 0 ? (
          <EmptyState
            title="No training matrix yet"
            body={people.length === 0 ? "Add people to the directory to see their training here." : "Write or attach an SOP in any area to start tracking training."}
          />
        ) : (
          <Table.ScrollContainer
            minWidth={240}
            mah="min(65vh, 36rem)"
            type="native"
            role="region"
            aria-label="SOP training matrix"
            tabIndex={0}
            style={{ scrollPaddingBlockStart: "6rem", scrollPaddingInlineStart: "10rem" }}
          >
            <Table aria-label="Training by person and SOP" verticalSpacing="xs" horizontalSpacing="sm" stickyHeader withColumnBorders>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th scope="col" miw={160} style={rowHeader}>Person</Table.Th>
                  {sops.map(({ sop, key, title, areaName, approved }) => (
                    <Table.Th key={key} scope="col" miw={196}>
                      <Text size="sm" fw={600} maw={168} lineClamp={2} title={title} style={wrapLabel}>{title}</Text>
                      <Text size="xs" c="dimmed" maw={168} truncate title={areaName}>{areaName}</Text>
                      <Text size="xs" c="dimmed">
                        {approved ? `Rev ${sop.revision}` : (
                          `${sop.status === "approved" ? "Not approved" : labelOf(SOP_STATUSES, sop.status)}${sop.revision > 0 ? ` · Last rev ${sop.revision}` : ""}`
                        )}
                      </Text>
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {visiblePeople.map((person) => (
                  <Table.Tr key={person.id}>
                    <Table.Th scope="row" style={rowHeader}>
                      <Text size="sm" fw={600} maw={144} lineClamp={2} title={person.name} style={wrapLabel}>{person.name}</Text>
                      {person.role && <Text size="xs" c="dimmed" maw={144} truncate title={person.role}>{person.role}</Text>}
                    </Table.Th>
                    {sops.map(({ area, sop, key, title, areaName }) => (
                      <Table.Td key={key} tabIndex={-1}>
                        <Group gap="xs" justify="space-between" wrap="nowrap">
                          <TrainingBadge status={trainingStatus(sop.revision, sop.training[person.id])} />
                          {canRecordTrainingGap(sop, person.id) && (
                            <Button
                              size="compact-sm"
                              mih={24}
                              variant="subtle"
                              aria-haspopup="dialog"
                              aria-label={`Record training for ${person.name} on ${title}, revision ${sop.revision}, in ${areaName}`}
                              onClick={(event) => {
                                const button = event.currentTarget;
                                origin.current = { button, cell: button.closest("td") };
                                setGap({ areaId: area.id, sopId: sop.id, personId: person.id, revision: sop.revision });
                              }}
                            >
                              Record
                            </Button>
                          )}
                        </Group>
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Paper>
      {gap && (
        <Modal
          opened
          centered
          onClose={close}
          title="Record training"
          radius="lg"
          size={440}
          withCloseButton={false}
          returnFocus={false}
          transitionProps={{ duration: 0 }}
        >
          <Stack gap="md">
            {target ? (
              <Text size="sm" style={wrapLabel}>
                Confirm that <strong>{target.person.name}</strong> completed training for{" "}
                <strong>{target.sop.title || "Untitled SOP"}</strong> ({target.area.name || "Untitled area"}),{" "}
                <strong>revision {gap.revision}</strong>.
              </Text>
            ) : (
              <Text size="sm" role="status">This training gap is no longer available. Return to the matrix to check its current status.</Text>
            )}
            <Group justify="flex-end">
              <Button ref={cancelRef} variant="default" data-autofocus onClick={close}>{target ? "Cancel" : "Close"}</Button>
              {target && <Button onClick={confirm}>Confirm training</Button>}
            </Group>
          </Stack>
        </Modal>
      )}
    </Stack>
  );
}
