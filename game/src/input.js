// Aurora Drift — keyboard, mouse and touch input. The game reads only this
// module's snapshot each frame: which directions are held, where the pointer
// is, and which actions were just pressed (edge-triggered, consumed by the
// caller so one press never fires twice).

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, active: false, down: false, clicked: false };
  let hadPointer = false;

  const ACTION_KEYS = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'dash',
    Enter: 'start',
    KeyR: 'restart',
    KeyP: 'pause',
    KeyM: 'mute',
  };

  function onKeyDown(event) {
    const action = ACTION_KEYS[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(event) {
    const action = ACTION_KEYS[event.code];
    if (action) keys.delete(action);
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    pointer.x = (event.clientX - rect.left) * scaleX;
    pointer.y = (event.clientY - rect.top) * scaleY;
    pointer.active = true;
    hadPointer = true;
  }
  function onPointerDown(event) {
    onPointerMove(event);
    pointer.down = true;
    pointer.clicked = true;
  }
  function onPointerUp() {
    pointer.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // Steering vector from held keys, normalised (-1..1 on each axis).
    steer() {
      const x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      const y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    get pointer() {
      return pointer;
    },
    get usingPointer() {
      return hadPointer && pointer.active;
    },
    // True while the key/action is held down.
    held(action) {
      return keys.has(action);
    },
    // True once for the frame just after the press; call take() to consume.
    take(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    // Clear edge presses (called at the end of each frame).
    endFrame() {
      pressed.clear();
      pointer.clicked = false;
    },
  };
}
