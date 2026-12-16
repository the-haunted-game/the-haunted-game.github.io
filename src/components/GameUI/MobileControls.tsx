import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, Flashlight, FlashlightOff, Footprints, Hand, KeyRound } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';
import { mobileInputController } from '../../systems/MobileInputController';
import { mobileOrientationManager } from '../../systems/MobileOrientationManager';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

/**
 * Centralized Mobile Controls View (powered by MobileInputController):
 * - Strictly separated non-overlapping sibling touch zones below top HUD:
 *   • LEFT 45%:  Movement joystick ONLY (touch-action: none, pointer capture on left zone)
 *   • RIGHT 55%: Camera look + short tap-to-interact ONLY (touch-action: none, pointer capture on right zone)
 * - ZERO window-level pointermove listeners (no cross-controller touch conflicts!)
 * - Synchronously measures joystick DOMRect on layout, ResizeObserver, orientationchange, and pointerdown
 * - Includes a development-only Startup & Input Diagnostics panel with toggle button (removed in prod).
 */
export const MobileControls: React.FC = () => {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);

  const [running, setRunning] = useState(false);
  const [showDebug, setShowDebug] = useState(IS_DEV);
  const orientation = useSyncExternalStore(
    mobileOrientationManager.subscribe,
    mobileOrientationManager.getSnapshot
  );
  const isLandscape = orientation.isMobile && orientation.actualOrientation === 'landscape';

  const knobRef = useRef<HTMLDivElement>(null);
  const joyRingRef = useRef<HTMLDivElement>(null);
  const cameraZoneRef = useRef<HTMLDivElement>(null);
  const debugPreRef = useRef<HTMLPreElement>(null);

  const syncKnobVisual = useCallback(() => {
    if (!knobRef.current) return;
    const { knobX, knobY } = mobileInputController.movement;
    knobRef.current.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;
  }, []);

  const measureJoystick = useCallback(() => {
    const el = joyRingRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      mobileInputController.setJoystickMetrics(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        rect.width / 2 - 12
      );
    }
  }, []);

  // Measure immediately on layout before first paint + observe viewport/element resizing
  useLayoutEffect(() => {
    measureJoystick();
    mobileInputController.setStartupFlag('cameraZoneReady', Boolean(cameraZoneRef.current));
    mobileInputController.setStartupFlag('listenersReady', true);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && joyRingRef.current) {
      ro = new ResizeObserver(() => measureJoystick());
      ro.observe(joyRingRef.current);
    }

    const onViewportChange = () => {
      measureJoystick();
      window.requestAnimationFrame(() => measureJoystick());
    };
    const onBlurOrHide = () => {
      mobileInputController.resetAll();
      syncKnobVisual();
    };

    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
      mobileInputController.setStartupFlag('joystickReady', false);
      mobileInputController.setStartupFlag('cameraZoneReady', false);
      mobileInputController.setStartupFlag('listenersReady', false);
      mobileInputController.resetAll();
    };
  }, [measureJoystick, syncKnobVisual]);

  // Re-measure joystick geometry cleanly whenever mobile orientation switches
  useLayoutEffect(() => {
    measureJoystick();
    const raf = window.requestAnimationFrame(() => measureJoystick());
    return () => window.cancelAnimationFrame(raf);
  }, [isLandscape, measureJoystick]);

  // Dev-only live diagnostics updater (10Hz text update via DOM ref — zero React re-renders)
  useEffect(() => {
    if (!IS_DEV || !showDebug) return;
    const renderDebug = () => {
      if (!debugPreRef.current) return;
      const st = mobileInputController.startup;
      const m = mobileInputController.movement;
      const c = mobileInputController.cameraLook;
      const p = playerRuntime.position;
      const r = playerRuntime.rotation;
      const flag = (v: boolean) => (v ? 'READY' : 'NOT READY');
      debugPreRef.current.textContent =
        `STARTUP: RND:${flag(st.rendererReady)} CAM:${flag(st.cameraReady)} PLY:${flag(st.playerControllerReady)}\n` +
        `  JOY:${flag(st.joystickReady)} ZN:${flag(st.cameraZoneReady)} LST:${flag(st.listenersReady)} CTL:${mobileInputController.isActive() ? 'ACTIVE' : 'INACTIVE'}\n` +
        `MOVE: ${m.active ? 'YES' : 'NO'} [${m.directionLabel}] raw(${m.rawTouchX.toFixed(0)},${m.rawTouchY.toFixed(0)}) ctr(${m.centerX.toFixed(0)},${m.centerY.toFixed(0)})\n` +
        `  norm(${m.normX.toFixed(2)},${m.normY.toFixed(2)}) vec(${m.finalWorldMoveX.toFixed(2)},${m.finalWorldMoveZ.toFixed(2)}) pos(${p.x.toFixed(1)},${p.z.toFixed(1)})\n` +
        `CAM:  ${c.active ? 'YES' : 'NO'} prev(${c.prevX.toFixed(0)},${c.prevY.toFixed(0)}) cur(${c.currX.toFixed(0)},${c.currY.toFixed(0)}) d(${c.lastDeltaX.toFixed(1)},${c.lastDeltaY.toFixed(1)})\n` +
        `  yaw:${r.yaw.toFixed(2)} pitch:${r.pitch.toFixed(2)} | PTRS: J:${m.pointerId ?? '-'} C:${c.pointerId ?? '-'} N:${mobileInputController.getActivePointerCount()}`;
    };

    renderDebug();
    const unsub = mobileInputController.subscribe(renderDebug);
    const timer = window.setInterval(renderDebug, 120);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [showDebug]);

  // ==================== LEFT 45% ZONE: MOVEMENT JOYSTICK ====================
  const handleLeftDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    measureJoystick();
    const accepted = mobileInputController.beginMovementPointer(e.pointerId, e.clientX, e.clientY);
    if (!accepted) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely if capture is unavailable
    }
    syncKnobVisual();
  };

  const handleLeftMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (mobileInputController.updateMovementPointer(e.pointerId, e.clientX, e.clientY)) {
      syncKnobVisual();
    }
  };

  const handleLeftEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    if (mobileInputController.endMovementPointer(e.pointerId)) {
      syncKnobVisual();
    }
  };

  // ==================== RIGHT 55% ZONE: CAMERA LOOK & TAP ====================
  const handleRightDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const accepted = mobileInputController.beginCameraPointer(e.pointerId, e.clientX, e.clientY);
    if (!accepted) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely if capture is unavailable
    }
  };

  const handleRightMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    mobileInputController.updateCameraPointer(e.pointerId, e.clientX, e.clientY);
  };

  const handleRightEnd = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    const result = mobileInputController.endCameraPointer(
      e.pointerId,
      e.clientX,
      e.clientY,
      cancelled
    );
    if (result.wasTap) {
      window.dispatchEvent(
        new CustomEvent('the-haunted-tap-interact', {
          detail: { clientX: result.x, clientY: result.y },
        })
      );
    }
  };

  const toggleRun = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    const next = !running;
    setRunning(next);
    mobileInputController.setRunning(next);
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
      {/* Development-Only Startup & Input Diagnostics Toggle + Overlay (excluded in production) */}
      {IS_DEV && (
        <div
          className="pointer-events-auto fixed top-16 left-2 right-2 z-50 flex flex-col items-start gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setShowDebug((v) => !v)}
            className="px-2 py-0.5 bg-black/80 border border-[#555] font-mono text-[10px] text-[#7CFC98] uppercase touch-manipulation"
          >
            {showDebug ? 'HIDE INPUT DBG' : 'SHOW INPUT DBG'}
          </button>
          {showDebug && (
            <pre
              ref={debugPreRef}
              className="pointer-events-none w-full bg-black/80 border border-[#3a3a3a] px-2 py-1 font-mono text-[9px] leading-tight text-[#7CFC98] whitespace-pre-wrap"
            />
          )}
        </div>
      )}

      {/* LEFT SCREEN ZONE: Dedicated Movement Joystick Region (touch-action: none) */}
      <div
        className={`pointer-events-auto absolute left-0 bottom-0 z-10 touch-none ${
          isLandscape ? 'top-12 w-[42%]' : 'top-16 w-[45%]'
        }`}
        onPointerDown={handleLeftDown}
        onPointerMove={handleLeftMove}
        onPointerUp={handleLeftEnd}
        onPointerCancel={handleLeftEnd}
        onLostPointerCapture={handleLeftEnd}
        aria-label="Movement joystick control zone"
      >
        <div
          ref={joyRingRef}
          className={`absolute rounded-full border-2 border-[#666]/65 bg-[#050505]/65 flex items-center justify-center pointer-events-none ${
            isLandscape
              ? 'left-5 bottom-4 w-24 h-24'
              : 'left-5 bottom-6 sm:left-8 sm:bottom-8 w-28 h-28'
          }`}
        >
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#777]/55 rounded-full" />
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#777]/55 rounded-full" />
          <div className="absolute left-2 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#777]/55 rounded-full" />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#777]/55 rounded-full" />
          <div className="absolute inset-4 rounded-full border border-[#333]/50 pointer-events-none" />
          <div
            ref={knobRef}
            className={`${
              isLandscape ? 'w-10 h-10' : 'w-11 h-11'
            } rounded-full bg-[#7a0b0b] border-2 border-[#d92b2b] pointer-events-none will-change-transform`}
            style={{ transform: 'translate3d(0px, 0px, 0px)' }}
          />
        </div>
      </div>

      {/* RIGHT SCREEN ZONE: Dedicated Camera Look & Tap-to-Interact Region (touch-action: none) */}
      <div
        ref={cameraZoneRef}
        className={`pointer-events-auto absolute right-0 bottom-0 z-10 touch-none ${
          isLandscape ? 'left-[42%] top-12' : 'left-[45%] top-16'
        }`}
        onPointerDown={handleRightDown}
        onPointerMove={handleRightMove}
        onPointerUp={(e) => handleRightEnd(e, false)}
        onPointerCancel={(e) => handleRightEnd(e, true)}
        onLostPointerCapture={(e) => handleRightEnd(e, true)}
        aria-label="Camera rotation and tap-to-interact zone"
      />

      {/* INTERACTIVE UI CLUSTER: Isolated Touch Targets (z-20, touch-action: manipulation) */}
      <div
        className={`pointer-events-auto absolute z-20 flex flex-col items-end touch-manipulation ${
          isLandscape
            ? 'right-4 bottom-4 gap-2'
            : 'right-4 bottom-5 sm:right-8 sm:bottom-8 gap-3'
        }`}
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
            className={`flex items-center gap-2 rounded-full font-cinzel text-xs tracking-[0.2em] uppercase active:scale-95 touch-manipulation ${
              isLandscape ? 'px-4 py-2.5' : 'px-5 py-3.5'
            } ${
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
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowJournal(true, 'clues');
            }}
            className={`${
              isLandscape ? 'w-10 h-10' : 'w-11 h-11'
            } rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95 touch-manipulation`}
            aria-label="Open Journal"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowJournal(true, 'rooms');
            }}
            className={`${
              isLandscape ? 'w-10 h-10' : 'w-11 h-11'
            } rounded-full border bg-[#0a0a0a]/90 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95 touch-manipulation`}
            aria-label="Open Inventory"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleRun}
            className={`${
              isLandscape ? 'w-10 h-10' : 'w-11 h-11'
            } rounded-full border inline-flex items-center justify-center active:scale-95 touch-manipulation ${
              running
                ? 'bg-[#650000] border-[#cc2222] text-white'
                : 'bg-[#0a0a0a]/90 border-[#333] text-[#C9C9C9]'
            }`}
            aria-label="Toggle Run"
          >
            <Footprints className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFlashlight();
              audioSystem.playFlashlightClick();
            }}
            className={`${
              isLandscape ? 'w-10 h-10' : 'w-11 h-11'
            } rounded-full border inline-flex items-center justify-center active:scale-95 touch-manipulation ${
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
