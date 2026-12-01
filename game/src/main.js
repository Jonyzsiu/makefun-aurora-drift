// Aurora Drift — the loop and the state machine. Fixed 1/60 s ticks, a
// title screen over a live belt, play, pause and game over. The ship's score
// lives here; the world owns everything that moves.
//
// ?shot=start|play|end (with &seed=N) stages that scene instead of playing,
// paints it twice and sets window.__shotReady, so a screenshot always shows
// the same frame for the same seed.

import { TICK, BEST_STORAGE_KEY, ROCK_TUNING, ORB_TUNING, RULES } from './config.js';
import { createRng } from './rng.js';
import { createControls } from './input.js';
import { createSound } from './audio.js';
import { createWorld } from './field.js';
import { createPainter } from './render.js';
import { stageScene } from './shots.js';

const MAX_CATCH_UP = 0.25;

export function boot(windowRef, documentRef) {
  const params = new URLSearchParams(windowRef.location.search);
  const shotName = params.get('shot');
  const seedText = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedText) ? seedText : Math.floor(Math.random() * 4294967296);

  const canvas = documentRef.getElementById('game');
  const status = documentRef.getElementById('status');
  const controls = createControls(canvas);
  const sound = createSound();
  const worldApi = createWorld(createRng(seed));
  const world = worldApi.world;
  const painter = createPainter(canvas);

  const run = {
    screen: 'title',
    score: 0,
    lives: RULES.startLives,
    level: 1,
    best: 0,
    muted: false,
    reason: '',
    time: 0,
  };

  try {
    run.best = Number.parseInt(windowRef.localStorage.getItem(BEST_STORAGE_KEY) ?? '0', 10) || 0;
  } catch {
    run.best = 0;
  }

  function keepBest() {
    if (run.score <= run.best) return;
    run.best = run.score;
    try {
      windowRef.localStorage.setItem(BEST_STORAGE_KEY, String(run.best));
    } catch {
      // Best score is a nicety, never a failure.
    }
  }

  function say(message) {
    if (status) status.textContent = message;
  }

  function launch() {
    worldApi.reset();
    run.score = 0;
    run.lives = RULES.startLives;
    run.level = 1;
    run.reason = '';
    run.screen = 'play';
    sound.wake();
    say(`Flying. ${RULES.startLives} lives. Blast rocks, catch orbs.`);
  }

  function finish(reason) {
    run.screen = 'over';
    run.reason = reason;
    keepBest();
    sound.over();
    say(`Game over. ${reason} Final score ${run.score}. Best ${run.best}.`);
  }

  function bank(events) {
    if (events.fired) sound.shoot();
    if (events.bigPopped > 0) {
      run.score += events.bigPopped * ROCK_TUNING.bigPoints;
      sound.burst(true);
    }
    if (events.rocksPopped > 0) {
      run.score += events.rocksPopped * ROCK_TUNING.smallPoints;
      sound.burst(false);
    }
    if (events.orbsTaken > 0) {
      run.score += events.orbsTaken * ORB_TUNING.basePoints * world.combo;
      sound.orb(world.combo);
    }
    if (events.giftTaken) sound.shield();
    if (events.shieldSaved) {
      sound.hurt();
      say('Shield saved you.');
    }
    if (events.hurt) {
      run.lives -= 1;
      sound.hurt();
      if (run.lives <= 0) {
        finish('The belt finally caught you.');
        return;
      }
      say(run.lives === 1 ? 'Hit. One life left.' : `Hit. ${run.lives} lives left.`);
    }
    const level = 1 + Math.floor(run.score / RULES.pointsPerLevel);
    if (level > run.level) {
      run.level = level;
      sound.level();
      say(`Level ${level}. The belt thickens.`);
    }
  }

  function drive() {
    return {
      steer: controls.vector(),
      firing: controls.firing(),
      pointer: controls.pointer,
      pointerActive: controls.pointer.down,
    };
  }

  function tickPlay() {
    bank(worldApi.tick(drive(), run.level));
    run.time += TICK;
  }

  function tickTitle() {
    // The belt drifts behind the title; hits there cost nothing.
    worldApi.tick(
      { steer: { x: 0, y: 0 }, firing: false, pointer: controls.pointer, pointerActive: false },
      1,
    );
    run.time += TICK;
    if (controls.consume('confirm') || controls.pointer.tapped) launch();
  }

  if (shotName) {
    const scene = stageScene(shotName, worldApi);
    run.screen = scene.screen;
    run.score = scene.score;
    run.level = scene.level;
    run.lives = scene.lives;
    run.best = Math.max(run.best, scene.score);
    if (scene.screen === 'over') run.reason = 'The belt finally caught you.';
    let painted = 0;
    const paint = () => {
      painter.paint({ world, time: run.time, ...run });
      painted += 1;
      if (painted < 2) windowRef.requestAnimationFrame(paint);
      else windowRef.__shotReady = true;
    };
    windowRef.requestAnimationFrame(paint);
    return { run, world };
  }

  worldApi.reset();
  say('Aurora Drift. Press Enter or click to launch.');
  let last = windowRef.performance.now();
  let backlog = 0;

  function frame(now) {
    windowRef.requestAnimationFrame(frame);
    backlog += Math.min((now - last) / 1000, MAX_CATCH_UP);
    last = now;

    if (controls.consume('mute')) {
      run.muted = !run.muted;
      sound.setSilenced(run.muted);
      say(run.muted ? 'Muted.' : 'Sound on.');
    }

    if (run.screen === 'play' && controls.consume('pause')) {
      run.screen = 'paused';
      say('Paused.');
    } else if (run.screen === 'paused' && controls.consume('pause')) {
      run.screen = 'play';
      say('Flying.');
    }

    while (backlog >= TICK) {
      backlog -= TICK;
      if (run.screen === 'title') tickTitle();
      else if (run.screen === 'play') tickPlay();
      else if (run.screen === 'over') {
        if (controls.consume('restart') || controls.consume('confirm') || controls.pointer.tapped) launch();
      } else {
        break;
      }
      if (run.screen === 'paused') break;
    }
    if (run.screen === 'paused') backlog = 0;

    painter.paint({ world, time: run.time, ...run });
    controls.flush();
  }

  documentRef.addEventListener('visibilitychange', () => {
    if (documentRef.hidden && run.screen === 'play') {
      run.screen = 'paused';
      say('Paused.');
    }
  });

  windowRef.requestAnimationFrame(frame);
  return { run, world };
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  boot(window, document);
}
