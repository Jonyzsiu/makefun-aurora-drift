// Aurora Drift — all sound is synthesised live with WebAudio: no audio
// files, no network. A tiny square/triangle blip kit plus a slow arpeggio
// that drifts with the wave number. Created lazily on the first user gesture
// (browsers block audio before that) and silent when muted or unavailable.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  // A minor-pentatonic ladder the arpeggio walks; the wave shifts its root.
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ctx || muted) return;
    try {
      const start = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function startMusic(wave) {
    if (!ctx || musicTimer) return;
    const root = 220 * Math.pow(2, ((wave - 1) % 4) / 12);
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const step = SCALE[musicStep % SCALE.length];
      musicStep += 1;
      tone(root * Math.pow(2, step / 12), 0.5, 'triangle', 0.05);
      if (musicStep % 4 === 0) tone(root / 2, 0.9, 'sine', 0.06);
    }, 320);
  }

  return {
    // Call from any user gesture; also starts the music bed.
    unlock(wave = 1) {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      startMusic(wave);
    },
    setMuted(value) {
      muted = value;
    },
    get isMuted() {
      return muted;
    },
    pickup(chain) {
      const base = 660 * Math.pow(2, (chain - 1) * 2 / 12);
      tone(base, 0.12, 'sine', 0.18);
      tone(base * 1.5, 0.16, 'sine', 0.12, 0.05);
    },
    graze() {
      tone(1180, 0.07, 'square', 0.06);
    },
    dash() {
      tone(300, 0.18, 'sawtooth', 0.1);
      tone(520, 0.2, 'sawtooth', 0.07, 0.04);
    },
    hit() {
      tone(140, 0.3, 'sawtooth', 0.22);
      tone(70, 0.4, 'square', 0.16, 0.05);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.25, 'triangle', 0.14, i * 0.09));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.4, 'triangle', 0.14, i * 0.16));
    },
  };
}
