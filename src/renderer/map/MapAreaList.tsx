import { useId, useRef } from "react";
import { Button, Group, Paper, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import type { Area } from "../../shared/types";
import { plural } from "../model";
import { firstFreeLot, lotAddress } from "./mapAreaListModel";
import type { Cell } from "./mapView";

interface Props {
  areas: Area[];
  selectedId: string | null;
  placing: boolean;
  unavailable: boolean;
  onSelect: (id: string) => void;
  onPlace: (cell: Cell) => void;
}

export function MapAreaList({ areas, selectedId, placing, unavailable, onSelect, onPlace }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const lot = placing ? firstFreeLot(areas) : null;

  return (
    <section className="map-area-list" aria-labelledby={titleId}>
      <Title className="map-area-list-title" order={2} size="h3" id={titleId} ref={title} tabIndex={-1}>Area list</Title>
      {unavailable && <Text role="alert" size="sm" c="dimmed">The 3D map is unavailable. You can keep working in the area list.</Text>}
      <Stack className="map-area-list-content" gap="md">
        {placing && (
          <Paper withBorder radius="md" p="sm">
            {lot ? (
              <Group justify="space-between" gap="xs">
                <Text size="sm">Open 2×2 lot</Text>
                <Button size="compact-sm" onClick={() => {
                  title.current?.focus({ preventScroll: true });
                  onPlace(lot);
                }}>Place at {lotAddress(lot)}</Button>
              </Group>
            ) : <Text role="status" size="sm">No open 2×2 lots remain. Cancel placement to continue.</Text>}
          </Paper>
        )}
        {areas.length ? (
          <ul className="map-area-rows">
            {areas.map((area) => (
              <li key={area.id}>
                <UnstyledButton className="map-area-row" aria-current={selectedId === area.id ? "true" : undefined} onClick={() => onSelect(area.id)}>
                  <span>
                    {area.name || "Untitled area"}
                    <span className="map-area-row-detail">{plural(area.processes.length, "process", "processes")} · {plural(area.sops.length, "SOP")}</span>
                  </span>
                  <span className="map-area-address">{lotAddress(area)}</span>
                </UnstyledButton>
              </li>
            ))}
          </ul>
        ) : (
          <Text size="sm" c="dimmed">{placing ? "No areas yet." : "No areas yet. Use Add area to get started."}</Text>
        )}
      </Stack>
    </section>
  );
}
