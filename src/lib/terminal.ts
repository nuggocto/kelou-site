// Turns a captured terminal screen into SVG shapes. Box-drawing and block
// characters become lines and rectangles, because browser fonts draw them
// with gaps and at the wrong width. Everything else stays text.

export type Cell = [ch: string, fg: string, bold: number, dim: number];

export interface Capture {
  cols: number;
  rows: number;
  cells: Cell[][];
  waybar: { text: string; tooltip: string; class: string[] };
}

export const CELL_W = 9; // JetBrains Mono advances 0.6em at the 15px body size
export const CELL_H = 20;

// The terminal uses the same palette as the marsh, on a dark background.
const COLOURS: Record<string, string> = {
  default: "#fcf7e9",
  black: "#b7d8dd",
  red: "#ff906b",
  green: "#acdeb3",
  brown: "#ffc166",
  yellow: "#ffc166",
  blue: "#99c9ef",
  magenta: "#efb0bf",
  cyan: "#8ad7dd",
  white: "#fcf7e9",
};

export function colour(fg: string): string {
  if (/^[0-9a-f]{6}$/i.test(fg)) return `#${fg}`;
  return COLOURS[fg] ?? COLOURS.default;
}

// Segment weights for each box-drawing character: up, right, down, left.
// 1 is a light line, 2 a heavy one.
const BOX: Record<string, [number, number, number, number]> = {
  "─": [0, 1, 0, 1], "│": [1, 0, 1, 0], "━": [0, 2, 0, 2], "┃": [2, 0, 2, 0],
  "┌": [0, 1, 1, 0], "┐": [0, 0, 1, 1], "└": [1, 1, 0, 0], "┘": [1, 0, 0, 1],
  "┏": [0, 2, 2, 0], "┓": [0, 0, 2, 2], "┗": [2, 2, 0, 0], "┛": [2, 0, 0, 2],
  "├": [1, 1, 1, 0], "┤": [1, 0, 1, 1], "┬": [0, 1, 1, 1], "┴": [1, 1, 0, 1], "┼": [1, 1, 1, 1],
  "┣": [2, 2, 2, 0], "┫": [2, 0, 2, 2], "┳": [0, 2, 2, 2], "┻": [2, 2, 0, 2], "╋": [2, 2, 2, 2],
  "╴": [0, 0, 0, 1], "╵": [1, 0, 0, 0], "╶": [0, 1, 0, 0], "╷": [0, 0, 1, 0],
  "╸": [0, 0, 0, 2], "╹": [2, 0, 0, 0], "╺": [0, 2, 0, 0], "╻": [0, 0, 2, 0],
};

const ARCS = new Set(["╭", "╮", "╯", "╰"]);

// Quadrant masks: top-left 1, top-right 2, bottom-left 4, bottom-right 8.
const BLOCKS: Record<string, number> = {
  "▘": 1, "▝": 2, "▀": 3, "▖": 4, "▌": 5, "▞": 6, "▛": 7,
  "▗": 8, "▚": 9, "▐": 10, "▜": 11, "▄": 12, "▙": 13, "▟": 14, "█": 15,
};

const LIGHT = 1.2;
const HEAVY = 2.6;

export interface Shape {
  d: string;
  fill?: string;
  stroke?: string;
  opacity: number;
}

export interface TextRun {
  x: string;
  y: number;
  text: string;
  fill: string;
  bold: boolean;
  opacity: number;
}

const r = (n: number) => Math.round(n * 100) / 100;

function rect(x: number, y: number, w: number, h: number): string {
  return `M${r(x)},${r(y)}h${r(w)}v${r(h)}h${r(-w)}z`;
}

function boxPath(weights: [number, number, number, number], x: number, y: number): string {
  const cx = x + CELL_W / 2;
  const cy = y + CELL_H / 2;
  const [up, right, down, left] = weights;
  const t = (w: number) => (w === 2 ? HEAVY : LIGHT);
  let d = "";
  // Each arm runs from the far edge to just past the centre, so arms of
  // different weights still meet without a notch.
  const reachV = Math.max(t(left || 1), t(right || 1)) / 2;
  const reachH = Math.max(t(up || 1), t(down || 1)) / 2;
  if (up) d += rect(cx - t(up) / 2, y, t(up), CELL_H / 2 + reachV);
  if (down) d += rect(cx - t(down) / 2, cy - reachV, t(down), CELL_H / 2 + reachV);
  if (left) d += rect(x, cy - t(left) / 2, CELL_W / 2 + reachH, t(left));
  if (right) d += rect(cx - reachH, cy - t(right) / 2, CELL_W / 2 + reachH, t(right));
  return d;
}

function arcPath(ch: string, x: number, y: number): string {
  const cx = x + CELL_W / 2;
  const cy = y + CELL_H / 2;
  const rad = CELL_W / 2;
  switch (ch) {
    case "╭":
      return `M${r(x + CELL_W)},${r(cy)}A${rad},${rad} 0 0 0 ${r(cx)},${r(cy + rad)}V${r(y + CELL_H)}`;
    case "╮":
      return `M${r(x)},${r(cy)}A${rad},${rad} 0 0 1 ${r(cx)},${r(cy + rad)}V${r(y + CELL_H)}`;
    case "╯":
      return `M${r(x)},${r(cy)}A${rad},${rad} 0 0 0 ${r(cx)},${r(cy - rad)}V${r(y)}`;
    default:
      return `M${r(x + CELL_W)},${r(cy)}A${rad},${rad} 0 0 1 ${r(cx)},${r(cy - rad)}V${r(y)}`;
  }
}

function blockPath(mask: number, x: number, y: number): string {
  // A hair of overlap so neighbouring blocks don't show seams when scaled.
  const e = 0.25;
  const hw = CELL_W / 2;
  const hh = CELL_H / 2;
  let d = "";
  if (mask & 1) d += rect(x, y, hw + e, hh + e);
  if (mask & 2) d += rect(x + hw, y, hw + e, hh + e);
  if (mask & 4) d += rect(x, y + hh, hw + e, hh + e);
  if (mask & 8) d += rect(x + hw, y + hh, hw + e, hh + e);
  return d;
}

export function layout(capture: Capture): { shapes: Shape[]; runs: TextRun[] } {
  const shapes: Shape[] = [];
  const runs: TextRun[] = [];
  capture.cells.forEach((row, rowIndex) => {
    const y = rowIndex * CELL_H;
    let run: (TextRun & { xs: number[] }) | null = null;
    const flush = () => {
      if (run && run.text.trim()) runs.push({ ...run, x: run.xs.map(r).join(" ") });
      run = null;
    };
    row.forEach(([ch, fg, bold, dim], col) => {
      const x = col * CELL_W;
      const fill = colour(fg);
      const opacity = dim ? 0.65 : 1;
      const box = BOX[ch];
      const block = BLOCKS[ch];
      if (box || block || ARCS.has(ch)) {
        flush();
        if (box) shapes.push({ d: boxPath(box, x, y), fill, opacity });
        else if (block) shapes.push({ d: blockPath(block, x, y), fill, opacity });
        else shapes.push({ d: arcPath(ch, x, y), stroke: fill, opacity });
        return;
      }
      if (ch === " ") {
        flush();
        return;
      }
      if (run && (run.fill !== fill || run.bold !== !!bold || run.opacity !== opacity)) flush();
      if (!run) run = { x: "", xs: [], y: y + 15, text: "", fill, bold: !!bold, opacity };
      run.xs.push(x);
      run.text += ch;
    });
    flush();
  });
  return { shapes, runs };
}
