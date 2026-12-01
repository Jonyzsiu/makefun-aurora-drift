// Aurora Drift — a neon arcade shooter, rebuilt from scratch.
// Fly a dart-ship through a drifting asteroid belt: thrust to move, shoot to
// break rocks apart, sweep up aurora orbs to build a combo, grab the rare
// shield cell to survive one extra hit. Levels rise with your score.

export const FIELD_W = 960;
export const FIELD_H = 540;
export const TICK = 1 / 60;
export const BEST_STORAGE_KEY = 'aurora-drift-best-v2';

// The dart-ship: quick thrust, soft drag, a top speed that still feels loose.
export const SHIP_TUNING = {
  radius: 13,
  accel: 1450,
  topSpeed: 355,
  dragPerSecond: 1.7,
  fireGap: 0.16,
  boltSpeed: 660,
  safeSeconds: 2.0,
};

export const BOLT_TUNING = { radius: 4, maxAge: 1.05 };

// Asteroids: big ones split in two when shot; small ones pop for points.
export const ROCK_TUNING = {
  bigRadius: 34,
  smallRadius: 15,
  slowest: 42,
  fastest: 148,
  bigPoints: 90,
  smallPoints: 40,
  splitAt: 25,
  spawnGap: 0.95,
  spawnGapFloor: 0.36,
};

// Aurora orbs: drift down slowly, pulse, and pay score times the combo.
export const ORB_TUNING = {
  radius: 11,
  basePoints: 100,
  comboCeiling: 8,
  sinkSpeed: 36,
  spawnGap: 2.4,
};

// Shield cells: rare, slow, and worth chasing — one free hit each.
export const GIFT_TUNING = { radius: 13, spawnGap: 24, sinkSpeed: 26 };

export const RULES = {
  startLives: 3,
  pointsPerLevel: 600,
  backgroundStars: 110,
  sparksPerBurst: 22,
};

// Deep-space palette: near-black blues, teal and violet aurora, warm shots.
export const PALETTE = {
  skyTop: '#03071a',
  skyBottom: '#0b1030',
  hull: '#8ef6ff',
  hullHot: '#ffffff',
  flame: '#ffb347',
  bolt: '#ffe066',
  rockFace: '#7e86a8',
  rockShade: '#4c5478',
  rockCore: '#ff7a90',
  orbGlow: '#7dffce',
  orbCore: '#eafff5',
  giftGlow: '#7db4ff',
  ink: '#eaf6ff',
  faintInk: '#9db8d8',
  alarm: '#ff5d73',
  gold: '#ffd76a',
  auroraTints: ['rgba(45,226,197,', 'rgba(122,92,255,', 'rgba(255,110,199,'],
};
