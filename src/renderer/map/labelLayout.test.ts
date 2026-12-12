import { expect, test } from "bun:test";
import { layoutLabels, type LabelBox } from "./labelLayout";

const viewport = { width: 540, height: 588 };
const area = (x: number, y: number): LabelBox => ({ kind: "area", x, y, width: 120, height: 46 });

test("nearby coverage labels slide apart without detaching from their lots", () => {
  const [first, second] = layoutLabels([area(150, 150), area(250, 150)], viewport);
  expect(first.hidden || second.hidden).toBe(false);
  expect(second.top).toBe(first.top);
  expect(second.left).toBeGreaterThan(first.left + first.box.width);
  expect(second.left).toBeLessThan(second.box.x);
  expect(second.left + second.box.width).toBeGreaterThan(second.box.x);
});

test("stacked lots keep the selection nearest the building and yield to the drop preview", () => {
  const selected = { ...area(150, 300), selected: true };
  const preview = { ...area(150, 300), kind: "preview" as const };
  const boxes = [area(150, 297), selected, preview];
  const [drop, active, neighbor] = layoutLabels(boxes, viewport);
  expect(drop.box).toBe(preview);
  expect(active.box).toBe(selected);
  expect(active.top + active.box.height).toBeLessThan(drop.top);
  expect(neighbor.top + neighbor.box.height).toBeLessThan(active.top);
  expect([drop, active, neighbor].every((item) => !item.hidden)).toBe(true);
});

test("handoffs yield to area labels, then return when there is space", () => {
  const flow = { ...area(155, 120), kind: "flow" as const, selected: true };
  const lot = area(150, 150);
  expect(layoutLabels([flow, lot], viewport).map((item) => item.hidden)).toEqual([false, true]);
  expect(layoutLabels([flow, area(350, 150)], viewport).every((item) => !item.hidden)).toBe(true);
});

test("offscreen lots do not displace visible labels and the preview stays inside the canvas", () => {
  const labels = layoutLabels([area(-1, 60), area(1, 58), { ...area(538, -6), kind: "preview" }], viewport);
  const visible = labels.filter((item) => !item.hidden);
  expect(visible).toHaveLength(2);
  for (const { left, top, box } of visible) {
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(left + box.width).toBeLessThanOrEqual(viewport.width);
    expect(top + box.height).toBeLessThanOrEqual(viewport.height);
  }
});

test("crowded map labels never overlap or stack more than two rows above an anchor", () => {
  const lots = Array.from({ length: 81 }, (_, i) => area(40 + (i % 9) * 50, 80 + Math.floor(i / 9) * 35));
  const visible = layoutLabels(lots, viewport).filter((item) => !item.hidden);
  expect(visible.length).toBeGreaterThan(0);
  expect(visible.length).toBeLessThan(lots.length);
  for (const [i, a] of visible.entries()) {
    expect(a.box.y - a.top).toBeLessThanOrEqual(3 * a.box.height + 15);
    for (const b of visible.slice(i + 1)) {
      expect(a.left + a.box.width < b.left || b.left + b.box.width < a.left ||
        a.top + a.box.height < b.top || b.top + b.box.height < a.top).toBe(true);
    }
  }
});
