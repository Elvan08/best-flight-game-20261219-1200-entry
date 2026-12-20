// Keyboard and mouse for the Posthorn. Arrow keys (or WASD) fly the plane,
// Shift/Ctrl work the throttle, G drops the gear, and dragging the mouse
// steers like a stick for pilots who prefer it. On the title screen Q/E
// leaf through the 36-route catalogue and F cycles the three refits.
// P pauses, M mutes, Enter starts and restarts. The module only reports
// intent — flight-model.js decides what the aeroplane does with it.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = {
    mouseSteer: null, // { pitch, roll } while dragging, else null
    gearQueued: false,
  };

  const FLY_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight',
    'ControlLeft', 'ControlRight', 'Space',
  ]);

  window.addEventListener('keydown', (event) => {
    if (FLY_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyG') state.gearQueued = true;
    if (event.code === 'KeyQ') hooks.onSelectRoute?.(-1);
    if (event.code === 'KeyE') hooks.onSelectRoute?.(1);
    if (event.code === 'KeyF') hooks.onSelectRefit?.();
    if (event.code === 'Digit1') hooks.onSelectRefit?.(0);
    if (event.code === 'Digit2') hooks.onSelectRefit?.(1);
    if (event.code === 'Digit3') hooks.onSelectRefit?.(2);
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyM') hooks.onMute();
    if (event.code === 'Enter' || event.code === 'Space') hooks.onConfirm();
    hooks.onGesture();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  // Mouse stick: press and drag — up/down is pitch, left/right is bank,
  // exactly like pushing a real stick around.
  let dragStart = null;
  canvas.addEventListener('pointerdown', (event) => {
    dragStart = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    hooks.onGesture();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    const dx = (event.clientX - dragStart.x) / 170;
    const dy = (event.clientY - dragStart.y) / 170;
    state.mouseSteer = {
      roll: Math.max(-1, Math.min(1, dx)),
      pitch: Math.max(-1, Math.min(1, -dy)), // drag up = nose up
    };
  });
  const endDrag = () => {
    dragStart = null;
    state.mouseSteer = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Scroll wheel trims the throttle, for fine approach work.
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    hooks.onWheelThrottle(event.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  return {
    /** One frame of control intent for flight-model.stepPlane. */
    read() {
      let pitch = 0;
      let roll = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
      if (state.mouseSteer) {
        pitch = state.mouseSteer.pitch;
        roll = state.mouseSteer.roll;
      }
      let throttleDelta = 0;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
      if (keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 1;
      const gearToggle = state.gearQueued;
      state.gearQueued = false;
      return { pitch, roll, throttleDelta, gearToggle, brake: keys.has('KeyB') };
    },
  };
}
