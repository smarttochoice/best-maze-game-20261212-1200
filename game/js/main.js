// PULSEPATH entry point: game loop, movement, sentries, timers, actions.
import { createGame, startBoard, closedGateKeys, revealAround, exitUnlocked, saveBest } from "./state.js";
import { bfsPath, bfsDistances, directionBetween, DIR, cellXY, cellIndex } from "./maze.js";
import { boardGeometry, cellCenter } from "./layout.js";
import { render } from "./render.js";
import { attachInput } from "./input.js";
import { stageShot } from "./shots.js";
import { sfx, setSoundEnabled, soundEnabled } from "./audio.js";
import { LEVELS, HINT_PENALTY_SECONDS, STING_PENALTY_SECONDS } from "./levels.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seedBase = Number(params.get("seed") || 0) || 0;
const game = createGame(seedBase);
game.soundOn = true;
game.parTotal = 0;
const staged = stageShot(game, params.get("shot"));
if (staged) game.now = 12.5;

function say(msg, seconds = 4) {
  game.message = msg;
  game.messageUntil = game.now + seconds;
}
function floater(cell, str, color) {
  const geo = boardGeometry(game.level.cols, game.level.rows);
  const c = cellCenter(geo, game.level.cols, cell);
  game.floaters.push({ x: c.x, y: c.y - geo.cell * 0.6, str, color, life: 1.4 });
}
function burst(cell, color, n = 16) {
  const geo = boardGeometry(game.level.cols, game.level.rows);
  const c = cellCenter(geo, game.level.cols, cell);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + game.now;
    game.particles.push({
      x: c.x, y: c.y,
      vx: Math.cos(ang) * (40 + (i % 5) * 18),
      vy: Math.sin(ang) * (40 + (i % 5) * 18),
      r: 2.5 + (i % 3), color, life: 0.7, maxLife: 0.7,
    });
  }
}

function neighbourInDirection(cell, dirName) {
  const d = DIR[dirName];
  if (game.maze.walls[cell] & d.bit) return -1;
  const { x, y } = cellXY(game.level.cols, cell);
  const nx = x + d.dx, ny = y + d.dy;
  if (nx < 0 || ny < 0 || nx >= game.level.cols || ny >= game.level.rows) return -1;
  const n = cellIndex(game.level.cols, nx, ny);
  const closed = closedGateKeys(game);
  const key = cell < n ? cell + "-" + n : n + "-" + cell;
  return closed.has(key) ? -2 : n;
}

function beginStep(next) {
  const p = game.player;
  p.facing = directionBetween(game.level.cols, p.cell, next);
  p.from = p.cell;
  p.to = next;
  p.t = 0;
  game.started = true;
}

function enterCell(cell) {
  game.steps++;
  game.explored.add(cell);
  revealAround(game, cell);
  sfx.step();
  for (const core of game.cores) {
    if (!core.taken && core.cell === cell) {
      core.taken = true;
      game.coresTaken++;
      burst(cell, "#e879f9", 22);
      floater(cell, "CORE " + game.coresTaken + "/3", "#e879f9");
      if (exitUnlocked(game)) {
        sfx.unlock();
        say("All cores banked — EXIT PORT OPEN. Bring the signal home!", 6);
        floater(game.exit, "EXIT OPEN", "#4ade80");
      } else {
        sfx.core();
        say("Core " + game.coresTaken + "/3 banked — EXIT still locked.", 4);
      }
    }
  }
  for (const sw of game.switches) {
    if (sw.cell === cell && sw.lastFlipCell !== cell + ":" + game.steps) {
      sw.lastFlipCell = cell + ":" + game.steps;
      game.gateOpen[sw.group] = !game.gateOpen[sw.group];
      sfx.switchFlip();
      floater(cell, sw.group.toUpperCase() + " GATES " + (game.gateOpen[sw.group] ? "OPEN" : "SHUT"),
        sw.group === "cyan" ? "#22d3ee" : "#e879f9");
      say("Switch flipped: " + sw.group + " gates " + (game.gateOpen[sw.group] ? "open" : "shut") +
        " — the route just changed.", 4);
      // A gate may have closed on the queued route: re-route to the same
      // destination under the new gate state instead of stranding the player.
      const dest = game.player.queue[game.player.queue.length - 1];
      if (dest !== undefined) {
        const rerouted = bfsPath(game.maze, cell, dest, closedGateKeys(game));
        game.player.queue = rerouted ? rerouted.slice(1) : [];
      }
      game.hoverPath = null;
    }
  }
  if (cell === game.exit) {
    if (exitUnlocked(game)) clearBoard();
    else {
      sfx.bump();
      say("EXIT locked — collect all 3 cores first (" + game.coresTaken + "/3).", 4);
      floater(cell, "LOCKED", "#fb4d6d");
    }
  }
}

function clearBoard() {
  sfx.win();
  burst(game.exit, "#4ade80", 36);
  game.totalTime += game.boardTime;
  game.totalSteps += game.steps;
  game.parTotal += game.par;
  game.boardsCleared++;
  if (game.boardIndex >= LEVELS.length - 1) {
    game.mode = "run-clear";
    if (!game.bestTotal || game.totalTime < game.bestTotal) {
      game.bestTotal = game.totalTime;
      saveBest(game.totalTime);
    }
  } else {
    game.mode = "board-clear";
  }
  game.player.queue = [];
}

const actions = {
  queueDirection(dir) {
    if (game.mode !== "play") return;
    const p = game.player;
    p.facing = dir;
    if (p.t < 1) { p.queue = []; return; } // held key continues in the loop
    const next = neighbourInDirection(p.cell, dir);
    if (next >= 0) beginStep(next);
    else if (next === -2) { sfx.bump(); say("Gate shut — flip its switch to open this route.", 3); }
    else sfx.bump();
  },
  routeTo(cell) {
    if (game.mode !== "play") return;
    const p = game.player;
    const from = p.t < 1 ? p.to : p.cell;
    const path = bfsPath(game.maze, from, cell, closedGateKeys(game));
    if (!path || path.length < 2) return;
    p.queue = path.slice(1);
    game.started = true;
    sfx.click();
  },
  hover(cell) {
    game.hoverCell = cell;
    if (cell < 0 || game.mode !== "play") { game.hoverPath = null; return; }
    const p = game.player;
    const from = p.t < 1 ? p.to : p.cell;
    game.hoverPath = bfsPath(game.maze, from, cell, closedGateKeys(game));
  },
  button(id) {
    if (id === "sound") {
      game.soundOn = !soundEnabled();
      setSoundEnabled(game.soundOn);
      if (game.soundOn) sfx.click();
      return;
    }
    if (id === "pause") {
      if (game.mode === "play") game.mode = "paused";
      else if (game.mode === "paused") game.mode = "play";
      sfx.click();
      return;
    }
    if (id === "restart") {
      const total = game.totalTime, steps = game.totalSteps, par = game.parTotal, cleared = game.boardsCleared;
      startBoard(game, game.boardIndex);
      game.totalTime = total; game.totalSteps = steps; game.parTotal = par; game.boardsCleared = cleared;
      say("Board reset — fresh trace, timer zeroed.", 3);
      sfx.click();
      return;
    }
    if (id === "hint") {
      if (game.mode !== "play") return;
      const targets = game.cores.filter((c) => !c.taken).map((c) => c.cell);
      const goal = targets.length
        ? targets.sort((a, b) =>
            (bfsDistances(game.maze, game.player.cell, closedGateKeys(game)).get(a) ?? 999) -
            (bfsDistances(game.maze, game.player.cell, closedGateKeys(game)).get(b) ?? 999))[0]
        : game.exit;
      const path = bfsPath(game.maze, game.player.cell, goal, closedGateKeys(game));
      if (!path) { say("No open route — flip a switch to change the gates.", 4); return; }
      game.hintPath = path;
      game.hintUntil = game.now + 3.5;
      game.boardTime += HINT_PENALTY_SECONDS;
      game.started = true;
      floater(game.player.cell, "+" + HINT_PENALTY_SECONDS + "s HINT", "#facc15");
      say("Hint trace drawn to the " + (targets.length ? "nearest core" : "EXIT port") + " (+3s).", 4);
      sfx.hint();
    }
  },
  primary() {
    if (game.mode === "board-clear") {
      const total = game.totalTime, steps = game.totalSteps, par = game.parTotal, cleared = game.boardsCleared;
      startBoard(game, game.boardIndex + 1);
      game.totalTime = total; game.totalSteps = steps; game.parTotal = par; game.boardsCleared = cleared;
      sfx.click();
    } else if (game.mode === "run-clear") {
      const fresh = createGame(seedBase);
      Object.assign(game, fresh);
      game.soundOn = soundEnabled();
      sfx.click();
    } else if (game.mode === "paused") {
      game.mode = "play";
    }
  },
};

const held = attachInput(canvas, game, actions);

function updatePlayer(dt) {
  const p = game.player;
  const overclock = held.has("SHIFT") && game.dashMeter > 0.02;
  if (overclock && p.t < 1) game.dashMeter = Math.max(0, game.dashMeter - dt * 0.45);
  else game.dashMeter = Math.min(1, game.dashMeter + dt * 0.22);
  const speed = overclock ? 13 : 7.5; // cells per second
  if (p.t >= 1) {
    let next = -1;
    if (p.queue.length) next = p.queue.shift();
    else {
      for (const dir of ["N", "E", "S", "W"]) {
        if (held.has(dir)) { next = neighbourInDirection(p.cell, dir); if (next >= 0) break; }
      }
    }
    if (next >= 0) beginStep(next);
  }
  if (p.t < 1) {
    p.t = Math.min(1, p.t + dt * speed);
    if (p.t >= 1) {
      p.cell = p.to;
      enterCell(p.cell);
    }
  }
  const geo = boardGeometry(game.level.cols, game.level.rows);
  const a = cellCenter(geo, game.level.cols, p.from);
  const b = cellCenter(geo, game.level.cols, p.to);
  const ease = p.t * p.t * (3 - 2 * p.t);
  p.px = a.x + (b.x - a.x) * ease;
  p.py = a.y + (b.y - a.y) * ease;
  if (p.t < 1 && Math.random() < 0.5) {
    game.particles.push({
      x: p.px, y: p.py, vx: 0, vy: 0, r: 3, color: "#22d3ee", life: 0.35, maxLife: 0.35,
    });
  }
}

function updateSentries(dt) {
  const geo = boardGeometry(game.level.cols, game.level.rows);
  for (const s of game.sentries) {
    if (game.mode === "play" && s.route.length > 1) {
      s.t += dt * s.speed;
      while (s.t >= 1) {
        s.t -= 1;
        s.seg += s.dir;
        if (s.seg >= s.route.length - 1) { s.seg = s.route.length - 1; s.dir = -1; }
        if (s.seg <= 0) { s.seg = 0; s.dir = 1; }
      }
    }
    const i0 = s.route[Math.max(0, Math.min(s.route.length - 1, s.seg))];
    const i1 = s.route[Math.max(0, Math.min(s.route.length - 1, s.seg + s.dir))];
    const a = cellCenter(geo, game.level.cols, i0);
    const b = cellCenter(geo, game.level.cols, i1);
    s.px = a.x + (b.x - a.x) * s.t;
    s.py = a.y + (b.y - a.y) * s.t;
    s.cell = s.t < 0.5 ? i0 : i1;
    // Sting: same cell as the player, with a grace cooldown.
    if (game.mode === "play" && game.started && s.cell === game.player.cell &&
        game.now > game.player.stingCooldownUntil) {
      game.player.stingCooldownUntil = game.now + 2.5;
      game.boardTime += STING_PENALTY_SECONDS;
      floater(game.player.cell, "+" + STING_PENALTY_SECONDS + "s STING!", "#fb4d6d");
      burst(game.player.cell, "#fb4d6d", 18);
      say("Sentry sting! +" + STING_PENALTY_SECONDS + "s — wrong turns cost time.", 4);
      sfx.sting();
    }
  }
}

function updateFx(dt) {
  for (const f of game.floaters) { f.y -= dt * 34; f.life -= dt; }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  for (const pt of game.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 0.92; pt.vy *= 0.92;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  if (!staged) game.now += dt;
  if (!staged && game.mode === "play" && game.started) game.boardTime += dt;
  if (game.mode === "play") updatePlayer(dt);
  else {
    const geo = boardGeometry(game.level.cols, game.level.rows);
    const c = cellCenter(geo, game.level.cols, game.player.cell);
    game.player.px = c.x; game.player.py = c.y;
  }
  updateSentries(staged ? 0 : dt);
  if (!staged) updateFx(dt);
  render(ctx, game);
  if (staged) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Play-test / screenshot hooks: read-only state snapshot for tooling.
window.__pulse = {
  game,
  snapshot() {
    return {
      mode: game.mode,
      board: game.boardIndex,
      cell: game.player.cell,
      steps: game.steps,
      cores: game.coresTaken,
      explored: game.explored.size,
      boardTime: game.boardTime,
      exit: game.exit,
      coreCells: game.cores.map((c) => c.cell),
      gateOpen: { ...game.gateOpen },
      cols: game.level.cols,
      rows: game.level.rows,
    };
  },
};
