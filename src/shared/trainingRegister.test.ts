import { expect, test } from "bun:test";
import { trainingRegisterCsv, type TrainingRegisterRow } from "./trainingRegister";

const row: TrainingRegisterRow = {
  person: 'Zoë, "雪"\nPérez',
  area: " Qualitätsprüfung",
  title: 'Préparer,\r\npuis "vérifier"',
  approvedRevision: 3,
  status: "missing",
  recordedRevision: null,
  recordedAt: null,
  personId: "person-1",
  sopId: "sop-1",
  areaId: "area-1",
};

test("writes UTF-8-friendly CSV with a stable header, escaped cells and blank missing records", () => {
  expect(trainingRegisterCsv([row])).toBe(
    '\uFEFF"Person","Owning area","SOP title","Approved revision","Training status","Recorded revision","Recorded date","Person ID","SOP ID","Owning area ID"\r\n' +
    '"Zoë, ""雪""\nPérez"," Qualitätsprüfung","Préparer,\r\npuis ""vérifier""","3","missing","","","person-1","sop-1","area-1"\r\n',
  );
});

test.each(["=1+1", "+1", "-1", "@SUM(1)", " \t\r\n=1+1", "\u0000\u001F\u200B@SUM(1)", "\u0085\u00A0＋1", "\uFEFF＝1"])(
  "forces formula-like text to remain text: %j",
  (text) => {
    const csv = trainingRegisterCsv([{ ...row, person: text, area: text, title: text, recordedAt: text, personId: text, sopId: text, areaId: text }]);
    const cell = "\"'" + text + '"';
    expect(csv.endsWith([cell, cell, cell, '"3"', '"missing"', '""', cell, cell, cell, cell].join(",") + "\r\n")).toBe(true);
  },
);

test("rejects empty or invalid export requests", () => {
  expect(() => trainingRegisterCsv([])).toThrow("no rows or contains invalid data");
  expect(() => trainingRegisterCsv([{ ...row, approvedRevision: 0 }])).toThrow("no rows or contains invalid data");
  expect(() => trainingRegisterCsv([{ ...row, recordedRevision: 0.5 }])).toThrow("no rows or contains invalid data");
  expect(() => trainingRegisterCsv([{ ...row, personId: "" }])).toThrow("no rows or contains invalid data");
  expect(() => trainingRegisterCsv([{ ...row, status: "unapproved" }])).toThrow("no rows or contains invalid data");
});
