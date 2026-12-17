import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Home, Film, X } from 'lucide-react';
import { useGameStore, playerRuntime } from '../../store/gameStore';
import { jumpScareManager } from '../../systems/JumpScareManager';
import { horrorDirector } from '../../systems/HorrorDirector';
import { audioSystem } from '../../systems/AudioSystem';
import { horrorAudioManager } from '../../systems/HorrorAudioManager';
import { pointerLockManager } from '../../systems/PointerLockManager';
import { mobileOrientationManager } from '../../systems/MobileOrientationManager';

export const EndingScreen: React.FC = () => {
  const stats = useGameStore((s) => s.stats);
  const triggeredScares = useGameStore((s) => s.triggeredScares);
  const discoveredSecrets = useGameStore((s) => s.discoveredSecrets);
  const resetGame = useGameStore((s) => s.resetGame);
  const setPhase = useGameStore((s) => s.setPhase);

  const [step, setStep] = useState<'line1' | 'line2' | 'end'>('line1');
  const [showCredits, setShowCredits] = useState(false);
  const orientation = useSyncExternalStore(
    mobileOrientationManager.subscribe,
    mobileOrientationManager.getSnapshot
  );
  const isMobileLandscape = orientation.isMobile && orientation.actualOrientation === 'landscape';

  // Exact requested cinematic reveal sequence:
  // "YOU FOUND THE WAY OUT." -> Pause -> "BUT SOMETHING FOLLOWED YOU HOME." -> THE HAUNTED / THE END
  useEffect(() => {
    const t1 = setTimeout(() => setStep('line2'), 2400);
    const t2 = setTimeout(() => setStep('end'), 5000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const elapsedSec = Math.max(1, Math.floor((Date.now() - stats.startedAt) / 1000));
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  const handleRestart = () => {
    jumpScareManager.clearAll();
    horrorAudioManager.stopFinalExitAudio();
    horrorDirector.reset();
    playerRuntime.resetPosition = true;
    resetGame();
    useGameStore.getState().triggerRoomBanner(1);
    pointerLockManager.requestLock(true);
  };

  const handleMainMenu = () => {
    jumpScareManager.clearAll();
    horrorAudioManager.stopFinalExitAudio();
    audioSystem.stopAmbient();
    playerRuntime.resetPosition = true;
    setPhase('intro');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#030303] flex flex-col items-center justify-center px-6 text-center overflow-y-auto">
      <div className="horror-grain absolute inset-0 opacity-60 pointer-events-none" />
      <div className="blood-vignette absolute inset-0 opacity-45 pointer-events-none" />

      <div className="relative z-10 max-w-xl w-full py-10">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.4 }}
          className="font-cinzel text-sm sm:text-lg tracking-[0.34em] text-[#C9C9C9] uppercase mb-4"
        >
          YOU FOUND THE WAY OUT.
        </motion.p>

        {(step === 'line2' || step === 'end') && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4 }}
            className="font-cinzel text-base sm:text-xl tracking-[0.28em] text-[#cc2626] uppercase mb-8"
          >
            BUT YOU WERE NEVER ALONE.
          </motion.p>
        )}

        {step === 'end' && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.5 }}
          >
            <h1 className="font-creepster text-6xl sm:text-8xl tracking-[0.14em] text-[#C9C9C9] text-glow-red mb-1">
              THE HAUNTED
            </h1>
            <p className="font-cinzel text-xs tracking-[0.55em] text-[#A00000] uppercase mb-8">
              THE END
            </p>

            <div className="grid grid-cols-3 gap-4 border-y border-[#252525] py-5 mb-9 font-cinzel">
              <div>
                <div className="text-xl sm:text-2xl text-[#C9C9C9]">
                  {mins}:{secs.toString().padStart(2, '0')}
                </div>
                <div className="text-[10px] tracking-[0.2em] text-[#666] uppercase mt-1">
                  Completion Time
                </div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl text-[#A00000]">{triggeredScares.length}</div>
                <div className="text-[10px] tracking-[0.2em] text-[#666] uppercase mt-1">
                  Scares Survived
                </div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl text-[#d4af37]">
                  {discoveredSecrets.length} / 3
                </div>
                <div className="text-[10px] tracking-[0.2em] text-[#666] uppercase mt-1">
                  Secrets Found
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                onClick={handleRestart}
                className="btn-blood w-full sm:w-auto px-7 py-3.5 rounded-sm font-cinzel text-xs tracking-[0.25em] text-[#f0eaea] uppercase inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                PLAY AGAIN
              </button>

              <button
                onClick={handleMainMenu}
                className="w-full sm:w-auto px-6 py-3.5 border border-[#2c2c2c] hover:border-[#650000] bg-[#0b0b0b] font-cinzel text-xs tracking-[0.22em] text-[#C9C9C9] uppercase inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                MAIN MENU
              </button>

              <button
                onClick={() => setShowCredits(true)}
                className="w-full sm:w-auto px-6 py-3.5 border border-[#2c2c2c] hover:border-[#650000] bg-[#0b0b0b] font-cinzel text-xs tracking-[0.22em] text-[#999] hover:text-[#C9C9C9] uppercase inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                CREDITS
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Credits Modal */}
      <AnimatePresence>
        {showCredits && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCredits(false)}
            className={`${
              isMobileLandscape ? 'mobile-landscape-backdrop p-2' : 'p-4'
            } fixed inset-0 z-50 bg-black/90 flex items-center justify-center`}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full bg-[#09090a] border border-[#2b1515] text-center ${
                isMobileLandscape
                  ? 'max-w-[min(92vw,680px)] max-h-[calc(100dvh-14px)] overflow-hidden p-4'
                  : 'max-w-md p-7'
              }`}
            >
              <button
                onClick={() => setShowCredits(false)}
                className="absolute top-3 right-3 text-[#777] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className={`font-creepster tracking-[0.16em] text-[#A00000] ${isMobileLandscape ? 'text-2xl mb-3' : 'text-4xl mb-6'}`}>
                CREDITS
              </h3>
              <div className={`${isMobileLandscape ? 'grid grid-cols-2 gap-3 text-[10px]' : 'space-y-4 text-xs'} font-cinzel tracking-[0.16em] text-[#aaa]`}>
                <div>
                  <div className="text-[9px] text-[#666] uppercase">GAME &amp; DIRECTION</div>
                  <div className="text-[#C9C9C9] mt-0.5">THE HAUNTED — 13-ROOM EDITION</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#666] uppercase">EXPERIENCE &amp; ATMOSPHERE</div>
                  <div className="text-[#C9C9C9] mt-0.5">THE HAUNTED — PSYCHOLOGICAL HORROR</div>
                </div>
                <div>
                  <div className="text-[9px] text-[#666] uppercase">SPATIAL HORROR AUDIO</div>
                  <div className="text-[#C9C9C9] mt-0.5">3D SPATIAL SOUND DESIGN • 13 CHAPTERS</div>
                </div>
                <div className={isMobileLandscape ? 'col-span-2' : ''}>
                  <div className="text-[9px] text-[#666] uppercase">THE 13 ROOMS</div>
                  <div className="text-[#C9C9C9] mt-0.5 leading-relaxed">
                    RECEPTION • WARD • MIRROR ROOM • NURSERY • OPERATING ROOM • BASEMENT • MORGUE • THE RING • CHAPEL • ARCHIVE • THE CONJURING: MISS ME • FINAL CORRIDOR • THE CURSE
                  </div>
                </div>
                <div className={`${isMobileLandscape ? 'col-span-2 pt-2' : 'pt-3'} border-t border-[#221a1a] text-[10px] tracking-[0.22em] text-[#6a6460]`}>
                  © 2026 Deepak Aruldoss. All Rights Reserved.
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
