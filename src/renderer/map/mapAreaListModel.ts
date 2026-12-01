import type { Area } from "../../shared/types";
import { canPlace, FOOTPRINT, GRID_SIZE } from "../model";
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
