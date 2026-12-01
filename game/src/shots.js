// Screenshot scenes for ?shot=start|play|end (with &seed=N). Each scene runs
// the real rules forward from a fresh world, steered by a small autopilot:
// chase the nearest orb, keep clear of the nearest rock, and fire whenever a
// rock sits somewhere near the nose. The play pilot is careful; the end
// pilot never fires and steers late, so it gets caught once the belt
// thickens — the same way a hurried player does.

import { TICK, ROCK_TUNING, ORB_TUNING, RULES } from './config.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;

function nearestOrb(world, ship) {
  let found = null;
  let foundDist = Infinity;
  for (const orb of world.orbs) {
    const d = Math.hypot(orb.x - ship.x, orb.y - ship.y);
    if (d < foundDist) {
      foundDist = d;
      found = orb;
    }
  }
  return found;
}

function nearestRock(world, ship) {
  let found = null;
  let foundDist = Infinity;
  for (const rock of world.rocks) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < foundDist) {
      foundDist = d;
      found = rock;
    }
  }
  return { rock: found, dist: foundDist };
}

// A steering choice for one tick: toward the orb, away from close rocks.
function fly(world, careful) {
  const ship = world.ship;
  let x = 0;
  let y = 0;
  const orb = nearestOrb(world, ship);
  if (orb) {
    const d = Math.max(1, Math.hypot(orb.x - ship.x, orb.y - ship.y));
    x = (orb.x - ship.x) / d;
    y = (orb.y - ship.y) / d;
  }
  const { rock, dist } = nearestRock(world, ship);
  if (rock && dist < 170) {
    const push = careful ? 2.2 - dist / 120 : 1.2 - dist / 220;
    x += ((ship.x - rock.x) / dist) * push;
    y += ((ship.y - rock.y) / dist) * push;
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  // Fire when a rock is roughly ahead of the nose.
  let firing = false;
  if (careful && rock) {
    const ahead = Math.cos(ship.heading) * (rock.x - ship.x)
      + Math.sin(ship.heading) * (rock.y - ship.y);
    const side = Math.abs(-Math.sin(ship.heading) * (rock.x - ship.x)
      + Math.cos(ship.heading) * (rock.y - ship.y));
    firing = ahead > 0 && ahead < 420 && side < rock.r + 26;
  }
  return { steer: { x, y }, firing };
}

function drive(api, world, careful, level) {
  const choice = fly(world, careful);
  return api.tick(
    { steer: choice.steer, firing: choice.firing, pointer: { x: 0, y: 0 }, pointerActive: false },
    level,
  );
}

export function stageScene(name, api) {
  const world = api.world;
  api.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / TICK; i += 1) {
      drive(api, world, true, 1);
    }
    return { screen: 'title', score: 0, level: 1, lives: 3 };
  }
  let score = 0;
  let level = 1;
  let hurts = 0;
  const careful = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / TICK; i += 1) {
    const events = drive(api, world, careful, level);
    score += events.rocksPopped * ROCK_TUNING.smallPoints;
    score += events.bigPopped * ROCK_TUNING.bigPoints;
    if (events.orbsTaken > 0) {
      score += events.orbsTaken * ORB_TUNING.basePoints * world.combo;
    }
    if (events.hurt) hurts += 1;
    level = 1 + Math.floor(score / RULES.pointsPerLevel);
    if (hurts >= 3) {
      return { screen: 'over', score, level, lives: 0 };
    }
  }
  return { screen: 'play', score, level, lives: Math.max(0, 3 - hurts) };
}
