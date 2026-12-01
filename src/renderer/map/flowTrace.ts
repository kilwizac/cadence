import type { Area, Flow } from "../../shared/types";

export type TraceDirection = "upstream" | "downstream";
export type TraceMode = "adjacent" | TraceDirection;
export interface FlowTrace {
  direction: TraceDirection;
  hops: Flow[][];
  flowIds: Set<string>;
  areaCount: number;
}

export function traceFlows(areas: Pick<Area, "id">[], flows: Flow[], origin: string, direction: TraceDirection): FlowTrace {
  const result: FlowTrace = { direction, hops: [], flowIds: new Set(), areaCount: 0 };
  const byArea = new Map(areas.map(({ id }) => [id, [] as Flow[]]));
  if (!byArea.has(origin)) return result;
  const [near, far] = direction === "upstream" ? ["to", "from"] as const : ["from", "to"] as const;
  for (const flow of flows) {
    if (byArea.has(flow[far])) byArea.get(flow[near])?.push(flow);
  }

  const visited = new Set([origin]);
  let frontier = [origin];
  while (frontier.length) {
    const hop: Flow[] = [], next: string[] = [];
    for (const id of frontier) {
      for (const flow of byArea.get(id)!) {
        hop.push(flow);
        result.flowIds.add(flow.id);
        if (!visited.has(flow[far])) {
          visited.add(flow[far]);
          next.push(flow[far]);
        }
      }
    }
    if (hop.length) result.hops.push(hop);
    frontier = next;
  }
  result.areaCount = visited.size - 1;
  return result;
}
