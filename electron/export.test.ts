import { expect, mock, test } from "bun:test";
import { DomUtils, ElementType, parseDocument } from "htmlparser2";
import { emptyWorkspace, newArea, newNote, newProcess, newWrittenSop } from "../src/renderer/model";
import { newPerson } from "../src/renderer/people/model";
import type { Step } from "../src/shared/types";

mock.module("electron", () => ({ app: undefined, BrowserWindow: undefined, dialog: undefined }));
const { manualPrintHtml, sopPrintHtml } = await import("./export");

function workspaceWithSteps(...stepLists: Step[][]) {
  const area = newArea("Quality", 152, "quality", 0, 0);
  area.processes = stepLists.map((steps) => ({ ...newProcess("Inspect inbound parts"), steps }));
  return { ...emptyWorkspace(), areas: [area] };
}

function printedSteps(html: string) {
  type Node = ReturnType<typeof parseDocument>["children"][number];
  const isTag = (node: Node): node is Extract<Node, { attribs: Record<string, string> }> => node.type === ElementType.Tag;
  return DomUtils.findAll((node) => node.name === "ol" && node.attribs.class === "process-steps", parseDocument(html).children)
    .map((list) => list.children.filter(isTag).map((step) =>
      step.children.filter(isTag).flatMap((part) =>
        part.name === "ul" ? part.children.filter(isTag).map(DomUtils.textContent) : [DomUtils.textContent(part)])));
}

test("prints workflow destinations in editor order without unrolling loops", () => {
  const html = manualPrintHtml(workspaceWithSteps([
    { id: "receive", text: "Receive parts" },
    { id: "inspect", text: "Do the parts pass inspection?", type: "decision", role: "Inspector", system: "Job tracker", durationMinutes: 12,
      sequence: { targetStepId: "transfer" }, branches: [
        { id: "yes", label: "Pass", targetStepId: "release" },
        { id: "no", label: "Rework", targetStepId: "rework" },
        { id: "waiver", label: "Approved exception", targetStepId: "release" },
      ] },
    { id: "transfer", text: "Send to packing", type: "handoff", sequence: { targetStepId: "confirm" } },
    { id: "release", text: "Release parts", sequence: "end" },
    { id: "rework", text: "Rework parts", sequence: { targetStepId: "inspect" } },
    { id: "confirm", text: "Wait for confirmation", type: "wait" },
  ]));

  expect(html).toContain("Start at step 1. Follow the list in order unless a step tells you otherwise.");
  expect(html).toContain("At a decision, follow only a matching outcome.");
  expect(printedSteps(html)).toEqual([
    [
      ["Action: Receive parts"],
      ["Decision: Do the parts pass inspection?", "Role: Inspector · System: Job tracker · Estimate: 12 min",
        "Pass: Go to step 4.", "Rework: Go to step 5.", "Approved exception: Go to step 4."],
      ["Handoff: Send to packing", "Next: Go to step 6."],
      ["Action: Release parts", "End this path."],
      ["Action: Rework parts", "Next: Go to step 2."],
      ["Wait: Wait for confirmation"],
    ],
  ]);
});

test("does not invent a fallback for missing outcomes, self-links or missing destinations", () => {
  const html = manualPrintHtml(workspaceWithSteps([
    { id: "unrouted", text: "Proceed?", type: "decision" },
    { id: "choose", text: "Choose disposition", type: "decision", branches: [
      { id: "external", label: "Hold", targetStepId: "other-process" },
      { id: "self", label: "Retry", targetStepId: "choose" },
      { id: "blank", label: "  ", targetStepId: "finish" },
    ] },
    { id: "finish", text: " ", sequence: { targetStepId: "removed" } },
  ], [
    { id: "other-process", text: "A step in another process" },
  ]));

  expect(printedSteps(html)).toEqual([
    [
      ["Decision: Proceed?", "No outcomes recorded. Do not continue."],
      ["Decision: Choose disposition", "Hold: No valid destination. Do not continue.",
        "Retry: No valid destination. Do not continue.", "Outcome 3 (unlabeled): Go to step 3."],
      ["Action: Untitled step", "Next: No valid destination. Do not continue."],
    ],
    [["Action: A step in another process"]],
  ]);
});

test("keeps legacy steps in an ordinary ordered list and preserves the empty state", () => {
  const html = manualPrintHtml(workspaceWithSteps([
    { id: "first", text: "First", durationMinutes: 0 },
    { id: "second", text: "Second" },
  ], []));

  expect(printedSteps(html)).toEqual([[["Action: First"], ["Action: Second"]]]);
  expect(html).not.toContain("Start at step 1.");
  expect(html).toContain("No steps recorded.");
});

test("prints optional ownership and calendar dates on open improvements without expanding the appendix", () => {
  const workspace = workspaceWithSteps([]);
  const area = workspace.areas[0];
  const owner = newPerson("Casey & Robin");
  workspace.people.push(owner);
  area.notes.push(
    { ...newNote("improvement", "Check the fixture", area.processes[0].id), assigneeId: owner.id, dueDate: "2028-02-29" },
    { ...newNote("improvement", "Relabel the rack"), assigneeId: "deleted-person", dueDate: "2028-03-01" },
    newNote("improvement", "Undated note"),
    { ...newNote("improvement", "Closed improvement"), resolved: true },
    newNote("issue", "Not in the appendix"),
  );
  const html = manualPrintHtml(workspace);
  const appendix = DomUtils.getElementById("appendix", parseDocument(html).children);
  const items = DomUtils.findAll((node) => node.name === "li", appendix?.children ?? []);
  expect(items.map((item) => item.children.map(DomUtils.textContent))).toEqual([
    ["Inspect inbound parts: Check the fixture", "Assigned to: Casey & Robin · Due: 2028-02-29"],
    ["Relabel the rack", "Due: 2028-03-01"],
    ["Undated note"],
  ]);
  expect(html).toContain("Casey &amp; Robin");
  expect(html).not.toContain("deleted-person");
});

test("escapes all process fields and keeps written SOP sanitization and date handling", () => {
  const raw = `<img src="bad" onerror="run()"> & 'text'`;
  const escaped = "&lt;img src=&quot;bad&quot; onerror=&quot;run()&quot;&gt; &amp; &#39;text&#39;";
  const workspace = workspaceWithSteps([
    { id: "question", text: raw, role: raw, system: raw, type: "decision",
      branches: [{ id: "choice", label: raw, targetStepId: "finish" }] },
    { id: "finish", text: "Finish" },
  ]);
  const updatedAt = "2026-11-25T12:00:00Z";
  const formatted = new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(updatedAt));
  const sop = {
    ...newWrittenSop(), title: "Receive & inspect", status: "approved" as const, revision: 2, updatedAt,
    content: `<p><strong>Read this</strong> <a href="javascript:run()">unsafe</a> <a href="https://example.com">safe</a></p><script>run()</script>`,
  };
  workspace.areas[0].sops.push(sop, { ...sop, title: "Undated", updatedAt: "invalid" });

  const manual = manualPrintHtml(workspace);
  expect(manual).toContain(`<strong>Decision:</strong> ${escaped}`);
  expect(manual).toContain(`Role: ${escaped} · System: ${escaped}`);
  expect(manual).toContain(`<strong>${escaped}:</strong> Go to step 2.`);
  expect(manual).not.toContain("<img");
  expect(manual).toContain("Updated Unknown");
  for (const html of [manual, sopPrintHtml(sop, "Quality & Receiving")]) {
    expect(html).toContain("Receive &amp; inspect");
    expect(html).toContain(`Approved · Rev 2 · Updated ${formatted}`);
    expect(html).toContain('<strong>Read this</strong> <a>unsafe</a> <a href="https://example.com">safe</a>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("javascript:");
  }
});
