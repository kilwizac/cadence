import type { RefObject } from "react";
import { Badge, Button, Group, Paper, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import { IconArrowRight } from "@tabler/icons-react";
import type { Area, Person } from "../../shared/types";
import { EmptyState } from "../components/ui";
import { lotAddress } from "../map/mapAreaListModel";
import { plural } from "../model";
import { processResponsibilities } from "./model";

export function ProcessResponsibilities({ person, areas, titleRef, onOpenProcess, onClose }: {
  person: Person;
  areas: Area[];
  titleRef: RefObject<HTMLHeadingElement | null>;
  onOpenProcess: (areaId: string, processId: string) => void;
  onClose: () => void;
}) {
  const groups = processResponsibilities(areas, person.id);
  const count = groups.reduce((total, { processes }) => total + processes.length, 0);

  return (
    <Stack component="section" gap="sm" aria-labelledby="people-responsibilities-title">
      <Group justify="space-between" align="flex-start">
        <Stack gap={4} className="people-responsibility-label">
          <Title order={2} size="h3" id="people-responsibilities-title" ref={titleRef} tabIndex={-1} className="people-responsibilities-title">
            Process responsibilities for {person.name}
          </Title>
          {count > 0 && (
            <Text c="dimmed" size="sm">
              {plural(count, "process", "processes")} across {plural(groups.length, "area")}. Select a process to open it on the map.
            </Text>
          )}
        </Stack>
        <Button size="compact-sm" variant="default" onClick={onClose}>Back to directory</Button>
      </Group>
      {count === 0 ? (
        <Paper withBorder radius="md">
          <EmptyState title="No process responsibilities yet" body="This person doesn't own any processes or have any RACI assignments. You can assign them in a process on the map." />
        </Paper>
      ) : (
        <Stack gap="xs">
          {groups.map(({ area, processes }) => {
            const name = area.name.trim() || "Untitled area";
            const lot = lotAddress(area);
            return (
              <Paper key={area.id} withBorder radius="md">
                <Group gap="xs" px="md" py="xs" className="people-responsibilities-area">
                  <Title order={3} size="h5" className="people-responsibility-label">{name}</Title>
                  <Badge color="gray" variant="light" size="sm">Lot {lot}</Badge>
                </Group>
                <ul className="people-responsibility-list">
                  {processes.map(({ id, name: processName, isOwner, roles, position }) => (
                    <li key={id}>
                      <UnstyledButton
                        className="people-responsibility-row"
                        aria-label={`Open ${processName} in ${name}, lot ${lot}${position === null ? "" : `, process ${position}`}: ${[...(isOwner ? ["Owner"] : []), ...roles.map(({ label }) => label)].join(", ")}`}
                        onClick={() => onOpenProcess(area.id, id)}
                      >
                        <span className="people-responsibility-label">
                          <Text component="span" size="sm" fw={600}>{processName}</Text>
                          {position !== null && <Text component="span" className="people-responsibility-position" size="xs" c="dimmed">Process {position} in this area</Text>}
                        </span>
                        <span className="people-responsibility-badges">
                          {isOwner && <Badge component="span" size="sm" variant="light">Owner</Badge>}
                          {roles.map(({ value, label }) => <Badge component="span" key={value} size="sm" color="gray" variant="light">{label}</Badge>)}
                        </span>
                        <IconArrowRight size={18} aria-hidden="true" />
                      </UnstyledButton>
                    </li>
                  ))}
                </ul>
              </Paper>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}
