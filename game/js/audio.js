// Tiny WebAudio synth for PULSEPATH: no files, no network, all bleeps local.
let ctx = null;
let enabled = true;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function setSoundEnabled(on) {
  enabled = on;
}
export function soundEnabled() {
  return enabled;
}

/** One short oscillator blip; failures are silent by design. */
export function blip(freq, seconds = 0.09, type = "sine", gain = 0.05, slideTo = null) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  try {
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const t = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  } catch {
    /* audio must never break the game */
  }
}

export const sfx = {
  step() { blip(320, 0.04, "triangle", 0.015); },
  bump() { blip(110, 0.08, "square", 0.03); },
  core() { blip(660, 0.12, "sine", 0.06, 990); },
  switchFlip() { blip(440, 0.1, "square", 0.035, 880); },
  sting() { blip(220, 0.22, "sawtooth", 0.06, 70); },
  hint() { blip(880, 0.14, "sine", 0.045, 1320); },
  unlock() { blip(523, 0.16, "sine", 0.06, 1046); },
  win() { blip(523, 0.35, "triangle", 0.07, 1568); },
  click() { blip(520, 0.05, "triangle", 0.03); },
};
