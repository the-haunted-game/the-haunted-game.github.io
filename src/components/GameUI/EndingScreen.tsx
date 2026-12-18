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

  const isMobile = orientation.isMobile;
  const isMobilePortrait = isMobile && !isMobileLandscape;

  return (
    <div
      className="fixed inset-0 z-50 h-[100vh] h-[100dvh] w-full bg-[#030303] flex flex-col items-center justify-center text-center overflow-hidden box-border"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      <div className="horror-grain absolute inset-0 opacity-60 pointer-events-none" />
      <div className="blood-vignette absolute inset-0 opacity-45 pointer-events-none" />

      <div
        className={`relative z-10 w-full min-h-0 flex flex-col items-center justify-center ${
          isMobileLandscape
            ? 'max-w-[min(92vw,680px)] py-1'
            : isMobilePortrait
              ? 'max-w-md py-3'
              : 'max-w-xl py-10'
        }`}
      >
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.4 }}
          className={`font-cinzel tracking-[0.34em] text-[#C9C9C9] uppercase ${
            isMobileLandscape
              ? 'text-[10px] mb-1'
              : isMobilePortrait
                ? 'text-xs mb-2.5'
                : 'text-sm sm:text-lg mb-4'
          }`}
        >
          YOU FOUND THE WAY OUT.
        </motion.p>

        {(step === 'line2' || step === 'end') && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4 }}
            className={`font-cinzel tracking-[0.28em] text-[#cc2626] uppercase ${
              isMobileLandscape
                ? 'text-xs mb-2.5'
                : isMobilePortrait
                  ? 'text-sm mb-5'
                  : 'text-base sm:text-xl mb-8'
            }`}
          >
            BUT YOU WERE NEVER ALONE.
          </motion.p>
        )}

        {step === 'end' && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.5 }}
            className="w-full"
          >
            <h1
              className={`font-creepster tracking-[0.14em] text-[#C9C9C9] text-glow-red ${
                isMobileLandscape
                  ? 'text-[clamp(2.2rem,10.5dvh,3.4rem)] leading-none mb-0.5'
                  : isMobilePortrait
                    ? 'text-[clamp(2.75rem,12vw,4rem)] leading-tight mb-1'
                    : 'text-6xl sm:text-8xl mb-1'
              }`}
            >
              THE HAUNTED
            </h1>
            <p
              className={`font-cinzel tracking-[0.55em] text-[#A00000] uppercase ${
                isMobileLandscape
                  ? 'text-[10px] mb-3'
                  : isMobilePortrait
                    ? 'text-[11px] mb-5'
                    : 'text-xs mb-8'
              }`}
            >
              THE END
            </p>

            <div
              className={`grid grid-cols-3 border-y border-[#252525] font-cinzel ${
                isMobileLandscape
                  ? 'gap-3 py-2.5 mb-3.5'
                  : isMobilePortrait
                    ? 'gap-2.5 py-3.5 mb-6'
                    : 'gap-4 py-5 mb-9'
              }`}
            >
              <div>
                <div
                  className={`text-[#C9C9C9] ${
                    isMobileLandscape ? 'text-lg' : isMobilePortrait ? 'text-xl' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {mins}:{secs.toString().padStart(2, '0')}
                </div>
                <div
                  className={`tracking-[0.18em] text-[#666] uppercase mt-0.5 ${
                    isMobileLandscape ? 'text-[9px]' : 'text-[10px]'
                  }`}
                >
                  Completion Time
                </div>
              </div>
              <div>
                <div
                  className={`text-[#A00000] ${
                    isMobileLandscape ? 'text-lg' : isMobilePortrait ? 'text-xl' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {triggeredScares.length}
                </div>
                <div
                  className={`tracking-[0.18em] text-[#666] uppercase mt-0.5 ${
                    isMobileLandscape ? 'text-[9px]' : 'text-[10px]'
                  }`}
                >
                  Scares Survived
                </div>
              </div>
              <div>
                <div
                  className={`text-[#d4af37] ${
                    isMobileLandscape ? 'text-lg' : isMobilePortrait ? 'text-xl' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {discoveredSecrets.length} / 3
                </div>
                <div
                  className={`tracking-[0.18em] text-[#666] uppercase mt-0.5 ${
                    isMobileLandscape ? 'text-[9px]' : 'text-[10px]'
                  }`}
                >
                  Secrets Found
                </div>
              </div>
            </div>

            <div
              className={`flex items-center justify-center ${
                isMobileLandscape
                  ? 'flex-row gap-2.5'
                  : isMobilePortrait
                    ? 'flex-col gap-2.5'
                    : 'flex-col sm:flex-row gap-3.5'
              }`}
            >
              <button
                onClick={handleRestart}
                className={`btn-blood rounded-sm font-cinzel tracking-[0.22em] text-[#f0eaea] uppercase inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation ${
                  isMobileLandscape
                    ? 'px-4 py-2 text-[10px]'
                    : isMobilePortrait
                      ? 'w-full px-6 py-3 text-xs'
                      : 'w-full sm:w-auto px-7 py-3.5 text-xs'
                }`}
              >
                <RotateCcw className={isMobileLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                PLAY AGAIN
              </button>

              <button
                onClick={handleMainMenu}
                className={`border border-[#2c2c2c] hover:border-[#650000] bg-[#0b0b0b] font-cinzel tracking-[0.2em] text-[#C9C9C9] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation ${
                  isMobileLandscape
                    ? 'px-4 py-2 text-[10px]'
                    : isMobilePortrait
                      ? 'w-full px-6 py-3 text-xs'
                      : 'w-full sm:w-auto px-6 py-3.5 text-xs'
                }`}
              >
                <Home className={isMobileLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                MAIN MENU
              </button>

              <button
                onClick={() => setShowCredits(true)}
                className={`border border-[#2c2c2c] hover:border-[#650000] bg-[#0b0b0b] font-cinzel tracking-[0.2em] text-[#999] hover:text-[#C9C9C9] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation ${
                  isMobileLandscape
                    ? 'px-4 py-2 text-[10px]'
                    : isMobilePortrait
                      ? 'w-full px-6 py-3 text-xs'
                      : 'w-full sm:w-auto px-6 py-3.5 text-xs'
                }`}
              >
                <Film className={isMobileLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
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
