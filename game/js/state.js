// Game state for PULSEPATH: boards, cores, gates, switches, sentries, run totals.
import { mulberry32, shuffle } from "./random.js";
import { generateMaze, bfsDistances, bfsPath, cellIndex, cellXY, edgeKey } from "./maze.js";
import { LEVELS, CORES_PER_BOARD } from "./levels.js";

/** Fresh run: board 1 loaded, totals zeroed, best time read from local storage. */
export function createGame(seedBase = 0) {
  const game = {
    seedBase,
    boardIndex: 0,
    mode: "play", // play | paused | board-clear | run-clear
    totalTime: 0,
    totalSteps: 0,
    boardsCleared: 0,
    bestTotal: readBest(),
    message: "",
    messageUntil: 0,
    floaters: [],
    particles: [],
    now: 0,
  };
  startBoard(game, 0);
  return game;
}

function readBest() {
  try {
    const v = Number(localStorage.getItem("pulsepath-best-total"));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
export function saveBest(total) {
  try { localStorage.setItem("pulsepath-best-total", String(total)); } catch { /* private mode */ }
}

/**
 * Build one board: seeded maze, EXIT at the farthest cell from the start,
 * cores spread into far corners, two switches, gates on loop edges only
 * (closing one removes a shortcut, never seals the board), sentry patrols.
 */
export function startBoard(game, boardIndex) {
  const level = LEVELS[boardIndex];
  const rng = mulberry32(level.seed + game.seedBase * 7919);
  const maze = generateMaze(level.cols, level.rows, rng, level.braid);
  const start = cellIndex(level.cols, 0, level.rows - 1);
  const dist = bfsDistances(maze, start, null);
  let exit = start, far = -1;
  for (const [idx, d] of dist) if (d > far) { far = d; exit = idx; }

  const farCells = [...dist.entries()]
    .filter(([idx, d]) => idx !== start && idx !== exit && d > far * 0.35)
    .sort((a, b) => b[1] - a[1])
    .map(([idx]) => idx);
  // Maximin spread: each next core maximises its distance to the cores
  // already placed and to the EXIT, so the three cores pull the run apart.
  const cores = [];
  const exitXY = cellXY(level.cols, exit);
  while (cores.length < CORES_PER_BOARD && farCells.length) {
    let bestIdx = -1, bestScore = -1;
    for (const idx of farCells) {
      if (cores.includes(idx)) continue;
      const p = cellXY(level.cols, idx);
      const toExit = Math.abs(p.x - exitXY.x) + Math.abs(p.y - exitXY.y);
      const toCores = cores.length
        ? Math.min(...cores.map((c) => {
            const q = cellXY(level.cols, c);
            return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
          }))
        : level.cols;
      const score = Math.min(toCores, toExit + 4) * 10 + (dist.get(idx) ?? 0);
      if (score > bestScore) { bestScore = score; bestIdx = idx; }
    }
    if (bestIdx < 0) break;
    cores.push(bestIdx);
  }

  const shuffledLoops = shuffle(rng, [...maze.loopEdges]);
  const gates = shuffledLoops.slice(0, 6).map((e, i) => ({
    a: e.a, b: e.b, group: i % 2 === 0 ? "cyan" : "magenta",
  }));
  const gateCells = new Set(gates.flatMap((g) => [g.a, g.b]));
  const switchPool = [...dist.entries()]
    .filter(([idx, d]) => d > 6 && idx !== exit && !cores.includes(idx) && !gateCells.has(idx))
    .map(([idx]) => idx);
  shuffle(rng, switchPool);
  const switches = [
    { cell: switchPool[0], group: "cyan" },
    { cell: switchPool[Math.floor(switchPool.length / 2)], group: "magenta" },
  ].filter((s) => s.cell !== undefined);

  const sentries = [];
  const sentryPool = shuffle(rng, [...dist.entries()]
    .filter(([idx, d]) => d > far * 0.3 && idx !== exit && !cores.includes(idx))
    .map(([idx]) => idx));
  for (let i = 0; i < level.sentries && sentryPool.length > 4; i++) {
    const home = sentryPool.pop();
    const dHome = bfsDistances(maze, home, null);
    let target = home, best = -1;
    for (const [idx, d] of dHome) {
      if (d >= 7 && d <= 13 && d > best) { best = d; target = idx; }
    }
    const route = bfsPath(maze, home, target, null) || [home];
    sentries.push({
      route, seg: 0, t: rng(), dir: 1,
      speed: level.sentrySpeed * (0.9 + rng() * 0.25),
      cell: home, px: 0, py: 0,
    });
  }

  game.boardIndex = boardIndex;
  game.level = level;
  game.maze = maze;
  game.start = start;
  game.exit = exit;
  game.cores = cores.map((cell) => ({ cell, taken: false }));
  game.gates = gates;
  game.switches = switches;
  game.gateOpen = { cyan: true, magenta: false };
  game.sentries = sentries;
  game.player = {
    cell: start, from: start, to: start, t: 1, facing: "E",
    queue: [], px: 0, py: 0, stingCooldownUntil: 0,
  };
  game.explored = new Set([start]);
  game.seen = new Set([start]);
  revealAround(game, start);
  game.steps = 0;
  game.boardTime = 0;
  game.started = false;
  game.coresTaken = 0;
  game.hintPath = null;
  game.hintUntil = 0;
  game.hoverCell = -1;
  game.hoverPath = null;
  game.dashMeter = 1;
  game.par = computePar(game);
  game.mode = "play";
  game.message = level.blurb;
  game.messageUntil = game.now + 6;
  return game;
}

/** Closed-gate edge keys for pathfinding, from the two switch groups. */
export function closedGateKeys(game) {
  const closed = new Set();
  for (const g of game.gates) {
    if (!game.gateOpen[g.group]) closed.add(edgeKey(g.a, g.b));
  }
  return closed;
}

/** Mark a cell and its open neighbours as seen on the schematic map. */
export function revealAround(game, cell) {
  game.seen.add(cell);
  const { x, y } = cellXY(game.level.cols, cell);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < game.level.cols && ny < game.level.rows) {
      game.seen.add(cellIndex(game.level.cols, nx, ny));
    }
  }
}

/** Par time: greedy core route at a brisk pace plus exploration slack. */
function computePar(game) {
  let at = game.start, total = 0;
  const remaining = game.cores.map((c) => c.cell);
  while (remaining.length) {
    const dist = bfsDistances(game.maze, at, null);
    remaining.sort((a, b) => (dist.get(a) ?? 999) - (dist.get(b) ?? 999));
    const next = remaining.shift();
    total += dist.get(next) ?? 0;
    at = next;
  }
  total += bfsDistances(game.maze, at, null).get(game.exit) ?? 0;
  return Math.round(total * 0.34 + 18);
}

export function exploredPercent(game) {
  return Math.round((game.explored.size / (game.level.cols * game.level.rows)) * 100);
}
export function exitUnlocked(game) {
  return game.coresTaken >= CORES_PER_BOARD;
}
