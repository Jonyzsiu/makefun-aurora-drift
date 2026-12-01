// Controls for Aurora Drift: keyboard (arrows or WASD to thrust, Space to
// fire, Enter to start, P to pause, M to mute, R to restart) plus pointer.
// The pointer steers by dragging: hold and the ship chases your finger or
// mouse, and holding also fires. Every press is edge-triggered — the game
// consumes it once through consume(), so a single tap never double-fires.

const MOVE_CODES = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
  ArrowRight: 'east', KeyD: 'east',
};
const FIRE_CODES = { Space: 'fire', KeyZ: 'fire', KeyJ: 'fire' };
const PRESS_CODES = {
  Enter: 'confirm', KeyR: 'restart', KeyP: 'pause', KeyM: 'mute',
};

export function createControls(canvas) {
  const held = new Set();
  const edges = new Set();
  const pointer = { x: 0, y: 0, down: false, tapped: false, seen: false };

  function trackPointer(event) {
    const box = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) * canvas.width) / Math.max(1, box.width);
    pointer.y = ((event.clientY - box.top) * canvas.height) / Math.max(1, box.height);
    pointer.seen = true;
  }

  function onDown(event) {
    const move = MOVE_CODES[event.code];
    if (move) {
      if (!event.repeat) edges.add(move);
      held.add(move);
      event.preventDefault();
      return;
    }
    if (FIRE_CODES[event.code]) {
      held.add('fire');
      edges.add('fire');
      event.preventDefault();
      return;
    }
    const press = PRESS_CODES[event.code];
    if (press) {
      if (!event.repeat) edges.add(press);
      event.preventDefault();
    }
  }

  function onUp(event) {
    const move = MOVE_CODES[event.code];
    if (move) held.delete(move);
    if (FIRE_CODES[event.code]) held.delete('fire');
  }

  function onPointerDown(event) {
    trackPointer(event);
    pointer.down = true;
    pointer.tapped = true;
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (pointer.down) trackPointer(event);
  }

  function onPointerUp() {
    pointer.down = false;
  }

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    pointer,
    // Steering as a unit vector (or zero when nothing is held).
    vector() {
      const x = (held.has('east') ? 1 : 0) - (held.has('west') ? 1 : 0);
      const y = (held.has('south') ? 1 : 0) - (held.has('north') ? 1 : 0);
      const length = Math.sqrt(x * x + y * y);
      if (length === 0) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    firing() {
      return held.has('fire') || pointer.down;
    },
    isDown(name) {
      return held.has(name);
    },
    // Take one edge press if it happened since the last frame.
    consume(name) {
      if (!edges.has(name)) return false;
      edges.delete(name);
      return true;
    },
    // Drop all pending edge presses; call once per frame after reading them.
    flush() {
      edges.clear();
      pointer.tapped = false;
    },
  };
}
