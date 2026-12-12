// The three PULSEPATH boards: each is bigger, faster and meaner for a reason.
export const LEVELS = [
  {
    name: "BOARD 1 · BOOT TRACE",
    cols: 19, rows: 13, braid: 10, sentries: 2, sentrySpeed: 2.1,
    seed: 1201, accent: "#22d3ee",
    blurb: "Learn the trace. Three cores unlock the EXIT port.",
  },
  {
    name: "BOARD 2 · CLOCK DRIFT",
    cols: 23, rows: 15, braid: 14, sentries: 3, sentrySpeed: 2.6,
    seed: 1212, accent: "#e879f9",
    blurb: "Switches flip the gates. Sentries hunt the shortcuts.",
  },
  {
    name: "BOARD 3 · KERNEL DEEP",
    cols: 27, rows: 17, braid: 18, sentries: 4, sentrySpeed: 3.1,
    seed: 1225, accent: "#facc15",
    blurb: "The deep board. Every wrong turn costs time.",
  },
];

export const CORES_PER_BOARD = 3;
export const HINT_PENALTY_SECONDS = 3;
export const STING_PENALTY_SECONDS = 5;

/** Format seconds as M:SS.t for the big run timer. */
export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return m + ":" + rest.toFixed(1).padStart(4, "0");
}
