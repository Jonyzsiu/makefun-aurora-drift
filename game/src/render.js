// Aurora Drift — everything the player sees: the aurora sea, the starfield,
// the skiff and its wake, motes, rocks, particles, the HUD (score at the top,
// lives in the top-left corner, wave in the top-right), and the title, pause
// and game-over screens. Canvas 2D only, no image assets: every sprite is
// drawn, so the look is the code.

import { CONFIG as C } from './config.js';

export function makeRenderer(canvas, rng) {
  const ctx = canvas.getContext('2d');

  // A fixed starfield, laid out once from the seeded stream.
  const stars = [];
  for (let i = 0; i < C.STAR_COUNT; i++) {
    stars.push({
      x: rng.range(0, C.VIEW_W),
      y: rng.range(0, C.VIEW_H),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
      speed: rng.range(0.5, 2),
    });
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, C.VIEW_H);
    sky.addColorStop(0, '#070a24');
    sky.addColorStop(0.55, '#0a1030');
    sky.addColorStop(1, '#12082e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);

    // Aurora bands: slow sine ribbons in teal and violet.
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      const baseY = 90 + band * 150;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= C.VIEW_W; x += 24) {
        const y = baseY + Math.sin(x / 180 + time * 0.4 + band * 2.1) * 34
          + Math.sin(x / 61 - time * 0.23 + band) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(C.VIEW_W, baseY + 90);
      ctx.lineTo(0, baseY + 90);
      ctx.closePath();
      ctx.fillStyle = band === 0
        ? 'rgba(45, 226, 190, 0.07)'
        : band === 1 ? 'rgba(124, 92, 255, 0.06)' : 'rgba(64, 224, 255, 0.05)';
      ctx.fill();
    }

    for (const star of stars) {
      const alpha = 0.35 + 0.35 * Math.sin(time * star.speed + star.twinkle);
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle = '#cfe9ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSkiff(p, time) {
    // Light wake.
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      const alpha = (i / p.trail.length) * 0.35;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#7df9ff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3 + i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Blink while invulnerable after a hit or a dash.
    if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) return;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle + Math.PI / 2);
    // A soft glow so the skiff reads at a glance against the dark sea.
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 16;
    // Hull: a slim sail-skiff with a glowing lantern at its bow.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2de2be';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(0, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMote(mote, time) {
    const y = mote.y + Math.sin(mote.phase) * 8;
    const glow = 0.55 + 0.35 * Math.sin(time * 3 + mote.phase);
    ctx.save();
    ctx.globalAlpha = glow;
    ctx.fillStyle = `hsl(${mote.hue}, 95%, 68%)`;
    ctx.shadowColor = `hsl(${mote.hue}, 95%, 60%)`;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    // A four-point spark.
    ctx.moveTo(mote.x, y - 11);
    ctx.quadraticCurveTo(mote.x + 3, y - 3, mote.x + 11, y);
    ctx.quadraticCurveTo(mote.x + 3, y + 3, mote.x, y + 11);
    ctx.quadraticCurveTo(mote.x - 3, y + 3, mote.x - 11, y);
    ctx.quadraticCurveTo(mote.x - 3, y - 3, mote.x, y - 11);
    ctx.fill();
    ctx.restore();
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.spinner ? '#3a2b52' : '#2c2140';
    ctx.strokeStyle = rock.spinner ? '#b07dff' : '#ff5d7a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const points = 7;
    for (let i = 0; i <= points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const r = rock.radius * (i % 2 === 0 ? 1 : 0.78);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // A hot core so the threat reads at a glance.
    ctx.fillStyle = rock.spinner ? '#b07dff' : '#ff5d7a';
    ctx.beginPath();
    ctx.arc(0, 0, rock.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state) {
    // Score, top centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6cf';
    ctx.font = '700 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(state.score).padStart(6, '0'), C.VIEW_W / 2, 44);
    ctx.fillStyle = '#8fd8e8';
    ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('S C O R E', C.VIEW_W / 2, 62);

    // Chain multiplier under the score.
    if (state.chain > 1) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 16px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(`CHAIN x${state.chain}`, C.VIEW_W / 2, 86);
    }

    // Lives (lanterns) in the top-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fd8e8';
    ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('LIVES', 20, 30);
    for (let i = 0; i < C.PLAYER_LIVES; i++) {
      const x = 24 + i * 26;
      const y = 46;
      ctx.fillStyle = i < state.lives ? '#ffd76a' : 'rgba(255, 215, 106, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < state.lives ? '#fff6cf' : 'rgba(255, 246, 207, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fd8e8';
    ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('WAVE', C.VIEW_W - 20, 30);
    ctx.fillStyle = '#fff6cf';
    ctx.font = '700 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(state.wave), C.VIEW_W - 20, 58);

    // Dash cooldown pip, bottom-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fd8e8';
    ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('DASH [SPACE]', 20, C.VIEW_H - 44);
    const ready = state.dashReady;
    ctx.fillStyle = 'rgba(125, 249, 255, 0.25)';
    ctx.fillRect(20, C.VIEW_H - 36, 120, 8);
    ctx.fillStyle = ready ? '#7df9ff' : '#3a7d8c';
    ctx.fillRect(20, C.VIEW_H - 36, 120 * state.dashFraction, 8);

    // Best score, bottom-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fd8e8';
    ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`BEST ${String(state.best).padStart(6, '0')}`, C.VIEW_W - 20, C.VIEW_H - 44);
  }

  function panel(text, sub, color) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5, 6, 15, 0.62)';
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    ctx.fillStyle = color;
    ctx.font = '800 58px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(text, C.VIEW_W / 2, C.VIEW_H / 2 - 40);
    ctx.fillStyle = '#dfefff';
    ctx.font = '400 19px "Trebuchet MS", Verdana, sans-serif';
    const lines = sub.split('\n');
    lines.forEach((line, i) => {
      ctx.fillText(line, C.VIEW_W / 2, C.VIEW_H / 2 + 6 + i * 28);
    });
    ctx.restore();
  }

  return {
    draw(state) {
      const { field, time } = state;
      ctx.save();
      if (field.shake > 0) {
        // Deterministic shake: a sine wobble off the clock, never Math.random().
        const mag = field.shake * 22;
        ctx.translate(
          Math.sin(time * 91.7) * mag,
          Math.cos(time * 113.3) * mag,
        );
      }
      drawBackground(time);
      for (const mote of field.motes) drawMote(mote, time);
      for (const rock of field.rocks) drawRock(rock);
      for (const part of field.particles) {
        ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
        ctx.fillStyle = part.color;
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (state.mode === 'playing' || state.mode === 'paused') {
        drawSkiff(field.player, time);
      }
      // Score popups.
      ctx.textAlign = 'center';
      for (const pop of field.popups) {
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      if (state.mode === 'playing' || state.mode === 'paused') {
        drawHud(state);
      }
      if (field.waveBanner > 0 && state.mode === 'playing') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, field.waveBanner);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#7df9ff';
        ctx.font = '800 44px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(field.waveBannerText, C.VIEW_W / 2, 150);
        ctx.fillStyle = '#ffd76a';
        ctx.font = '600 17px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(`+${C.WAVE_CLEAR_BONUS} WAVE BONUS`, C.VIEW_W / 2, 182);
        ctx.restore();
      }
      ctx.restore();

      if (state.mode === 'title') {
        panel(
          'AURORA DRIFT',
          'Ride the aurora. Catch the sparks, dodge the gloom rocks.\n'
          + 'Arrows / WASD or mouse to steer  •  SPACE or click to dash\n'
          + 'Graze a rock for bonus  •  Chain sparks to raise your multiplier\n\n'
          + 'Press ENTER or click to set sail',
          '#7df9ff',
        );
      } else if (state.mode === 'paused') {
        panel('PAUSED', 'Press P to keep sailing', '#fff6cf');
      } else if (state.mode === 'gameover') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(5, 6, 15, 0.78)';
        ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
        ctx.fillStyle = '#ff5d7a';
        ctx.font = '800 52px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText('THE LIGHT WENT OUT', C.VIEW_W / 2, 210);
        ctx.fillStyle = '#dfefff';
        ctx.font = '400 19px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(state.deathReason, C.VIEW_W / 2, 252);
        ctx.fillStyle = '#fff6cf';
        ctx.font = '700 40px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(`FINAL SCORE  ${String(state.score).padStart(6, '0')}`, C.VIEW_W / 2, 330);
        ctx.fillStyle = '#8fd8e8';
        ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(`WAVE ${state.wave}  •  BEST ${String(state.best).padStart(6, '0')}`, C.VIEW_W / 2, 368);
        if (state.score >= state.best && state.score > 0) {
          ctx.fillStyle = '#ffd76a';
          ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
          ctx.fillText('★ NEW BEST ★', C.VIEW_W / 2, 402);
        }
        ctx.fillStyle = '#dfefff';
        ctx.font = '400 19px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText('Press R or click to sail again', C.VIEW_W / 2, 452);
        ctx.restore();
      }
    },
  };
}
