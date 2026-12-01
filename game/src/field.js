// Aurora Drift — the world: the dart-ship, the asteroid belt, the bolts it
// fires, the aurora orbs and shield cells drifting down, and the sparks and
// floating score notes that mark every hit. Everything advances in fixed
// 1/60 s ticks from one seeded stream, so the same seed and the same inputs
// always replay the same belt.

import {
  FIELD_W, FIELD_H, TICK, SHIP_TUNING, BOLT_TUNING, ROCK_TUNING,
  ORB_TUNING, GIFT_TUNING, RULES,
} from './config.js';

function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const reach = ar + br;
  return dx * dx + dy * dy < reach * reach;
}

export function createWorld(rng) {
  const world = {
    ship: null,
    rocks: [],
    bolts: [],
    orbs: [],
    gifts: [],
    sparks: [],
    notes: [],
    stars: [],
    clock: 0,
    rockTimer: 0,
    orbTimer: 0,
    giftTimer: 0,
    shake: 0,
    combo: 1,
    comboTimer: 0,
    level: 1,
  };

  function freshShip() {
    return {
      x: FIELD_W / 2, y: FIELD_H - 100,
      vx: 0, vy: 0,
      heading: -Math.PI / 2,
      safe: SHIP_TUNING.safeSeconds,
      cooldown: 0,
      shielded: false,
    };
  }

  function freshStars() {
    const stars = [];
    for (let i = 0; i < RULES.backgroundStars; i += 1) {
      stars.push({
        x: rng.between(0, FIELD_W),
        y: rng.between(0, FIELD_H),
        size: rng.between(0.6, 2.1),
        twinkle: rng.angle(),
        drift: rng.between(0.4, 1.8),
      });
    }
    return stars;
  }

  function outline(radius) {
    const points = [];
    const count = 9;
    for (let i = 0; i < count; i += 1) {
      points.push(radius * rng.between(0.74, 1.05));
    }
    return points;
  }

  function dropRock(radius, x, y, vx, vy) {
    world.rocks.push({
      x, y, vx, vy,
      r: radius,
      big: radius >= ROCK_TUNING.splitAt,
      spin: rng.between(-1.4, 1.4),
      angle: rng.angle(),
      outline: outline(radius),
    });
  }

  function spawnRock(level) {
    const edge = rng.whole(0, 3);
    const speed = rng.between(ROCK_TUNING.slowest, ROCK_TUNING.fastest)
      * (1 + (level - 1) * 0.08);
    const big = rng.chance(0.45);
    const radius = big
      ? rng.between(ROCK_TUNING.splitAt, ROCK_TUNING.bigRadius)
      : rng.between(ROCK_TUNING.smallRadius, ROCK_TUNING.splitAt - 1);
    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    if (edge === 0) {
      x = rng.between(30, FIELD_W - 30);
      y = -radius - 4;
      vx = rng.between(-30, 30);
      vy = speed;
    } else if (edge === 1) {
      x = -radius - 4;
      y = rng.between(60, FIELD_H - 120);
      vx = speed;
      vy = rng.between(-24, 24);
    } else if (edge === 2) {
      x = FIELD_W + radius + 4;
      y = rng.between(60, FIELD_H - 120);
      vx = -speed;
      vy = rng.between(-24, 24);
    } else {
      x = rng.between(30, FIELD_W - 30);
      y = FIELD_H + radius + 4;
      vx = rng.between(-30, 30);
      vy = -speed;
    }
    dropRock(radius, x, y, vx, vy);
  }

  function spawnOrb() {
    world.orbs.push({
      x: rng.between(50, FIELD_W - 50),
      y: -20,
      vy: ORB_TUNING.sinkSpeed * rng.between(0.8, 1.3),
      phase: rng.angle(),
      wobble: rng.between(0.7, 1.7),
    });
  }

  function spawnGift() {
    world.gifts.push({
      x: rng.between(60, FIELD_W - 60),
      y: -20,
      vy: GIFT_TUNING.sinkSpeed,
      phase: rng.angle(),
    });
  }

  function spark(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.angle();
      const v = rng.between(speed * 0.3, speed);
      world.sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        maxAge: rng.between(0.35, 0.8),
        color,
        size: rng.between(1.5, 4),
      });
    }
  }

  function note(x, y, label, color) {
    world.notes.push({ x, y, label, color, age: 0 });
  }

  function reset() {
    world.ship = freshShip();
    world.rocks = [];
    world.bolts = [];
    world.orbs = [];
    world.gifts = [];
    world.sparks = [];
    world.notes = [];
    world.stars = freshStars();
    world.clock = 0;
    world.rockTimer = 0.4;
    world.orbTimer = 1.2;
    world.giftTimer = GIFT_TUNING.spawnGap;
    world.shake = 0;
    world.combo = 1;
    world.comboTimer = 0;
    world.level = 1;
    for (let i = 0; i < 5; i += 1) spawnRock(1);
  }

  // One fixed tick. `drive` carries the frame's input: { steer: {x, y},
  // firing, pointer: {x, y}, pointerActive }. Returns the events the loop
  // turns into points and sound.
  function tick(drive, level) {
    const events = {
      fired: false,
      rocksPopped: 0,
      bigPopped: 0,
      orbsTaken: 0,
      giftTaken: false,
      hurt: false,
      shieldSaved: false,
    };
    const ship = world.ship;
    world.clock += TICK;
    world.level = level;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - TICK);
    if (world.comboTimer > 0) {
      world.comboTimer -= TICK;
      if (world.comboTimer <= 0) world.combo = 1;
    }

    // --- the ship: thrust from keys, or chase the pointer while it is held.
    let ax = drive.steer.x * SHIP_TUNING.accel;
    let ay = drive.steer.y * SHIP_TUNING.accel;
    if (ax === 0 && ay === 0 && drive.pointerActive) {
      const dx = drive.pointer.x - ship.x;
      const dy = drive.pointer.y - ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 10) {
        const pull = Math.min(1, dist / 130) * SHIP_TUNING.accel;
        ax = (dx / dist) * pull;
        ay = (dy / dist) * pull;
      }
    }
    ship.vx += ax * TICK;
    ship.vy += ay * TICK;
    const drag = Math.max(0, 1 - SHIP_TUNING.dragPerSecond * TICK);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP_TUNING.topSpeed) {
      ship.vx = (ship.vx / speed) * SHIP_TUNING.topSpeed;
      ship.vy = (ship.vy / speed) * SHIP_TUNING.topSpeed;
    }
    ship.x += ship.vx * TICK;
    ship.y += ship.vy * TICK;
    if (ship.x < SHIP_TUNING.radius) { ship.x = SHIP_TUNING.radius; ship.vx = 0; }
    if (ship.x > FIELD_W - SHIP_TUNING.radius) { ship.x = FIELD_W - SHIP_TUNING.radius; ship.vx = 0; }
    if (ship.y < SHIP_TUNING.radius) { ship.y = SHIP_TUNING.radius; ship.vy = 0; }
    if (ship.y > FIELD_H - SHIP_TUNING.radius) { ship.y = FIELD_H - SHIP_TUNING.radius; ship.vy = 0; }
    if (speed > 25) ship.heading = Math.atan2(ship.vy, ship.vx);
    if (ship.safe > 0) ship.safe -= TICK;
    if (ship.cooldown > 0) ship.cooldown -= TICK;

    // --- firing: a bolt from the nose, along the heading.
    if (drive.firing && ship.cooldown <= 0) {
      ship.cooldown = SHIP_TUNING.fireGap;
      const nx = Math.cos(ship.heading);
      const ny = Math.sin(ship.heading);
      world.bolts.push({
        x: ship.x + nx * (SHIP_TUNING.radius + 6),
        y: ship.y + ny * (SHIP_TUNING.radius + 6),
        vx: nx * SHIP_TUNING.boltSpeed + ship.vx * 0.4,
        vy: ny * SHIP_TUNING.boltSpeed + ship.vy * 0.4,
        age: 0,
      });
      events.fired = true;
    }

    // --- spawning on their own clocks, quickening as the level rises.
    world.rockTimer -= TICK;
    if (world.rockTimer <= 0 && world.rocks.length < 26) {
      spawnRock(level);
      const gap = Math.max(
        ROCK_TUNING.spawnGapFloor,
        ROCK_TUNING.spawnGap - (level - 1) * 0.07,
      );
      world.rockTimer = gap * rng.between(0.7, 1.3);
    }
    world.orbTimer -= TICK;
    if (world.orbTimer <= 0) {
      spawnOrb();
      world.orbTimer = ORB_TUNING.spawnGap * rng.between(0.8, 1.25);
    }
    world.giftTimer -= TICK;
    if (world.giftTimer <= 0) {
      spawnGift();
      world.giftTimer = GIFT_TUNING.spawnGap;
    }

    // --- bolts fly straight and die off-screen.
    for (const bolt of world.bolts) {
      bolt.x += bolt.vx * TICK;
      bolt.y += bolt.vy * TICK;
      bolt.age += TICK;
    }
    world.bolts = world.bolts.filter((b) => b.age < BOLT_TUNING.maxAge
      && b.x > -20 && b.x < FIELD_W + 20 && b.y > -20 && b.y < FIELD_H + 20);

    // --- rocks drift and tumble; a bolt breaks one, big ones split in two.
    for (const rock of world.rocks) {
      rock.x += rock.vx * TICK;
      rock.y += rock.vy * TICK;
      rock.angle += rock.spin * TICK;
    }
    world.rocks = world.rocks.filter((r) => r.x > -90 && r.x < FIELD_W + 90
      && r.y > -90 && r.y < FIELD_H + 90);
    for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
      const bolt = world.bolts[i];
      let hitRock = -1;
      for (let j = 0; j < world.rocks.length; j += 1) {
        if (circleHit(bolt.x, bolt.y, BOLT_TUNING.radius, world.rocks[j].x, world.rocks[j].y, world.rocks[j].r)) {
          hitRock = j;
          break;
        }
      }
      if (hitRock === -1) continue;
      const rock = world.rocks[hitRock];
      world.rocks.splice(hitRock, 1);
      world.bolts.splice(i, 1);
      spark(rock.x, rock.y, '#ffb3c0', RULES.sparksPerBurst, 230);
      if (rock.big) {
        events.bigPopped += 1;
        note(rock.x, rock.y, `+${ROCK_TUNING.bigPoints}`, '#ffd76a');
        for (let k = 0; k < 2; k += 1) {
          const a = rng.angle();
          dropRock(
            rock.r * 0.55,
            rock.x, rock.y,
            Math.cos(a) * rng.between(60, 130),
            Math.sin(a) * rng.between(60, 130),
          );
        }
      } else {
        events.rocksPopped += 1;
        note(rock.x, rock.y, `+${ROCK_TUNING.smallPoints}`, '#ffd76a');
      }
    }

    // --- orbs sink and bob; sweeping one up pays base points times the combo.
    for (const orb of world.orbs) {
      orb.y += orb.vy * TICK;
      orb.phase += orb.wobble * TICK;
    }
    world.orbs = world.orbs.filter((o) => o.y < FIELD_H + 30);
    for (let i = world.orbs.length - 1; i >= 0; i -= 1) {
      const orb = world.orbs[i];
      const bobY = orb.y + Math.sin(orb.phase) * 7;
      if (!circleHit(ship.x, ship.y, SHIP_TUNING.radius, orb.x, bobY, ORB_TUNING.radius + 5)) continue;
      world.orbs.splice(i, 1);
      events.orbsTaken += 1;
      world.combo = Math.min(ORB_TUNING.comboCeiling, world.combo + 1);
      world.comboTimer = 4;
      spark(orb.x, bobY, '#7dffce', 12, 150);
      note(orb.x, bobY - 14, `+${ORB_TUNING.basePoints * world.combo}`, '#7dffce');
    }

    // --- shield cells drift down; one free hit each, and they stack to one.
    for (const gift of world.gifts) {
      gift.y += gift.vy * TICK;
      gift.phase += TICK * 1.4;
    }
    world.gifts = world.gifts.filter((g) => g.y < FIELD_H + 30);
    for (let i = world.gifts.length - 1; i >= 0; i -= 1) {
      const gift = world.gifts[i];
      if (!circleHit(ship.x, ship.y, SHIP_TUNING.radius, gift.x, gift.y, GIFT_TUNING.radius + 5)) continue;
      world.gifts.splice(i, 1);
      events.giftTaken = true;
      ship.shielded = true;
      spark(gift.x, gift.y, '#7db4ff', 16, 170);
      note(gift.x, gift.y - 14, 'SHIELD', '#7db4ff');
    }

    // --- a rock touching the ship costs a life, unless the shield eats it.
    if (ship.safe <= 0) {
      for (const rock of world.rocks) {
        if (!circleHit(ship.x, ship.y, SHIP_TUNING.radius - 2, rock.x, rock.y, rock.r - 2)) continue;
        if (ship.shielded) {
          ship.shielded = false;
          ship.safe = SHIP_TUNING.safeSeconds;
          world.shake = 0.3;
          spark(ship.x, ship.y, '#7db4ff', RULES.sparksPerBurst, 260);
          events.shieldSaved = true;
        } else {
          world.shake = 0.4;
          spark(ship.x, ship.y, '#ff5d73', RULES.sparksPerBurst + 8, 280);
          ship.x = FIELD_W / 2;
          ship.y = FIELD_H - 100;
          ship.vx = 0;
          ship.vy = 0;
          ship.safe = SHIP_TUNING.safeSeconds;
          world.combo = 1;
          world.comboTimer = 0;
          events.hurt = true;
        }
        break;
      }
    }

    // --- sparks and notes fade away.
    for (const s of world.sparks) {
      s.x += s.vx * TICK;
      s.y += s.vy * TICK;
      s.vx *= 0.985;
      s.vy *= 0.985;
      s.age += TICK;
    }
    world.sparks = world.sparks.filter((s) => s.age < s.maxAge);
    for (const n of world.notes) {
      n.y -= 30 * TICK;
      n.age += TICK;
    }
    world.notes = world.notes.filter((n) => n.age < 1);

    return events;
  }

  return { reset, tick, world, spark, note };
}
