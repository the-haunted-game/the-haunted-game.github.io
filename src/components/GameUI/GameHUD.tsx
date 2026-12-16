import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  BookOpen,
  Flashlight,
  FlashlightOff,
  KeyRound,
  Pause,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ROOMS_METADATA } from '../../data/roomsData';
import { audioSystem } from '../../systems/AudioSystem';
import { pointerLockManager } from '../../systems/PointerLockManager';
import { detectTouchDevice, isMobileDevice } from '../../systems/MobileInputController';
import { mobileOrientationManager } from '../../systems/MobileOrientationManager';
import { randomHorrorDirector } from '../../systems/RandomHorrorDirector';
import { horrorAudioManager } from '../../systems/HorrorAudioManager';
import { MobileControls } from './MobileControls';
import { PuzzleModal } from '../Interactions/PuzzleModal';
import { JournalModal } from '../Interactions/JournalModal';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

export const GameHUD: React.FC = () => {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const roomObjectives = useGameStore((s) => s.roomObjectives);
  const stageTransition = useGameStore((s) => s.stageTransition);
  const levelBanner = useGameStore((s) => s.levelBanner);
  const clearLevelBanner = useGameStore((s) => s.clearLevelBanner);
  const keyNotification = useGameStore((s) => s.keyNotification);
  const hintNotification = useGameStore((s) => s.hintNotification);
  const achievementBanner = useGameStore((s) => s.achievementBanner);
  const objective = useGameStore((s) => s.objective);
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const inventory = useGameStore((s) => s.inventory);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);
  const inspectedDocument = useGameStore((s) => s.inspectedDocument);
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const showJournal = useGameStore((s) => s.showJournal);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const closeDocument = useGameStore((s) => s.closeDocument);
  const subtitle = useGameStore((s) => s.subtitle);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const setPhase = useGameStore((s) => s.setPhase);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  // Synchronous touch & strict mobile detection (desktop never gets mobile orientation UI)
  const [isTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [isMobile] = useState<boolean>(() => isMobileDevice());
  const orientation = useSyncExternalStore(
    mobileOrientationManager.subscribe,
    mobileOrientationManager.getSnapshot
  );
  const isMobileLandscape = isMobile && orientation.actualOrientation === 'landscape';
  const [showScareTester, setShowScareTester] = useState(false);

  const showMobileUI = isTouchDevice || settings.forceMobileControls;
  const anyModalOpen = Boolean(inspectedDocument || activePuzzleId || showJournal);

  // Auto-dismiss level title banner after 3.8 seconds
  useEffect(() => {
    if (!levelBanner) return;
    const t = setTimeout(() => clearLevelBanner(), 3800);
    return () => clearTimeout(t);
  }, [levelBanner, clearLevelBanner]);

  const handleMuteToggle = () => {
    const nextMuted = !settings.muted;
    updateSettings({ muted: nextMuted });
    if (!nextMuted) {
      audioSystem.unlock();
      audioSystem.ensureRunning();
    }
    audioSystem.setAudioConfig({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      envVolume: settings.envVolume,
      scareVolume: settings.scareVolume,
      spatialAudio: settings.spatialAudio,
      muted: nextMuted,
    });
  };

  const levelInfo = ROOMS_METADATA[currentLevel];
  const currentObjState = roomObjectives[currentLevel] ?? 'INVESTIGATION';
  const hasCurrentRoomKey = inventory.includes(levelInfo.keyId);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {/* Subtle Center Crosshair */}
      {!anyModalOpen && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`w-1.5 h-1.5 rounded-full transition-all duration-150 ${
              interactionPrompt
                ? 'bg-[#c92a2a] scale-150 shadow-[0_0_10px_rgba(160,0,0,0.9)]'
                : 'bg-[#C9C9C9]/45'
            }`}
          />
        </div>
      )}

      {/* Top-Left: Standardized Objective Panel (responsive width, zero backdrop-blur on mobile) */}
      <div
        className={
          isMobileLandscape
            ? 'absolute top-2 left-3 max-w-[270px] bg-[#070708]/85 border border-[#221c1c] px-2.5 py-1.5'
            : 'absolute top-3 left-3 sm:top-5 sm:left-5 w-[calc(100vw-156px)] max-w-[260px] sm:max-w-none sm:w-80 bg-[#070708]/85 border border-[#221c1c] px-3 py-2 sm:px-3.5 sm:py-2.5'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-cinzel text-[10px] tracking-[0.26em] text-[#A00000] uppercase">
            STAGE {currentLevel.toString().padStart(2, '0')} / {Object.keys(ROOMS_METADATA).length}
          </span>
          {hasCurrentRoomKey && (
            <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.14em] text-[#d4af37] font-cinzel uppercase">
              <KeyRound className="w-3 h-3" />
              KEY ACQUIRED
            </span>
          )}
        </div>

        <div
          className={`font-cinzel tracking-[0.18em] text-[#e0dcdc] mt-0.5 truncate ${
            isMobileLandscape ? 'text-xs' : 'text-sm'
          }`}
        >
          {levelInfo.name}
        </div>

        <p
          className={`font-inter text-[#b5b0a8] leading-snug ${
            isMobileLandscape ? 'text-[11px] mt-0.5 line-clamp-1' : 'text-xs mt-1.5'
          }`}
        >
          {objective}
        </p>

        {/* Subtle 4-dot room objective progress bar */}
        <div className={`flex items-center gap-1.5 ${isMobileLandscape ? 'mt-1.5' : 'mt-2'}`}>
          {(['INVESTIGATION', 'PUZZLE_SOLVING', 'KEY_DISCOVERED', 'NEXT_ROOM'] as const).map(
            (st, idx) => {
              const order = ['INVESTIGATION', 'PUZZLE_SOLVING', 'KEY_DISCOVERED', 'NEXT_ROOM', 'ROOM_COMPLETED'];
              const activeIdx = order.indexOf(currentObjState);
              const done = idx < activeIdx;
              const current = idx === activeIdx;
              return (
                <div
                  key={st}
                  className={`h-0.5 flex-1 transition-colors duration-300 ${
                    done ? 'bg-[#48b86a]' : current ? 'bg-[#A00000]' : 'bg-[#262222]'
                  }`}
                />
              );
            }
          )}
        </div>
      </div>

      {/* Top-Right: Uniformly Sized Action Buttons */}
      <div
        className={`pointer-events-auto absolute flex items-center gap-2 ${
          isMobileLandscape ? 'top-2 right-3' : 'top-4 right-4 sm:top-5 sm:right-5'
        }`}
      >
        {/* Mobile-Only Orientation Switch Button (NEVER rendered on desktop) */}
        {isMobile && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void mobileOrientationManager.toggleOrientation();
            }}
            title={
              orientation.actualOrientation === 'landscape'
                ? 'Switch to Portrait Mode'
                : 'Switch to Landscape Mode'
            }
            aria-label={
              orientation.actualOrientation === 'landscape'
                ? 'Current mode: Landscape. Switch to Portrait'
                : 'Current mode: Portrait. Switch to Landscape'
            }
            className={`${
              isMobileLandscape ? 'h-8 px-2.5' : 'h-9 px-2.5'
            } bg-[#080808]/80 border border-[#252525] hover:border-[#650000] active:border-[#A00000] text-[#bbb] hover:text-white font-cinzel text-[10px] tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation`}
          >
            <RotateCw className="w-3.5 h-3.5 text-[#cc3333]" />
            <span>{orientation.actualOrientation === 'landscape' ? 'LAND' : 'PORT'}</span>
          </button>
        )}

        <button
          onClick={() => {
            pointerLockManager.releaseLock();
            setShowJournal(true);
          }}
          title="Journal & Inventory (J)"
          className={`${
            isMobileLandscape ? 'h-8 px-2.5' : 'h-9 px-3'
          } bg-[#080808]/80 border border-[#252525] hover:border-[#650000] text-[#bbb] hover:text-white font-cinzel text-[11px] tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#d4af37]" />
          <span className="hidden sm:inline">JOURNAL [J]</span>
        </button>

        <button
          onClick={handleMuteToggle}
          title={settings.muted ? 'Unmute Audio' : 'Mute Audio'}
          className={`${
            isMobileLandscape ? 'h-8 w-8' : 'h-9 w-9'
          } bg-[#080808]/80 border border-[#252525] hover:border-[#650000] text-[#999] hover:text-[#C9C9C9] inline-flex items-center justify-center transition-colors cursor-pointer`}
        >
          {settings.muted ? <VolumeX className="w-4 h-4 text-[#A00000]" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          onClick={() => {
            pointerLockManager.releaseLock();
            setPhase('paused');
          }}
          title="Pause (ESC)"
          className={`${
            isMobileLandscape ? 'h-8 px-2.5' : 'h-9 px-3'
          } bg-[#080808]/80 border border-[#252525] hover:border-[#650000] text-[#999] hover:text-[#C9C9C9] font-cinzel text-[11px] tracking-[0.18em] inline-flex items-center gap-2 transition-colors cursor-pointer`}
        >
          <Pause className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">PAUSE</span>
        </button>
      </div>

      {/* Mobile-Only Non-Blocking Rotate Device Instruction (shown only if browser denies/lacks orientation lock) */}
      {isMobile && orientation.showRotateHint && !anyModalOpen && !keyNotification && !hintNotification && (
        <div
          className={`pointer-events-auto absolute ${
            isMobileLandscape ? 'top-12' : 'top-24'
          } left-1/2 -translate-x-1/2 z-40 bg-[#0b0707]/92 border border-[#650000]/80 px-3.5 py-2 flex items-center gap-2.5 shadow-[0_0_24px_rgba(0,0,0,0.85)] max-w-[90vw]`}
        >
          <RotateCw className="w-3.5 h-3.5 text-[#cc3333] shrink-0" />
          <span className="font-cinzel text-[10px] tracking-[0.18em] text-[#e0d8d4] uppercase whitespace-nowrap">
            Rotate device to {orientation.preferredOrientation === 'landscape' ? 'Landscape' : 'Portrait'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              mobileOrientationManager.dismissRotateHint();
            }}
            aria-label="Dismiss rotate instruction"
            className="text-[#888] hover:text-white p-0.5 cursor-pointer touch-manipulation"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Key Collection Notification (~2.2s subtle animation) */}
      <AnimatePresence>
        {keyNotification && (
          <motion.div
            key={keyNotification.id}
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#0d0a07]/95 border border-[#a8822c] px-5 py-2.5 flex items-center gap-3 shadow-[0_0_28px_rgba(0,0,0,0.85)]"
          >
            <KeyRound className="w-4 h-4 text-[#d4af37]" />
            <div className="text-left">
              <div className="font-cinzel text-xs tracking-[0.26em] text-[#f0e4c8] uppercase">
                ROOM KEY ACQUIRED
              </div>
              <div className="font-inter text-[11px] text-[#b8a98a]">
                {keyNotification.keyName} added to inventory
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Optional Hint Discovered Notification */}
      <AnimatePresence>
        {hintNotification && !keyNotification && (
          <motion.div
            key={hintNotification.id}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#0a0c0e]/95 border border-[#4e788c] px-5 py-2.5 flex items-center gap-3 shadow-[0_0_28px_rgba(0,0,0,0.85)]"
          >
            <BookOpen className="w-4 h-4 text-[#7ec2e0]" />
            <div className="text-left">
              <div className="font-cinzel text-xs tracking-[0.24em] text-[#d8ecf5] uppercase">
                OPTIONAL HINT DISCOVERED
              </div>
              <div className="font-inter text-[11px] text-[#9ab4c2]">
                Saved to Journal (Room {hintNotification.roomId.toString().padStart(2, '0')})
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fallback Pointer Lock Overlay: CLICK TO ENABLE MOUSE LOOK */}
      {!pointerLocked && !isTouchDevice && !anyModalOpen && !keyNotification && !hintNotification && (
        <div
          onClick={() => pointerLockManager.requestLock()}
          className="pointer-events-auto absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#080606]/90 border border-[#650000]/80 hover:border-[#A00000] text-[11px] font-cinzel tracking-[0.24em] text-[#e0d8d4] uppercase whitespace-nowrap cursor-pointer shadow-[0_0_20px_rgba(0,0,0,0.85)] transition-colors"
        >
          CLICK TO ENABLE MOUSE LOOK
        </div>
      )}

      {/* Achievement Unlocked Toast */}
      <AnimatePresence>
        {achievementBanner && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="absolute top-24 right-5 bg-[#120e09]/95 border border-[#8c6b28] px-4 py-3 flex items-center gap-3 shadow-[0_0_25px_rgba(0,0,0,0.8)]"
          >
            <Award className="w-5 h-5 text-[#d4af37]" />
            <div>
              <div className="font-cinzel text-[9px] tracking-[0.3em] text-[#d4af37] uppercase">
                ACHIEVEMENT UNLOCKED
              </div>
              <div className="font-cinzel text-xs text-[#f0e6d2]">{achievementBanner.title}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Left: Minimal Constant Flashlight Indicator */}
      {!showMobileUI && (
        <div className="absolute bottom-5 left-5 flex items-center gap-2.5 bg-[#050505]/75 border border-[#1d1d1d] px-3 py-2">
          {flashlightOn ? (
            <Flashlight className="w-4 h-4 text-[#d8e0d8]" />
          ) : (
            <FlashlightOff className="w-4 h-4 text-[#555]" />
          )}
          <span className="text-[10px] font-cinzel tracking-[0.2em] text-[#aaa]">
            FLASHLIGHT [F] — {flashlightOn ? 'ON' : 'OFF'}
          </span>
        </div>
      )}

      {/* Center-Bottom: Desktop-Only [E] Interaction Prompt (NEVER shown on mobile!) */}
      <AnimatePresence>
        {interactionPrompt && !anyModalOpen && !showMobileUI && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2 bg-[#060606]/85 border border-[#650000]/75"
          >
            <span className="px-2 py-0.5 bg-[#650000] text-[#f0eaea] font-cinzel text-xs font-bold">
              E
            </span>
            <span className="font-cinzel text-xs tracking-[0.2em] text-[#C9C9C9] uppercase">
              {interactionPrompt.actionText} {interactionPrompt.label}
              {interactionPrompt.locked ? ' (LOCKED)' : ''}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Atmospheric Subtitles (elevated cleanly above mobile controls so zero overlap) */}
      <AnimatePresence>
        {subtitle && (
          <motion.div
            key={subtitle.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`absolute ${
              showMobileUI ? (isMobileLandscape ? 'bottom-20' : 'bottom-44') : 'bottom-10'
            } left-1/2 -translate-x-1/2 max-w-[88vw] sm:max-w-lg px-4 py-1.5 bg-[#030303]/80 text-center`}
          >
            <p className="font-cinzel text-xs sm:text-sm tracking-[0.14em] text-[#d6d0c8] italic">
              {subtitle.text}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cinematic Level Entry Banner */}
      <AnimatePresence>
        {levelBanner && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="absolute top-1/4 left-1/2 -translate-x-1/2 text-center pointer-events-none"
          >
            <div className="font-cinzel text-xs tracking-[0.45em] text-[#A00000] uppercase mb-2">
              {levelBanner.subtitle}
            </div>
            <div className="font-creepster text-4xl sm:text-6xl tracking-[0.16em] text-[#C9C9C9] text-glow-red">
              {levelBanner.name}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Document & Haunted Polaroid Inspector Modal */}
      <AnimatePresence>
        {inspectedDocument && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`${
              isMobileLandscape ? 'mobile-landscape-backdrop p-2' : 'p-4'
            } pointer-events-auto fixed inset-0 z-40 bg-black/85 flex items-center justify-center`}
            onClick={() => {
              closeDocument();
              pointerLockManager.requestLock();
            }}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full shadow-[0_0_60px_rgba(0,0,0,0.95)] border ${
                isMobileLandscape
                  ? 'max-w-[min(94vw,720px)] max-h-[calc(100dvh-14px)] overflow-hidden p-3.5 flex flex-col'
                  : 'max-w-lg p-6 sm:p-8'
              } ${
                inspectedDocument.medium === 'terminal' || inspectedDocument.medium === 'medical_display'
                  ? 'bg-[#05110d] border-[#1f6b52]'
                  : inspectedDocument.medium === 'metal_plate' || inspectedDocument.medium === 'electrical_panel'
                    ? 'bg-[#0c1114] border-[#42545e]'
                    : inspectedDocument.medium === 'mirror_reflection'
                      ? 'bg-[#0b1014] border-[#5f7c8a]'
                      : inspectedDocument.medium === 'telephone' || inspectedDocument.medium === 'audio_tape'
                        ? 'bg-[#100d0b] border-[#5a4228]'
                        : 'bg-[#0d0c0b] border-[#3a2a24]'
              }`}
            >
              <button
                onClick={() => {
                  closeDocument();
                  pointerLockManager.requestLock();
                }}
                className={`absolute ${isMobileLandscape ? 'top-2.5 right-3' : 'top-4 right-4'} z-10 text-[#777] hover:text-[#C9C9C9] cursor-pointer`}
                aria-label="Close Document"
              >
                <X className="w-5 h-5" />
              </button>

              {isMobileLandscape ? (
                <>
                  {/* Compact Mobile Landscape Header */}
                  <div className="flex items-center justify-between gap-2 pr-8 pb-2 mb-2.5 border-b border-[#25201c] shrink-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-cinzel text-[9px] tracking-[0.26em] text-[#A00000] uppercase truncate">
                          {inspectedDocument.subtitle}
                        </span>
                        {inspectedDocument.category === 'optional_hint' && (
                          <span className="px-1.5 py-0.5 bg-[#12222b] border border-[#3e6b82] text-[8px] font-cinzel tracking-[0.16em] text-[#8fd0ee] uppercase shrink-0">
                            OPTIONAL HINT
                          </span>
                        )}
                      </div>
                      <h3
                        className={`text-sm tracking-[0.12em] truncate ${
                          inspectedDocument.medium === 'terminal' || inspectedDocument.medium === 'medical_display'
                            ? 'font-mono text-[#52e0a8]'
                            : 'font-cinzel text-[#d9d2c5]'
                        }`}
                      >
                        {inspectedDocument.title}
                      </h3>
                    </div>
                  </div>

                  {/* Zero-Scroll Mobile Landscape Body: Side-by-side for Photo/Drawing, wide compact for Text */}
                  {inspectedDocument.type === 'photo' || inspectedDocument.medium === 'child_drawing' ? (
                    <div className="flex items-center gap-4 flex-1 min-h-0">
                      <div className="w-[46%] shrink-0 flex items-center justify-center">
                        {inspectedDocument.type === 'photo' ? (
                          <div className="w-full bg-[#e6e1d5] p-2 pb-4 shadow-inner">
                            <div className="relative w-full aspect-[5/3] max-h-[calc(100dvh-118px)] bg-[#101413] overflow-hidden flex items-center justify-center">
                              <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid meet" className="w-full h-full">
                                <rect width="400" height="240" fill="#0c100f" />
                                <polygon points="0,0 140,70 140,170 0,240" fill="#181e1c" />
                                <polygon points="400,0 260,70 260,170 400,240" fill="#181e1c" />
                                <polygon points="140,170 260,170 400,240 0,240" fill="#131817" />
                                <rect x="175" y="18" width="50" height="8" fill="#89a89f" opacity="0.7" />
                                <rect x="184" y="46" width="32" height="5" fill="#89a89f" opacity="0.5" />
                                {inspectedDocument.hauntedRevealed && (
                                  <g>
                                    <rect x="172" y="88" width="56" height="82" fill="#040505" stroke="#451010" strokeWidth="2" />
                                    <text
                                      x="200"
                                      y="214"
                                      textAnchor="middle"
                                      fill="#a00000"
                                      fontSize="20"
                                      fontFamily="Creepster, cursive"
                                      letterSpacing="3"
                                    >
                                      YOU ARE NOT ALONE
                                    </text>
                                  </g>
                                )}
                              </svg>
                            </div>
                          </div>
                        ) : (
                          <div className="w-full bg-[#c9bfa8] p-2 border border-[#6e6452]">
                            <svg viewBox="0 0 360 110" preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-[calc(100dvh-120px)]">
                              <rect x="8" y="8" width="104" height="94" fill="#d9d1be" stroke="#443b30" strokeWidth="2" />
                              <circle cx="60" cy="46" r="16" fill="#d4a024" />
                              <text x="60" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">1. SUN</text>
                              <rect x="128" y="8" width="104" height="94" fill="#cfc7b4" stroke="#443b30" strokeWidth="2" />
                              <polygon points="168,80 180,26 196,80" fill="#181615" />
                              <text x="180" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">2. SHADOW</text>
                              <rect x="248" y="8" width="104" height="94" fill="#c7bfac" stroke="#443b30" strokeWidth="2" />
                              <rect x="284" y="24" width="32" height="54" fill="#2a1d14" stroke="#110c09" strokeWidth="2" />
                              <text x="300" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">3. DOOR</text>
                            </svg>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3 h-full">
                        <p className="font-inter text-xs leading-snug text-[#d8d2c6] whitespace-pre-wrap tabular-nums">
                          {inspectedDocument.hauntedRevealed
                            ? 'The photograph has changed. The door at the end of the empty corridor is now wide open, and fresh red handwriting has appeared across the print.'
                            : inspectedDocument.content}
                        </p>
                        <div className="pt-2 border-t border-[#25201c] flex items-center justify-end">
                          <button
                            onClick={() => {
                              closeDocument();
                              pointerLockManager.requestLock();
                            }}
                            className="px-4 py-1.5 border border-[#650000] text-[11px] font-cinzel tracking-[0.22em] text-[#C9C9C9] active:bg-[#650000]/40 uppercase cursor-pointer"
                          >
                            CLOSE
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p
                        className={`text-[11px] leading-snug whitespace-pre-wrap tabular-nums flex-1 ${
                          inspectedDocument.medium === 'terminal' || inspectedDocument.medium === 'medical_display'
                            ? 'font-mono text-[#c4f2df] tracking-wide'
                            : 'font-inter text-[#d8d2c6]'
                        }`}
                      >
                        {inspectedDocument.content}
                      </p>
                      <div className="mt-2.5 pt-2 border-t border-[#25201c] flex items-center justify-between gap-2 shrink-0">
                        <span className="font-cinzel text-[9px] tracking-[0.22em] text-[#8a8278] uppercase">
                          TAP CLOSE TO CONTINUE
                        </span>
                        <button
                          onClick={() => {
                            closeDocument();
                            pointerLockManager.requestLock();
                          }}
                          className="px-4 py-1.5 border border-[#650000] text-[11px] font-cinzel tracking-[0.22em] text-[#C9C9C9] active:bg-[#650000]/40 uppercase cursor-pointer"
                        >
                          CLOSE
                        </button>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 mb-1 pr-8">
                    <span className="font-cinzel text-[10px] tracking-[0.3em] text-[#A00000] uppercase">
                      {inspectedDocument.subtitle}
                    </span>
                    {inspectedDocument.category === 'optional_hint' && (
                      <span className="px-2 py-0.5 bg-[#12222b] border border-[#3e6b82] text-[9px] font-cinzel tracking-[0.2em] text-[#8fd0ee] uppercase">
                        OPTIONAL HINT
                      </span>
                    )}
                  </div>
                  <h3
                    className={`text-lg sm:text-xl tracking-[0.14em] mb-5 border-b pb-3 ${
                      inspectedDocument.medium === 'terminal' || inspectedDocument.medium === 'medical_display'
                        ? 'font-mono text-[#52e0a8] border-[#194a39]'
                        : 'font-cinzel text-[#d9d2c5] border-[#25201c]'
                    }`}
                  >
                    {inspectedDocument.title}
                  </h3>

                  {/* Visual Sketch for Children's Crayon Drawings (Room 04) */}
                  {inspectedDocument.medium === 'child_drawing' && (
                    <div className="mb-5 bg-[#c9bfa8] p-3 border border-[#6e6452]">
                      <svg viewBox="0 0 360 110" className="w-full h-24">
                        <rect x="8" y="8" width="104" height="94" fill="#d9d1be" stroke="#443b30" strokeWidth="2" />
                        <circle cx="60" cy="46" r="16" fill="#d4a024" />
                        <text x="60" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">1. SUN</text>

                        <rect x="128" y="8" width="104" height="94" fill="#cfc7b4" stroke="#443b30" strokeWidth="2" />
                        <polygon points="168,80 180,26 196,80" fill="#181615" />
                        <text x="180" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">2. SHADOW</text>

                        <rect x="248" y="8" width="104" height="94" fill="#c7bfac" stroke="#443b30" strokeWidth="2" />
                        <rect x="284" y="24" width="32" height="54" fill="#2a1d14" stroke="#110c09" strokeWidth="2" />
                        <text x="300" y="92" textAnchor="middle" fill="#3a2f24" fontSize="11" fontWeight="bold">3. DOOR</text>
                      </svg>
                    </div>
                  )}

                  {/* Special Haunted Polaroid Photograph Visualization */}
                  {inspectedDocument.type === 'photo' && (
                    <div className="mb-5 bg-[#e6e1d5] p-3 pb-8 shadow-inner">
                      <div className="relative w-full h-56 bg-[#101413] overflow-hidden flex items-center justify-center">
                        {/* Empty hospital corridor perspective lines */}
                        <svg viewBox="0 0 400 240" className="w-full h-full">
                          <rect width="400" height="240" fill="#0c100f" />
                          <polygon points="0,0 140,70 140,170 0,240" fill="#181e1c" />
                          <polygon points="400,0 260,70 260,170 400,240" fill="#181e1c" />
                          <polygon points="140,170 260,170 400,240 0,240" fill="#131817" />
                          <rect x="175" y="18" width="50" height="8" fill="#89a89f" opacity="0.7" />
                          <rect x="184" y="46" width="32" height="5" fill="#89a89f" opacity="0.5" />

                          {/* After 2.6 seconds, eerie scratched writing & open door appear — ZERO ghost figure */}
                          {inspectedDocument.hauntedRevealed && (
                            <g>
                              <rect x="172" y="88" width="56" height="82" fill="#040505" stroke="#451010" strokeWidth="2" />
                              <text
                                x="200"
                                y="214"
                                textAnchor="middle"
                                fill="#a00000"
                                fontSize="20"
                                fontFamily="Creepster, cursive"
                                letterSpacing="3"
                              >
                                YOU ARE NOT ALONE
                              </text>
                            </g>
                          )}
                        </svg>
                      </div>
                    </div>
                  )}

                  <p
                    className={`text-sm leading-relaxed whitespace-pre-wrap tabular-nums ${
                      inspectedDocument.medium === 'terminal' || inspectedDocument.medium === 'medical_display'
                        ? 'font-mono text-[#c4f2df] tracking-wide'
                        : 'font-inter text-[#d8d2c6]'
                    }`}
                  >
                    {inspectedDocument.hauntedRevealed
                      ? 'The photograph has changed. The door at the end of the empty corridor is now wide open, and fresh red handwriting has appeared across the print.'
                      : inspectedDocument.content}
                  </p>

                  <div className="mt-6 pt-4 border-t border-[#25201c] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="font-cinzel text-[10px] tracking-[0.26em] text-[#8a8278] uppercase">
                      {showMobileUI ? 'TAP CLOSE TO CONTINUE' : 'PRESS ENTER OR ESC TO CLOSE'}
                    </span>
                    <button
                      onClick={() => {
                        closeDocument();
                        pointerLockManager.requestLock();
                      }}
                      className="px-4 py-2 border border-[#650000] text-xs font-cinzel tracking-[0.25em] text-[#C9C9C9] hover:bg-[#650000]/40 uppercase cursor-pointer"
                    >
                      CLOSE
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cinematic Stage Transition Overlay when unlocking a new stage */}
      <AnimatePresence>
        {stageTransition && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.88 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-40 bg-[#040405] flex flex-col items-center justify-center pointer-events-none px-6 text-center"
          >
            <div className="font-cinzel text-xs tracking-[0.45em] text-[#A00000] uppercase mb-2">
              {stageTransition.subtitle}
            </div>
            <div className="font-creepster text-5xl sm:text-6xl tracking-[0.18em] text-[#C9C9C9] text-glow-red">
              {stageTransition.name}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive 10-Room Puzzle Modal (keyed by activePuzzleId for clean mount per room) */}
      {activePuzzleId && <PuzzleModal key={activePuzzleId} />}
      <JournalModal />

      {/* Development-Only Audio & Random Scare Debugger (completely excluded from production builds) */}
      {IS_DEV && !anyModalOpen && (
        <div className="pointer-events-auto fixed bottom-4 right-4 z-50 flex flex-col items-end gap-1.5">
          {showScareTester && (
            <div className="w-72 max-h-80 overflow-y-auto bg-black/92 border border-[#5a1a1a] p-2.5 text-[10px] font-mono text-[#d8cfc5] space-y-1.5">
              <div className="text-[#ff6b6b] font-bold">
                DEV AUDIO &amp; SCARE DEBUGGER (ROOM {currentLevel.toString().padStart(2, '0')})
              </div>
              {(() => {
                const snap = randomHorrorDirector.getDebugSnapshot();
                const aud = horrorAudioManager.getDiagnostics();
                return (
                  <div className="text-[#9ec5b5] text-[9px] pb-1.5 border-b border-[#2a2a2a] space-y-0.5">
                    <div>
                      CTX: <span className={aud.contextState === 'running' ? 'text-[#7CFC98]' : 'text-[#ff7777]'}>{aud.contextState}</span> | VOL:{Math.round(aud.masterVolume * 100)}% | SND:{aud.soundEnabled ? 'ON' : 'OFF'}
                    </div>
                    <div>
                      ASSETS: {aud.assetsReady ? 'READY' : 'NOT READY'} | STATUS: {aud.playbackStatus.toUpperCase()} | Q:{aud.queuedCount}
                    </div>
                    <div className="truncate">
                      EVT: {aud.currentEvent ?? 'NONE'} {aud.eventPosition ? `@(${aud.eventPosition.map((n) => n.toFixed(1)).join(',')})` : ''}
                    </div>
                    {(aud.lastError || snap.lastError) && (
                      <div className="text-[#ff6666] truncate">ERR: {aud.lastError || snap.lastError}</div>
                    )}
                    <div className="text-[#888]">
                      SCARE: {snap.completed ? 'DONE' : `IN ${snap.nextInSec}s`} | THUNDER: {snap.thunderInSec}s
                    </div>
                  </div>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  audioSystem.unlock();
                  audioSystem.ensureRunning().then(() => {
                    horrorAudioManager.playEvent('ROOM_01_TELEPHONE_RING', [-3.1, 1.25, 0.55], 3800);
                  });
                }}
                className="w-full py-1.5 px-2 bg-[#650000] hover:bg-[#8a0808] border border-[#cc3333] text-white font-bold uppercase cursor-pointer"
              >
                TEST TELEPHONE RING
              </button>
              <button
                type="button"
                onClick={() => {
                  audioSystem.unlock();
                  audioSystem.ensureRunning().then(() => {
                    randomHorrorDirector.triggerThunderstorm();
                  });
                }}
                className="w-full py-1.5 px-2 bg-[#162638] hover:bg-[#1f3752] border border-[#4a7ba8] text-[#cfe3fa] font-bold uppercase cursor-pointer"
              >
                TEST THUNDER &amp; LIGHTNING
              </button>
              {randomHorrorDirector.getRoomEvents(currentLevel).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => randomHorrorDirector.triggerEventById(ev.id)}
                  className="w-full text-left px-2 py-1 bg-[#161010] hover:bg-[#3a1212] border border-[#332020] truncate cursor-pointer"
                >
                  [{ev.category.slice(0, 3).toUpperCase()}] {ev.title}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowScareTester((v) => !v)}
            className="px-2.5 py-1 bg-black/85 border border-[#650000] font-mono text-[10px] text-[#ff8888] uppercase cursor-pointer"
          >
            {showScareTester ? 'CLOSE AUDIO DBG' : 'AUDIO / SCARE DBG'}
          </button>
        </div>
      )}

      {/* Dedicated Multitouch Mobile Controls */}
      {showMobileUI && !anyModalOpen && <MobileControls />}
    </div>
  );
};
