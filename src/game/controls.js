/**
 * Effortless unified input controller for Papertale.
 * Combines smooth keyboard steering (WASD / Arrow keys + Space/Shift breeze boost),
 * click/touch-and-drag gliding directly on the canvas, and optional hands-free mouse follow.
 */
export function createControls(canvas, options = {}) {
  const keys = new Set();

  let invertPitch = Boolean(options.invertPitch);
  let mouseFollow = Boolean(options.mouseFollow);
  let enabled = false;

  // Smoothed final analog axes
  const input = {
    steer: 0, // -1 left, +1 right
    pitch: 0, // +1 climb, -1 dive
    boost: false,
    hasUserMoved: false,
  };

  // Drag joystick state (works for both mouse drag and touch drag)
  const drag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    steer: 0,
    pitch: 0,
  };

  // Optional mouse-follow normalized offset from screen center
  const pointerFollow = {
    steer: 0,
    pitch: 0,
    active: false,
  };

  let boostButtonHeld = false;

  const DRAG_MAX_RADIUS = 84;

  function onKeyDown(e) {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      if (enabled) e.preventDefault();
    }
    keys.add(e.code);
    if (
      enabled &&
      (e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code.startsWith('Arrow'))
    ) {
      input.hasUserMoved = true;
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onWindowBlur() {
    keys.clear();
    drag.active = false;
    drag.steer = 0;
    drag.pitch = 0;
    boostButtonHeld = false;
  }

  function onPointerDown(e) {
    if (!enabled) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    drag.active = true;
    drag.pointerId = e.pointerId;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.curX = e.clientX;
    drag.curY = e.clientY;
    drag.steer = 0;
    drag.pitch = 0;
    input.hasUserMoved = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without active capture
    }
  }

  function onPointerMove(e) {
    if (!enabled) return;

    if (drag.active && e.pointerId === drag.pointerId) {
      drag.curX = e.clientX;
      drag.curY = e.clientY;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      drag.steer = Math.max(-1, Math.min(1, dx / DRAG_MAX_RADIUS));
      // Dragging up on screen climbs by default (dy < 0 => pitch > 0)
      drag.pitch = Math.max(-1, Math.min(1, -dy / DRAG_MAX_RADIUS));
      return;
    }

    if (mouseFollow && e.pointerType === 'mouse') {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      // Gentle deadzone in the center so straight gliding feels calm
      const applyDeadzone = (v, dz = 0.08) => {
        if (Math.abs(v) < dz) return 0;
        return Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz));
      };
      pointerFollow.steer = Math.max(-1, Math.min(1, applyDeadzone(nx) * 1.15));
      pointerFollow.pitch = Math.max(-1, Math.min(1, -applyDeadzone(ny) * 1.15));
      pointerFollow.active = true;
    }
  }

  function onPointerUp(e) {
    if (drag.active && e.pointerId === drag.pointerId) {
      drag.active = false;
      drag.pointerId = null;
      drag.steer = 0;
      drag.pitch = 0;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function update(dt) {
    let rawSteer = 0;
    let rawPitch = 0;

    if (enabled) {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      const up = keys.has('KeyW') || keys.has('ArrowUp');
      const down = keys.has('KeyS') || keys.has('ArrowDown');

      if (left) rawSteer -= 1;
      if (right) rawSteer += 1;
      if (up) rawPitch += 1;
      if (down) rawPitch -= 1;

      if (drag.active) {
        if (Math.abs(drag.steer) > Math.abs(rawSteer)) rawSteer = drag.steer;
        if (Math.abs(drag.pitch) > Math.abs(rawPitch)) rawPitch = drag.pitch;
      } else if (mouseFollow && pointerFollow.active && rawSteer === 0 && rawPitch === 0) {
        rawSteer = pointerFollow.steer;
        rawPitch = pointerFollow.pitch;
      }

      if (invertPitch) {
        rawPitch = -rawPitch;
      }

      input.boost =
        boostButtonHeld ||
        keys.has('Space') ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight');
    } else {
      input.boost = false;
    }

    const smooth = 1 - Math.exp(-10.5 * dt);
    input.steer += (rawSteer - input.steer) * smooth;
    input.pitch += (rawPitch - input.pitch) * smooth;
    return input;
  }

  function setEnabled(val) {
    enabled = val;
    if (!enabled) {
      drag.active = false;
      drag.steer = 0;
      drag.pitch = 0;
      boostButtonHeld = false;
    }
  }

  function setInvertPitch(val) {
    invertPitch = Boolean(val);
  }

  function setMouseFollow(val) {
    mouseFollow = Boolean(val);
    if (!mouseFollow) {
      pointerFollow.active = false;
      pointerFollow.steer = 0;
      pointerFollow.pitch = 0;
    }
  }

  function setBoostHeld(val) {
    boostButtonHeld = Boolean(val);
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  }

  return {
    input,
    drag,
    update,
    setEnabled,
    setInvertPitch,
    setMouseFollow,
    setBoostHeld,
    dispose,
  };
}
