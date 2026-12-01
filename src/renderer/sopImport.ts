import type { OpsApi } from "../shared/api";
import type { Attachment } from "../shared/types";

export const ATTACH_FILE_HELP = "Check that the file is readable and the workspace folder is writable, then try again.";
export const UNUSED_COPY_HELP = "The file wasn't attached. An unused copy may remain in the workspace's attachments folder.";

export async function importSopFiles(
  files: File[] | null,
  api: Pick<OpsApi, "pickAttachment" | "importAttachment" | "pathForFile" | "discardUnusedAttachment">,
  signal: AbortSignal,
  adopt: (attachment: Attachment) => boolean,
  report: (title: string, message: string) => void,
) {
  for (const file of files ?? [null]) {
    if (signal.aborted) return;
    let attachment;
    try {
      attachment = file ? await api.importAttachment(api.pathForFile(file)) : await api.pickAttachment();
    } catch {
      if (!signal.aborted) report(file ? `Couldn't attach ${file.name}` : "Couldn't attach the file", ATTACH_FILE_HELP);
      continue;
    }
    if (!attachment) return;
    if (signal.aborted || !adopt(attachment)) {
      try {
        await api.discardUnusedAttachment(attachment.storedName);
      } catch {
        report("Couldn't remove the unused copy", UNUSED_COPY_HELP);
      }
      return;
    }
  }
}
