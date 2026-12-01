import { useState, type FormEvent } from "react";
import { ActionIcon, Anchor, Button, Divider, Group, Paper, SegmentedControl, Select, Stack, Text, TextInput, VisuallyHidden } from "@mantine/core";
import { IconArrowRight, IconX } from "@tabler/icons-react";
import type { Area, Workspace } from "../../shared/types";
import type { FlowTrace, TraceMode } from "../map/flowTrace";
import { newFlow, plural } from "../model";
import type { Update } from "../store";
import { EmptyState } from "./ui";

type EditorProps = { area: Area; workspace: Workspace; update: Update };

export function ConnectionsTab({ trace, onTraceMode, onOpenArea, ...editor }: EditorProps & {
  trace: FlowTrace | null;
  onTraceMode: (mode: TraceMode) => void;
  onOpenArea: (id: string) => void;
}) {
  const { area, workspace } = editor;
  const names = new Map(workspace.areas.map((item) => [item.id, item.name || "Untitled area"]));
  const endpoint = (id: string, reached: boolean) => reached && id !== area.id
    ? <Anchor component="button" type="button" size="sm" fw={600} underline="always" aria-label={`Open flows for ${names.get(id)}`} onClick={() => onOpenArea(id)}>{names.get(id)}</Anchor>
    : names.get(id);

  return (
    <Stack gap="md" p="md">
      <Stack gap={4}>
        <Text size="sm" fw={600}>Handoff trace</Text>
        <SegmentedControl<TraceMode>
          fullWidth size="sm" aria-label="Handoff trace" value={trace?.direction ?? "adjacent"} onChange={onTraceMode}
          data={[{ value: "adjacent", label: "Adjacent" }, { value: "upstream", label: "Upstream" }, { value: "downstream", label: "Downstream" }]}
        />
      </Stack>
      <div hidden={trace !== null}><AdjacentFlows {...editor} /></div>
      {trace && <>
        <Text size="sm" c="dimmed" role="status">
          {trace.hops.length
            ? `${plural(trace.flowIds.size, "handoff")} · ${plural(trace.areaCount, "other area")}`
            : `No ${trace.direction} handoffs for this area.`}
        </Text>
        {trace.hops.map((hop, index) => (
          <Stack key={index} gap="xs">
            <Divider label={`Hop ${index + 1}`} labelPosition="left" />
            <Stack component="ul" gap="xs" m={0} p={0} aria-label={`Hop ${index + 1}`} style={{ listStyle: "none", overflowWrap: "anywhere" }}>
              {hop.map((flow) => (
                <li key={flow.id}>
                  <Text size="sm" component="div">
                    {endpoint(flow.from, trace.direction === "upstream")}
                    <span aria-hidden="true"> → </span><VisuallyHidden> to </VisuallyHidden>
                    {endpoint(flow.to, trace.direction === "downstream")}
                  </Text>
                  {flow.label && <Text size="xs" c="dimmed">{flow.label}</Text>}
                </li>
              ))}
            </Stack>
          </Stack>
        ))}
      </>}
    </Stack>
  );
}

function AdjacentFlows({ area, workspace, update }: EditorProps) {
  const [target, setTarget] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const others = workspace.areas.filter((a) => a.id !== area.id);
  const linked = new Set(workspace.flows.filter((flow) => flow.from === area.id).map((flow) => flow.to));
  const targets = others.filter((other) => !linked.has(other.id));
  const nameOf = (id: string) => {
    const item = workspace.areas.find((a) => a.id === id);
    return item ? item.name || "Untitled area" : "Missing area";
  };
  const outgoing = workspace.flows.filter((flow) => flow.from === area.id);
  const incoming = workspace.flows.filter((flow) => flow.to === area.id);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!target) return;
    const flow = newFlow(area.id, target, label.trim());
    update((draft) => void draft.flows.push(flow));
    setLabel("");
    setTarget(null);
  };

  const editFlow = (id: string, recipe: (flows: Workspace["flows"], index: number) => void) =>
    update((draft) => {
      const index = draft.flows.findIndex((f) => f.id === id);
      if (index >= 0) recipe(draft.flows, index);
    });

  if (others.length === 0 && !outgoing.length && !incoming.length) {
    return <EmptyState title="Nothing to connect yet" body="Add another area to the map, then show what this one hands off to it: parts, paperwork, information." />;
  }

  return (
    <Stack gap="md">
      <Paper withBorder radius="md" p="sm" bg="var(--mantine-color-gray-0)">
        <form onSubmit={add}>
          <Stack gap="xs">
            <Select
              label="Feeds into"
              placeholder={targets.length ? "Choose an area" : "Already feeds every area"}
              disabled={targets.length === 0}
              data={targets.map((other) => ({ value: other.id, label: other.name || "Untitled area" }))}
              value={target}
              onChange={setTarget}
            />
            <Group gap="xs" wrap="nowrap" align="flex-end">
              <TextInput style={{ flex: 1 }} label="What moves" value={label} onChange={(event) => setLabel(event.currentTarget.value)} placeholder="e.g. Received material" />
              <Button type="submit" disabled={!target}>
                Connect
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>

      <Stack gap={6}>
        <Text size="xs" fw={700} tt="uppercase" c="dimmed">
          Feeds into
        </Text>
        {outgoing.length === 0 && (
          <Text size="sm" c="dimmed">
            No outgoing flows.
          </Text>
        )}
        {outgoing.map((flow) => (
          <Group key={flow.id} gap="xs" wrap="nowrap">
            <IconArrowRight size={16} color="var(--mantine-color-dimmed)" />
            <Text fw={600} w={140} truncate>
              {nameOf(flow.to)}
            </Text>
            <TextInput
              size="xs"
              style={{ flex: 1 }}
              aria-label="Flow label"
              placeholder="Label"
              value={flow.label}
              onChange={(event) => {
                const value = event.currentTarget.value;
                editFlow(flow.id, (flows, i) => void (flows[i].label = value));
              }}
            />
            <ActionIcon variant="subtle" color="gray" aria-label="Remove flow" onClick={() => editFlow(flow.id, (flows, i) => void flows.splice(i, 1))}>
              <IconX size={15} />
            </ActionIcon>
          </Group>
        ))}
      </Stack>

      <Stack gap={6}>
        <Text size="xs" fw={700} tt="uppercase" c="dimmed">
          Receives from
        </Text>
        {incoming.length === 0 && (
          <Text size="sm" c="dimmed">
            No incoming flows.
          </Text>
        )}
        {incoming.map((flow) => (
          <Group key={flow.id} gap="xs">
            <Text fw={600}>{nameOf(flow.from)}</Text>
            <Text size="sm" c="dimmed">
              {flow.label}
            </Text>
          </Group>
        ))}
      </Stack>
    </Stack>
  );
}
