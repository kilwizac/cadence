import { useLayoutEffect, useRef, useState } from "react";
import { Button, Group, Modal, Paper, Stack, Table, Text, Title } from "@mantine/core";
import type { Area, Person } from "../../shared/types";
import { EmptyState } from "../components/ui";
import { SOP_STATUSES, labelOf } from "../model";
import type { Update } from "../store";
import { TrainingBadge } from "./TrainingBadge";
import { trainingStatus } from "./model";
import { canRecordTrainingGap, findTrainingGap, recordTrainingGap, type TrainingGap } from "./trainingMatrixModel";

const rowHeader = { position: "sticky", insetInlineStart: 0, background: "var(--mantine-color-body)", zIndex: 1 } as const;
const wrapLabel = { overflowWrap: "anywhere" } as const;

export function TrainingMatrix({ people, areas, update }: { people: Person[]; areas: Area[]; update: Update }) {
  const [gap, setGap] = useState<TrainingGap | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<{ button: HTMLButtonElement; cell: HTMLTableCellElement | null } | null>(null);
  const sops = areas.flatMap((area) => area.sops.map((sop) => ({
    area,
    sop,
    key: `${area.id}:${sop.id}`,
    title: sop.title || "Untitled SOP",
    areaName: area.name || "Untitled area",
  })));
  const target = gap && findTrainingGap({ people, areas }, gap);

  useLayoutEffect(() => {
    if (gap && !target) cancelRef.current?.focus();
    if (gap || !origin.current) return;
    const { button, cell } = origin.current;
    const focusTarget = button.isConnected ? button : cell?.isConnected ? cell : titleRef.current;
    focusTarget?.focus({ preventScroll: true });
    origin.current = null;
  }, [gap, target]);

  const close = () => setGap(null);
  const confirm = () => {
    if (!gap || !target) return;
    const trainedAt = new Date().toISOString();
    update((draft) => recordTrainingGap(draft, gap, trainedAt));
    close();
  };

  return (
    <Stack gap="sm">
      <Stack gap={4}>
        <Title ref={titleRef} tabIndex={-1} order={2} size="h3">SOP training matrix</Title>
        <Text c="dimmed" size="sm">Training is current when it matches the latest approved revision. Select Record on a missing or outdated cell to confirm training.</Text>
      </Stack>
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
                  {sops.map(({ sop, key, title, areaName }) => (
                    <Table.Th key={key} scope="col" miw={196}>
                      <Text size="sm" fw={600} maw={168} lineClamp={2} title={title} style={wrapLabel}>{title}</Text>
                      <Text size="xs" c="dimmed" maw={168} truncate title={areaName}>{areaName}</Text>
                      <Text size="xs" c="dimmed">
                        {sop.status === "approved" && sop.revision > 0 ? `Rev ${sop.revision}` : (
                          `${sop.status === "approved" ? "Not approved" : labelOf(SOP_STATUSES, sop.status)}${sop.revision > 0 ? ` · Last rev ${sop.revision}` : ""}`
                        )}
                      </Text>
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {people.map((person) => (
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
