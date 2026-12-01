import { expect, test } from "bun:test";
import type { Step } from "../../../shared/types";
import { checkRoutes, invalidDestinationSteps } from "./routeCheck";
import { workflowEdges } from "../../../shared/workflow";

const check = (steps: Step[]) => checkRoutes(steps, workflowEdges(steps));
const clear = { missingOutcomes: [], unreachable: [] };

test("finds broken explicit destinations even when every step remains reachable", () => {
  const steps: Step[] = [
    { id: "choose", text: "", type: "decision", branches: [
      { id: "keep", label: "Accept", targetStepId: "finish" },
      { id: "lost", label: "Hold", targetStepId: "deleted" },
    ] },
    { id: "finish", text: "", sequence: { targetStepId: "finish" } },
  ];
  expect(check(steps)).toEqual(clear);
  expect(invalidDestinationSteps(steps)).toEqual([0, 1]);
  steps[0].branches![1].targetStepId = "finish";
  steps[1].sequence = { targetStepId: "choose" };
  expect(invalidDestinationSteps(steps)).toEqual([]);
  steps[0].branches = [];
  steps[1].sequence = "list";
  expect(invalidDestinationSteps(steps)).toEqual([]);
});

test("empty and single-step paths do not need a connection", () => {
  expect(check([])).toEqual(clear);
  expect(check([{ id: "start", text: "", sequence: "end" }])).toEqual(clear);
});

test("decisions need a valid outcome, even if they have a list successor", () => {
  const steps: Step[] = [
    { id: "receive", text: "" },
    { id: "review", text: "", type: "decision", sequence: "list", branches: [
      { id: "self", label: "Retry", targetStepId: "review" },
      { id: "stale", label: "Hold", targetStepId: "removed" },
    ] },
    { id: "release", text: "", sequence: "end" },
  ];
  expect(check(steps)).toEqual({ missingOutcomes: [1], unreachable: [2] });
  steps[1].branches!.push({ id: "pass", label: "", targetStepId: "release" });
  expect(check(steps)).toEqual(clear);
});

test("branches can rejoin, repeat a destination and jump back", () => {
  const steps: Step[] = [
    { id: "review", text: "", type: "decision", branches: [
      { id: "a", label: "Pass", targetStepId: "log" },
      { id: "b", label: "Waive", targetStepId: "log" },
      { id: "c", label: "Hold", targetStepId: "inspect" },
    ] },
    { id: "inspect", text: "", sequence: "list" },
    { id: "log", text: "", sequence: { targetStepId: "review" } },
  ];
  expect(check(steps)).toEqual(clear);
});

test("inbound links in a disconnected cycle do not make it reachable", () => {
  const steps: Step[] = [
    { id: "start", text: "", sequence: { targetStepId: "end" } },
    { id: "loop", text: "" },
    { id: "retry", text: "", sequence: { targetStepId: "loop" } },
    { id: "end", text: "", sequence: "end" },
    { id: "orphan", text: "", type: "decision" },
  ];
  expect(check(steps)).toEqual({ missingOutcomes: [4], unreachable: [1, 2, 4] });
});
