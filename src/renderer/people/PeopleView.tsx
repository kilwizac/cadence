import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ActionIcon, Badge, Button, Group, Modal, MultiSelect, Paper, ScrollArea, Stack, Table, Text, TextInput, Title, Tooltip } from "@mantine/core";
import { IconPencil, IconPlus, IconSchool, IconTrash } from "@tabler/icons-react";
import type { Area, Person, Workspace } from "../../shared/types";
import { EmptyState, confirmDelete } from "../components/ui";
import type { Update } from "../store";
import { ProcessResponsibilities } from "./ProcessResponsibilities";
import { TrainingMatrix, type TrainingScope } from "./TrainingMatrix";
import { RACI_ROLES, newPerson } from "./model";
import "./people.css";

export function PeopleView({ workspace, update, onOpenProcess }: {
  workspace: Workspace;
  update: Update;
  onOpenProcess: (areaId: string, processId: string) => void;
}) {
  const [editing, setEditing] = useState<Person | "new" | null>(null);
  const [scope, setScope] = useState<TrainingScope>({ personId: null, areaId: null });
  const [responsibilitiesId, setResponsibilitiesId] = useState<string | null>(null);
  const responsibilitiesTitle = useRef<HTMLHeadingElement>(null);
  const responsibilitiesTrigger = useRef<HTMLButtonElement>(null);
  const trainingTitle = useRef<HTMLHeadingElement>(null);
  const hasSops = workspace.areas.some((area) => area.sops.length > 0);
  const people = [...workspace.people].sort((a, b) => a.name.localeCompare(b.name));
  const responsibilitiesPerson = people.find(({ id }) => id === responsibilitiesId);
  const selectedPersonId = responsibilitiesPerson?.id;

  useLayoutEffect(() => {
    if (!selectedPersonId) return;
    responsibilitiesTitle.current?.focus({ preventScroll: true });
    responsibilitiesTitle.current?.scrollIntoView({ block: "start" });
  }, [selectedPersonId]);

  const remove = (person: Person) =>
    confirmDelete(`Delete ${person.name}?`, "Their process ownership, RACI assignments and SOP training records will be removed. Their follow-ups will become unassigned.", () =>
      update((draft) => {
        draft.people = draft.people.filter(({ id }) => id !== person.id);
        for (const area of draft.areas) {
          for (const process of area.processes) {
            if (process.ownerId === person.id) process.ownerId = null;
            for (const { value } of RACI_ROLES) process.raci[value] = process.raci[value].filter((id) => id !== person.id);
          }
          for (const sop of area.sops) delete sop.training[person.id];
          for (const note of area.notes) if (note.assigneeId === person.id) note.assigneeId = null;
        }
      }),
    );

  return (
    <ScrollArea type="auto" style={{ flex: 1, minWidth: 0 }}>
      <Stack gap="xl" p="xl" maw={1200} mx="auto">
        <Group justify="space-between" align="flex-start">
          <Stack gap={4}>
            <Title order={1} size="h2">People</Title>
            <Text c="dimmed" size="sm">Manage your team and see which processes each person owns or contributes to.</Text>
          </Stack>
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing("new")}>Add person</Button>
        </Group>
        <Paper withBorder radius="md">
          {people.length === 0 ? (
            <EmptyState title="No people yet" body="Add someone here or create a person when assigning a process owner." />
          ) : (
            <Table.ScrollContainer minWidth={680} type="native">
              <Table className="people-directory" layout="fixed" verticalSpacing="sm" horizontalSpacing="md" aria-label="People directory">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th scope="col">Name</Table.Th>
                    <Table.Th scope="col">Role / title</Table.Th>
                    <Table.Th scope="col">Areas</Table.Th>
                    <Table.Th scope="col" w="20%">Email</Table.Th>
                    <Table.Th scope="col" w={hasSops ? 248 : 216}><Text size="sm" fw={600}>Actions</Text></Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {people.map((person) => (
                    <Table.Tr key={person.id}>
                      <Table.Th scope="row">{person.name}</Table.Th>
                      <Table.Td>{person.role || "—"}</Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {workspace.areas.filter(({ id }) => person.areaIds.includes(id)).map((area) => (
                            <Badge key={area.id} color="gray" variant="light" maw="100%" title={area.name || "Untitled area"}>{area.name || "Untitled area"}</Badge>
                          ))}
                          {person.areaIds.length === 0 && "—"}
                        </Group>
                      </Table.Td>
                      <Table.Td>{person.email || "—"}</Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                          <Button
                            size="compact-sm"
                            mih={28}
                            variant={selectedPersonId === person.id ? "light" : "subtle"}
                            style={{ flex: "none" }}
                            aria-label={`Responsibilities for ${person.name}`}
                            aria-expanded={selectedPersonId === person.id}
                            aria-controls="people-responsibilities"
                            onClick={(event) => {
                              responsibilitiesTrigger.current = event.currentTarget;
                              setResponsibilitiesId(selectedPersonId === person.id ? null : person.id);
                            }}
                          >
                            Responsibilities
                          </Button>
                          {hasSops && (
                            <Tooltip label="View training">
                              <ActionIcon variant="subtle" color="gray" aria-label={`View training for ${person.name}`} onClick={() => {
                                setScope({ personId: person.id, areaId: null });
                                trainingTitle.current?.focus({ preventScroll: true });
                                trainingTitle.current?.scrollIntoView({ block: "start" });
                              }}>
                                <IconSchool size={16} />
                              </ActionIcon>
                            </Tooltip>
                          )}
                          <Tooltip label="Edit person">
                            <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${person.name}`} onClick={() => setEditing(person)}>
                              <IconPencil size={16} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Delete person">
                            <ActionIcon variant="subtle" color="red" aria-label={`Delete ${person.name}`} onClick={() => remove(person)}>
                              <IconTrash size={16} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Paper>
        <div id="people-responsibilities" hidden={!responsibilitiesPerson}>
          {responsibilitiesPerson && (
            <ProcessResponsibilities
              person={responsibilitiesPerson}
              areas={workspace.areas}
              titleRef={responsibilitiesTitle}
              onOpenProcess={onOpenProcess}
              onClose={() => {
                setResponsibilitiesId(null);
                responsibilitiesTrigger.current?.focus();
              }}
            />
          )}
        </div>
        <TrainingMatrix people={people} areas={workspace.areas} update={update} scope={scope} onScope={setScope} titleRef={trainingTitle} />
      </Stack>
      {editing && (
        <PersonForm
          person={editing === "new" ? undefined : editing}
          areas={workspace.areas}
          onClose={() => setEditing(null)}
          onSave={(person) => {
            update((draft) => {
              const index = draft.people.findIndex(({ id }) => id === person.id);
              if (index === -1) draft.people.push(person);
              else draft.people[index] = person;
            });
            setEditing(null);
          }}
        />
      )}
    </ScrollArea>
  );
}

function PersonForm({ person, areas, onClose, onSave }: { person?: Person; areas: Area[]; onClose: () => void; onSave: (person: Person) => void }) {
  const [name, setName] = useState(person?.name ?? "");
  const [role, setRole] = useState(person?.role ?? "");
  const [email, setEmail] = useState(person?.email ?? "");
  const [areaIds, setAreaIds] = useState(person?.areaIds ?? []);
  const [nameError, setNameError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError("Enter a name");
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    onSave({ ...(person ?? newPerson(name.trim())), name: name.trim(), role: role.trim(), email: email.trim() || undefined, areaIds });
  };

  return (
    <Modal opened onClose={onClose} title={person ? "Edit person" : "Add person"} radius="lg" size={480}>
      <form onSubmit={submit}>
        <Stack gap="sm">
          <TextInput label="Name" name="name" autoComplete="name" required data-autofocus value={name} error={nameError} onChange={(event) => {
            setName(event.currentTarget.value);
            setNameError("");
          }} />
          <TextInput label="Role / title" name="role" autoComplete="organization-title" value={role} onChange={(event) => setRole(event.currentTarget.value)} />
          <TextInput label="Email" description="Optional" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} />
          <MultiSelect
            label="Area memberships"
            data={areas.map((area) => ({ value: area.id, label: area.name || "Untitled area" }))}
            value={areaIds}
            onChange={setAreaIds}
            searchable
            nothingFoundMessage={areas.length ? "No matching areas" : "No areas on the map yet"}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save person</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
