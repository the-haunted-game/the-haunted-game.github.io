/**
 * Centralized MobileInputController (Single Source of Truth for Mobile Input):
 *
 * Architecture:
 *   MobileInputController
 *     ├── TouchPointerManager (independent movement & camera pointer IDs, active pointer count)
 *     ├── MovementInput       (raw touch, center, normalized dx/dy, deadzone, forward/right)
 *     ├── CameraLookInput     (prev/curr touch, consecutive pointer deltas -> yaw/pitch deltas)
 *     ├── InteractionInput    (short tap detection -> direct touch-to-interact event)
 *     └── StartupReadiness    (tracks renderer, camera, playerController, joystick, cameraZone, listeners)
 *
 * Zero React re-renders during touch movement. Desktop controls never overwrite these values.
 */

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  );
}

/**
 * Strict mobile phone/tablet detection that excludes touchscreen desktop laptops.
 * Used for mobile-only rendering and flashlight tuning so desktop stays 100% untouched.
 */
export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(pointer: coarse)').matches &&
      window.matchMedia('(hover: none)').matches
    );
  }
  return false;
}

export interface MobileStartupStatus {
  rendererReady: boolean;
  cameraReady: boolean;
  playerControllerReady: boolean;
  joystickReady: boolean;
  cameraZoneReady: boolean;
  listenersReady: boolean;
}

export interface MobileMovementState {
  active: boolean;
  pointerId: number | null;
  rawTouchX: number;
  rawTouchY: number;
  centerX: number;
  centerY: number;
  radius: number;
  knobX: number;
  knobY: number;
  normX: number; // [-1, 1] screen right
  normY: number; // [-1, 1] screen down (positive = downward)
  moveRight: number; // [-1, 1] world-right input
  moveForward: number; // [-1, 1] world-forward input (-normY)
  running: boolean;
  directionLabel: string;
  finalWorldMoveX: number;
  finalWorldMoveZ: number;
}

export interface MobileCameraLookState {
  active: boolean;
  pointerId: number | null;
  startX: number;
  startY: number;
  startTime: number;
  prevX: number;
  prevY: number;
  currX: number;
  currY: number;
  lastDeltaX: number;
  lastDeltaY: number;
  pendingDeltaX: number;
  pendingDeltaY: number;
  totalMoved: number;
}

const DEADZONE = 0.12;
const TAP_MAX_DIST = 10;
const TAP_MAX_MS = 280;

class MobileInputControllerImpl {
  public readonly startup: MobileStartupStatus = {
    rendererReady: false,
    cameraReady: false,
    playerControllerReady: false,
    joystickReady: false,
    cameraZoneReady: false,
    listenersReady: false,
  };

  public readonly movement: MobileMovementState = {
    active: false,
    pointerId: null,
    rawTouchX: 0,
    rawTouchY: 0,
    centerX: 0,
    centerY: 0,
    radius: 44,
    knobX: 0,
    knobY: 0,
    normX: 0,
    normY: 0,
    moveRight: 0,
    moveForward: 0,
    running: false,
    directionLabel: 'IDLE',
    finalWorldMoveX: 0,
    finalWorldMoveZ: 0,
  };

  public readonly cameraLook: MobileCameraLookState = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    prevX: 0,
    prevY: 0,
    currX: 0,
    currY: 0,
    lastDeltaX: 0,
    lastDeltaY: 0,
    pendingDeltaX: 0,
    pendingDeltaY: 0,
    totalMoved: 0,
  };

  private activePointers = new Set<number>();
  private onUpdateCallbacks = new Set<() => void>();

  public subscribe(cb: () => void): () => void {
    this.onUpdateCallbacks.add(cb);
    return () => this.onUpdateCallbacks.delete(cb);
  }

  private notify() {
    this.onUpdateCallbacks.forEach((cb) => cb());
  }

  public isActive(): boolean {
    const s = this.startup;
    return (
      s.rendererReady &&
      s.cameraReady &&
      s.playerControllerReady &&
      s.joystickReady &&
      s.cameraZoneReady &&
      s.listenersReady
    );
  }

  public getActivePointerCount(): number {
    return this.activePointers.size;
  }

  public setStartupFlag<K extends keyof MobileStartupStatus>(key: K, value: boolean): void {
    if (this.startup[key] !== value) {
      this.startup[key] = value;
      this.notify();
    }
  }

  /** Update joystick center and radius from its actual DOM bounding rectangle */
  public setJoystickMetrics(centerX: number, centerY: number, radius: number): void {
    this.movement.centerX = centerX;
    this.movement.centerY = centerY;
    this.movement.radius = Math.max(28, radius);
    this.setStartupFlag('joystickReady', centerX > 0 && centerY > 0 && radius > 0);
  }

  /** LEFT 45% ZONE — MovementInput pointerdown */
  public beginMovementPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.movement.pointerId !== null || pointerId === this.cameraLook.pointerId) {
      return false;
    }
    this.activePointers.add(pointerId);
    this.movement.active = true;
    this.movement.pointerId = pointerId;
    this.updateMovementPointer(pointerId, clientX, clientY);
    return true;
  }

  /** LEFT 45% ZONE — MovementInput pointermove */
  public updateMovementPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (pointerId !== this.movement.pointerId) return false;

    const m = this.movement;
    m.rawTouchX = clientX;
    m.rawTouchY = clientY;

    const rawDx = clientX - m.centerX;
    const rawDy = clientY - m.centerY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, m.radius);

    // Visual knob follows exact finger position relative to joystick center
    m.knobX = dist > 0.001 ? (rawDx / dist) * clampedDist : 0;
    m.knobY = dist > 0.001 ? (rawDy / dist) * clampedDist : 0;

    // Normalized screen coordinates: dx in [-1, 1], dy in [-1, 1] (screen Y increases downward)
    const dx = m.knobX / m.radius;
    const dy = m.knobY / m.radius;
    m.normX = dx;
    m.normY = dy;

    const mag = Math.hypot(dx, dy);
    if (mag < DEADZONE) {
      m.moveRight = 0;
      m.moveForward = 0;
      m.directionLabel = 'IDLE';
    } else {
      const rescaled = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
      const nx = (dx / mag) * rescaled;
      const ny = (dy / mag) * rescaled;
      m.moveRight = nx;
      // Invert vertical screen axis: dragging UP (dy < 0) = FORWARD (+), dragging DOWN (dy > 0) = BACKWARD (-)
      m.moveForward = -ny;

      const vDir = m.moveForward > 0.25 ? 'FORWARD' : m.moveForward < -0.25 ? 'BACKWARD' : '';
      const hDir = m.moveRight > 0.25 ? 'RIGHT' : m.moveRight < -0.25 ? 'LEFT' : '';
      m.directionLabel = [vDir, hDir].filter(Boolean).join('-') || 'IDLE';
    }

    this.notify();
    return true;
  }

  /** LEFT 45% ZONE — MovementInput pointerup / pointercancel / lostpointercapture */
  public endMovementPointer(pointerId: number): boolean {
    if (pointerId !== this.movement.pointerId) return false;
    this.activePointers.delete(pointerId);
    this.resetMovement();
    return true;
  }

  public resetMovement(): void {
    const m = this.movement;
    if (m.pointerId !== null) this.activePointers.delete(m.pointerId);
    m.active = false;
    m.pointerId = null;
    m.knobX = 0;
    m.knobY = 0;
    m.normX = 0;
    m.normY = 0;
    m.moveRight = 0;
    m.moveForward = 0;
    m.finalWorldMoveX = 0;
    m.finalWorldMoveZ = 0;
    m.directionLabel = 'IDLE';
    this.notify();
  }

  public setRunning(running: boolean): void {
    this.movement.running = running;
    this.notify();
  }

  /** RIGHT 55% ZONE — CameraLookInput pointerdown */
  public beginCameraPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.cameraLook.pointerId !== null || pointerId === this.movement.pointerId) {
      return false;
    }
    this.activePointers.add(pointerId);
    const c = this.cameraLook;
    c.active = true;
    c.pointerId = pointerId;
    c.startX = clientX;
    c.startY = clientY;
    c.startTime = performance.now();
    c.prevX = clientX;
    c.prevY = clientY;
    c.currX = clientX;
    c.currY = clientY;
    c.lastDeltaX = 0;
    c.lastDeltaY = 0;
    c.totalMoved = 0;
    this.notify();
    return true;
  }

  /** RIGHT 55% ZONE — CameraLookInput pointermove */
  public updateCameraPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (pointerId !== this.cameraLook.pointerId) return false;
    const c = this.cameraLook;
    c.prevX = c.currX;
    c.prevY = c.currY;
    c.currX = clientX;
    c.currY = clientY;

    const dx = c.currX - c.prevX;
    const dy = c.currY - c.prevY;
    c.totalMoved += Math.hypot(dx, dy);

    if (c.totalMoved >= 3) {
      c.lastDeltaX = dx;
      c.lastDeltaY = dy;
      c.pendingDeltaX += dx;
      c.pendingDeltaY += dy;
    }
    this.notify();
    return true;
  }

  /** RIGHT 55% ZONE — CameraLookInput pointerup / pointercancel / lostpointercapture */
  public endCameraPointer(
    pointerId: number,
    clientX: number,
    clientY: number,
    cancelled: boolean
  ): { wasTap: boolean; x: number; y: number } {
    if (pointerId !== this.cameraLook.pointerId) {
      return { wasTap: false, x: clientX, y: clientY };
    }
    const c = this.cameraLook;
    const elapsed = performance.now() - c.startTime;
    const wasTap = !cancelled && c.totalMoved < TAP_MAX_DIST && elapsed < TAP_MAX_MS;

    this.activePointers.delete(pointerId);
    c.active = false;
    c.pointerId = null;
    c.lastDeltaX = 0;
    c.lastDeltaY = 0;
    c.totalMoved = 0;
    this.notify();

    return { wasTap, x: clientX, y: clientY };
  }

  /** Consumed once per frame by PlayerController — never overwritten by desktop mousemove */
  public consumeCameraDeltas(): { dx: number; dy: number } {
    const dx = this.cameraLook.pendingDeltaX;
    const dy = this.cameraLook.pendingDeltaY;
    this.cameraLook.pendingDeltaX = 0;
    this.cameraLook.pendingDeltaY = 0;
    return { dx, dy };
  }

  public recordFinalWorldMovement(worldDx: number, worldDz: number): void {
    this.movement.finalWorldMoveX = worldDx;
    this.movement.finalWorldMoveZ = worldDz;
  }

  /** Reset all active touch pointers cleanly (on blur, visibility change, modal open, unmount) */
  public resetAll(): void {
    this.activePointers.clear();
    this.resetMovement();
    const c = this.cameraLook;
    c.active = false;
    c.pointerId = null;
    c.lastDeltaX = 0;
    c.lastDeltaY = 0;
    c.pendingDeltaX = 0;
    c.pendingDeltaY = 0;
    c.totalMoved = 0;
    this.notify();
  }
}

export const mobileInputController = new MobileInputControllerImpl();
