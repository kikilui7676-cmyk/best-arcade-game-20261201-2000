// Seeded randomness for STARFORGE SALVAGE.
// One clear job: every die roll in the game, so a staged screenshot (or a
// replay) can fix the seed and get the same field twice.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // float in [min, max)
    range(min, max) {
      return min + next() * (max - min);
    },
    // integer in [min, max]
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // true with probability p
    chance(p) {
      return next() < p;
    },
    pick(array) {
      return array[Math.floor(next() * array.length)];
    },
    // angle in radians, uniform
    angle() {
      return next() * Math.PI * 2;
    },
    // Fisher-Yates, in place, returns the array
    shuffle(array) {
      for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = array[i];
        array[i] = array[j];
        array[j] = tmp;
      }
      return array;
    },
  };
}
