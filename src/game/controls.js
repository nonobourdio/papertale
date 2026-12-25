/**
 * Unified input controller for Papertale.
 * - PC: locks and hides the mouse cursor inside the game window via Pointer Lock
 *   during flight, tracking clamped virtual cursor position from relative mouse movement
 *   (with seamless fallback if Pointer Lock is unavailable), while also supporting
 *   keyboard Arrow keys (Left/Right to bank & turn, Up/Down to pitch) so players can
 *   seamlessly steer with whichever they prefer. Spacebar triggers a barrel roll toward
 *   the active steering side, and Shift turns on Breeze Boost.
 * - Touch / Pen: preserves canvas drag-joystick steering plus touch BOOST & ROLL buttons.
 */
export function createControls(canvas, options = {}) {
  const keys = new Set();

  let invertPitch = Boolean(options.invertPitch);
  const onDragChange = typeof options.onDragChange === 'function' ? options.onDragChange : null;
  const onPointerLockExit =
    typeof options.onPointerLockExit === 'function' ? options.onPointerLockExit : null;
  let enabled = false;

  // Smoothed final analog axes + buffered barrel roll trigger
  const input = {
    steer: 0, // -1 left, +1 right
    pitch: 0, // +1 climb, -1 dive
    boost: false,
    barrelRollDir: 0, // -1 left, +1 right, 0 none
    hasUserMoved: false,
  };

  // Drag joystick state (touch / pen only)
  const drag = {
    active: false,
    pointerId: null,
    pointerType: '',
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    steer: 0,
    pitch: 0,
  };

  // Live PC mouse / virtual locked cursor position (always tracked for barrel roll direction)
  const mousePos = {
    clientX: 0,
    clientY: 0,
    nx: 0, // -1 left edge, +1 right edge
    ny: 0, // -1 top edge, +1 bottom edge
    hasPosition: false,
  };

  // PC mouse-position steering state
  const pointerFollow = {
    steer: 0,
    pitch: 0,
    active: false,
  };

  // Pointer Lock state (keeps OS cursor hidden & trapped inside the game window during PC flight)
  let isPointerLocked = false;
  let lockAimX = 0;
  let lockAimY = 0;
  let lastInputWasTouch = false;
  let lastSteerSource = 'mouse'; // 'mouse' | 'keyboard'

  let boostButtonHeld = false;

  // Fallback guard against accidental pitch dives right after clicking a menu button
  let lastMouseUpTime = -Infinity;
  let awaitMouseMove = false;
  let enableOriginX = 0;
  let enableOriginY = 0;

  // Barrel roll input buffer
  const ROLL_BUFFER_SEC = 0.14;
  let pendingRollDir = 0;
  let pendingRollTimer = 0;
  let lastSteerSide = 1;

  const DRAG_MAX_RADIUS = 84;
  const MOUSE_DEADZONE = 0.06;
  const MOUSE_FULL_EDGE = 0.84;
  const LOCK_DEADZONE = 0.08;
  const LOCK_SPIKE_DISCARD = 420;
  const LOCK_MAX_DELTA = 220;
  const VERTICAL_SENSITIVITY = 0.5;
  const KEYBOARD_PITCH_SCALE = VERTICAL_SENSITIVITY;
  const ENABLE_MOVE_THRESHOLD_PX = 4;

  function isArrowCode(code) {
    return (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown'
    );
  }

  function isArrowKeyHeld() {
    return (
      keys.has('ArrowLeft') ||
      keys.has('ArrowRight') ||
      keys.has('ArrowUp') ||
      keys.has('ArrowDown')
    );
  }

  function emitDrag() {
    if (onDragChange) onDragChange(drag);
  }

  function mapAxis(v, deadzone, fullEdge) {
    const abs = Math.abs(v);
    if (abs <= deadzone) return 0;
    const norm = Math.min(1, (abs - deadzone) / (fullEdge - deadzone));
    return Math.sign(v) * Math.pow(norm, 1.15);
  }

  function requestPointerLock() {
    if (lastInputWasTouch || !canvas || typeof canvas.requestPointerLock !== 'function') return;
    if (typeof document !== 'undefined' && document.pointerLockElement === canvas) return;
    try {
      const res = canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore if browser rejects pointer lock outside user gesture or during cooldown
    }
  }

  function exitPointerLock() {
    if (
      typeof document !== 'undefined' &&
      document.pointerLockElement === canvas &&
      typeof document.exitPointerLock === 'function'
    ) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore if already unlocked
      }
    }
  }

  function updateMouseCoords(clientX, clientY) {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const nx = Math.max(-1, Math.min(1, (clientX / w) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (clientY / h) * 2 - 1));

    mousePos.clientX = clientX;
    mousePos.clientY = clientY;
    mousePos.nx = nx;
    mousePos.ny = ny;
    mousePos.hasPosition = true;

    pointerFollow.steer = mapAxis(nx, MOUSE_DEADZONE, MOUSE_FULL_EDGE);
    // Mouse above screen center (ny < 0) climbs (+pitch); below center (ny > 0) dives (-pitch)
    pointerFollow.pitch = -mapAxis(ny, MOUSE_DEADZONE, MOUSE_FULL_EDGE) * VERTICAL_SENSITIVITY;

    if (Math.abs(nx) > 0.01) {
      lastSteerSide = nx < 0 ? -1 : 1;
    }
  }

  function applyLockedMovement(rawDx, rawDy) {
    if (isArrowKeyHeld()) return;
    if (Math.abs(rawDx) > LOCK_SPIKE_DISCARD || Math.abs(rawDy) > LOCK_SPIKE_DISCARD) {
      return;
    }
    const dx = Math.max(-LOCK_MAX_DELTA, Math.min(LOCK_MAX_DELTA, rawDx));
    const dy = Math.max(-LOCK_MAX_DELTA, Math.min(LOCK_MAX_DELTA, rawDy));

    const radiusX = Math.max(160, Math.min((window.innerWidth || 1280) * 0.42, 420));
    const radiusY = Math.max(120, Math.min((window.innerHeight || 720) * 0.42, 300));

    lockAimX = Math.max(-1, Math.min(1, lockAimX + dx / radiusX));
    lockAimY = Math.max(-1, Math.min(1, lockAimY + (dy / radiusY) * VERTICAL_SENSITIVITY));

    const nextSteer = mapAxis(lockAimX, LOCK_DEADZONE, 1.0);
    // Moving mouse up (negative dy -> negative lockAimY) climbs (+pitch); down dives (-pitch)
    const nextPitch = -mapAxis(lockAimY, LOCK_DEADZONE, 1.0);

    if (lastSteerSource === 'keyboard' && nextSteer === 0 && nextPitch === 0) {
      return;
    }

    lastSteerSource = 'mouse';
    mousePos.nx = lockAimX;
    mousePos.ny = lockAimY;
    mousePos.hasPosition = true;

    pointerFollow.steer = nextSteer;
    pointerFollow.pitch = nextPitch;
    pointerFollow.active = true;

    if (Math.abs(lockAimX) > 0.01) {
      lastSteerSide = lockAimX < 0 ? -1 : 1;
    }
    if (Math.abs(pointerFollow.steer) > 0.04 || Math.abs(pointerFollow.pitch) > 0.04) {
      input.hasUserMoved = true;
    }
  }

  function onPointerLockChange() {
    const locked = typeof document !== 'undefined' && document.pointerLockElement === canvas;
    const wasLocked = isPointerLocked;
    isPointerLocked = locked;

    if (locked) {
      if (!enabled) {
        // Never stay pointer-locked on a menu screen
        exitPointerLock();
        return;
      }
      if (pointerFollow.active && mousePos.hasPosition) {
        // Seamless handoff if player clicked canvas to re-lock mid-flight
        lockAimX = Math.max(-1, Math.min(1, mousePos.nx));
        lockAimY = Math.max(-1, Math.min(1, mousePos.ny));
      } else {
        // Fresh launch/resume starts dead-center for calm, level takeoff
        lockAimX = 0;
        lockAimY = 0;
        mousePos.nx = 0;
        mousePos.ny = 0;
        mousePos.hasPosition = true;
        pointerFollow.steer = 0;
        pointerFollow.pitch = 0;
      }
      awaitMouseMove = false;
      pointerFollow.active = !isArrowKeyHeld();
    } else if (wasLocked && enabled) {
      pointerFollow.active = false;
      pointerFollow.steer = 0;
      pointerFollow.pitch = 0;
      if (onPointerLockExit) onPointerLockExit();
    }
  }

  function resolveMouseRollDir() {
    if (mousePos.hasPosition) {
      if (mousePos.nx < -0.001) return -1;
      if (mousePos.nx > 0.001) return 1;
    }
    if (Math.abs(input.steer) > 0.12) {
      return input.steer < 0 ? -1 : 1;
    }
    return lastSteerSide;
  }

  function queueBarrelRoll(dir) {
    if (!enabled) return;
    let resolved = dir;
    if (!resolved) {
      if (drag.active) {
        resolved = Math.abs(drag.steer) > 0.12 ? (drag.steer < 0 ? -1 : 1) : lastSteerSide;
      } else {
        const kbSteer = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
        if (kbSteer !== 0) {
          resolved = kbSteer;
        } else if (lastSteerSource === 'keyboard') {
          resolved = Math.abs(input.steer) > 0.12 ? (input.steer < 0 ? -1 : 1) : lastSteerSide;
        } else {
          resolved = resolveMouseRollDir();
        }
      }
    }
    pendingRollDir = resolved < 0 ? -1 : 1;
    pendingRollTimer = ROLL_BUFFER_SEC;
    input.barrelRollDir = pendingRollDir;
    input.hasUserMoved = true;
  }

  function consumeBarrelRoll() {
    const dir = pendingRollDir;
    pendingRollDir = 0;
    pendingRollTimer = 0;
    input.barrelRollDir = 0;
    return dir;
  }

  function onKeyDown(e) {
    lastInputWasTouch = false;

    if (e.code === 'Space') {
      if (enabled) {
        e.preventDefault();
        if (!e.repeat) {
          queueBarrelRoll(0);
        }
      }
      return;
    }

    if (isArrowCode(e.code)) {
      if (enabled) {
        e.preventDefault();
        keys.add(e.code);
        lastSteerSource = 'keyboard';
        input.hasUserMoved = true;

        if (e.code === 'ArrowLeft') lastSteerSide = -1;
        else if (e.code === 'ArrowRight') lastSteerSide = 1;

        // Release stale mouse aim so keyboard steering feels clean until mouse moves again
        pointerFollow.active = false;
        pointerFollow.steer = 0;
        pointerFollow.pitch = 0;
        lockAimX = 0;
        lockAimY = 0;
        if (!isPointerLocked && mousePos.hasPosition) {
          awaitMouseMove = true;
          enableOriginX = mousePos.clientX;
          enableOriginY = mousePos.clientY;
        }
      }
      return;
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.add(e.code);
      if (enabled) {
        input.hasUserMoved = true;
      }
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onWindowBlur() {
    keys.clear();
    const wasDragging = drag.active;
    drag.active = false;
    drag.pointerId = null;
    drag.pointerType = '';
    drag.steer = 0;
    drag.pitch = 0;
    pointerFollow.active = false;
    pointerFollow.steer = 0;
    pointerFollow.pitch = 0;
    lockAimX = 0;
    lockAimY = 0;
    awaitMouseMove = false;
    boostButtonHeld = false;
    pendingRollDir = 0;
    pendingRollTimer = 0;
    input.barrelRollDir = 0;
    if (wasDragging) emitDrag();
  }

  function onContextMenu(e) {
    if (enabled) e.preventDefault();
  }

  function onWindowPointerDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      lastInputWasTouch = true;
    } else if (e.pointerType === 'mouse') {
      lastInputWasTouch = false;
    }
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse') {
      lastInputWasTouch = false;
      if (enabled && !isPointerLocked) {
        requestPointerLock();
      }
      if (!isPointerLocked) {
        updateMouseCoords(e.clientX, e.clientY);
      }
      return;
    }
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      lastInputWasTouch = true;
    }
    if (!enabled) return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;

    drag.active = true;
    drag.pointerId = e.pointerId;
    drag.pointerType = e.pointerType;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.curX = e.clientX;
    drag.curY = e.clientY;
    drag.steer = 0;
    drag.pitch = 0;
    input.hasUserMoved = true;
    emitDrag();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without active capture
    }
  }

  function onPointerMove(e) {
    if (e.pointerType === 'mouse') {
      lastInputWasTouch = false;

      if (isPointerLocked) {
        if (!enabled) return;
        applyLockedMovement(e.movementX || 0, e.movementY || 0);
        return;
      }

      if (!enabled) {
        updateMouseCoords(e.clientX, e.clientY);
        return;
      }

      if (isArrowKeyHeld()) {
        mousePos.clientX = e.clientX;
        mousePos.clientY = e.clientY;
        awaitMouseMove = true;
        enableOriginX = e.clientX;
        enableOriginY = e.clientY;
        pointerFollow.active = false;
        return;
      }

      if (awaitMouseMove) {
        const moved = Math.hypot(e.clientX - enableOriginX, e.clientY - enableOriginY);
        if (moved < ENABLE_MOVE_THRESHOLD_PX) return;
        awaitMouseMove = false;
      }

      updateMouseCoords(e.clientX, e.clientY);
      lastSteerSource = 'mouse';
      pointerFollow.active = true;
      if (Math.abs(pointerFollow.steer) > 0.04 || Math.abs(pointerFollow.pitch) > 0.04) {
        input.hasUserMoved = true;
      }
      return;
    }

    if (!enabled) return;

    if (drag.active && e.pointerId === drag.pointerId) {
      drag.curX = e.clientX;
      drag.curY = e.clientY;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      drag.steer = Math.max(-1, Math.min(1, dx / DRAG_MAX_RADIUS));
      // Dragging up on screen climbs by default (dy < 0 => pitch > 0)
      drag.pitch = Math.max(-1, Math.min(1, -dy / DRAG_MAX_RADIUS));
      emitDrag();
    }
  }

  function onPointerUp(e) {
    if (e.pointerType === 'mouse') {
      lastInputWasTouch = false;
      lastMouseUpTime = performance.now();
      if (!isPointerLocked) {
        updateMouseCoords(e.clientX, e.clientY);
      }
      return;
    }

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      lastInputWasTouch = true;
    }

    if (drag.active && e.pointerId === drag.pointerId) {
      drag.active = false;
      drag.pointerId = null;
      drag.pointerType = '';
      drag.steer = 0;
      drag.pitch = 0;
      emitDrag();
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
  window.addEventListener('pointerdown', onWindowPointerDown);
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerlockchange', onPointerLockChange);
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('lostpointercapture', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function update(dt) {
    let rawSteer = 0;
    let rawPitch = 0;

    if (enabled) {
      const kbLeft = keys.has('ArrowLeft');
      const kbRight = keys.has('ArrowRight');
      const kbUp = keys.has('ArrowUp');
      const kbDown = keys.has('ArrowDown');
      const kbActive = kbLeft || kbRight || kbUp || kbDown;

      if (drag.active) {
        rawSteer = drag.steer;
        rawPitch = drag.pitch;
      } else if (kbActive) {
        if (kbLeft) rawSteer -= 1;
        if (kbRight) rawSteer += 1;
        if (kbUp) rawPitch += KEYBOARD_PITCH_SCALE;
        if (kbDown) rawPitch -= KEYBOARD_PITCH_SCALE;
      } else if (pointerFollow.active) {
        rawSteer = pointerFollow.steer;
        rawPitch = pointerFollow.pitch;
      }

      if (Math.abs(rawSteer) > 0.15) {
        lastSteerSide = rawSteer < 0 ? -1 : 1;
      }

      if (invertPitch) {
        rawPitch = -rawPitch;
      }

      input.boost =
        boostButtonHeld ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight');

      if (pendingRollTimer > 0) {
        pendingRollTimer = Math.max(0, pendingRollTimer - dt);
        if (pendingRollTimer === 0) {
          pendingRollDir = 0;
        }
      }
      input.barrelRollDir = pendingRollDir;
    } else {
      input.boost = false;
      pendingRollDir = 0;
      pendingRollTimer = 0;
      input.barrelRollDir = 0;
    }

    const smooth = 1 - Math.exp(-10.5 * dt);
    input.steer += (rawSteer - input.steer) * smooth;
    input.pitch += (rawPitch - input.pitch) * smooth;
    return input;
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (enabled) {
      lockAimX = 0;
      lockAimY = 0;
      requestPointerLock();

      if (isPointerLocked) {
        awaitMouseMove = false;
        mousePos.nx = 0;
        mousePos.ny = 0;
        mousePos.hasPosition = true;
        pointerFollow.steer = 0;
        pointerFollow.pitch = 0;
        pointerFollow.active = true;
        input.steer = 0;
        input.pitch = 0;
      } else {
        const launchedByMouseClick = performance.now() - lastMouseUpTime < 150;
        if (mousePos.hasPosition && (launchedByMouseClick || lastSteerSource === 'keyboard')) {
          awaitMouseMove = true;
          enableOriginX = mousePos.clientX;
          enableOriginY = mousePos.clientY;
          pointerFollow.active = false;
        } else {
          awaitMouseMove = false;
          pointerFollow.active = mousePos.hasPosition;
        }
      }
    } else {
      keys.delete('ArrowLeft');
      keys.delete('ArrowRight');
      keys.delete('ArrowUp');
      keys.delete('ArrowDown');
      const wasDragging = drag.active;
      drag.active = false;
      drag.pointerId = null;
      drag.pointerType = '';
      drag.steer = 0;
      drag.pitch = 0;
      pointerFollow.active = false;
      pointerFollow.steer = 0;
      pointerFollow.pitch = 0;
      lockAimX = 0;
      lockAimY = 0;
      awaitMouseMove = false;
      boostButtonHeld = false;
      pendingRollDir = 0;
      pendingRollTimer = 0;
      input.steer = 0;
      input.pitch = 0;
      input.barrelRollDir = 0;
      exitPointerLock();
      if (wasDragging) emitDrag();
    }
  }

  function setInvertPitch(val) {
    invertPitch = Boolean(val);
  }

  function setBoostHeld(val) {
    boostButtonHeld = Boolean(val);
  }

  function triggerBarrelRoll(dir = 0) {
    queueBarrelRoll(dir);
  }

  function dispose() {
    exitPointerLock();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('pointerdown', onWindowPointerDown);
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    }
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('lostpointercapture', onPointerUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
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
    setBoostHeld,
    triggerBarrelRoll,
    consumeBarrelRoll,
    requestPointerLock,
    exitPointerLock,
    isPointerLocked: () => isPointerLocked,
    dispose,
  };
}
