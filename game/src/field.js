// Aurora Drift — the playfield: the skiff, the motes you collect, the rocks
// you dodge, and the particles that make every pickup and hit feel real.
// All motion is stepped in fixed 1/60s ticks, so the sim is deterministic:
// same seed plus same inputs always replays the same field.

import { CONFIG as C } from './config.js';

export function makeField(rng) {
  const field = {
    player: null,
    motes: [],
    rocks: [],
    particles: [],
    popups: [],
    wave: 1,
    waveMotesCollected: 0,
    waveBanner: 0,
    waveBannerText: '',
    shake: 0,
    time: 0,

    reset() {
      this.player = {
        x: C.VIEW_W / 2, y: C.VIEW_H - 110,
        vx: 0, vy: 0, angle: -Math.PI / 2,
        invuln: C.RESPAWN_SAFE_SECONDS,
        dashTime: 0, dashCooldown: 0, dashDirX: 0, dashDirY: -1,
        trail: [],
      };
      this.motes = [];
      this.rocks = [];
      this.particles = [];
      this.popups = [];
      this.wave = 1;
      this.waveMotesCollected = 0;
      this.waveBanner = 0;
      this.shake = 0;
      this.time = 0;
      this.spawnWave(1);
    },

    // Lay out one wave: motes to collect and rocks to dodge, all placed by
    // the seeded stream. Rocks drift in from the top and right edges.
    spawnWave(wave) {
      const speed = 1 + (wave - 1) * 0.08;
      const rockCount = Math.min(
        C.ROCK_BASE_COUNT + (wave - 1) * C.ROCK_PER_WAVE,
        C.ROCK_MAX_COUNT,
      );
      for (let i = 0; i < C.MOTES_PER_WAVE; i++) {
        this.motes.push({
          x: rng.range(50, C.VIEW_W - 50),
          y: rng.range(60, C.VIEW_H - 180),
          phase: rng.range(0, Math.PI * 2),
          wobble: rng.range(0.6, 1.6),
          drift: rng.range(C.MOTE_DRIFT_MIN, C.MOTE_DRIFT_MAX) * speed,
          hue: rng.pick([48, 190, 320]),
          taken: false,
        });
      }
      for (let i = 0; i < rockCount; i++) {
        const fromTop = rng.next() < 0.6;
        const spinner = rng.next() < C.SPINNER_FRACTION;
        this.rocks.push({
          x: fromTop ? rng.range(30, C.VIEW_W - 30) : C.VIEW_W + 30,
          y: fromTop ? -30 : rng.range(80, C.VIEW_H - 120),
          vx: fromTop
            ? rng.range(-30, 30)
            : -rng.range(C.ROCK_SPEED_MIN, C.ROCK_SPEED_MAX) * speed,
          vy: fromTop
            ? rng.range(C.ROCK_SPEED_MIN, C.ROCK_SPEED_MAX) * speed
            : rng.range(-20, 20),
          radius: rng.range(C.ROCK_RADIUS_MIN, C.ROCK_RADIUS_MAX),
          spin: rng.range(-1.6, 1.6),
          angle: rng.range(0, Math.PI * 2),
          spinner,
          wobblePhase: rng.range(0, Math.PI * 2),
          wobbleSpeed: rng.range(1.2, 2.6),
          grazed: false,
        });
      }
    },

    burst(x, y, color, count, speed = 160) {
      for (let i = 0; i < count; i++) {
        const angle = rng.range(0, Math.PI * 2);
        const v = rng.range(speed * 0.3, speed);
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
          life: rng.range(0.35, 0.8), maxLife: 0.8,
          color, size: rng.range(1.5, 4),
        });
      }
    },

    popup(x, y, text, color) {
      this.popups.push({ x, y, text, color, life: 1.0 });
    },

    // One fixed tick of the world. Returns events the main loop turns into
    // score, sound and state changes: { picked, grazed, hit, waveClear, dash }.
    step(steer, pointer, pointerActive, dashPressed) {
      const dt = 1 / 60;
      const events = { picked: 0, grazed: 0, hit: false, waveClear: false, dash: false };
      const p = this.player;
      this.time += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
      if (this.waveBanner > 0) this.waveBanner -= dt;

      // --- steering: keys, or chase the pointer when the mouse is in play.
      let ax = 0;
      let ay = 0;
      if (steer.x !== 0 || steer.y !== 0) {
        ax = steer.x * C.PLAYER_ACCEL;
        ay = steer.y * C.PLAYER_ACCEL;
      } else if (pointerActive) {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          const pull = Math.min(1, dist / 120) * C.PLAYER_ACCEL;
          ax = (dx / dist) * pull;
          ay = (dy / dist) * pull;
        }
      }

      // --- dash: a burst in the current facing, with a cooldown.
      if (dashPressed && p.dashCooldown <= 0 && p.dashTime <= 0) {
        const dirX = ax !== 0 || ay !== 0
          ? ax / Math.hypot(ax, ay)
          : Math.cos(p.angle);
        const dirY = ax !== 0 || ay !== 0
          ? ay / Math.hypot(ax, ay)
          : Math.sin(p.angle);
        p.dashDirX = dirX;
        p.dashDirY = dirY;
        p.dashTime = C.DASH_SECONDS;
        p.dashCooldown = C.DASH_COOLDOWN_SECONDS + C.DASH_SECONDS;
        p.invuln = Math.max(p.invuln, C.DASH_INVULN_SECONDS);
        this.burst(p.x, p.y, '#7df9ff', 10, 120);
        events.dash = true;
      }
      if (p.dashCooldown > 0) p.dashCooldown -= dt;

      if (p.dashTime > 0) {
        p.dashTime -= dt;
        p.vx = p.dashDirX * C.DASH_SPEED;
        p.vy = p.dashDirY * C.DASH_SPEED;
      } else {
        p.vx += ax * dt;
        p.vy += ay * dt;
        const drag = Math.max(0, 1 - C.PLAYER_DRAG * dt);
        p.vx *= drag;
        p.vy *= drag;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > C.PLAYER_MAX_SPEED) {
          p.vx = (p.vx / speed) * C.PLAYER_MAX_SPEED;
          p.vy = (p.vy / speed) * C.PLAYER_MAX_SPEED;
        }
      }
      p.x = Math.min(C.VIEW_W - C.PLAYER_RADIUS, Math.max(C.PLAYER_RADIUS, p.x + p.vx * dt));
      p.y = Math.min(C.VIEW_H - C.PLAYER_RADIUS, Math.max(C.PLAYER_RADIUS, p.y + p.vy * dt));
      if (Math.hypot(p.vx, p.vy) > 20) p.angle = Math.atan2(p.vy, p.vx);
      if (p.invuln > 0) p.invuln -= dt;

      // Trail: the skiff's light wake, kept short.
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 14) p.trail.shift();

      // --- motes drift and bob; collecting one pays the chain multiplier.
      for (const mote of this.motes) {
        if (mote.taken) continue;
        mote.y += mote.drift * dt * 0.2;
        mote.phase += dt * mote.wobble;
        if (mote.y > C.VIEW_H + 20) {
          mote.y = -20;
          mote.x = rng.range(50, C.VIEW_W - 50);
        }
        const dx = p.x - mote.x;
        const dy = p.y - (mote.y + Math.sin(mote.phase) * 8);
        if (Math.hypot(dx, dy) < C.PLAYER_RADIUS + C.MOTE_RADIUS + 4) {
          mote.taken = true;
          events.picked += 1;
          this.waveMotesCollected += 1;
          this.burst(mote.x, mote.y, '#ffd76a', 12, 140);
        }
      }
      this.motes = this.motes.filter((m) => !m.taken);

      // --- wave complete: every mote gathered, bonus and a fresh wave.
      if (this.waveMotesCollected >= C.MOTES_PER_WAVE) {
        events.waveClear = true;
        this.wave += 1;
        this.waveMotesCollected = 0;
        this.waveBanner = C.WAVE_BANNER_SECONDS;
        this.waveBannerText = `WAVE ${this.wave}`;
        this.spawnWave(this.wave);
      }

      // --- rocks drift, spin, and (spinners) weave. A touch ends a life.
      for (const rock of this.rocks) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.angle += rock.spin * dt;
        if (rock.spinner) {
          rock.wobblePhase += rock.wobbleSpeed * dt;
          rock.x += Math.sin(rock.wobblePhase) * 34 * dt;
        }
        if (rock.x < -50 || rock.x > C.VIEW_W + 60 || rock.y > C.VIEW_H + 60) {
          const fromTop = rng.next() < 0.6;
          rock.x = fromTop ? rng.range(30, C.VIEW_W - 30) : C.VIEW_W + 30;
          rock.y = fromTop ? -30 : rng.range(80, C.VIEW_H - 120);
          rock.grazed = false;
        }
        const dist = Math.hypot(p.x - rock.x, p.y - rock.y);
        if (p.invuln <= 0 && dist < C.PLAYER_RADIUS + rock.radius - 2) {
          events.hit = true;
          this.shake = C.SHAKE_SECONDS;
          this.burst(p.x, p.y, '#ff5d7a', C.PARTICLE_BURST, 260);
          p.invuln = C.HIT_INVULN_SECONDS;
          p.x = C.VIEW_W / 2;
          p.y = C.VIEW_H - 110;
          p.vx = 0;
          p.vy = 0;
        } else if (!rock.grazed && p.invuln <= 0
          && dist < C.PLAYER_RADIUS + rock.radius + C.GRAZE_RADIUS) {
          rock.grazed = true;
          events.grazed += 1;
          this.popup(p.x, p.y - 26, 'GRAZE!', '#7df9ff');
        }
      }

      // --- particles and popups age out.
      for (const part of this.particles) {
        part.x += part.vx * dt;
        part.y += part.vy * dt;
        part.vx *= 0.98;
        part.vy *= 0.98;
        part.life -= dt;
      }
      this.particles = this.particles.filter((part) => part.life > 0);
      for (const pop of this.popups) {
        pop.y -= 34 * dt;
        pop.life -= dt;
      }
      this.popups = this.popups.filter((pop) => pop.life > 0);

      return events;
    },
  };
  return field;
}
