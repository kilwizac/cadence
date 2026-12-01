import { z } from "zod";

const register = z.array(z.object({
  person: z.string(),
  area: z.string(),
  title: z.string(),
  approvedRevision: z.number().int().positive(),
  status: z.enum(["current", "outdated", "missing"]),
  recordedRevision: z.number().int().positive().nullable(),
  recordedAt: z.string().nullable(),
  personId: z.string().min(1),
  sopId: z.string().min(1),
  areaId: z.string().min(1),
})).nonempty();

export type TrainingRegisterRow = z.infer<typeof register>[number];

function csvCell(value: string | number | null) {
  const text = String(value ?? "");
  const prefix = /^[\p{White_Space}\p{Cc}\p{Cf}]*[-=+@]/u.test(text.normalize("NFKC")) ? "'" : "";
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}

export function trainingRegisterCsv(input: unknown) {
  const rows = register.safeParse(input);
  if (!rows.success) throw new Error("The training register has no rows or contains invalid data.");
  const header = ["Person", "Owning area", "SOP title", "Approved revision", "Training status", "Recorded revision", "Recorded date", "Person ID", "SOP ID", "Owning area ID"];
  const records = rows.data.map(({ person, area, title, approvedRevision, status, recordedRevision, recordedAt, personId, sopId, areaId }) =>
    [person, area, title, approvedRevision, status, recordedRevision, recordedAt, personId, sopId, areaId].map(csvCell).join(","),
  );
  return "\uFEFF" + [header.map(csvCell).join(","), ...records, ""].join("\r\n");
}
