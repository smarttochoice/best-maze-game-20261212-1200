// All drawing for PULSEPATH: circuit board, neon walls, schematic map, panel.
import { BOARD_FRAME, PANEL, HEADER, MESSAGE_BAR, BUTTONS, boardGeometry, cellCenter } from "./layout.js";
import { cellXY, DIR } from "./maze.js";
import { formatTime, CORES_PER_BOARD } from "./levels.js";
import { exploredPercent, exitUnlocked } from "./state.js";

const INK = "#e8f6ff";
const DIM = "#7fa6c9";
const CYAN = "#22d3ee";
const MAGENTA = "#e879f9";
const GREEN = "#4ade80";
const RED = "#fb4d6d";
const GOLD = "#facc15";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panelBox(ctx, x, y, w, h, fill = "rgba(10,26,48,0.92)", stroke = "#1d3a5f") {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, weight = 700, align = "left", font = "system-ui") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

/** Deterministic decorative circuit traces behind the board. */
function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 1280, 720);
  grad.addColorStop(0, "#071224");
  grad.addColorStop(0.55, "#0a1a33");
  grad.addColorStop(1, "#120a2e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = "rgba(34,211,238,0.07)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = 24 + i * 28;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(180 + ((i * 137) % 700), y);
    ctx.lineTo(240 + ((i * 137) % 700), y + 18);
    ctx.lineTo(1280, y + 18);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(232,121,249,0.16)";
  for (let i = 0; i < 40; i++) {
    const x = (i * 331) % 1280, y = (i * 197) % 720;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  void now;
}

function drawHeader(ctx, game) {
  text(ctx, "PULSEPATH", HEADER.x + 2, HEADER.y + 20, 34, INK, 900);
  text(ctx, "ROUTE THE SIGNAL HOME", HEADER.x + 238, HEADER.y + 21, 15, CYAN, 800);
  const label = game.level.name;
  ctx.font = "800 16px system-ui, sans-serif";
  const w = ctx.measureText(label).width + 30;
  panelBox(ctx, HEADER.x + HEADER.w - w, HEADER.y + 4, w, 36, "rgba(10,26,48,0.9)", game.level.accent);
  text(ctx, label, HEADER.x + HEADER.w - w / 2, HEADER.y + 23, 16, game.level.accent, 800, "center");
}

function drawBoard(ctx, game) {
  const { cols, rows } = game.level;
  const geo = boardGeometry(cols, rows);
  game.geo = geo;
  panelBox(ctx, BOARD_FRAME.x - 6, BOARD_FRAME.y - 6, BOARD_FRAME.w + 12, BOARD_FRAME.h + 12,
    "rgba(6,17,34,0.96)", "#24507e");

  // Floor tiles: explored trace glows, unseen floor stays dim.
  for (let idx = 0; idx < cols * rows; idx++) {
    const { x, y } = cellXY(cols, idx);
    const px = geo.x + x * geo.cell, py = geo.y + y * geo.cell;
    const explored = game.explored.has(idx);
    const seen = game.seen.has(idx);
    ctx.fillStyle = explored ? "#134e6e" : seen ? "#0e2748" : "#0a1a33";
    ctx.fillRect(px, py, geo.cell, geo.cell);
    if (explored) {
      ctx.fillStyle = "rgba(34,211,238,0.20)";
      ctx.fillRect(px + 2, py + 2, geo.cell - 4, geo.cell - 4);
    }
  }
  // Hover route preview (mouse).
  if (game.hoverPath && game.hoverPath.length > 1 && game.mode === "play") {
    ctx.strokeStyle = "rgba(250,204,21,0.55)";
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    game.hoverPath.forEach((idx, i) => {
      const c = cellCenter(geo, cols, idx);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Hint trace.
  if (game.hintPath && game.now < game.hintUntil) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    game.hintPath.forEach((idx, i) => {
      const c = cellCenter(geo, cols, idx);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawWalls(ctx, game, geo);
  drawGates(ctx, game, geo);
  drawFeatures(ctx, game, geo);
  drawSentries(ctx, game, geo);
  drawPlayer(ctx, game, geo);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
}

function drawWalls(ctx, game, geo) {
  const { cols, rows } = game.level;
  ctx.strokeStyle = "#3ee6ff";
  ctx.lineWidth = Math.max(3, geo.cell * 0.14);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(34,211,238,0.8)";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let idx = 0; idx < cols * rows; idx++) {
    const { x, y } = cellXY(cols, idx);
    const px = geo.x + x * geo.cell, py = geo.y + y * geo.cell;
    const w = game.maze.walls[idx];
    if (w & DIR.N.bit) { ctx.moveTo(px, py); ctx.lineTo(px + geo.cell, py); }
    if (w & DIR.W.bit) { ctx.moveTo(px, py); ctx.lineTo(px, py + geo.cell); }
    if (y === rows - 1 && (w & DIR.S.bit)) { ctx.moveTo(px, py + geo.cell); ctx.lineTo(px + geo.cell, py + geo.cell); }
    if (x === cols - 1 && (w & DIR.E.bit)) { ctx.moveTo(px + geo.cell, py); ctx.lineTo(px + geo.cell, py + geo.cell); }
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawGates(ctx, game, geo) {
  const { cols } = game.level;
  for (const gate of game.gates) {
    const a = cellCenter(geo, cols, gate.a), b = cellCenter(geo, cols, gate.b);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const open = game.gateOpen[gate.group];
    const color = gate.group === "cyan" ? CYAN : MAGENTA;
    const vertical = a.y === b.y;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    if (open) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, s * geo.cell * 0.5);
        ctx.lineTo(0, s * geo.cell * 0.30);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, s * geo.cell * 0.30, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      roundRect(ctx, -4, -geo.cell * 0.5, 8, geo.cell, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#071224";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-4, -geo.cell * 0.28); ctx.lineTo(4, geo.cell * 0.28);
      ctx.moveTo(4, -geo.cell * 0.28); ctx.lineTo(-4, geo.cell * 0.28);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFeatures(ctx, game, geo) {
  const { cols } = game.level;
  const pulse = 1 + Math.sin(game.now * 4) * 0.12;
  // Start pad.
  const s = cellCenter(geo, cols, game.start);
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(s.x, s.y, geo.cell * 0.34, 0, Math.PI * 2); ctx.stroke();
  text(ctx, "IN", s.x, s.y, Math.max(9, geo.cell * 0.34), GREEN, 900, "center");
  // Switches.
  for (const sw of game.switches) {
    const c = cellCenter(geo, cols, sw.cell);
    const color = sw.group === "cyan" ? CYAN : MAGENTA;
    const open = game.gateOpen[sw.group];
    panelBox(ctx, c.x - geo.cell * 0.36, c.y - geo.cell * 0.36, geo.cell * 0.72, geo.cell * 0.72,
      open ? color : "#132a47", color);
    text(ctx, open ? "ON" : "OFF", c.x, c.y, Math.max(8, geo.cell * 0.30),
      open ? "#071224" : color, 900, "center");
  }
  // Cores.
  for (const core of game.cores) {
    if (core.taken) continue;
    const c = cellCenter(geo, cols, core.cell);
    const r = geo.cell * 0.38 * pulse;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(game.now * 1.6);
    ctx.fillStyle = MAGENTA;
    ctx.shadowColor = MAGENTA;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.72, 0);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(232,121,249,0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 0.48, 0, Math.PI * 2); ctx.stroke();
  }
  // EXIT port.
  const e = cellCenter(geo, cols, game.exit);
  const unlocked = exitUnlocked(game);
  const color = unlocked ? GREEN : RED;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  panelBox(ctx, e.x - geo.cell * 0.58, e.y - geo.cell * 0.58, geo.cell * 1.16, geo.cell * 1.16,
    unlocked ? "#14532d" : "#4a1020", color);
  ctx.restore();
  text(ctx, "EXIT", e.x, e.y - geo.cell * 0.14, Math.max(11, geo.cell * 0.42), color, 900, "center");
  text(ctx, unlocked ? "OPEN ▸" : `🔒 ${game.coresTaken}/${CORES_PER_BOARD}`,
    e.x, e.y + geo.cell * 0.26, Math.max(8, geo.cell * 0.27), INK, 800, "center");
}

function drawSentries(ctx, game, geo) {
  for (const sentry of game.sentries) {
    const { px, py } = sentry;
    const r = geo.cell * 0.42;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(game.now * 2.2);
    ctx.fillStyle = RED;
    ctx.shadowColor = RED;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.62;
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(px - r * 0.28, py - r * 0.1, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.28, py - r * 0.1, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1a0505";
    ctx.beginPath(); ctx.arc(px - r * 0.28, py - r * 0.1, r * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.28, py - r * 0.1, r * 0.08, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, game, geo) {
  const p = game.player;
  const r = geo.cell * 0.34;
  const stingFlash = game.now < p.stingCooldownUntil && Math.floor(game.now * 10) % 2 === 0;
  ctx.save();
  ctx.shadowColor = CYAN;
  ctx.shadowBlur = 20;
  const grad = ctx.createRadialGradient(p.px - r * 0.3, p.py - r * 0.3, 1, p.px, p.py, r);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.45, stingFlash ? RED : "#67e8f9");
  grad.addColorStop(1, "#0369a1");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(p.px, p.py, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.px, p.py, r, 0, Math.PI * 2); ctx.stroke();
  const ang = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 }[p.facing];
  ctx.fillStyle = "#071224";
  ctx.beginPath();
  ctx.moveTo(p.px + Math.cos(ang) * r * 0.95, p.py + Math.sin(ang) * r * 0.95);
  ctx.lineTo(p.px + Math.cos(ang + 2.5) * r * 0.55, p.py + Math.sin(ang + 2.5) * r * 0.55);
  ctx.lineTo(p.px + Math.cos(ang - 2.5) * r * 0.55, p.py + Math.sin(ang - 2.5) * r * 0.55);
  ctx.closePath(); ctx.fill();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawFloaters(ctx, game) {
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.str, f.x, f.y, 20, f.color, 900, "center");
  }
  ctx.globalAlpha = 1;
}

/** Schematic minimap: cells fill in bright as the pulse explores them. */
function drawMinimap(ctx, game, x, y, w, h) {
  const { cols, rows } = game.level;
  panelBox(ctx, x, y, w, h, "#081830", "#24507e");
  text(ctx, "SCHEMATIC MAP — fills as you go", x + 12, y + 16, 12.5, DIM, 800);
  const cellW = (w - 24) / cols, cellH = (h - 44) / rows;
  const ox = x + 12, oy = y + 32;
  for (let idx = 0; idx < cols * rows; idx++) {
    const { x: cx, y: cy } = cellXY(cols, idx);
    const explored = game.explored.has(idx);
    const seen = game.seen.has(idx);
    ctx.fillStyle = explored ? CYAN : seen ? "#1d4e6e" : "#10233f";
    ctx.fillRect(ox + cx * cellW + 0.5, oy + cy * cellH + 0.5, cellW - 1, cellH - 1);
  }
  const mark = (idx, color, r = 3.4) => {
    const { x: cx, y: cy } = cellXY(cols, idx);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cellW, oy + (cy + 0.5) * cellH, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const core of game.cores) if (!core.taken) mark(core.cell, MAGENTA);
  mark(game.exit, exitUnlocked(game) ? GREEN : RED, 4.2);
  mark(game.player.cell, "#ffffff", 4);
}

function drawPanel(ctx, game) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  const x = PANEL.x + 20, w = PANEL.w - 40;
  text(ctx, "RUN TIMER", x, 44, 13, DIM, 800);
  text(ctx, formatTime(game.boardTime), x, 84, 52, INK, 900, "left", "ui-monospace");
  text(ctx, "PAR " + formatTime(game.par), PANEL.x + PANEL.w - 20, 84, 17, GOLD, 800, "right", "ui-monospace");
  text(ctx, "TOTAL " + formatTime(game.mode === "play" || game.mode === "paused" ? game.totalTime + game.boardTime : game.totalTime), x, 118, 15, DIM, 700, "left", "ui-monospace");
  if (game.bestTotal) {
    text(ctx, "BEST " + formatTime(game.bestTotal), PANEL.x + PANEL.w - 20, 118, 15, DIM, 700, "right", "ui-monospace");
  }
  // Counted run: steps, cores, explored.
  const stats = [
    ["STEPS", String(game.steps)],
    ["CORES", game.coresTaken + " / " + CORES_PER_BOARD],
    ["EXPLORED", exploredPercent(game) + "%"],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + i * (w / 3);
    panelBox(ctx, sx, 134, w / 3 - 8, 58, "#0a1f3d", "#1d3a5f");
    text(ctx, label, sx + 10, 150, 11.5, DIM, 800);
    text(ctx, value, sx + 10, 174, 24, i === 1 ? MAGENTA : INK, 900, "left", "ui-monospace");
  });
  // Core pips + exit state.
  for (let i = 0; i < CORES_PER_BOARD; i++) {
    const cx = x + 16 + i * 34, cy = 216;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < game.coresTaken ? MAGENTA : "#243b5c";
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
  }
  text(ctx, exitUnlocked(game) ? "EXIT PORT OPEN — GO!" : "EXIT LOCKED — FIND 3 CORES",
    x + 116, 216, 15, exitUnlocked(game) ? GREEN : RED, 900);
  // Explored bar + overclock meter.
  text(ctx, "MAP FILLED", x, 242, 11.5, DIM, 800);
  panelBox(ctx, x, 252, w, 12, "#0a1f3d", "#1d3a5f");
  ctx.fillStyle = CYAN;
  roundRect(ctx, x + 2, 254, Math.max(0, (w - 4) * exploredPercent(game) / 100), 8, 4);
  ctx.fill();
  text(ctx, "OVERCLOCK (hold Shift)", x, 282, 11.5, DIM, 800);
  panelBox(ctx, x, 292, w, 12, "#0a1f3d", "#1d3a5f");
  ctx.fillStyle = GOLD;
  roundRect(ctx, x + 2, 294, Math.max(0, (w - 4) * game.dashMeter), 8, 4);
  ctx.fill();

  drawMinimap(ctx, game, x, 316, w, 168);

  text(ctx, "◆ core   ▣ switch flips gates   ✹ sentry +5s", x, 502, 13.5, DIM, 700);
  text(ctx, "Cyan gates " + (game.gateOpen.cyan ? "OPEN" : "SHUT") +
    " · Magenta gates " + (game.gateOpen.magenta ? "OPEN" : "SHUT"), x, 524, 13.5, INK, 700);

  for (const b of BUTTONS) {
    const label = b.id === "sound" ? (game.soundOn ? "SOUND ON" : "SOUND OFF")
      : b.id === "pause" ? (game.mode === "paused" ? "RESUME" : "PAUSE") : b.label;
    panelBox(ctx, b.x, b.y, b.w, b.h, "#0e2a4d", "#2b5a8f");
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 14.5, INK, 800, "center");
  }
  text(ctx, "WASD · click to route · H hint · P pause · R restart",
    PANEL.x + PANEL.w / 2, 668, 12, DIM, 600, "center");
}

function drawMessage(ctx, game) {
  panelBox(ctx, MESSAGE_BAR.x, MESSAGE_BAR.y, MESSAGE_BAR.w, MESSAGE_BAR.h, "rgba(10,26,48,0.92)");
  const msg = game.now < game.messageUntil ? game.message
    : "Collect 3 cores, flip switches to reroute gates, dodge sentries, reach the EXIT port.";
  text(ctx, msg, MESSAGE_BAR.x + 16, MESSAGE_BAR.y + MESSAGE_BAR.h / 2, 15.5, INK, 700);
}

function drawOverlay(ctx, game) {
  if (game.mode === "play") return;
  ctx.fillStyle = "rgba(4,10,22,0.72)";
  ctx.fillRect(BOARD_FRAME.x - 6, BOARD_FRAME.y - 6, BOARD_FRAME.w + 12, BOARD_FRAME.h + 12);
  const cx = BOARD_FRAME.x + BOARD_FRAME.w / 2, cy = BOARD_FRAME.y + BOARD_FRAME.h / 2;
  panelBox(ctx, cx - 300, cy - 170, 600, 340, "rgba(8,24,46,0.97)", game.level.accent);
  if (game.mode === "paused") {
    text(ctx, "PAUSED", cx, cy - 90, 52, INK, 900, "center");
    text(ctx, "The signal waits. Timer held at " + formatTime(game.boardTime), cx, cy - 30, 18, DIM, 700, "center");
    text(ctx, "Press P or click RESUME", cx, cy + 40, 20, CYAN, 800, "center");
    return;
  }
  if (game.mode === "board-clear") {
    text(ctx, "BOARD ROUTED ✓", cx, cy - 110, 46, GREEN, 900, "center");
    text(ctx, game.level.name, cx, cy - 62, 17, DIM, 800, "center");
    text(ctx, "Time " + formatTime(game.boardTime) + "   ·   Par " + formatTime(game.par) +
      "   ·   Steps " + game.steps, cx, cy - 12, 22, INK, 800, "center", "ui-monospace");
    text(ctx, "Explored " + exploredPercent(game) + "%   ·   Cores " + game.coresTaken + "/" + CORES_PER_BOARD,
      cx, cy + 28, 19, DIM, 700, "center");
    panelBox(ctx, cx - 150, cy + 66, 300, 52, "#14532d", GREEN);
    text(ctx, "NEXT BOARD ▸  (Enter)", cx, cy + 93, 20, "#fff", 900, "center");
    return;
  }
  // run-clear
  const stars = game.totalTime <= game.parTotal * 0.95 ? "★★★"
    : game.totalTime <= game.parTotal * 1.25 ? "★★☆" : "★☆☆";
  text(ctx, "SIGNAL HOME ✓", cx, cy - 122, 50, GREEN, 900, "center");
  text(ctx, stars, cx, cy - 70, 40, GOLD, 900, "center");
  text(ctx, "All 3 boards routed", cx, cy - 28, 18, DIM, 800, "center");
  text(ctx, "TOTAL TIME  " + formatTime(game.totalTime), cx, cy + 14, 30, INK, 900, "center", "ui-monospace");
  text(ctx, "Total steps " + game.totalSteps + "   ·   Par total " + formatTime(game.parTotal),
    cx, cy + 56, 18, DIM, 700, "center");
  panelBox(ctx, cx - 150, cy + 84, 300, 52, "#0e2a4d", CYAN);
  text(ctx, "RUN IT AGAIN  (Enter)", cx, cy + 111, 20, "#fff", 900, "center");
}

/** Draw one full frame. */
export function render(ctx, game) {
  drawBackdrop(ctx, game.now);
  drawHeader(ctx, game);
  drawBoard(ctx, game);
  drawPanel(ctx, game);
  drawMessage(ctx, game);
  drawOverlay(ctx, game);
}
