// Seeded chance for Aurora Drift. A tiny sfc32 stream: four words of state,
// one scramble per draw, and every helper the game needs on top. Feeding the
// same seed always deals the same asteroids, orbs and starfield, so a run is
// replayable from its seed plus its inputs alone.

export function createRng(seed) {
  let a = seed >>> 0;
  let b = (seed ^ 0x9e3779b9) >>> 0;
  let c = ((seed << 5) ^ 0x85ebca6b) >>> 0;
  let d = ((seed >>> 3) ^ 0xc2b2ae35) >>> 0;
  // Warm the stream up so the first draws are not visibly correlated.
  for (let i = 0; i < 12; i += 1) draw();

  function draw() {
    const t = (a + b + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) >>> 0;
    return t / 4294967296;
  }

  return {
    // Uniform float, 0 inclusive to 1 exclusive.
    float() {
      return draw();
    },
    // Uniform float between lo (inclusive) and hi (exclusive).
    between(lo, hi) {
      return lo + draw() * (hi - lo);
    },
    // Whole number from lo to hi, both ends included.
    whole(lo, hi) {
      return lo + Math.floor(draw() * (hi - lo + 1));
    },
    // One entry of a list, chosen uniformly.
    choice(list) {
      return list[Math.floor(draw() * list.length)];
    },
    // True with the given probability, e.g. chance(0.25) hits a quarter of the time.
    chance(p) {
      return draw() < p;
    },
    // An angle in radians, uniformly around the circle.
    angle() {
      return draw() * Math.PI * 2;
    },
  };
}
