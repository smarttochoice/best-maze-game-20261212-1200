// Maze generation and pathfinding for PULSEPATH boards.
// Walls are a bitmask per cell: N=1, E=2, S=4, W=8. A set bit is a wall.

export const DIR = {
  N: { dx: 0, dy: -1, bit: 1, opp: 4, name: "N" },
  E: { dx: 1, dy: 0, bit: 2, opp: 8, name: "E" },
  S: { dx: 0, dy: 1, bit: 4, opp: 1, name: "S" },
  W: { dx: -1, dy: 0, bit: 8, opp: 2, name: "W" },
};
export const DIRS = [DIR.N, DIR.E, DIR.S, DIR.W];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}
export function cellXY(cols, idx) {
  return { x: idx % cols, y: Math.floor(idx / cols) };
}

/**
 * Recursive-backtracker maze, then braided: `braid` extra walls are knocked
 * down to make loops. Those loop edges are returned as gate candidates —
 * closing a gate there can never seal the board, it only removes a shortcut.
 */
export function generateMaze(cols, rows, rng, braid) {
  const walls = new Array(cols * rows).fill(15);
  const seen = new Array(cols * rows).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const { x, y } = cellXY(cols, cur);
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[cellIndex(cols, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nxt = cellIndex(cols, x + d.dx, y + d.dy);
    walls[cur] &= ~d.bit;
    walls[nxt] &= ~d.opp;
    seen[nxt] = true;
    stack.push(nxt);
  }
  const loopEdges = [];
  let tries = 0;
  while (loopEdges.length < braid && tries < braid * 40) {
    tries++;
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    const a = cellIndex(cols, x, y), b = cellIndex(cols, nx, ny);
    if (!(walls[a] & d.bit)) continue;
    walls[a] &= ~d.bit;
    walls[b] &= ~d.opp;
    loopEdges.push({ a, b });
  }
  return { cols, rows, walls, loopEdges };
}

/** Canonical key for the edge between two adjacent cells. */
export function edgeKey(a, b) {
  return a < b ? a + "-" + b : b + "-" + a;
}

/** Open neighbours of a cell, honouring closed gates (a Set of edge keys). */
export function openNeighbours(maze, idx, closedGates) {
  const { cols, rows, walls } = maze;
  const { x, y } = cellXY(cols, idx);
  const out = [];
  for (const d of DIRS) {
    if (walls[idx] & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    const n = cellIndex(cols, nx, ny);
    if (closedGates && closedGates.has(edgeKey(idx, n))) continue;
    out.push(n);
  }
  return out;
}

/** BFS shortest path (array of cell indices, start..goal) or null. */
export function bfsPath(maze, start, goal, closedGates) {
  if (start === goal) return [start];
  const prev = new Map([[start, -1]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur, closedGates)) {
      if (prev.has(n)) continue;
      prev.set(n, cur);
      if (n === goal) {
        const path = [goal];
        let p = cur;
        while (p !== -1) { path.push(p); p = prev.get(p); }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

/** BFS distance map from a cell (Map idx -> steps). */
export function bfsDistances(maze, start, closedGates) {
  const dist = new Map([[start, 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur, closedGates)) {
      if (dist.has(n)) continue;
      dist.set(n, dist.get(cur) + 1);
      queue.push(n);
    }
  }
  return dist;
}

/** Direction name from one cell to an adjacent cell. */
export function directionBetween(cols, a, b) {
  const pa = cellXY(cols, a), pb = cellXY(cols, b);
  if (pb.x > pa.x) return "E";
  if (pb.x < pa.x) return "W";
  if (pb.y > pa.y) return "S";
  return "N";
}
