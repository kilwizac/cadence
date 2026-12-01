import type { Process, Step } from "./types";

type StepRoute =
  | { kind: "decision"; outcomes: { label: string; target: string | undefined }[] }
  | { kind: "list" | "jump"; target: string | undefined }
  | { kind: "end" };

export function workflowRoutes(steps: readonly Step[]): StepRoute[] {
  const ids = new Set(steps.map((step) => step.id));
  return steps.map((step, index) => {
    const resolveTarget = (id?: string) => id && id !== step.id && ids.has(id) ? id : undefined;
    if (step.type === "decision") {
      return {
        kind: "decision",
        outcomes: (step.branches ?? []).map((branch) => ({
          label: branch.label.trim(),
          target: resolveTarget(branch.targetStepId),
        })),
      };
    }
    const sequence = step.sequence ?? "list";
    if (sequence === "end") return { kind: "end" };
    if (sequence === "list") return { kind: "list", target: resolveTarget(steps[index + 1]?.id) };
    return { kind: "jump", target: resolveTarget(sequence.targetStepId) };
  });
}

export function workflowEdges(steps: readonly Step[]): { source: string; target: string; label?: string }[] {
  return workflowRoutes(steps).flatMap<{ source: string; target: string; label?: string }>((route, index) => {
    const source = steps[index].id;
    if (route.kind === "decision") {
      const labelsByTarget = new Map<string, string[]>();
      for (const { label, target } of route.outcomes) {
        if (!target) continue;
        const labels = labelsByTarget.get(target) ?? [];
        labels.push(label || "Unlabeled");
        labelsByTarget.set(target, labels);
      }
      return [...labelsByTarget].map(([target, labels]) => ({ source, target, label: labels.join(" / ") }));
    }
    return route.kind !== "end" && route.target ? [{ source, target: route.target }] : [];
  });
}

export function removeProcessStep(process: Process, id: string) {
  process.steps = process.steps.filter((step) => step.id !== id);
  for (const step of process.steps) {
    if (typeof step.sequence === "object" && step.sequence.targetStepId === id) step.sequence = "end";
    if (step.branches?.some((branch) => branch.targetStepId === id)) {
      step.branches = step.branches.filter((branch) => branch.targetStepId !== id);
    }
  }
}
