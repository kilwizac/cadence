import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button, Group, Paper, Stack, Text, TextInput, Title, UnstyledButton } from "@mantine/core";
import type { Area } from "../../shared/types";
import { plural } from "../model";
import { firstFreeLot, lotAddress, lotDestination } from "./mapAreaListModel";
import { CoverageBadge, type MapCoverage } from "./MapCoverage";
import type { Cell } from "./mapView";
import "./mapLotAddress.css";

interface Props {
  areas: Area[];
  coverage?: ReadonlyMap<string, MapCoverage>;
  selectedId: string | null;
  placing: boolean;
  unavailable: boolean;
  onSelect: (id: string) => void;
  onPlace: (cell: Cell) => void;
  onMove: (id: string, cell: Cell) => void;
}

function AddressForm({ areas, moving, onConfirm }: { areas: Area[]; moving?: Area; onConfirm: (cell: Cell) => void }) {
  const [address, setAddress] = useState("");
  const [moved, setMoved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { cell, message } = lotDestination(address, areas, moving);
  const invalid = Boolean(address.trim()) && !cell;
  return (
    <form className="map-lot-form" onSubmit={(event) => {
      event.preventDefault();
      if (!cell) return;
      onConfirm(cell);
      if (moving) {
        setAddress("");
        setMoved(true);
        input.current?.focus();
      }
    }}>
      <TextInput ref={input} label={moving ? "Move to address" : "Choose an exact address"} placeholder="e.g. B04"
        value={address} onChange={(event) => { setAddress(event.currentTarget.value); setMoved(false); }}
        autoComplete="off" spellCheck={false} error={invalid}
        description={moved && moving ? `Moved to ${lotAddress(moving)}.` : message}
        descriptionProps={{ role: "status", fz: "sm", mt: 6, c: invalid ? "red.9" : cell || moved ? "teal.9" : "gray.7" }}
        inputWrapperOrder={["label", "input", "description"]} inputContainer={(field) => (
          <Group gap="xs">
            {field}
            <Button type="submit" color="blue.9" variant={moving ? "filled" : "light"} disabled={!cell}>{moving ? "Move lot" : "Place lot"}</Button>
          </Group>
        )} />
    </form>
  );
}

export function MapAreaList({ areas, coverage, selectedId, placing, unavailable, onSelect, onPlace, onMove }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const selectedRow = useRef<HTMLLIElement>(null);
  const placement = useRef<HTMLDivElement>(null);
  const lot = placing ? firstFreeLot(areas) : null;
  useLayoutEffect(() => {
    const target = placing ? placement.current : selectedRow.current;
    target?.scrollIntoView({ block: "nearest" });
  }, [placing, selectedId]);

  const place = (cell: Cell) => {
    title.current?.focus({ preventScroll: true });
    onPlace(cell);
  };

  return (
    <section className="map-area-list" aria-labelledby={titleId} onKeyDown={(event) => {
      if (event.key === "Escape" && (placing || selectedId)) title.current?.focus({ preventScroll: true });
    }}>
      <Title className="map-area-list-title" order={2} size="h3" id={titleId} ref={title} tabIndex={-1}>Area list</Title>
      {unavailable && <Text role="alert" size="sm" c="dimmed">The 3D map is unavailable. You can keep working in the area list.</Text>}
      <Stack className="map-area-list-content" gap="md">
        {placing && (
          <Paper ref={placement} withBorder radius="md" p="sm">
            {lot ? (
              <>
                <Group justify="space-between" gap="xs">
                  <Text size="sm" fw={600}>First open 2×2 lot</Text>
                  <Button size="compact-sm" color="blue.9" onClick={() => place(lot)}>Place at {lotAddress(lot)}</Button>
                </Group>
                <AddressForm areas={areas} onConfirm={place} />
              </>
            ) : <Text role="status" size="sm">No open 2×2 lots remain. Cancel placement to continue.</Text>}
          </Paper>
        )}
        {areas.length ? (
          <ul className="map-area-rows">
            {areas.map((area) => {
              const name = area.name || "Untitled area";
              const address = lotAddress(area);
              const details = `${plural(area.processes.length, "process", "processes")} · ${plural(area.sops.length, "SOP")}`;
              const selected = selectedId === area.id;
              const measure = coverage?.get(area.id);
              return (
                <li key={area.id} ref={selected ? selectedRow : undefined}>
                  <UnstyledButton className="map-area-row" aria-label={[`${name}, ${address}, ${details}`, measure?.detail].filter(Boolean).join(", ")}
                    aria-current={selected || undefined} onClick={() => onSelect(area.id)}>
                    <span>{name}<span className="map-area-row-detail">{details}</span></span>
                    {measure && <CoverageBadge coverage={measure} />}
                    <span className="map-area-address">{address}</span>
                  </UnstyledButton>
                  {selected && !placing && <AddressForm areas={areas} moving={area} onConfirm={(cell) => onMove(area.id, cell)} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <Text size="sm" c="dimmed">{placing ? "No areas yet." : "No areas yet. Use Add area to get started."}</Text>
        )}
      </Stack>
    </section>
  );
}
