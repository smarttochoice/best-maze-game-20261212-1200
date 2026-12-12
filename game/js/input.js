// Keyboard and mouse input for PULSEPATH: held keys, click-to-route, buttons.
import { BUTTONS, cellAtPixel, pointInRect } from "./layout.js";

const KEY_DIRS = {
  ArrowUp: "N", KeyW: "N",
  ArrowRight: "E", KeyD: "E",
  ArrowDown: "S", KeyS: "S",
  ArrowLeft: "W", KeyA: "W",
};

/**
 * Wire input to game actions. `actions` supplies: queueDirection(dir),
 * routeTo(cell), hover(cell), button(id), primary() (Enter / overlay click).
 * Returns the live held-key set so the loop can keep movement flowing.
 */
export function attachInput(canvas, game, actions) {
  const held = new Set();
  window.addEventListener("keydown", (ev) => {
    if (KEY_DIRS[ev.code]) {
      held.add(KEY_DIRS[ev.code]);
      actions.queueDirection(KEY_DIRS[ev.code]);
      ev.preventDefault();
    } else if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") {
      held.add("SHIFT");
    } else if (ev.code === "KeyH") actions.button("hint");
    else if (ev.code === "KeyP" || ev.code === "Escape") actions.button("pause");
    else if (ev.code === "KeyR") actions.button("restart");
    else if (ev.code === "KeyM") actions.button("sound");
    else if (ev.code === "Enter" || ev.code === "Space") {
      actions.primary();
      ev.preventDefault();
    }
  });
  window.addEventListener("keyup", (ev) => {
    if (KEY_DIRS[ev.code]) held.delete(KEY_DIRS[ev.code]);
    if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") held.delete("SHIFT");
  });
  window.addEventListener("blur", () => held.clear());

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener("mousemove", (ev) => {
    const p = canvasPoint(ev);
    if (!game.geo) return;
    actions.hover(cellAtPixel(game.geo, game.level.cols, game.level.rows, p.x, p.y));
  });
  canvas.addEventListener("click", (ev) => {
    const p = canvasPoint(ev);
    for (const b of BUTTONS) {
      if (pointInRect(p.x, p.y, b)) { actions.button(b.id); return; }
    }
    if (game.mode === "board-clear" || game.mode === "run-clear") { actions.primary(); return; }
    if (!game.geo) return;
    const cell = cellAtPixel(game.geo, game.level.cols, game.level.rows, p.x, p.y);
    if (cell >= 0) actions.routeTo(cell);
  });
  return held;
}
