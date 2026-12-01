import { expect, test } from "bun:test";
import type { Attachment } from "../shared/types";
import { importSopFiles } from "./sopImport";

const entry = (name: string): Attachment => ({ storedName: `stored-${name}`, originalName: name, size: 16 });
const files = (...names: string[]) => names.map((name) => new File(["inspection notes"], name));
const setup = () => {
  const adopted: string[] = [], discarded: string[] = [], errors: string[] = [], requested: string[] = [];
  const api = {
    async pickAttachment(): Promise<Attachment | null> { return null; },
    async importAttachment(name: string) {
      requested.push(name);
      if (name === "missing") throw new Error("File not found");
      return entry(name);
    },
    pathForFile: (file: File) => file.name,
    async discardUnusedAttachment(name: string) { discarded.push(name); },
  };
  const controller = new AbortController();
  return { api, controller, requested, adopted, discarded, errors,
    run: (inputs: File[] | null, adopt = (file: Attachment) => Boolean(adopted.push(file.storedName))) =>
      importSopFiles(inputs, api, controller.signal, adopt, (title) => errors.push(title)) };
};

test("a failed import does not undo or interrupt the rest of a drop", async () => {
  const batch = setup();
  await batch.run(files("first", "missing", "last"));
  expect(batch.adopted).toEqual(["stored-first", "stored-last"]);
  expect(batch.errors).toEqual(["Couldn't attach missing"]);
  expect(batch.discarded).toEqual([]);
});

test("cancel and native picker failure leave the library alone", async () => {
  const batch = setup();
  await batch.run(null);
  expect(batch.errors).toEqual([]);
  batch.api.pickAttachment = async () => { throw new Error("Failed to open picker"); };
  await batch.run(null);
  expect(batch.errors).toEqual(["Couldn't attach the file"]);
  expect(batch.adopted).toEqual([]);
  expect(batch.discarded).toEqual([]);
});

test("closing during a drop discards only the in-flight copy and skips remaining files", async () => {
  const batch = setup();
  const pending = Promise.withResolvers<Attachment>();
  const started = Promise.withResolvers<void>();
  const original = batch.api.importAttachment;
  batch.api.importAttachment = async (name) => {
    if (name === "pending") {
      started.resolve();
      return pending.promise;
    }
    return original(name);
  };
  const run = batch.run(files("first", "pending", "last"));
  await started.promise;
  batch.controller.abort();
  pending.resolve(entry("pending"));
  await run;
  expect(batch.adopted).toEqual(["stored-first"]);
  expect(batch.discarded).toEqual(["stored-pending"]);
  expect(batch.requested).toEqual(["first"]);
  expect(batch.errors).toEqual([]);
});

test("a picked file is discarded if the destination cannot commit the update", async () => {
  const batch = setup();
  batch.api.pickAttachment = async () => entry("selected");
  await batch.run(null, () => false);
  expect(batch.discarded).toEqual(["stored-selected"]);
});

test("failed cleanup reports the unused copy instead of the native path", async () => {
  const batch = setup();
  batch.api.discardUnusedAttachment = async () => { throw new Error("/workspace/private-name.txt"); };
  const reports: string[] = [];
  await importSopFiles(files("unattached", "next"), batch.api, batch.controller.signal, () => false,
    (title, message) => reports.push(title, message));
  expect(reports).toEqual(["Couldn't remove the unused copy", "The file wasn't attached. An unused copy may remain in the workspace's attachments folder."]);
  expect(batch.requested).toEqual(["unattached"]);
});
