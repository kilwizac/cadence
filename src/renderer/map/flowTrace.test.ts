import { expect, test } from "bun:test";
import { traceFlows, type TraceDirection } from "./flowTrace";

const areas = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id }));
const edge = (from: string, to: string, id = from + to) => ({ id, from, to, label: id });
const flows = [edge("b", "d"), edge("c", "d"), edge("a", "b"), edge("a", "c"), edge("e", "a"), edge("f", "g")];
const run = (origin: string, direction: TraceDirection, edges = flows) => traceFlows(areas, edges, origin, direction);

test("downstream follows branches and includes both converging handoffs, but no feeders or disconnected flows", () => {
  const trace = run("a", "downstream");
  expect(trace.hops).toEqual([[flows[2], flows[3]], [flows[0], flows[1]]]);
  expect(trace.flowIds).toEqual(new Set(["ab", "ac", "bd", "cd"]));
  expect(trace.areaCount).toBe(3);
});

test("upstream reaches every supplier without reversing the actual handoffs", () => {
  const trace = run("d", "upstream");
  expect(trace.hops).toEqual([[flows[0], flows[1]], [flows[2], flows[3]], [flows[4]]]);
  expect(trace.areaCount).toBe(4);
});

test("cycles, self handoffs and parallel handoffs appear once each without revisiting an area", () => {
  const edges = [edge("a", "a"), edge("a", "b"), edge("a", "b", "second"), edge("b", "a")];
  expect(run("a", "downstream", edges).hops).toEqual([edges.slice(0, 3), [edges[3]]]);
  const upstream = run("a", "upstream", edges);
  expect(upstream.hops).toEqual([[edges[0], edges[3]], [edges[1], edges[2]]]);
  expect(upstream.areaCount).toBe(1);
});

test("orphan endpoints cannot bridge two areas; isolated areas and missing origins have no trace", () => {
  const edges = [edge("a", "missing"), edge("missing", "b")];
  for (const direction of ["upstream", "downstream"] as const) {
    for (const origin of ["a", "b", "c", "missing"]) {
      expect(run(origin, direction, edges)).toEqual({ direction, hops: [], flowIds: new Set(), areaCount: 0 });
    }
  }
});
