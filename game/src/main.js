// Aurora Drift — the game loop and state machine. One fixed-step simulation
// (1/60s ticks) driven by the seeded field, so the same inputs replay the
// same game. States: title (with a live autopilot demo behind it), playing,
// paused, gameover. Instant restart from game over with R or a click.

import { CONFIG as C } from './config.js';
import { makeRng } from './rng.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeField } from './field.js';
import { makeRenderer } from './render.js';

const canvas = document.getElementById('game');
const input = makeInput(canvas);
const audio = makeAudio();
const rng = makeRng(C.SEED);
const field = makeField(rng);
const renderer = makeRenderer(canvas, makeRng(C.SEED + 7));

// Screenshot/attract helper: ?scene=title|game|over starts the game in that
// state with the fixed seed, so the same scene always renders the same way.
// A scene run is frozen after its boot steps: no wall-clock ticks, so the
// frame is byte-identical every time it is rendered.
const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene');
const frozenScene = sceneParam !== null;
const autoplay = params.get('autoplay') === '1' || sceneParam !== null;

const BEST_KEY = 'aurora-drift-best';
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
} catch {
  best = 0;
}

const state = {
  mode: 'title',
  score: 0,
  lives: C.PLAYER_LIVES,
  wave: 1,
  chain: 1,
  chainTimer: 0,
  deathReason: '',
  time: 0,
  best,
  get dashReady() {
    return field.player ? field.player.dashCooldown <= 0 : true;
  },
  get dashFraction() {
    if (!field.player) return 1;
    const cd = C.DASH_COOLDOWN_SECONDS;
    return Math.min(1, 1 - field.player.dashCooldown / cd);
  },
};

function saveBest() {
  if (state.score > state.best) {
    state.best = state.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Best score is a nicety, never a failure.
    }
  }
}

function startGame() {
  field.reset();
  state.score = 0;
  state.lives = C.PLAYER_LIVES;
  state.wave = 1;
  state.chain = 1;
  state.chainTimer = 0;
  state.deathReason = '';
  state.mode = 'playing';
  audio.unlock(1);
}

// The autopilot flies the title-screen demo (and ?autoplay=1 runs): steer
// toward the nearest mote, veer off a rock that gets too close, dash when
// boxed in. Deliberately imperfect, so a demo run eventually ends.
function autopilot() {
  const p = field.player;
  if (!p) return { steer: { x: 0, y: 0 }, dash: false };
  let target = null;
  let targetDist = Infinity;
  for (const mote of field.motes) {
    const d = Math.hypot(mote.x - p.x, mote.y - p.y);
    if (d < targetDist) {
      targetDist = d;
      target = mote;
    }
  }
  let x = 0;
  let y = 0;
  if (target) {
    x = (target.x - p.x) / Math.max(1, targetDist);
    y = (target.y - p.y) / Math.max(1, targetDist);
  }
  let dash = false;
  for (const rock of field.rocks) {
    const dx = p.x - rock.x;
    const dy = p.y - rock.y;
    const d = Math.hypot(dx, dy);
    if (d < 110) {
      x += (dx / d) * (1.6 - d / 110);
      y += (dy / d) * (1.6 - d / 110);
      if (d < 62) dash = true;
    }
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { steer: { x, y }, dash };
}

function applyEvents(events) {
  if (events.dash) audio.dash();
  if (events.picked > 0) {
    for (let i = 0; i < events.picked; i++) {
      state.score += C.MOTE_SCORE * state.chain;
      state.chain = Math.min(C.CHAIN_MAX, state.chain + 1);
    }
    state.chainTimer = C.CHAIN_WINDOW_SECONDS;
    audio.pickup(state.chain);
  }
  if (events.grazed > 0) {
    state.score += C.GRAZE_SCORE * events.grazed * state.chain;
    audio.graze();
  }
  if (events.waveClear) {
    state.score += C.WAVE_CLEAR_BONUS;
    state.wave = field.wave;
    audio.waveClear();
  }
  if (events.hit) {
    state.lives -= 1;
    state.chain = 1;
    state.chainTimer = 0;
    audio.hit();
    if (state.lives <= 0) {
      state.deathReason = 'Shattered by a gloom rock on wave ' + state.wave + '.';
      state.mode = 'gameover';
      saveBest();
      audio.gameOver();
    }
  }
}

function stepPlaying() {
  // Chain decays if no mote is caught in the window.
  if (state.chainTimer > 0) {
    state.chainTimer -= 1 / 60;
    if (state.chainTimer <= 0) state.chain = 1;
  }

  let steer;
  let dashPressed;
  if (autoplay && state.mode === 'playing' && sceneParam !== 'game') {
    const pilot = autopilot();
    steer = pilot.steer;
    dashPressed = pilot.dash && field.player.dashCooldown <= 0;
  } else {
    steer = input.steer();
    dashPressed = input.take('dash') || input.pointer.clicked;
  }

  const events = field.step(
    steer,
    input.pointer,
    input.usingPointer && !autoplay,
    dashPressed,
  );
  state.wave = field.wave;
  applyEvents(events);
  state.time += 1 / 60;
}

// Title screen: run the field behind the panel so the demo is alive.
function stepTitle() {
  const pilot = autopilot();
  const events = field.step(pilot.steer, input.pointer, false, pilot.dash && field.player.dashCooldown <= 0);
  state.time += 1 / 60;
  if (events.hit) {
    // The demo never ends a life: reset the field instead of dying.
    field.reset();
  }
  if (input.take('start') || input.pointer.clicked) {
    startGame();
  }
}

// Fixed-step loop: accumulate real time, run 1/60s ticks, render once.
let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;

  if (input.take('mute')) audio.setMuted(!audio.isMuted);
  if (state.mode === 'playing' && input.take('pause')) {
    state.mode = 'paused';
  } else if (state.mode === 'paused' && input.take('pause')) {
    state.mode = 'playing';
  }

  while (accumulator >= 1 / 60 && !frozenScene) {
    accumulator -= 1 / 60;
    if (state.mode === 'title') stepTitle();
    else if (state.mode === 'playing') stepPlaying();
    else if (state.mode === 'gameover') {
      if (input.take('restart') || input.take('start') || input.pointer.clicked) {
        startGame();
      }
    }
  }

  renderer.draw({ ...state, field, time: state.time });
  input.endFrame();
  requestAnimationFrame(frame);
}

// Boot: a fresh field for the title demo, then the requested scene.
field.reset();
if (sceneParam === 'game') {
  startGame();
  // Jump into a lively mid-wave-2 moment for a representative screenshot.
  field.wave = 2;
  state.wave = 2;
  state.score = 1250;
  state.chain = 3;
  state.chainTimer = C.CHAIN_WINDOW_SECONDS;
  field.waveMotesCollected = 5;
  for (let i = 0; i < 40; i++) {
    const pilot = autopilot();
    field.step(pilot.steer, input.pointer, false, false);
  }
  // The frozen frame is rendered at time 0, where the blink would hide the
  // skiff for the whole of its leftover respawn invulnerability: clear it so
  // the cover shows the ship.
  field.player.invuln = 0;
} else if (sceneParam === 'over') {
  startGame();
  state.score = 1840;
  state.wave = 3;
  state.lives = 0;
  state.deathReason = 'Shattered by a gloom rock on wave 3.';
  state.mode = 'gameover';
  saveBest();
}
requestAnimationFrame(frame);
