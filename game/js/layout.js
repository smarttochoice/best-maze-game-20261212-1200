// Screen layout for PULSEPATH: board frame, side panel, mouse buttons.
export const VIEW = { width: 1280, height: 720 };
export const BOARD_FRAME = { x: 24, y: 72, w: 844, h: 588 };
export const PANEL = { x: 888, y: 16, w: 368, h: 688 };
export const HEADER = { x: 24, y: 14, w: 844, h: 48 };
export const MESSAGE_BAR = { x: 24, y: 668, w: 844, h: 36 };

/** Clickable panel buttons (also bound to keys). Rects are canvas pixels. */
export const BUTTONS = [
  { id: "hint", label: "HINT TRACE  +3s", key: "H", x: 908, y: 548, w: 156, h: 40 },
  { id: "pause", label: "PAUSE", key: "P", x: 1076, y: 548, w: 160, h: 40 },
  { id: "restart", label: "RESTART BOARD", key: "R", x: 908, y: 598, w: 156, h: 40 },
  { id: "sound", label: "SOUND ON", key: "M", x: 1076, y: 598, w: 160, h: 40 },
];

/** Cell size and origin so a cols x rows maze sits centred in the frame. */
export function boardGeometry(cols, rows) {
  const cell = Math.floor(Math.min(BOARD_FRAME.w / cols, BOARD_FRAME.h / rows));
  const w = cell * cols, h = cell * rows;
  return {
    cell,
    x: BOARD_FRAME.x + Math.floor((BOARD_FRAME.w - w) / 2),
    y: BOARD_FRAME.y + Math.floor((BOARD_FRAME.h - h) / 2),
    w, h,
  };
}

/** Canvas pixel centre of a maze cell. */
export function cellCenter(geo, cols, idx) {
  const cx = idx % cols, cy = Math.floor(idx / cols);
  return { x: geo.x + (cx + 0.5) * geo.cell, y: geo.y + (cy + 0.5) * geo.cell };
}

/** Maze cell under a canvas pixel, or -1 outside the board. */
export function cellAtPixel(geo, cols, rows, px, py) {
  const cx = Math.floor((px - geo.x) / geo.cell);
  const cy = Math.floor((py - geo.y) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
  return cy * cols + cx;
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
