import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Flashlight, FlashlightOff, Footprints, Hand, KeyRound } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';

/**
 * Dedicated Pointer-Event Mobile Gameplay Interface:
 * - Left side: Isolated virtual analog joystick (tracked by joyPointerId; never rotates camera)
 * - Viewport surface: Tracks lookPointerId — distinguishes short tap (<10px, <300ms) for direct
 *   Touch-to-Interact raycasting vs swipe (>=10px) for smooth camera rotation!
 * - Contextual mobile-only action button (COLLECT KEY, LISTEN, READ, INSPECT, OPEN, UNLOCK)
 *   shown ONLY when targeting an object, with ZERO desktop E-key labels.
 */
export const MobileControls: React.FC = () => {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);

  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [running, setRunning] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lookStart = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookMoved = useRef(0);

  const MAX_RADIUS = 42;

  const updateJoystick = (clientX: number, clientY: number) => {
    const rawX = clientX - joyCenter.current.x;
    const rawY = clientY - joyCenter.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const x = Math.cos(angle) * clampedDist;
    const y = Math.sin(angle) * clampedDist;

    setJoyKnob({ x, y });
    const normX = Math.abs(x / MAX_RADIUS) < 0.12 ? 0 : x / MAX_RADIUS;
    const normY = Math.abs(y / MAX_RADIUS) < 0.12 ? 0 : -y / MAX_RADIUS;
    playerRuntime.mobileInput.moveX = normX;
    playerRuntime.mobileInput.moveY = normY;
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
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
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    playerRuntime.mobileInput.moveX = 0;
    playerRuntime.mobileInput.moveY = 0;
  };

  // Full-viewport look & direct tap-to-interact surface (isolated from joystick & HUD buttons)
  const handleViewportDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerId.current || lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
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

    // Only rotate camera once movement exceeds tap deadzone so tapping an object never jitters camera!
    if (lookMoved.current >= 8) {
      playerRuntime.mobileInput.lookDeltaX += dx * 1.1;
      playerRuntime.mobileInput.lookDeltaY += dy * 1.1;
    }
  };

  const handleViewportUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
    const elapsed = performance.now() - lookStart.current.time;

    // Short tap (<10px drag & <300ms) -> direct Touch-to-Interact raycast at tap coordinates!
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
        onPointerUp={handleViewportUp}
        onPointerCancel={handleViewportUp}
        aria-label="Swipe to look around or tap objects to interact"
      />

      {/* Left Virtual Movement Joystick */}
      <div className="pointer-events-auto absolute left-4 bottom-5 sm:left-8 sm:bottom-8 z-10">
        <div
          className="relative w-28 h-28 rounded-full border border-[#555]/55 bg-[#050505]/50 backdrop-blur-[2px] flex items-center justify-center touch-none shadow-[0_0_24px_rgba(0,0,0,0.7)]"
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
        >
          <div className="absolute inset-3 rounded-full border border-[#333]/40 pointer-events-none" />
          <div
            className="w-11 h-11 rounded-full bg-gradient-to-b from-[#7a0a0a] to-[#3d0404] border border-[#b82020] shadow-[0_0_14px_rgba(160,0,0,0.6)] pointer-events-none"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* Right Ergonomic Action Cluster (Contextual Button + Utility Controls) */}
      <div
        className="pointer-events-auto absolute right-4 bottom-5 sm:right-8 sm:bottom-8 z-10 flex flex-col items-end gap-3"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Contextual Mobile-Only Interaction Button (shown ONLY when targeting an object) */}
        <AnimatePresence>
          {interactionPrompt && mobileActionLabel && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 6 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => {
                e.stopPropagation();
                window.dispatchEvent(new Event('the-haunted-interact'));
              }}
              className={`flex items-center gap-2.5 px-5 py-3.5 rounded-full font-cinzel text-xs tracking-[0.2em] uppercase active:scale-95 transition-transform ${
                interactionPrompt.locked
                  ? 'bg-[#2a1515]/95 border border-[#883333] text-[#d6a0a0]'
                  : 'bg-[#8a0808] border-2 border-[#ff4444] text-white shadow-[0_0_24px_rgba(200,0,0,0.85)]'
              }`}
              aria-label={mobileActionLabel}
            >
              <Hand className="w-4 h-4" />
              <span>{mobileActionLabel}</span>
            </motion.button>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2">
          {/* Journal Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowJournal(true, 'clues');
            }}
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/85 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95"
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
            className="w-11 h-11 rounded-full border bg-[#0a0a0a]/85 border-[#554422] text-[#d4af37] inline-flex items-center justify-center active:scale-95"
            aria-label="Open Inventory"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {/* Run Toggle */}
          <button
            type="button"
            onClick={toggleRun}
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center transition-all active:scale-95 ${
              running
                ? 'bg-[#650000] border-[#cc2222] text-white'
                : 'bg-[#0a0a0a]/85 border-[#333] text-[#C9C9C9]'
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
            className={`w-11 h-11 rounded-full border inline-flex items-center justify-center transition-all active:scale-95 ${
              flashlightOn
                ? 'bg-[#1c2220]/90 border-[#99aba6] text-[#eef5f2]'
                : 'bg-[#0a0a0a]/85 border-[#333] text-[#666]'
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
