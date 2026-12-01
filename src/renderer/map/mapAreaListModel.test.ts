import { expect, test } from "bun:test";
import { FOOTPRINT, GRID_SIZE, newArea } from "../model";
import { firstFreeLot, lotAddress, lotDestination } from "./mapAreaListModel";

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

test("every legal lot address round-trips, including the last 2×2 origin", () => {
  for (let x = 0; x <= GRID_SIZE - FOOTPRINT; x++) {
    for (let y = 0; y <= GRID_SIZE - FOOTPRINT; y++) {
      expect(lotDestination(lotAddress({ x, y }), []).cell).toEqual({ x, y });
    }
  }
  expect(lotDestination(" b4 ", [])).toEqual({ cell: { x: 3, y: 1 }, message: "The 2×2 lot at B04 is open." });
});

test("blank and malformed inputs give guidance, not a default destination", () => {
  expect(lotDestination("  ", [])).toEqual({ cell: null, message: expect.stringContaining("top-left") });
  for (const value of ["A", "7", "04B", "C-1", "B1.5", "AB01", "A01 extra"]) {
    expect(lotDestination(value, [])).toEqual({ cell: null, message: expect.stringContaining("row letter") });
  }
});

test("a 2×2 footprint must fit inside both edges of the site", () => {
  for (const value of ["A00", "A18", "R01", "R18", "Z99"]) {
    expect(lotDestination(value, [])).toEqual({ cell: null, message: expect.stringContaining("Outside the site") });
  }
});

test("moving ignores only the selected footprint and rejects a no-op", () => {
  const moving = newArea("Cutting", 120, "production", 2, 2);
  const neighbor = newArea("Packing", 42, "shipping", 5, 4);
  const areas = [moving, neighbor];
  expect(lotDestination("C03", areas, moving)).toEqual({ cell: null, message: expect.stringContaining("already at C03") });
  expect(lotDestination("D04", areas)).toEqual({ cell: null, message: expect.stringContaining("overlaps Cutting") });
  expect(lotDestination("D04", areas, moving).cell).toEqual({ x: 3, y: 3 });
  expect(lotDestination("D05", areas, moving)).toEqual({ cell: null, message: expect.stringContaining("overlaps Packing") });
  expect(lotDestination("C06", areas, moving).cell).toEqual({ x: 5, y: 2 });
});
