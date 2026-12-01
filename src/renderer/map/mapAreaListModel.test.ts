import { expect, test } from "bun:test";
import { FOOTPRINT, GRID_SIZE, newArea } from "../model";
import { firstFreeLot, lotAddress } from "./mapAreaListModel";

test("the list starts at A01 and skips occupied or overlapping lots", () => {
  expect(firstFreeLot([])).toEqual({ x: 0, y: 0 });
  const existing = newArea("Existing", 120, "office", 1, 0);
  const lot = firstFreeLot([existing])!;
  expect(lot).toEqual({ x: 3, y: 0 });
  expect(lotAddress(lot)).toBe("A04");
});

test("the list finds the last edge lot, then reports a full site", () => {
  const areas = [];
  for (let y = 0; y < GRID_SIZE; y += FOOTPRINT) {
    for (let x = 0; x < GRID_SIZE; x += FOOTPRINT) {
      areas.push(newArea("Existing", 120, "office", x, y));
    }
  }
  const edge = areas.pop()!;
  expect(firstFreeLot(areas)).toEqual({ x: edge.x, y: edge.y });
  expect(firstFreeLot([...areas, edge])).toBeNull();
});
