import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { app, type BrowserWindow, type NativeImage } from "electron";
import { newArea, newNote, newStep } from "../src/renderer/model";
import type { Workspace } from "../src/shared/types";

const [userData, screenshot, companyName] = process.argv.slice(-3);
const areaName = "Shipping & Receiving";
const processName = "Receive inbound freight";
const noteText = "Label each pallet before staging.";

async function waitFor<T>(description: string, read: () => Promise<T | false | undefined>) {
  const deadline = Date.now() + 15_000;
  do {
    const result = await read();
    if (result) return result;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}`);
}

async function run() {
  app.setPath("userData", userData);
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  const { startCadence } = require(join(app.getAppPath(), "dist-electron/main.js")) as {
    startCadence: (options: { offscreen: boolean }) => Promise<BrowserWindow>;
  };
  const window = await startCadence({ offscreen: true });
  const contents = window.webContents;
  assert(contents.isOffscreen() && !window.isVisible(), "The smoke window must be offscreen and hidden");
  contents.on("console-message", ({ level, message }) => {
    if (level === "error") console.error(`Renderer: ${message}`);
  });
  const evaluate = <T, Args extends unknown[]>(fn: (...args: Args) => T, ...args: Args) =>
    contents.executeJavaScript(`(${fn.toString()})(...${JSON.stringify(args)})`) as Promise<T>;
  const clickAt = (point: { x: number; y: number }) => {
    contents.sendInputEvent({ type: "mouseMove", ...point });
    contents.sendInputEvent({ type: "mouseDown", button: "left", clickCount: 1, ...point });
    contents.sendInputEvent({ type: "mouseUp", button: "left", clickCount: 1, ...point });
  };
  const readWorkspace = async () => JSON.parse(await readFile(join(userData, "workspace.json"), "utf8")) as Workspace;
  const submit = async (description: string, selector: string, value: string) => {
    await waitFor(description, () => evaluate((selector, text) => {
      const input = document.querySelector<HTMLInputElement>(selector);
      if (!input?.form || !input.checkVisibility()) return false;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }, selector, value));
    await evaluate((selector) => document.querySelector<HTMLInputElement>(selector)?.form?.requestSubmit(), selector);
  };
  const verifyCompanyMap = async (description: string) => {
    await waitFor(description, () => evaluate(
      (name) => document.querySelector(".workspace-name span")?.textContent === name && Boolean(document.querySelector("canvas")),
      companyName,
    ));
    assert(await evaluate(() => !document.querySelector('main form, [role="dialog"]')), "The map must open without an area form");
  };

  await waitFor("company setup for the placeholder workspace", () => evaluate(() =>
    document.querySelector("main h1")?.textContent === "Create your company profile" && !document.querySelector("canvas"),
  ));
  await submit("the company name input", ".company-setup input[required]", companyName);
  await waitFor("the explicitly saved company profile", async () => {
    const saved = await readWorkspace();
    return saved.companyProfile?.confirmed && saved.name === companyName && saved.areas.length === 0;
  });
  await verifyCompanyMap("the company map after setup");

  await contents.loadURL(contents.getURL());
  await verifyCompanyMap("the company map after reopening");

  await waitFor("the Add area button", () => evaluate(() => {
    const button = Array.from(document.querySelectorAll<HTMLButtonElement>("header button"))
      .find((item) => item.textContent?.trim() === "Add area");
    if (!button || button.disabled) return false;
    button.click();
    return true;
  }));
  await submit("the area form", '[role="dialog"] input[placeholder="e.g. Shipping & Receiving"]', areaName);
  const point = await waitFor("the map placement prompt", () => evaluate(() => {
    if (!document.querySelector(".hint") || document.querySelector('[role="dialog"]')?.checkVisibility()) return false;
    const canvas = document.querySelector("canvas");
    if (!canvas) return false;
    const { x, y, width, height } = canvas.getBoundingClientRect();
    return { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
  }));
  clickAt(point);

  await waitFor("the new area's panel", () => evaluate(() => {
    const close = document.querySelector<HTMLButtonElement>('button[aria-label="Close panel"]');
    if (!close) return false;
    close.click();
    return true;
  }));
  const labelPoint = await waitFor("the area label on the map", () => evaluate((name) => {
    const label = Array.from(document.querySelectorAll<HTMLButtonElement>(".map-label"))
      .find((button) => button.querySelector(".map-label-name")?.textContent === name);
    if (!label || document.querySelector("aside")) return false;
    const bounds = label.getBoundingClientRect();
    const x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2);
    return label.contains(document.elementFromPoint(x, y)) && { x, y };
  }, areaName));
  clickAt(labelPoint);
  await waitFor("the area description after clicking its label", () => evaluate(() => {
    const field = document.querySelector<HTMLTextAreaElement>('aside textarea[aria-label="Area description"]');
    field?.focus();
    return Boolean(field && document.activeElement === field);
  }));
  await contents.insertText("Incoming ");
  await contents.insertText("deliveries");
  await waitFor("successive area edits on disk", async () =>
    (await readWorkspace()).areas.some((area) => area.name === areaName && area.description === "Incoming deliveries"),
  );

  await submit("the process form", 'input[aria-label="New process name"]', processName);
  await submit("the process note form", 'input[aria-label="New note"]', noteText);

  await waitFor("the note on disk", async () => {
    const saved = await readWorkspace();
    const area = saved.areas.find((area) => area.name === areaName);
    const process = area?.processes.find((process) => process.name === processName);
    return process && area?.notes.some(
      (note) => note.text === noteText && note.processId === process.id && note.kind === "improvement" && !note.resolved,
    );
  });
  await waitFor("the Notes tab", () => evaluate(() => {
    const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('aside [role="tab"]'))
      .find((button) => button.textContent?.startsWith("Notes"));
    if (!tab) return false;
    tab.click();
    return true;
  }));
  await waitFor("the saved note in the area", () => evaluate((text) => {
    const note = Array.from(document.querySelectorAll("aside p")).find((item) => item.textContent === text);
    if (!note?.checkVisibility()) return false;
    note.scrollIntoView({ block: "nearest" });
    return true;
  }, noteText));

  await evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const image = await new Promise<NativeImage>((resolve) => {
    contents.once("paint", (_event, _dirty, frame) => resolve(frame));
    contents.invalidate();
  });
  assert(!image.isEmpty(), "The offscreen capture is empty");
  await writeFile(screenshot, image.toPNG());

  const fixture = await readWorkspace();
  const firstArea = fixture.areas.find((area) => area.name === areaName);
  assert(firstArea);
  const workflow = firstArea.processes.find((process) => process.name === processName);
  assert(workflow);
  const lastStep = newStep("Archive the signed receipt");
  workflow.steps = [...Array.from({ length: 23 }, (_, index) => newStep(`Inspect pallet ${index + 1}`)), lastStep];
  const secondArea = newArea("Packing", 215, firstArea.kind, firstArea.x < 2 ? firstArea.x + 2 : firstArea.x - 2, firstArea.y);
  const targetText = "Audit shipment labels";
  const firstNote = { ...newNote("issue", targetText), dueDate: "2000-01-01" };
  const secondNote = newNote("issue", targetText);
  firstArea.notes.push(
    ...Array.from({ length: 24 }, (_, index) => newNote("question", `Check staging lane ${index + 1}`)),
    newNote("issue", `${targetText} weekly`),
    firstNote,
    { ...newNote("issue", "Sort reusable pallets"), resolved: true },
  );
  secondArea.notes.push(secondNote);
  fixture.areas.push(secondArea);
  await writeFile(join(userData, "workspace.json"), JSON.stringify(fixture));
  await contents.loadURL(contents.getURL());

  const click = (selector: string, label: string, context?: string) =>
    waitFor(label, () => evaluate((selector, label, context) => {
      const items = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((item) =>
        item.checkVisibility() && (!context || item.parentElement?.textContent?.includes(context)),
      );
      const control = items.find((item) => item.textContent?.trim() === label || item.firstElementChild?.textContent === label)
        ?? items.find((item) => item.textContent?.trim().startsWith(label));
      if (!control) return false;
      control.focus();
      control.click();
      return true;
    }, selector, label, context));
  const expectNote = (from: string, area: string, scrolled = false) =>
    waitFor(`${from} to focus "${targetText}" in ${area}`, () => evaluate((area, text, scrolled) => {
      const panel = document.querySelector("aside.panel");
      const note = document.activeElement;
      const viewport = panel?.querySelector(".mantine-ScrollArea-viewport");
      if (panel?.getAttribute("aria-label") !== `${area} details` || !viewport ||
          !panel.contains(note) || note?.getAttribute("aria-label") !== text ||
          !panel.querySelector('input[value="open"]:checked') ||
          !Array.from(panel.querySelectorAll('[role="tab"][aria-selected="true"]')).some((tab) => tab.textContent?.startsWith("Notes")) ||
          document.querySelector('.followups, [role="dialog"], [aria-label="Opportunities"]')) return false;
      const bounds = note.getBoundingClientRect();
      const frame = viewport.getBoundingClientRect();
      return bounds.top >= frame.top && bounds.bottom <= frame.bottom && (!scrolled || viewport.scrollTop > 0);
    }, area, targetText, scrolled));

  await click("button.map-mode-control", "Area list");
  await click(".map-view-controls button", "Approved SOP coverage");
  await waitFor("coverage for an uncovered process and an empty area", () => evaluate(() => {
    const badges = Array.from(document.querySelectorAll(".map-area-row .map-coverage-badge"), (badge) => badge.textContent);
    return badges.length === 2 && badges[0] === "0/1 covered" && badges[1] === "No processes";
  }));
  await click("button.map-area-row", areaName);
  await click('aside [role="tab"]', "Notes");
  const showResolved = async () => {
    await click("aside label", "Resolved");
    await waitFor("the manual Resolved filter", () => evaluate(() =>
      Boolean(document.querySelector('aside input[value="resolved"]:checked')),
    ));
  };

  await showResolved();
  await click("header .search-trigger", "Search");
  await waitFor("the active Spotlight search input", () => evaluate(() =>
    document.activeElement?.getAttribute("placeholder") === "Search areas, processes, SOPs and notes",
  ));
  await contents.insertText(targetText);
  await waitFor("the exact Spotlight result to be selected by keyboard", () => evaluate(() => {
    const actions = document.querySelectorAll('[role="dialog"] button[data-action]');
    return actions.length === 3 && Boolean(actions[0].getAttribute("data-selected"));
  }));
  contents.sendInputEvent({ type: "keyDown", keyCode: "Down" });
  contents.sendInputEvent({ type: "keyUp", keyCode: "Down" });
  await waitFor("the next Spotlight result", () => evaluate((area, text) =>
    document.querySelector('[role="dialog"] button[data-selected]')?.textContent === `${text}${area}`, areaName, targetText));
  contents.sendInputEvent({ type: "keyDown", keyCode: "Enter" });
  contents.sendInputEvent({ type: "keyUp", keyCode: "Enter" });
  await expectNote("Spotlight", areaName, true);
  contents.sendInputEvent({ type: "keyDown", keyCode: "Tab" });
  contents.sendInputEvent({ type: "keyUp", keyCode: "Tab" });
  await waitFor("the next Tab to reach the focused note's checkbox", () => evaluate((text) =>
    document.activeElement?.getAttribute("aria-label") === "Resolve note" &&
      document.activeElement.closest('[role="group"]')?.getAttribute("aria-label") === text, targetText));

  for (let repeat = 0; repeat < 2; repeat++) {
    await showResolved();
    await click("header button", "Follow-ups");
    if (repeat === 0) {
      await waitFor("the follow-up due filter", () => evaluate(() => {
        const filter = document.querySelector<HTMLSelectElement>(".followups select");
        if (!filter) return false;
        filter.value = "overdue";
        filter.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }));
      await waitFor("only the overdue duplicate to remain", () => evaluate((area, text) => {
        const matches = document.querySelectorAll(".followups .followup button");
        return matches.length === 1 && matches[0].textContent?.includes(area) && matches[0].firstElementChild?.textContent === text;
      }, areaName, targetText));
    }
    await click(".followups .followup button", targetText, areaName);
    await expectNote("Follow-ups on the same note again", areaName, true);
  }
  await click("button.map-area-row", areaName);
  await waitFor("area-level navigation not to refocus the note", () => evaluate(() =>
    document.activeElement?.classList.contains("map-area-row") &&
      Boolean(document.querySelector('aside input[value="open"]:checked')),
  ));

  await click("header label", "Insights");
  await click('[aria-label="Opportunities"] td button', targetText, secondArea.name);
  await expectNote("Insights with identical note text in another area", secondArea.name);
  await click('aside button[aria-label="Delete note"]', "");
  await click('[role="dialog"] button', "Delete");
  await waitFor("only the selected note to be deleted", async () => {
    const saved = await readWorkspace();
    return saved.areas.find((area) => area.id === secondArea.id)?.notes.length === 0 &&
      saved.areas.find((area) => area.id === firstArea.id)?.notes.some((note) => note.id === firstNote.id) &&
      await evaluate(() => document.querySelector("aside")?.textContent?.includes("Nothing open"));
  });

  await click("button.map-area-row", areaName);
  await click("aside .mantine-Accordion-control", processName);
  await click("aside button", "Open flow");
  await click('input[placeholder="Number or step text"]', "");
  await waitFor("Fit followed immediately by a jump to the last step", () => evaluate((id) => {
    const fit = document.querySelector<HTMLButtonElement>('button[aria-label="Fit flow"]');
    const option = document.querySelector<HTMLElement>(`[role="listbox"] [role="option"][value="${id}"]`);
    if (!fit || fit.disabled || !option) return false;
    fit.click();
    option.click();
    return true;
  }, lastStep.id));
  await waitFor("the last step's editor to receive focus", () => evaluate((text) =>
    document.activeElement instanceof HTMLTextAreaElement && document.activeElement.value === text, lastStep.text));
  await contents.insertText(" checked");
  await waitFor("the edit on the last step to save", async () => {
    const saved = await readWorkspace();
    return saved.areas.find((area) => area.id === firstArea.id)?.processes
      .find((process) => process.id === workflow.id)?.steps.find((step) => step.id === lastStep.id)?.text.includes("checked");
  });
  assert(await evaluate((id) => {
    const frame = document.querySelector(".react-flow")?.getBoundingClientRect();
    const element = document.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
    if (!frame || !element) return false;
    const node = element.getBoundingClientRect();
    return Math.abs(node.width - element.offsetWidth) < 1 &&
      Math.abs(node.x + node.width / 2 - frame.x - frame.width / 2) < 2 &&
      Math.abs(node.y + node.height / 2 - frame.y - frame.height / 2) < 2;
  }, lastStep.id), "An older Fit must not move the viewport away from the step being edited");
}

run().then(() => app.exit(0), (error) => {
  console.error(error);
  app.exit(1);
});
