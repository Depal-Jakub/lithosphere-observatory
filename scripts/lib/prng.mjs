export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedText) {
  let state = hashSeed(seedText);
  return function rng() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function between(rng, min, max) {
  return min + (max - min) * rng();
}

export function choose(rng, values) {
  return values[Math.floor(rng() * values.length) % values.length];
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function wrapLongitude(lon) {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Number(wrapped.toFixed(6));
}

export function round(value, decimals = 3) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function normalish(rng) {
  return (rng() + rng() + rng() + rng() - 2) / 2;
}
