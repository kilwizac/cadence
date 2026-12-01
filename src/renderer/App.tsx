import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Center, Group, Kbd, Loader, Modal, Paper, SegmentedControl, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import { useOs } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { Spotlight, spotlight, type SpotlightActionGroupData } from "@mantine/spotlight";
import { IconFileText, IconFlag, IconListCheck, IconMapPin, IconNote, IconPencil, IconPlus, IconSearch } from "@tabler/icons-react";
import type { Workspace } from "../shared/types";
import { AreaForm } from "./components/AreaForm";
import { AreaPanel, type PanelTab } from "./components/AreaPanel";
import { CompanyProfileForm } from "./components/CompanyProfileForm";
import { FollowUps } from "./components/FollowUps";
import type { NoteFocus } from "./components/NotesTab";
import { SopEditor } from "./components/SopEditor";
import { WorkspaceMenu } from "./components/WorkspaceMenu";
import { MapScene, type Placement } from "./map/MapScene";
import { traceFlows, type TraceMode } from "./map/flowTrace";
import { findArea, newArea, plural } from "./model";
import { PeopleView } from "./people/PeopleView";
import { useWorkspace, type SaveState, type Update } from "./store";
import { hasDesktopFiles, storage } from "./storage";

export function App() {
  const { workspace, loadError, saveState, workspaceSession, update } = useWorkspace();
  if (loadError) {
    return (
      <Stack className="fatal" gap="sm" align="flex-start">
        <Title order={3}>Couldn't open your workspace</Title>
        <Text>{loadError}</Text>
        <Text c="dimmed" size="sm">
          Nothing was overwritten. Fix or move workspace.json in the app's data folder, then reopen.
        </Text>
        {hasDesktopFiles && (
          <Button variant="default" onClick={() => storage.revealDataFolder()}>
            Show data folder
          </Button>
        )}
      </Stack>
    );
  }
  if (!workspace) return null;
  if (!workspace.companyProfile) {
    return (
      <div className="app" key={workspaceSession}>
        <header className="topbar">
          <Text fw={700}>Cadence</Text>
          <span className="spacer" />
          {hasDesktopFiles && <WorkspaceMenu />}
        </header>
        <main className="company-setup">
          <Paper shadow="sm" radius="lg" p="xl" withBorder>
            <Stack gap="lg">
              <Stack gap="xs">
                <Title order={1} size="h2">Create your company profile</Title>
                <Text c="dimmed">Start with your company, then map its teams, processes and procedures.</Text>
              </Stack>
              <CompanyProfileForm workspace={workspace} update={update} />
            </Stack>
          </Paper>
        </main>
      </div>
    );
  }
  return <Shell key={workspaceSession} workspace={workspace} saveState={saveState} update={update} />;
}

const SAVE_LABEL: Record<SaveState, string> = { saved: "Saved", saving: "Saving…", error: "Couldn't save" };
const Insights = lazy(() => import("./insights/Insights"));
type View = "map" | "people" | "insights";

function Shell({ workspace, saveState, update }: { workspace: Workspace; saveState: SaveState; update: Update }) {
  const os = useOs({ getValueInEffect: false });
  const usesCommandKey = os === "macos" || os === "ios";
  const [view, setView] = useState<View>("map");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>("processes");
  const [traceMode, setTraceMode] = useState<TraceMode>("adjacent");
  const [focusProcess, setFocusProcess] = useState<{ id: string; request: number } | null>(null);
  const [focusNote, setFocusNote] = useState<NoteFocus | null>(null);
  const spotlightNote = useRef<{ areaId: string; noteId: string } | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingCompany, setEditingCompany] = useState(false);
  const [showFollowUps, setShowFollowUps] = useState(false);
  const followUpsTrigger = useRef<HTMLButtonElement>(null);
  const closeFollowUps = useCallback(() => {
    setShowFollowUps(false);
    followUpsTrigger.current?.focus();
  }, []);
  const [openSopId, setOpenSopId] = useState<string | null>(null);

  const selected = workspace.areas.find((area) => area.id === selectedId) ?? null;
  const trace = useMemo(() => selectedId && tab === "connections" && traceMode !== "adjacent"
    ? traceFlows(workspace.areas, workspace.flows, selectedId, traceMode)
    : null, [selectedId, tab, traceMode, workspace.areas, workspace.flows]);
  const openSop = selected?.sops.find((sop) => sop.id === openSopId) ?? null;
  const totals = workspace.areas.reduce(
    (sum, area) => ({
      processes: sum.processes + area.processes.length,
      sops: sum.sops + area.sops.length,
      open: sum.open + area.notes.filter((note) => !note.resolved).length,
    }),
    { processes: 0, sops: 0, open: 0 },
  );

  useEffect(() => {
    if (saveState === "error") notifications.show({ id: "save-error", color: "red", title: "Couldn't save", message: "Your latest changes aren't on disk yet. Keep the app open; Cadence will keep retrying." });
  }, [saveState]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || view !== "map" || adding || editingCompany || openSop) return;
      if (event.composedPath().some((target) => target instanceof HTMLElement && target.getAttribute("role") === "dialog")) return;
      if (showFollowUps) closeFollowUps();
      else if (placement) setPlacement(null);
      else setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, adding, editingCompany, openSop, placement, showFollowUps, closeFollowUps]);

  const select = useCallback((id: string | null, nextTab: PanelTab = "processes", processId: string | null = null) => {
    if (id) setView("map");
    if (id !== selectedId || processId) setOpenSopId(null);
    if (id !== selectedId || nextTab !== "processes" || processId) setTraceMode("adjacent");
    setSelectedId(id);
    setFocusNote(null);
    setFocusProcess((previous) => processId ? { id: processId, request: (previous?.request ?? 0) + 1 } : null);
    if (id && (id !== selectedId || nextTab !== "processes" || processId)) setTab(nextTab);
  }, [selectedId]);

  const openAreaProcess = useCallback((areaId: string, processId: string) => {
    select(areaId, "processes", processId);
  }, [select]);

  const openAreaSop = useCallback((areaId: string, sopId: string) => {
    select(areaId, "sops");
    setOpenSopId(sopId);
  }, [select]);

  const openAreaNote = useCallback((areaId: string, noteId: string) => {
    setShowFollowUps(false);
    setOpenSopId(null);
    select(areaId, "notes");
    setFocusNote({ id: noteId });
  }, [select]);

  const clearNoteFocus = useCallback(() => setFocusNote(null), []);

  const createArea = (name: string, hue: number, kind: Placement["kind"], x: number, y: number) => {
    const area = newArea(name, hue, kind, x, y);
    update((draft) => void draft.areas.push(area));
    select(area.id);
  };

  const searchActions = useMemo<SpotlightActionGroupData[]>(() => {
    const areas = workspace.areas.map((area) => ({
      id: `area-${area.id}`,
      label: area.name || "Untitled area",
      description: plural(area.processes.length, "process", "processes"),
      leftSection: <IconMapPin size={18} />,
      onClick: () => select(area.id),
    }));
    const processes = workspace.areas.flatMap((area) =>
      area.processes.map((process) => ({
        id: `process-${process.id}`,
        label: process.name || "Untitled process",
        description: [area.name, ...process.steps.map((step) => step.text)].join(" · "),
        leftSection: <IconListCheck size={18} />,
        onClick: () => openAreaProcess(area.id, process.id),
      })),
    );
    const sops = workspace.areas.flatMap((area) =>
      area.sops.map((sop) => ({
        id: `sop-${sop.id}`,
        label: sop.title || "Untitled SOP",
        description: `${area.name} · ${sop.kind === "file" ? sop.attachment?.originalName : "Written SOP"}`,
        leftSection: <IconFileText size={18} />,
        onClick: () => openAreaSop(area.id, sop.id),
      })),
    );
    const notes = workspace.areas.flatMap((area) =>
      area.notes
        .filter((note) => !note.resolved)
        .map((note) => ({
          id: `note-${note.id}`,
          label: note.text,
          description: area.name,
          leftSection: <IconNote size={18} />,
          onClick: () => { spotlightNote.current = { areaId: area.id, noteId: note.id }; },
        })),
    );
    return [
      { group: "Areas", actions: areas },
      { group: "Processes", actions: processes },
      { group: "SOPs", actions: sops },
      { group: "Open notes", actions: notes },
    ].filter((group) => group.actions.length > 0);
  }, [workspace, select, openAreaProcess, openAreaSop]);

  return (
    <div className="app">
      <header className="topbar">
        <UnstyledButton
          className="workspace-name"
          aria-label={`Edit company profile${workspace.name.trim() ? ` for ${workspace.name}` : ""}`}
          aria-haspopup="dialog"
          title="Edit company profile"
          onClick={() => setEditingCompany(true)}
        >
          <span>{workspace.name.trim() || "Company profile"}</span>
          <IconPencil size={14} aria-hidden="true" />
        </UnstyledButton>
        <Text size="xs" c="dimmed" className="topbar-stats">
          {plural(workspace.areas.length, "area")} · {plural(totals.processes, "process", "processes")} · {plural(totals.sops, "SOP")}
        </Text>
        <SegmentedControl
          aria-label="Workspace view"
          size="xs"
          className="view-switcher"
          data={[{ value: "map", label: "Map" }, { value: "people", label: "People" }, { value: "insights", label: "Insights" }]}
          value={view}
          onChange={(value) => { setShowFollowUps(false); setView(value as View); }}
        />
        <UnstyledButton className="search-trigger" aria-haspopup="dialog" aria-keyshortcuts={usesCommandKey ? "Meta+K" : "Control+K"} onClick={() => spotlight.open()}>
          <IconSearch size={15} />
          <span>Search</span>
          <Kbd size="xs" aria-hidden="true">{usesCommandKey ? "⌘K" : "Ctrl+K"}</Kbd>
        </UnstyledButton>
        <span className="spacer" />
        <Text size="xs" c={saveState === "error" ? "red" : "dimmed"} fw={saveState === "error" ? 600 : 400} className="save-state">
          {SAVE_LABEL[saveState]}
        </Text>
        <Button
          ref={followUpsTrigger}
          variant={view === "map" && showFollowUps ? "light" : "default"}
          leftSection={<IconFlag size={16} />}
          rightSection={totals.open > 0 ? <Badge size="sm" color="orange" variant="filled" circle={totals.open < 10}>{totals.open}</Badge> : null}
          onClick={() => {
            setShowFollowUps(view !== "map" || !showFollowUps);
            setView("map");
          }}
          aria-expanded={view === "map" && showFollowUps}
          aria-controls={showFollowUps ? "follow-ups" : undefined}
        >
          Follow-ups
        </Button>
        <Button leftSection={<IconPlus size={16} />} onClick={() => {
          setView("map");
          setAdding(true);
        }} disabled={Boolean(placement)}>
          Add area
        </Button>
        {hasDesktopFiles && <WorkspaceMenu />}
      </header>

      {view === "people" && <main className="main"><PeopleView workspace={workspace} update={update} onOpenProcess={openAreaProcess} /></main>}
      {view === "insights" && (
        <main className="main">
          <Suspense fallback={<Center style={{ flex: 1 }}><Loader aria-label="Loading insights" /></Center>}>
            <Insights workspace={workspace} onOpenSop={openAreaSop} onOpenNote={openAreaNote} onOpenProcess={openAreaProcess} />
          </Suspense>
        </main>
      )}
      <main className="main" style={view !== "map" ? { display: "none" } : undefined}>
        <div className="stage">
          <MapScene
            areas={workspace.areas}
            flows={workspace.flows}
            selectedId={selectedId}
            tracedFlowIds={trace?.flowIds}
            placement={placement}
            onSelect={(id) => select(id)}
            onPlace={(cell) => {
              if (!placement) return;
              createArea(placement.name, placement.hue, placement.kind, cell.x, cell.y);
              setPlacement(null);
            }}
            onMove={(id, cell) =>
              update((draft) => {
                const area = findArea(draft, id);
                area.x = cell.x;
                area.y = cell.y;
              })
            }
          />

          {placement && (
            <Paper className="hint" shadow="md" radius="md" px="md" py={6}>
              <Group gap="sm">
                <Text size="sm" c="white">
                  Choose an open spot for <b>{placement.name}</b>
                </Text>
                <Button size="compact-sm" variant="white" color="dark" onClick={() => setPlacement(null)}>
                  Cancel
                </Button>
              </Group>
            </Paper>
          )}

          {showFollowUps && <FollowUps workspace={workspace} update={update} onClose={closeFollowUps} onOpenNote={openAreaNote} />}
        </div>

        {selected && (
          <AreaPanel
            key={selected.id}
            area={selected}
            workspace={workspace}
            tab={tab}
            focusProcess={focusProcess}
            focusNote={focusNote}
            onNoteFocusHandled={clearNoteFocus}
            onTab={(next) => {
              setTab(next);
              if (next !== "connections") setTraceMode("adjacent");
            }}
            trace={trace}
            onTraceMode={setTraceMode}
            onOpenFlowArea={(id) => select(id, "connections")}
            update={update}
            onClose={() => select(null)}
            onOpenSop={setOpenSopId}
          />
        )}
      </main>

      <Modal opened={editingCompany} onClose={() => setEditingCompany(false)} title="Company profile" radius="lg" size={480}>
        <CompanyProfileForm workspace={workspace} update={update} onSave={() => setEditingCompany(false)} />
      </Modal>

      <Modal opened={adding} onClose={() => setAdding(false)} title="Add an area" radius="lg" size={480}>
        <Stack gap="md">
          <Text size="sm" c="dimmed" mt={-8}>
            Name the area, then choose a spot on the map or in the area list.
          </Text>
          <AreaForm
            existing={workspace.areas}
            submitLabel="Choose a spot"
            onSubmit={(name, hue, kind) => {
              setAdding(false);
              setPlacement({ name, hue, kind });
            }}
          />
        </Stack>
      </Modal>

      {view === "map" && selected && openSop && <SopEditor key={openSop.id} area={selected} sop={openSop} people={workspace.people} update={update} onClose={() => setOpenSopId(null)} />}

      <Spotlight
        actions={searchActions}
        onSpotlightOpen={() => { spotlightNote.current = null; }}
        onExitTransitionEnd={() => {
          const target = spotlightNote.current;
          spotlightNote.current = null;
          if (target) openAreaNote(target.areaId, target.noteId);
        }}
        shortcut="mod + K"
        tagsToIgnore={[]}
        limit={30}
        highlightQuery
        nothingFound="Nothing matches"
        searchProps={{ leftSection: <IconSearch size={18} />, placeholder: "Search areas, processes, SOPs and notes" }}
      />
    </div>
  );
}
