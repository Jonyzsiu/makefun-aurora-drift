// Aurora Drift — seeded random numbers. The whole game draws from one
// mulberry32 stream, so a run is a pure function of its seed and its inputs.

export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    // Next float in [0, 1).
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // Pick one element of an array.
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
