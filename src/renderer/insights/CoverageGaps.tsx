import { useId, useState } from "react";
import { Anchor, Button, Group, Pagination, Stack, Table, Text, TextInput } from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconSearch } from "@tabler/icons-react";
import { plural } from "../model";
import type { InsightsData } from "./metrics";

const PAGE_SIZE = 8;

export function CoverageGaps({ gaps, onOpenProcess }: {
  gaps: InsightsData["coverageGaps"];
  onOpenProcess: (areaId: string, processId: string) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const id = useId();

  if (!gaps.length) {
    return <Text size="sm" c="dimmed">Every process is linked to an approved SOP.</Text>;
  }

  const filter = query.trim().toLowerCase();
  const rows = opened ? gaps.filter(({ area, process }) =>
    `${process.name || "Untitled process"} ${area.name || "Untitled area"}`.toLowerCase().includes(filter),
  ) : [];
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const offset = (currentPage - 1) * PAGE_SIZE;
  const Chevron = opened ? IconChevronUp : IconChevronDown;

  return (
    <Stack gap="xs" align="flex-start">
      <Button type="button" size="sm" variant="light" rightSection={<Chevron size={16} aria-hidden />} aria-expanded={opened} aria-controls={id} onClick={() => setOpened(!opened)}>
        {opened ? "Hide" : "Review"} {plural(gaps.length, "coverage gap")}
      </Button>
      <div id={id} hidden={!opened} style={{ width: "100%" }}>
        {opened && (
          <Stack gap="xs">
            {gaps.length > PAGE_SIZE && (
              <TextInput
                size="sm"
                aria-label="Filter coverage gaps by process or area"
                placeholder="Filter by process or area"
                leftSection={<IconSearch size={16} aria-hidden />}
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setPage(1);
                }}
              />
            )}
            {rows.length ? (
              <Table aria-label="Processes without an approved SOP" verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th scope="col" px={0}>Process and area</Table.Th>
                    <Table.Th scope="col">Coverage gap</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.slice(offset, offset + PAGE_SIZE).map(({ area, process, reason }, index) => {
                    const processName = process.name || "Untitled process";
                    const areaName = area.name || "Untitled area";
                    const reasonId = `${id}-reason-${offset + index}`;
                    return (
                      <Table.Tr key={JSON.stringify([area.id, process.id])}>
                        <Table.Td px={0}>
                          <Anchor
                            component="button"
                            type="button"
                            size="sm"
                            ta="left"
                            aria-label={`${processName} — ${areaName}`}
                            aria-describedby={reasonId}
                            onClick={() => onOpenProcess(area.id, process.id)}
                            style={{ overflowWrap: "anywhere" }}
                          >
                            {processName}
                          </Anchor>
                          <Text size="xs" c="dimmed" style={{ overflowWrap: "anywhere" }}>{areaName}</Text>
                        </Table.Td>
                        <Table.Td>
                          <Text id={reasonId} size="sm">{reason === "no-linked-sop" ? "No linked SOP" : "Only unapproved SOPs linked"}</Text>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            ) : (
              <Text size="sm" c="dimmed" role="status">No matching coverage gaps.</Text>
            )}
            {gaps.length > PAGE_SIZE && rows.length > 0 && (
              <Group gap="xs" justify="space-between">
                <Text size="xs" c="dimmed" role="status">{offset + 1}–{Math.min(offset + PAGE_SIZE, rows.length)} of {rows.length}</Text>
                {pageCount > 1 && (
                  <Pagination
                    role="navigation"
                    aria-label="Coverage gap pages"
                    size="xs"
                    siblings={0}
                    total={pageCount}
                    value={currentPage}
                    onChange={setPage}
                    getItemProps={(page) => ({ "aria-label": `Page ${page}` })}
                  />
                )}
              </Group>
            )}
          </Stack>
        )}
      </div>
    </Stack>
  );
}
