export interface LabelBox {
  kind: "area" | "flow" | "preview";
  selected?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

const gap = 4;
const order = { preview: 4, area: 2, flow: 0 };
const priority = (box: LabelBox) => order[box.kind] + Number(!!box.selected);
const within = (position: number, length: number, available: number) =>
  Math.max(gap, Math.min(position, available - length - gap));

export function layoutLabels<T extends LabelBox>(boxes: T[], viewport: { width: number; height: number }) {
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  return [...boxes].sort((a, b) => priority(b) - priority(a) || b.y - a.y).map((box) => {
    const { kind, x, y, width, height } = box;
    const center = Math.round(x - width / 2);
    const left = within(center, width, viewport.width);
    const above = y - height - (kind === "preview" ? 9 : 7);
    const top = within(kind === "flow" ? Math.round(y - height / 2) : above, height, viewport.height);
    const hidden = { box, left, top, hidden: true };
    if (kind !== "preview" && (x < 0 || x > viewport.width || y < 0 || y > viewport.height)) return hidden;
    let row = top;
    while (row >= gap && row >= top - 2 * (height + gap)) {
      const nearby = placed.filter((other) => other.top < row + height + gap && other.bottom + gap > row);
      const starts = [left];
      if (kind === "area") {
        const min = Math.max(gap, x - width + 8);
        const max = Math.min(viewport.width - width - gap, x - 8);
        for (const other of nearby) {
          for (const start of [other.left - width - gap, other.right + gap]) {
            if (start >= min && start <= max) starts.push(start);
          }
        }
        starts.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
      }
      const start = starts.find((s) => nearby.every((other) => s >= other.right + gap || s + width + gap <= other.left));
      if (start !== undefined) {
        placed.push({ left: start, right: start + width, top: row, bottom: row + height });
        return { box, left: start, top: row, hidden: false };
      }
      if (kind !== "area") break;
      row = Math.floor(Math.max(...nearby.map((other) => other.top)) - height - gap);
    }
    return hidden;
  });
}
