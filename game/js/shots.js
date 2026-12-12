// Staged screenshot scenes for PULSEPATH (?shot=cover|board1|board3|win).
// Each scene plays the real game forward along real BFS routes, then freezes
// a legible mid-run frame: maze, EXIT, filled map, timer and counters.
import { bfsPath } from "./maze.js";
import { startBoard, revealAround, closedGateKeys } from "./state.js";
import { LEVELS } from "./levels.js";

function walkRoute(game, goal) {
  const path = bfsPath(game.maze, game.player.cell, goal, closedGateKeys(game));
  if (!path) return 0;
  for (const cell of path) {
    game.player.cell = cell;
    game.explored.add(cell);
    revealAround(game, cell);
    game.steps++;
  }
  return path.length;
}
function takeCore(game, i) {
  walkRoute(game, game.cores[i].cell);
  game.cores[i].taken = true;
  game.coresTaken++;
}
function settlePlayer(game) {
  game.player.from = game.player.cell;
  game.player.to = game.player.cell;
  game.player.t = 1;
  game.player.queue = [];
}

/** Apply a staged scene; returns true when a shot scene was staged. */
export function stageShot(game, name) {
  if (!name) return false;
  game.parTotal = 0;
  if (name === "board1") {
    startBoard(game, 0);
    takeCore(game, 0);
    const toCore = bfsPath(game.maze, game.player.cell, game.cores[1].cell, closedGateKeys(game));
    if (toCore) {
      for (const cell of toCore.slice(0, Math.max(1, Math.floor(toCore.length * 0.55)))) {
        game.player.cell = cell;
        game.explored.add(cell);
        revealAround(game, cell);
        game.steps++;
      }
    }
    game.boardTime = 38.6; game.totalTime = 0; game.started = true;
    game.message = "Core 1/3 banked — the EXIT port is still locked.";
    game.messageUntil = 1e9;
  } else if (name === "cover") {
    startBoard(game, 1);
    game.totalTime = 58.2;
    walkRoute(game, game.exit); // tried the locked EXIT first: fills the map
    takeCore(game, 0);
    takeCore(game, 1);
    // Head toward the last core, stop partway so the hint trace reads.
    const path = bfsPath(game.maze, game.player.cell, game.cores[2].cell, closedGateKeys(game));
    if (path) {
      const stop = Math.max(1, Math.floor(path.length * 0.45));
      for (const cell of path.slice(0, stop)) {
        game.player.cell = cell;
        game.explored.add(cell);
        revealAround(game, cell);
        game.steps++;
      }
      game.hintPath = bfsPath(game.maze, game.player.cell, game.cores[2].cell, closedGateKeys(game));
      game.hintUntil = 1e9;
    }
    game.boardTime = 63.7; game.started = true;
    game.message = "Hint trace live (+3s) — last core ahead, sentries on the shortcut.";
    game.messageUntil = 1e9;
  } else if (name === "board3") {
    startBoard(game, 2);
    game.totalTime = 121.6;
    takeCore(game, 0);
    takeCore(game, 1);
    takeCore(game, 2);
    // Walk toward the EXIT but stop a few cells short so it stays visible.
    const toExit = bfsPath(game.maze, game.player.cell, game.exit, closedGateKeys(game));
    if (toExit) {
      for (const cell of toExit.slice(0, Math.max(1, toExit.length - 6))) {
        game.player.cell = cell;
        game.explored.add(cell);
        revealAround(game, cell);
        game.steps++;
      }
    }
    game.boardTime = 74.8; game.started = true;
    game.message = "All cores banked — EXIT PORT OPEN. Bring the signal home!";
    game.messageUntil = 1e9;
  } else if (name === "win") {
    startBoard(game, 2);
    takeCore(game, 0);
    takeCore(game, 1);
    takeCore(game, 2);
    walkRoute(game, game.exit);
    game.boardTime = 82.5;
    game.totalTime = 58.2 + 63.4 + 82.5;
    game.totalSteps = game.steps + 212;
    game.parTotal = LEVELS.reduce((sum, _l, i) => sum + [70, 86, 108][i], 0);
    game.boardsCleared = 3;
    game.mode = "run-clear";
    game.started = true;
  } else {
    return false;
  }
  settlePlayer(game);
  return true;
}
