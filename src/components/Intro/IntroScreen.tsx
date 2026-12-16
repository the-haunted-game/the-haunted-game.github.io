import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { audioSystem } from '../../systems/AudioSystem';
import { horrorDirector } from '../../systems/HorrorDirector';
import { horrorAudioManager } from '../../systems/HorrorAudioManager';
import { pointerLockManager } from '../../systems/PointerLockManager';
import { isMobileDevice } from '../../systems/MobileInputController';
import { mobileOrientationManager } from '../../systems/MobileOrientationManager';

export const IntroScreen: React.FC = () => {
  const setPhase = useGameStore((s) => s.setPhase);
  const setAudioEnabled = useGameStore((s) => s.setAudioEnabled);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const hasSaved = useGameStore((s) => s.hasSavedProgress());
  const loadProgress = useGameStore((s) => s.loadProgress);
  const resetGame = useGameStore((s) => s.resetGame);

  const [stage, setStage] = useState<'prompt' | 'reveal' | 'entering'>('prompt');
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Subtle mouse-following flashlight effect on intro screen
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      setMousePos({
        x: (e.clientX / window.innerWidth) * 100,
        y: (e.clientY / window.innerHeight) * 100,
      });
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const handleEnableAudio = (withSound: boolean) => {
    if (withSound) {
      audioSystem.unlock();
      setAudioEnabled(true);
      // Play distant creepy breathing sound after enabling audio
      setTimeout(() => audioSystem.playBreathing(), 450);
      setTimeout(() => audioSystem.startAmbient(), 1200);
    } else {
      setAudioEnabled(false);
    }
    setStage('reveal');
  };

  const handleEnterNight = (continueSaved = false) => {
    if (stage === 'entering') return;
    setStage('entering');

    // Synchronously request Pointer Lock inside the actual user click gesture!
    pointerLockManager.requestLock(true);

    // On mobile devices, default gameplay to Landscape orientation inside the user gesture
    if (isMobileDevice()) {
      void mobileOrientationManager.requestOrientation('landscape', { tryFullscreen: true });
    }

    // Synchronously unlock & resume Web Audio inside Start Game click gesture (desktop + Android Chrome)
    horrorAudioManager.attachUserGestureUnlock();
    if (!useGameStore.getState().settings.muted) {
      audioSystem.unlock();
      audioSystem.ensureRunning();
      audioSystem.playHeavyDoorOpen();
      audioSystem.startAmbient();
    }

    horrorDirector.reset();
    if (continueSaved) {
      loadProgress();
    } else {
      resetGame();
      setPhase('intro');
    }

    // GSAP cinematic zoom-fade into the abandoned building
    if (containerRef.current) {
      gsap.to(containerRef.current, {
        scale: 1.18,
        opacity: 0,
        duration: 1.85,
        ease: 'power2.inOut',
        onComplete: () => {
          setPhase(continueSaved ? 'playing' : 'loading');
        },
      });
    } else {
      setPhase(continueSaved ? 'playing' : 'loading');
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#030303] flex flex-col items-center justify-center overflow-hidden select-none"
    >
      {/* Revealed Abandoned Asylum Silhouette through Cinematic Fog */}
      <AnimatePresence>
        {stage !== 'prompt' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 3.2, ease: 'easeOut' }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Procedural Abandoned Asylum Building SVG Silhouette */}
            <svg
              viewBox="0 0 1440 800"
              preserveAspectRatio="xMidYMax slice"
              className="absolute inset-0 w-full h-full opacity-55"
            >
              <defs>
                <radialGradient id="moonGlow" cx="50%" cy="22%" r="45%">
                  <stop offset="0%" stopColor="#354242" stopOpacity="0.5" />
                  <stop offset="55%" stopColor="#121616" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#030303" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="fogLayer" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#030303" stopOpacity="0" />
                  <stop offset="65%" stopColor="#1b1e1e" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#030303" stopOpacity="0.98" />
                </linearGradient>
              </defs>

              <rect width="1440" height="800" fill="url(#moonGlow)" />

              {/* Main asylum structure & broken spire */}
              <path
                d="M120 800 L120 420 L210 380 L210 340 L390 340 L390 290 L520 260 L580 180 L615 110 L650 180 L720 140 L790 180 L825 110 L860 180 L920 260 L1050 290 L1050 340 L1230 340 L1230 380 L1320 420 L1320 800 Z"
                fill="#070808"
                stroke="#181c1c"
                strokeWidth="2"
              />

              {/* Dim eerie windows (one glowing crimson) */}
              {[320, 440, 560, 880, 1000, 1120].map((wx, i) => (
                <rect
                  key={i}
                  x={wx}
                  y={420}
                  width="28"
                  height="58"
                  fill={i === 2 ? '#650000' : '#1b2424'}
                  opacity={i === 2 ? '0.75' : '0.45'}
                />
              ))}
              {/* Tall arched entrance doors */}
              <path d="M675 800 L675 595 Q720 545 765 595 L765 800 Z" fill="#020202" stroke="#300808" strokeWidth="2" />

              {/* Rolling ground fog */}
              <rect y="360" width="1440" height="440" fill="url(#fogLayer)" />
            </svg>

            {/* Mouse-following flashlight cone overlay */}
            <div
              className="absolute inset-0 transition-opacity duration-500"
              style={{
                background: `radial-gradient(circle 280px at ${mousePos.x}% ${mousePos.y}%, rgba(210, 225, 220, 0.11) 0%, rgba(10, 10, 10, 0.45) 45%, rgba(3, 3, 3, 0.94) 100%)`,
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Film grain & vignette */}
      <div className="horror-grain absolute inset-0 opacity-70 pointer-events-none" />
      <div className="horror-vignette absolute inset-0 pointer-events-none" />

      {/* STAGE 1: Pitch Black Warning + Audio Consent */}
      <AnimatePresence mode="wait">
        {stage === 'prompt' ? (
          <motion.div
            key="prompt"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl"
          >
            <p className="font-cinzel tracking-[0.35em] text-xs md:text-sm text-[#C9C9C9] animate-pulse mb-12">
              YOU SHOULD NOT HAVE COME HERE.
            </p>

            <p className="text-xs text-[#7a7a7a] tracking-widest uppercase mb-6 leading-relaxed">
              Headphones strongly recommended. Contains sudden jump scares, dark 3D environments, and disturbing audio.
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <button
                onClick={() => handleEnableAudio(true)}
                className="btn-blood px-7 py-3.5 rounded-sm font-cinzel text-xs md:text-sm tracking-[0.25em] text-[#e8e4e4] uppercase flex items-center gap-3 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-red-400" />
                ENABLE AUDIO &amp; CONTINUE
              </button>

              <button
                onClick={() => handleEnableAudio(false)}
                className="px-5 py-3.5 border border-[#252525] hover:border-[#4a4a4a] text-[#7a7a7a] hover:text-[#C9C9C9] font-cinzel text-xs tracking-[0.2em] uppercase flex items-center gap-2 transition-colors cursor-pointer"
              >
                <VolumeX className="w-4 h-4" />
                ENTER SILENTLY
              </button>
            </div>
          </motion.div>
        ) : (
          /* STAGE 2: Cinematic Title Reveal & ENTER THE NIGHT */
          <motion.div
            key="reveal"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
            className="relative z-10 flex flex-col items-center text-center px-6"
          >
            <p className="font-cinzel text-[11px] md:text-xs tracking-[0.45em] text-[#8f8f8f] animate-flicker mb-5">
              ST. JUDE PSYCHIATRIC HOSPITAL — EST. 1928
            </p>

            <h1 className="font-creepster text-6xl sm:text-8xl md:text-9xl tracking-[0.12em] text-[#C9C9C9] text-glow-red horror-chromatic mb-5">
              THE HAUNTED
            </h1>

            <p className="font-cinzel text-xs sm:text-sm md:text-base tracking-[0.34em] text-[#a6a6a6] mb-12">
              YOU ENTERED ALONE. YOU WILL NOT LEAVE ALONE.
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleEnterNight(false)}
                disabled={stage === 'entering'}
                className="btn-blood px-10 py-4 rounded-sm font-cinzel font-semibold text-sm md:text-base tracking-[0.32em] text-[#f0eaea] uppercase cursor-pointer"
              >
                {stage === 'entering' ? 'OPENING THE GATES...' : 'ENTER THE NIGHT'}
              </motion.button>

              {hasSaved && (
                <button
                  onClick={() => handleEnterNight(true)}
                  disabled={stage === 'entering'}
                  className="px-7 py-4 border border-[#4a1818] hover:border-[#A00000] bg-[#0a0606]/85 font-cinzel text-xs md:text-sm tracking-[0.26em] text-[#d6caca] uppercase transition-colors cursor-pointer"
                >
                  CONTINUE SAVED STAGE
                </button>
              )}
            </div>

            <div className="mt-10 hidden sm:flex flex-wrap justify-center gap-x-6 gap-y-2 text-[10px] md:text-xs tracking-[0.22em] text-[#666] uppercase font-inter">
              <span>WASD — Move</span>
              <span>Mouse — Look</span>
              <span>Shift — Run</span>
              <span>F — Flashlight</span>
              <span>E — Interact</span>
              <span>J — Journal</span>
              <span>ESC — Pause</span>
            </div>
            <div className="mt-8 flex sm:hidden flex-wrap justify-center gap-x-4 gap-y-1.5 text-[10px] tracking-[0.2em] text-[#777] uppercase font-inter">
              <span>Joystick — Move</span>
              <span>Swipe — Look</span>
              <span>Tap Objects — Interact</span>
            </div>

            <footer className="mt-10 font-cinzel text-[10px] tracking-[0.24em] text-[#5c5652]">
              © 2026 Deepak Aruldoss. All Rights Reserved.
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
