import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Flashlight, FlashlightOff, Footprints, Hand, KeyRound } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';

const MAX_RADIUS = 44;
const DEADZONE = 0.12;
const TAP_MAX_DIST = 10;
const TAP_MAX_MS = 280;
const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

/**
 * Rock-Solid Multitouch Pointer-Event Mobile Controls:
 * - LEFT ZONE (bottom-left concentric joystick):
 *   dx = (clientX - centerX) / radius, dy = (clientY - centerY) / radius
 *   moveForward = -dy (up = forward, down = backward), moveRight = dx (left/right)
 *   Normalized diagonal length <= 1, clamped to MAX_RADIUS, zero React re-renders on move.
 * - RIGHT / UPPER VIEWPORT ZONE:
 *   Dedicated camera rotation using consecutive pointer deltas (dx, dy).
 *   Swipe right -> look right, swipe left -> look left, swipe up -> look up, swipe down -> look down.
 *   Short tap (<10px, <280ms) -> direct Touch-to-Interact raycast without moving or rotating.
 * - Window-level pointermove/pointerup/pointercancel filtered by independent joyPointerId & lookPointerId
 *   guarantees flawless simultaneous multitouch on Android & iOS without lost-capture drops.
 */
export const MobileControls: React.FC = () => {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);

  const [running, setRunning] = useState(false);

  const knobRef = useRef<HTMLDivElement>(null);
  const joyRingRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLDivElement>(null);

  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyRadius = useRef<number>(MAX_RADIUS);

  const lookPointerId = useRef<number | null>(null);
  const lookStart = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookMoved = useRef(0);

  // Dev-only debug telemetry refs (zero React re-renders, stripped in production)
  const debugData = useRef({
    dx: 0,
    dy: 0,
    moveForward: 0,
    moveRight: 0,
    lookDX: 0,
    lookDY: 0,
  });

  const syncDebugOverlay = useCallback(() => {
    if (!IS_DEV || !debugRef.current) return;
    const d = debugData.current;
    debugRef.current.textContent =
      `JOY dx:${d.dx.toFixed(2)} dy:${d.dy.toFixed(2)} | ` +
      `FWD:${d.moveForward.toFixed(2)} RGT:${d.moveRight.toFixed(2)} | ` +
      `J-ID:${joyPointerId.current ?? '-'} L-ID:${lookPointerId.current ?? '-'} | ` +
      `CAM dX:${d.lookDX.toFixed(1)} dY:${d.lookDY.toFixed(1)}`;
  }, []);

  const measureJoystick = useCallback(() => {
    const el = joyRingRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    joyCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    joyRadius.current = Math.max(32, rect.width / 2 - 12);
  }, []);

  const resetJoystick = useCallback(() => {
    joyPointerId.current = null;
    playerRuntime.mobileInput.moveX = 0;
    playerRuntime.mobileInput.moveY = 0;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    debugData.current.dx = 0;
    debugData.current.dy = 0;
    debugData.current.moveForward = 0;
    debugData.current.moveRight = 0;
    syncDebugOverlay();
  }, [syncDebugOverlay]);

  const resetLook = useCallback(() => {
    lookPointerId.current = null;
    lookMoved.current = 0;
    debugData.current.lookDX = 0;
    debugData.current.lookDY = 0;
    syncDebugOverlay();
  }, [syncDebugOverlay]);

  const resetAllInputs = useCallback(() => {
    resetJoystick();
    resetLook();
    playerRuntime.mobileInput.lookDeltaX = 0;
    playerRuntime.mobileInput.lookDeltaY = 0;
  }, [resetJoystick, resetLook]);

  const updateJoystick = useCallback(
    (clientX: number, clientY: number) => {
      const radius = joyRadius.current;
      const rawDx = clientX - joyCenter.current.x;
      const rawDy = clientY - joyCenter.current.y;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, radius);

      // Visual knob follows exact finger direction relative to ring center
      const knobX = dist > 0.001 ? (rawDx / dist) * clampedDist : 0;
      const knobY = dist > 0.001 ? (rawDy / dist) * clampedDist : 0;

      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;
      }

      // Normalized [-1, 1] screen-space offset
      const dx = knobX / radius;
      const dy = knobY / radius;
      const mag = Math.hypot(dx, dy);

      let moveRight = 0;
      let moveForward = 0;

      if (mag >= DEADZONE) {
        // Rescale smoothly past deadzone and normalize diagonal so speed <= 1
        const rescaled = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
        const normX = (dx / mag) * rescaled;
        const normY = (dy / mag) * rescaled;
        moveRight = normX;
        // Screen Y increases downward -> invert vertical axis for forward/backward movement
        moveForward = -normY;
      }

      playerRuntime.mobileInput.moveX = moveRight;
      playerRuntime.mobileInput.moveY = moveForward;

      debugData.current.dx = dx;
      debugData.current.dy = dy;
      debugData.current.moveRight = moveRight;
      debugData.current.moveForward = moveForward;
      syncDebugOverlay();
    },
    [syncDebugOverlay]
  );

  // Window-level multitouch tracking so active pointers NEVER drop when dragging across zones
  useEffect(() => {
    measureJoystick();

    const onWindowPointerMove = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        updateJoystick(e.clientX, e.clientY);
        return;
      }

      if (e.pointerId === lookPointerId.current) {
        const dx = e.clientX - lookLast.current.x;
        const dy = e.clientY - lookLast.current.y;
        lookLast.current = { x: e.clientX, y: e.clientY };
        lookMoved.current += Math.hypot(dx, dy);

        // Apply pointer movement deltas directly to camera look (never affects joystick)
        if (lookMoved.current >= 4) {
          playerRuntime.mobileInput.lookDeltaX += dx;
          playerRuntime.mobileInput.lookDeltaY += dy;
          debugData.current.lookDX = dx;
          debugData.current.lookDY = dy;
          syncDebugOverlay();
        }
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        resetJoystick();
        return;
      }

      if (e.pointerId === lookPointerId.current) {
        const elapsed = performance.now() - lookStart.current.time;
        const totalMoved = lookMoved.current;
        resetLook();

        // Short tap (<10px drag & <280ms) -> direct Touch-to-Interact raycast
        if (totalMoved < TAP_MAX_DIST && elapsed < TAP_MAX_MS) {
          window.dispatchEvent(
            new CustomEvent('the-haunted-tap-interact', {
              detail: { clientX: e.clientX, clientY: e.clientY },
            })
          );
        }
      }
    };

    const onWindowPointerCancel = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        resetJoystick();
      } else if (e.pointerId === lookPointerId.current) {
        resetLook();
      }
    };

    const onResize = () => {
      measureJoystick();
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerCancel);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', resetAllInputs);

    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerCancel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('blur', resetAllInputs);
      document.removeEventListener('visibilitychange', resetAllInputs);
      resetAllInputs();
    };
  }, [measureJoystick, resetAllInputs, resetJoystick, resetLook, syncDebugOverlay, updateJoystick]);

  // LEFT ZONE: Joystick pointerdown (strictly isolated from camera)
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null || e.pointerId === lookPointerId.current) return;
    measureJoystick();
    joyPointerId.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  // RIGHT / VIEWPORT ZONE: Camera look & tap-to-interact pointerdown (strictly isolated from joystick)
  const handleCameraZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerId.current || lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookStart.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    lookLast.current = { x: e.clientX, y: e.clientY };
    lookMoved.current = 0;
    syncDebugOverlay();
  };

  const toggleRun = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    const next = !running;
    setRunning(next);
    playerRuntime.mobileInput.running = next;
  };

  const mobileActionLabel = interactionPrompt
    ? interactionPrompt.locked
      ? 'LOCKED'
      : interactionPrompt.id.startsWith('key_room_')
        ? 'COLLECT KEY'
        : interactionPrompt.actionText.toUpperCase()
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none touch-none">
      {/* Development-Only Mobile Input Debugger (automatically excluded from production builds) */}
      {IS_DEV && (
        <div
          ref={debugRef}
          className="pointer-events-none fixed top-16 left-2 right-2 z-50 bg-black/75 border border-[#444] px-2 py-1 font-mono text-[10px] text-[#7CFC98] truncate"
        >
          JOY dx:0.00 dy:0.00 | FWD:0.00 RGT:0.00 | J-ID:- L-ID:- | CAM dX:0.0 dY:0.0
        </div>
      )}

      {/* RIGHT & UPPER CAMERA ROTATION + TAP-TO-INTERACT ZONE (touch-action: none) */}
      <div
        className="pointer-events-auto absolute inset-x-0 top-16 bottom-0 touch-none"
        onPointerDown={handleCameraZoneDown}
        aria-label="Swipe to rotate camera or tap objects to interact"
      />

      {/* LEFT MOVEMENT ZONE: Concentric Virtual Analog Joystick (touch-action: none) */}
      <div
        className="pointer-events-auto absolute left-2 bottom-3 sm:left-6 sm:bottom-6 p-3 z-10 touch-none"
        onPointerDown={handleJoyDown}
        onLostPointerCapture={() => {
          // Handled safely by window pointerup/pointercancel so multitouch never drops
        }}
      >
        <div
          ref={joyRingRef}
          className="relative w-28 h-28 rounded-full border-2 border-[#666]/65 bg-[#050505]/65 flex items-center justify-center pointer-events-none"
        >
          {/* Subtle directional guide ticks */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#777]/50 rounded-full" />
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#777]/50 rounded-full" />
          <div className="absolute left-2 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#777]/50 rounded-full" />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#777]/50 rounded-full" />
          <div className="absolute inset-4 rounded-full border border-[#333]/50 pointer-events-none" />
          <div
            ref={knobRef}
            className="w-11 h-11 rounded-full bg-[#7a0b0b] border-2 border-[#d92b2b] pointer-events-none will-change-transform"
            style={{ transform: 'translate3d(0px, 0px, 0px)' }}
          />
        </div>
      </div>

      {/* RIGHT ERGONOMIC ACTION CLUSTER (touch-action: manipulation, isolated from look/joystick) */}
      <div
        className="pointer-events-auto absolute right-4 bottom-5 sm:right-8 sm:bottom-8 z-10 flex flex-col items-end gap-3 touch-manipulation"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Contextual Mobile-Only Interaction Button */}
        {interactionPrompt && mobileActionLabel && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new Event('the-haunted-interact'));
            }}
            className={`flex items-center gap-2.5 px-5 py-3.5 rounded-full font-cinzel text-xs tracking-[0.2em] uppercase active:scale-95 touch-manipulation ${
              interactionPrompt.locked
                ? 'bg-[#2a1515] border border-[#883333] text-[#d6a0a0]'
                : 'bg-[#8a0808] border-2 border-[#ff4444] text-white'
            }`}
            aria-label={mobileActionLabel}
          >
            <Hand className="w-4 h-4" />
            <span>{mobileActionLabel}</span>
          </button>
        )}

        <div className="flex items-center gap-2">
          {/* Journal Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowJournal(true, 'clues');
            }}
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95 touch-manipulation"
            aria-label="Open Journal"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {/* Inventory / Keys Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowJournal(true, 'rooms');
            }}
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95 touch-manipulation"
            aria-label="Open Inventory"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {/* Run Toggle */}
          <button
            type="button"
            onClick={toggleRun}
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center active:scale-95 touch-manipulation ${
              running
                ? 'bg-[#650000] border-[#cc2222] text-white'
                : 'bg-[#0a0a0a]/90 border-[#333] text-[#C9C9C9]'
            }`}
            aria-label="Toggle Run"
          >
            <Footprints className="w-4 h-4" />
          </button>

          {/* Flashlight Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFlashlight();
              audioSystem.playFlashlightClick();
            }}
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center active:scale-95 touch-manipulation ${
              flashlightOn
                ? 'bg-[#1c2220] border-[#99aba6] text-[#eef5f2]'
                : 'bg-[#0a0a0a]/90 border-[#333] text-[#666]'
            }`}
            aria-label="Toggle Flashlight"
          >
            {flashlightOn ? <Flashlight className="w-4 h-4" /> : <FlashlightOff className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
