import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Flashlight, FlashlightOff, Footprints, Hand, KeyRound } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';

const MAX_RADIUS = 42;
const DEADZONE = 0.1;

/**
 * Zero-Re-Render Multitouch Pointer-Event Mobile Controls:
 * - Left virtual joystick mutates knob DOM transform via ref (0 React re-renders per frame!)
 * - Strict pointerId isolation between movement joystick and right/viewport camera look
 * - Handles pointerup, pointercancel, lostpointercapture, window blur, and unmount so
 *   movement NEVER gets stuck.
 * - Distinguishes short tap (<10px, <300ms) for direct Touch-to-Interact raycasting
 *   vs drag (>=8px) for smooth camera rotation.
 */
export const MobileControls: React.FC = () => {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);

  const [running, setRunning] = useState(false);

  const knobRef = useRef<HTMLDivElement>(null);
  const joyRingRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lookStart = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookMoved = useRef(0);

  const resetJoystick = useCallback(() => {
    joyPointerId.current = null;
    playerRuntime.mobileInput.moveX = 0;
    playerRuntime.mobileInput.moveY = 0;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, []);

  const resetAllInputs = useCallback(() => {
    resetJoystick();
    lookPointerId.current = null;
    playerRuntime.mobileInput.lookDeltaX = 0;
    playerRuntime.mobileInput.lookDeltaY = 0;
  }, [resetJoystick]);

  // Always clear mobile movement when component unmounts (e.g. modal opens) or window blurs
  useEffect(() => {
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', resetAllInputs);
    return () => {
      window.removeEventListener('blur', resetAllInputs);
      document.removeEventListener('visibilitychange', resetAllInputs);
      resetAllInputs();
    };
  }, [resetAllInputs]);

  const updateJoystick = useCallback((clientX: number, clientY: number) => {
    const rawX = clientX - joyCenter.current.x;
    const rawY = clientY - joyCenter.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const x = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const y = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px)`;
    }

    const rx = x / MAX_RADIUS;
    const ry = -y / MAX_RADIUS;
    const mag = Math.hypot(rx, ry);
    if (mag < DEADZONE) {
      playerRuntime.mobileInput.moveX = 0;
      playerRuntime.mobileInput.moveY = 0;
    } else {
      playerRuntime.mobileInput.moveX = rx;
      playerRuntime.mobileInput.moveY = ry;
    }
  }, []);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null || e.pointerId === lookPointerId.current) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some mobile browsers throw if pointer capture is unavailable
    }

    const ringEl = joyRingRef.current ?? e.currentTarget;
    const rect = ringEl.getBoundingClientRect();
    joyPointerId.current = e.pointerId;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerId !== joyPointerId.current) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerId !== joyPointerId.current) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    resetJoystick();
  };

  // Full-viewport look & direct tap-to-interact surface (strictly isolated from joystick & buttons)
  const handleViewportDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerId.current || lookPointerId.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    lookPointerId.current = e.pointerId;
    lookStart.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    lookLast.current = { x: e.clientX, y: e.clientY };
    lookMoved.current = 0;
  };

  const handleViewportMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookMoved.current += Math.hypot(dx, dy);
    lookLast.current = { x: e.clientX, y: e.clientY };

    // Only rotate camera once drag exceeds tap threshold so tapping an object never jitters view
    if (lookMoved.current >= 8) {
      playerRuntime.mobileInput.lookDeltaX += dx * 1.15;
      playerRuntime.mobileInput.lookDeltaY += dy * 1.15;
    }
  };

  const handleViewportUp = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (cancelled) return;
    const elapsed = performance.now() - lookStart.current.time;

    // Short tap (<10px drag & <300ms) -> direct Touch-to-Interact raycast at tap coordinates
    if (lookMoved.current < 10 && elapsed < 300) {
      window.dispatchEvent(
        new CustomEvent('the-haunted-tap-interact', {
          detail: { clientX: e.clientX, clientY: e.clientY },
        })
      );
    }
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
      {/* Full-Viewport Touch-to-Interact & Swipe-to-Look Surface (below top HUD bar) */}
      <div
        className="pointer-events-auto absolute inset-x-0 top-16 bottom-0 touch-none"
        onPointerDown={handleViewportDown}
        onPointerMove={handleViewportMove}
        onPointerUp={(e) => handleViewportUp(e, false)}
        onPointerCancel={(e) => handleViewportUp(e, true)}
        onLostPointerCapture={(e) => handleViewportUp(e, true)}
        aria-label="Swipe to look around or tap objects to interact"
      />

      {/* Left Virtual Movement Joystick (generous touch capture hit-zone, zero backdrop-blur) */}
      <div
        className="pointer-events-auto absolute left-0 bottom-0 w-44 h-44 flex items-end justify-start pl-4 pb-5 sm:pl-8 sm:pb-8 z-10 touch-none"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        onLostPointerCapture={handleJoyUp}
      >
        <div
          ref={joyRingRef}
          className="relative w-28 h-28 rounded-full border border-[#555]/60 bg-[#050505]/65 flex items-center justify-center pointer-events-none"
        >
          <div className="absolute inset-3 rounded-full border border-[#333]/45 pointer-events-none" />
          <div
            ref={knobRef}
            className="w-11 h-11 rounded-full bg-[#6d0909] border border-[#cc2626] pointer-events-none will-change-transform"
            style={{ transform: 'translate3d(0px, 0px, 0px)' }}
          />
        </div>
      </div>

      {/* Right Ergonomic Action Cluster (Contextual Button + Utility Controls) */}
      <div
        className="pointer-events-auto absolute right-4 bottom-5 sm:right-8 sm:bottom-8 z-10 flex flex-col items-end gap-3 touch-none"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Contextual Mobile-Only Interaction Button (lightweight, zero Framer Motion overhead) */}
        {interactionPrompt && mobileActionLabel && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new Event('the-haunted-interact'));
            }}
            className={`flex items-center gap-2.5 px-5 py-3.5 rounded-full font-cinzel text-xs tracking-[0.2em] uppercase active:scale-95 ${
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
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95"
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
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95"
            aria-label="Open Inventory"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {/* Run Toggle */}
          <button
            type="button"
            onClick={toggleRun}
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center active:scale-95 ${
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
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center active:scale-95 ${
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
