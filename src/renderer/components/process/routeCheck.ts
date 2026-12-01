import type { Step } from "../../../shared/types";
import { workflowRoutes, type workflowEdges } from "../../../shared/workflow";

export function invalidDestinationSteps(steps: Step[]) {
  return workflowRoutes(steps).flatMap((route, index) => {
    const invalid = route.kind === "decision" ? route.outcomes.some(({ target }) => !target) : route.kind === "jump" && !route.target;
    return invalid ? [index] : [];
  });
}

export function checkRoutes(steps: Step[], edges: ReturnType<typeof workflowEdges>) {
  const outgoing = new Map<string, string[]>();
  for (const { source, target } of edges) {
    const targets = outgoing.get(source);
    if (targets) targets.push(target);
    else outgoing.set(source, [target]);
  }

  const reachable = new Set<string>();
  const pending = steps.length ? [steps[0].id] : [];
  while (pending.length) {
    const id = pending.pop()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const target of outgoing.get(id) ?? []) pending.push(target);
  }

  const missingOutcomes: number[] = [];
  const unreachable: number[] = [];
  steps.forEach((step, index) => {
    if (step.type === "decision" && !outgoing.has(step.id)) missingOutcomes.push(index);
    if (!reachable.has(step.id)) unreachable.push(index);
  });
  return { missingOutcomes, unreachable };
}
