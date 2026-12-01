import { useMemo } from "react";
import { Accordion, Anchor, Group, ScrollArea, Stack, Text } from "@mantine/core";
import { IconRoute } from "@tabler/icons-react";
import type { Step } from "../../../shared/types";
import { plural } from "../../model";
import { checkRoutes, invalidDestinationSteps } from "./routeCheck";
import type { workflowEdges } from "../../../shared/workflow";

export function ProcessFlowRouteCheck({ steps, edges, onJump }: {
  steps: Step[];
  edges: ReturnType<typeof workflowEdges>;
  onJump: (id: string) => void;
}) {
  const { missingOutcomes, unreachable } = useMemo(() => checkRoutes(steps, edges), [steps, edges]);
  const invalid = useMemo(() => invalidDestinationSteps(steps), [steps]);
  const unconnected = missingOutcomes.filter((index) => !steps[index].branches?.length);
  const groups = [
    { title: `${plural(unconnected.length, "decision")} without an outcome`, indices: unconnected },
    { title: `${plural(invalid.length, "step")} with an invalid destination`, indices: invalid },
    { title: `${plural(unreachable.length, "step")} unreachable from step 1`, indices: unreachable },
  ];
  const count = groups.reduce((total, group) => total + group.indices.length, 0);
  const summary = plural(count, "finding");
  return (
    <Accordion keepMounted={false} chevronSize={14} transitionDuration={0} styles={{
      control: { paddingInline: 0 },
      label: { paddingBlock: 6 },
      content: { padding: "4px 0 12px" },
    }}>
      <Accordion.Item value="routes">
        <Accordion.Control icon={<IconRoute size={17} />} aria-label={`Route check: ${summary}`}>
          <Group gap={6} justify="space-between" mr={6}>
            <Text component="span" size="sm" fw={600}>Route check</Text>
            <Text component="span" size="xs" c="dimmed" aria-live="polite">{summary}</Text>
          </Group>
        </Accordion.Control>
        <Accordion.Panel>
          {count ? (
            <ScrollArea.Autosize mah={180} type="auto" offsetScrollbars="present">
              <Stack gap="xs">
                {groups.filter(({ indices }) => indices.length).map(({ title, indices }) => (
                  <Stack key={title} gap={2}>
                    <Text size="sm" fw={600}>{title}</Text>
                    {indices.map((index) => {
                      const step = steps[index];
                      const label = `${index + 1}. ${step.text.trim() || "Untitled step"}`;
                      return (
                        <Anchor component="button" type="button" key={step.id} size="sm" ta="left"
                          title={label} aria-label={`Jump to step ${label}`} onClick={() => onJump(step.id)}
                          style={{ overflowWrap: "anywhere" }}>
                          {label}
                        </Anchor>
                      );
                    })}
                  </Stack>
                ))}
              </Stack>
            </ScrollArea.Autosize>
          ) : (
            <Text size="sm" c="dimmed">Every step is reachable from step 1. All decisions have outcomes and all destinations are valid.</Text>
          )}
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
