// Aurora Drift — tuning constants. One place for every number that shapes
// how the game feels, so balancing is editing data, not hunting through logic.

export const CONFIG = {
  // Fixed-seed determinism: every run starts from this seed, so the same
  // inputs always replay the same spawns. No Math.random() in gameplay.
  SEED: 20261201,

  VIEW_W: 960,
  VIEW_H: 640,

  // Player skiff
  PLAYER_RADIUS: 14,
  PLAYER_ACCEL: 2600,
  PLAYER_MAX_SPEED: 340,
  PLAYER_DRAG: 2.6,
  PLAYER_LIVES: 3,
  HIT_INVULN_SECONDS: 1.6,
  RESPAWN_SAFE_SECONDS: 1.0,

  // Dash: a short burst with brief invulnerability, then a cooldown.
  DASH_SPEED: 780,
  DASH_SECONDS: 0.22,
  DASH_COOLDOWN_SECONDS: 1.6,
  DASH_INVULN_SECONDS: 0.35,

  // Motes (the things you collect)
  MOTES_PER_WAVE: 12,
  MOTE_RADIUS: 10,
  MOTE_SCORE: 50,
  MOTE_DRIFT_MIN: 34,
  MOTE_DRIFT_MAX: 78,
  CHAIN_WINDOW_SECONDS: 4.0,
  CHAIN_MAX: 5,

  // Graze: flying close to a rock without touching it pays for risk.
  GRAZE_RADIUS: 30,
  GRAZE_SCORE: 25,

  // Rocks (the things that end you)
  ROCK_RADIUS_MIN: 13,
  ROCK_RADIUS_MAX: 30,
  ROCK_SPEED_MIN: 55,
  ROCK_SPEED_MAX: 130,
  ROCK_BASE_COUNT: 4,
  ROCK_PER_WAVE: 2,
  ROCK_MAX_COUNT: 26,
  SPINNER_FRACTION: 0.3,

  // Waves
  WAVE_CLEAR_BONUS: 250,
  WAVE_BANNER_SECONDS: 1.8,
  SPEED_PER_WAVE: 9,

  // Feel
  SHAKE_SECONDS: 0.35,
  PARTICLE_BURST: 26,
  STAR_COUNT: 110,
};
