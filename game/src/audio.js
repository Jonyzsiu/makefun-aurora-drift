// Sound for Aurora Drift: every effect is synthesised with WebAudio, no
// audio files and no network. The context is created on the first gesture
// (browsers stay silent until then) and every effect is wrapped so a missing
// or blocked audio device can never break the game.

export function createSound() {
  let context = null;
  let bus = null;
  let silenced = false;

  function open() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      bus = context.createGain();
      bus.gain.value = 0.32;
      bus.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function blip(freq, span, shape, loud, slideTo) {
    if (!context || silenced) return;
    try {
      const at = context.currentTime;
      const osc = context.createOscillator();
      const amp = context.createGain();
      osc.type = shape;
      osc.frequency.setValueAtTime(freq, at);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), at + span);
      amp.gain.setValueAtTime(loud, at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + span);
      osc.connect(amp);
      amp.connect(bus);
      osc.start(at);
      osc.stop(at + span + 0.03);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function crash(span, loud) {
    if (!context || silenced) return;
    try {
      const at = context.currentTime;
      const len = Math.max(1, Math.floor(context.sampleRate * span));
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = context.createBufferSource();
      src.buffer = buffer;
      const amp = context.createGain();
      amp.gain.setValueAtTime(loud, at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + span);
      const tone = context.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 900;
      src.connect(tone);
      tone.connect(amp);
      amp.connect(bus);
      src.start(at);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    // Call from any gesture so later effects have a live context.
    wake() {
      if (!open()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
    },
    setSilenced(value) {
      silenced = value;
    },
    get silenced() {
      return silenced;
    },
    shoot() {
      blip(880, 0.08, 'square', 0.05, 320);
    },
    burst(big) {
      crash(big ? 0.5 : 0.28, big ? 0.3 : 0.18);
      blip(big ? 160 : 220, 0.25, 'sawtooth', 0.12, 55);
    },
    orb(combo) {
      const root = 620 * Math.pow(2, Math.min(combo, 8) / 12);
      blip(root, 0.1, 'sine', 0.16);
      blip(root * 1.5, 0.14, 'sine', 0.1);
    },
    shield() {
      blip(392, 0.14, 'triangle', 0.14);
      blip(587, 0.2, 'triangle', 0.12);
    },
    hurt() {
      blip(150, 0.3, 'sawtooth', 0.2, 60);
      crash(0.25, 0.22);
    },
    level() {
      [523, 659, 784].forEach((f) => blip(f, 0.22, 'triangle', 0.12));
    },
    over() {
      [392, 311, 233, 175].forEach((f) => blip(f, 0.38, 'triangle', 0.13));
    },
  };
}
