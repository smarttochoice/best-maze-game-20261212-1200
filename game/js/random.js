// Seeded randomness for PULSEPATH: same seed, same board, every run.

/** mulberry32 PRNG: tiny, fast, deterministic for a 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n) from a rng function. */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Fisher-Yates shuffle in place, driven by the seeded rng. */
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Pick one element with the seeded rng. */
export function pick(rng, arr) {
  return arr[randInt(rng, arr.length)];
}
