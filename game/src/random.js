// A tiny seeded random so the track, the grid and every screenshot scene
// come out the same on every run: the same seed always builds the same race.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandom(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

export function rangeRandom(rand, low, high) {
  return low + rand() * (high - low);
}
