import React, { useRef, useState } from 'react';
import { BookOpen, Flashlight, FlashlightOff, Footprints, Hand, KeyRound } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';

/**
 * Dedicated Multitouch Mobile Gameplay Interface:
 * - Left half: Responsive virtual analog joystick (tracks its own touch identifier)
 * - Right half: Full touch-and-drag camera look zone (tracks its own touch identifier simultaneously!)
 * - Ergonomic thumb-zone controls: Interact (context-aware), Flashlight, Run toggle
 * - Prevents accidental page scroll, bounce, and zoom during gameplay
 */
export const MobileControls: React.FC = () => {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);

  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [running, setRunning] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_RADIUS = 44;

  const handleJoyStart = (e: React.TouchEvent) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyTouchId.current = t.identifier;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(t.clientX, t.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const rawX = clientX - joyCenter.current.x;
    const rawY = clientY - joyCenter.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const x = Math.cos(angle) * clampedDist;
    const y = Math.sin(angle) * clampedDist;

    setJoyKnob({ x, y });
    // Small deadzone of 12%
    const normX = Math.abs(x / MAX_RADIUS) < 0.12 ? 0 : x / MAX_RADIUS;
    const normY = Math.abs(y / MAX_RADIUS) < 0.12 ? 0 : -y / MAX_RADIUS;
    playerRuntime.mobileInput.moveX = normX;
    playerRuntime.mobileInput.moveY = normY;
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setJoyKnob({ x: 0, y: 0 });
        playerRuntime.mobileInput.moveX = 0;
        playerRuntime.mobileInput.moveY = 0;
        break;
      }
    }
  };

  const handleLookStart = (e: React.TouchEvent) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        playerRuntime.mobileInput.lookDeltaX += (t.clientX - lookLast.current.x) * 1.15;
        playerRuntime.mobileInput.lookDeltaY += (t.clientY - lookLast.current.y) * 1.15;
        lookLast.current = { x: t.clientX, y: t.clientY };
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  const toggleRun = () => {
    const next = !running;
    setRunning(next);
    playerRuntime.mobileInput.running = next;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none touch-none">
      {/* Full Right-Half Touch-and-Drag Camera Rotation Surface */}
      <div
        className="pointer-events-auto absolute right-0 top-16 bottom-0 w-1/2 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
        aria-label="Touch and drag to look around"
      />

      {/* Left Virtual Movement Joystick */}
      <div className="pointer-events-auto absolute left-5 bottom-6 sm:left-8 sm:bottom-8">
        <div
          className="relative w-32 h-32 rounded-full border border-[#555]/55 bg-[#050505]/45 backdrop-blur-[2px] flex items-center justify-center touch-none shadow-[0_0_24px_rgba(0,0,0,0.7)]"
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          onTouchCancel={handleJoyEnd}
        >
          <div className="absolute inset-3 rounded-full border border-[#333]/40 pointer-events-none" />
          <div
            className="w-12 h-12 rounded-full bg-gradient-to-b from-[#7a0a0a] to-[#3d0404] border border-[#b82020] shadow-[0_0_16px_rgba(160,0,0,0.6)] pointer-events-none"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* Right Ergonomic Action Buttons */}
      <div className="pointer-events-auto absolute right-5 bottom-6 sm:right-8 sm:bottom-8 flex flex-col items-end gap-3">
        {/* Prominent Context-Aware Interact Button */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('the-haunted-interact'))}
          className={`flex items-center gap-2 px-5 py-3.5 rounded-full font-cinzel text-xs tracking-[0.2em] uppercase transition-all active:scale-95 ${
            interactionPrompt
              ? 'bg-[#8a0808] border-2 border-[#ff4444] text-white shadow-[0_0_24px_rgba(200,0,0,0.85)]'
              : 'bg-[#0a0a0a]/75 border border-[#3a3a3a] text-[#aaa]'
          }`}
          aria-label="Interact"
        >
          <Hand className="w-5 h-5" />
          <span>{interactionPrompt ? interactionPrompt.actionText : 'USE'}</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Journal Button */}
          <button
            type="button"
            onClick={() => setShowJournal(true, 'clues')}
            className="p-3 rounded-full border bg-[#0a0a0a]/80 border-[#554422] text-[#d4af37] active:scale-95"
            aria-label="Open Journal"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {/* Inventory / Keys Button */}
          <button
            type="button"
            onClick={() => setShowJournal(true, 'rooms')}
            className="p-3 rounded-full border bg-[#0a0a0a]/80 border-[#554422] text-[#d4af37] active:scale-95"
            aria-label="Open Inventory"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {/* Run Toggle */}
          <button
            type="button"
            onClick={toggleRun}
            className={`p-3.5 rounded-full border transition-all active:scale-95 ${
              running
                ? 'bg-[#650000] border-[#cc2222] text-white'
                : 'bg-[#0a0a0a]/75 border-[#333] text-[#C9C9C9]'
            }`}
            aria-label="Toggle Run"
          >
            <Footprints className="w-5 h-5" />
          </button>

          {/* Flashlight Toggle */}
          <button
            type="button"
            onClick={() => {
              toggleFlashlight();
              audioSystem.playFlashlightClick();
            }}
            className={`p-3.5 rounded-full border transition-all active:scale-95 ${
              flashlightOn
                ? 'bg-[#1c2220]/90 border-[#99aba6] text-[#eef5f2]'
                : 'bg-[#0a0a0a]/75 border-[#333] text-[#666]'
            }`}
            aria-label="Toggle Flashlight"
          >
            {flashlightOn ? <Flashlight className="w-5 h-5" /> : <FlashlightOff className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
