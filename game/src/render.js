// Aurora Drift — everything on screen, drawn with Canvas 2D and nothing
// else. The painter takes a plain view object — the world, the screen name,
// the score, lives, combo, level and best — and paints one frame of it. It
// owns no game state, so the same view always paints the same frame.

import { FIELD_W, FIELD_H, SHIP_TUNING, BOLT_TUNING, ORB_TUNING, GIFT_TUNING, PALETTE, RULES } from './config.js';

const FONT = '"Avenir Next", "Segoe UI", Verdana, sans-serif';

function padScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');

  function paintSky(time, stars) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // Three aurora ribbons: slow sine bands in teal, violet and pink.
    for (let band = 0; band < 3; band += 1) {
      const base = 70 + band * 160;
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= FIELD_W; x += 20) {
        const y = base
          + Math.sin(x / 170 + time * 0.35 + band * 2.2) * 30
          + Math.sin(x / 57 - time * 0.21 + band * 1.3) * 11;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(FIELD_W, base + 110);
      ctx.lineTo(0, base + 110);
      ctx.closePath();
      ctx.fillStyle = `${PALETTE.auroraTints[band]}0.08)`;
      ctx.fill();
    }

    for (const star of stars) {
      const glow = 0.3 + 0.4 * Math.sin(time * star.drift + star.twinkle);
      ctx.globalAlpha = Math.max(0.12, glow);
      ctx.fillStyle = '#d6ecff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function paintRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    const count = rock.outline.length;
    for (let i = 0; i <= count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const r = rock.outline[i % count];
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.rockFace;
    ctx.fill();
    ctx.strokeStyle = PALETTE.rockShade;
    ctx.lineWidth = 2;
    ctx.stroke();
    // A glowing core so the threat reads at a glance.
    ctx.fillStyle = PALETTE.rockCore;
    ctx.beginPath();
    ctx.arc(0, 0, rock.r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintOrb(orb, time) {
    const y = orb.y + Math.sin(orb.phase) * 7;
    const pulse = 0.6 + 0.35 * Math.sin(time * 3 + orb.phase);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = PALETTE.orbGlow;
    ctx.shadowColor = PALETTE.orbGlow;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(orb.x, y, ORB_TUNING.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.orbCore;
    ctx.beginPath();
    ctx.arc(orb.x, y, ORB_TUNING.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintGift(gift, time) {
    const y = gift.y + Math.sin(gift.phase) * 5;
    const pulse = 0.65 + 0.3 * Math.sin(time * 2.4 + gift.phase);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.translate(gift.x, y);
    ctx.rotate(Math.sin(time + gift.phase) * 0.2);
    ctx.strokeStyle = PALETTE.giftGlow;
    ctx.shadowColor = PALETTE.giftGlow;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * GIFT_TUNING.radius;
      const yy = Math.sin(a) * GIFT_TUNING.radius;
      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#eaf3ff';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 0, 1);
    ctx.restore();
  }

  function paintShip(ship, time) {
    // Blink while the post-hit shield is up.
    if (ship.safe > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);
    // Engine flame: a flickering triangle behind the dart.
    const flame = 12 + Math.sin(time * 31) * 4;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-10 - flame, 0);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = PALETTE.hull;
    ctx.shadowBlur = 15;
    ctx.fillStyle = PALETTE.hull;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-11, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-11, -10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hullHot;
    ctx.beginPath();
    ctx.arc(4, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (ship.shielded) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 180, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, SHIP_TUNING.radius + 8 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function paintHud(view) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 32px ${FONT}`;
    ctx.fillText(padScore(view.score), FIELD_W / 2, 42);
    ctx.fillStyle = PALETTE.faintInk;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('S C O R E', FIELD_W / 2, 60);

    if (view.combo > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`COMBO x${view.combo}`, FIELD_W / 2, 84);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.faintInk;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('LIVES', 20, 28);
    for (let i = 0; i < RULES.startLives; i += 1) {
      ctx.fillStyle = i < view.lives ? PALETTE.gold : 'rgba(255, 215, 106, 0.16)';
      ctx.beginPath();
      ctx.arc(26 + i * 26, 44, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.faintInk;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('LEVEL', FIELD_W - 20, 28);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(String(view.level), FIELD_W - 20, 54);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.faintInk;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`BEST ${padScore(view.best)}${view.muted ? '  •  MUTED' : ''}`, FIELD_W - 20, FIELD_H - 16);
    ctx.textAlign = 'left';
    ctx.fillText('ARROWS / WASD MOVE  •  SPACE FIRE  •  P PAUSE', 20, FIELD_H - 16);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 5, 16, 0.66)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(title, FIELD_W / 2, FIELD_H / 2 - 42);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `400 18px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD_W / 2, FIELD_H / 2 + 4 + i * 28);
    });
  }

  return {
    paint(view) {
      const { world, time } = view;
      ctx.save();
      if (world.shake > 0) {
        const mag = world.shake * 20;
        ctx.translate(Math.sin(time * 89.3) * mag, Math.cos(time * 109.7) * mag);
      }
      paintSky(time, world.stars);
      for (const orb of world.orbs) paintOrb(orb, time);
      for (const gift of world.gifts) paintGift(gift, time);
      for (const rock of world.rocks) paintRock(rock);
      ctx.fillStyle = PALETTE.bolt;
      for (const bolt of world.bolts) {
        ctx.beginPath();
        ctx.arc(bolt.x, bolt.y, BOLT_TUNING.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const s of world.sparks) {
        ctx.globalAlpha = Math.max(0, 1 - s.age / s.maxAge);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (view.screen === 'play' || view.screen === 'paused') paintShip(world.ship, time);
      ctx.textAlign = 'center';
      for (const n of world.notes) {
        ctx.globalAlpha = Math.max(0, 1 - n.age);
        ctx.fillStyle = n.color;
        ctx.font = `700 16px ${FONT}`;
        ctx.fillText(n.label, n.x, n.y);
      }
      ctx.globalAlpha = 1;
      if (view.screen === 'play' || view.screen === 'paused') paintHud(view);
      ctx.restore();

      if (view.screen === 'title') {
        overlay('AURORA DRIFT', [
          'Fly the belt. Blast the rocks, sweep up the aurora orbs,',
          'chain them into a combo — and catch the shield cell when it falls.',
          '',
          'Arrows / WASD or drag to steer  •  Space or hold to fire',
          'P pauses  •  M mutes  •  R restarts after the run ends',
          '',
          'Press Enter or click to launch',
        ], PALETTE.hull);
      } else if (view.screen === 'paused') {
        overlay('PAUSED', ['Press P to keep flying'], PALETTE.ink);
      } else if (view.screen === 'over') {
        ctx.fillStyle = 'rgba(3, 5, 16, 0.78)';
        ctx.fillRect(0, 0, FIELD_W, FIELD_H);
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.alarm;
        ctx.font = `800 50px ${FONT}`;
        ctx.fillText('ADRIFT NO MORE', FIELD_W / 2, 190);
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `400 18px ${FONT}`;
        ctx.fillText(view.reason, FIELD_W / 2, 232);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `800 38px ${FONT}`;
        ctx.fillText(`FINAL  ${padScore(view.score)}`, FIELD_W / 2, 310);
        ctx.fillStyle = PALETTE.faintInk;
        ctx.font = `600 17px ${FONT}`;
        ctx.fillText(`LEVEL ${view.level}  •  BEST ${padScore(view.best)}`, FIELD_W / 2, 348);
        if (view.score >= view.best && view.score > 0) {
          ctx.fillStyle = PALETTE.gold;
          ctx.font = `800 20px ${FONT}`;
          ctx.fillText('★ NEW BEST ★', FIELD_W / 2, 384);
        }
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `400 18px ${FONT}`;
        ctx.fillText('Press R or click to fly again', FIELD_W / 2, 436);
      }
    },
  };
}
