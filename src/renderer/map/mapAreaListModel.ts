import type { Area } from "../../shared/types";
import { canPlace, FOOTPRINT, GRID_SIZE, placementBlock } from "../model";
import type { Cell } from "./mapView";

export function firstFreeLot(areas: Area[]): Cell | null {
  const last = GRID_SIZE - FOOTPRINT;
  for (let y = 0; y <= last; y++) {
    for (let x = 0; x <= last; x++) {
      if (canPlace(areas, x, y)) return { x, y };
    }
  }
  return null;
}

export function lotAddress({ x, y }: Cell) {
  return String.fromCharCode(65 + y) + String(x + 1).padStart(2, "0");
}

const last = GRID_SIZE - FOOTPRINT;
const range = `A01–${lotAddress({ x: last, y: last })}`;

export function lotDestination(address: string, areas: Area[], moving?: Area): { cell: Cell | null; message: string } {
  const value = address.trim();
  if (!value) return { cell: null, message: `Use the top-left cell of the lot (${range}).` };
  const match = /^([a-z])(\d{1,2})$/i.exec(value);
  if (!match) return { cell: null, message: "Enter a row letter and column number, like B04." };
  const cell = { x: Number(match[2]) - 1, y: match[1].toUpperCase().charCodeAt(0) - 65 };
  if (moving?.x === cell.x && moving.y === cell.y) {
    return { cell: null, message: `This lot is already at ${lotAddress(cell)}.` };
  }
  const block = placementBlock(areas, cell.x, cell.y, moving?.id);
  if (block?.reason === "boundary") return { cell: null, message: `Outside the site. A 2×2 lot must start within ${range}.` };
  if (block?.reason === "overlap") return { cell: null, message: `The lot at ${lotAddress(cell)} overlaps ${block.area.name.trim() || "Untitled area"}.` };
  return { cell, message: `The 2×2 lot at ${lotAddress(cell)} is open.` };
}
