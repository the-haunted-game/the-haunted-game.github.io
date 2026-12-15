import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { HelpCircle, KeyRound, Lock, RotateCcw, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ROOM_PUZZLES } from '../../data/roomsData';
import { getRoomKey } from '../../types/horror';
import { audioSystem } from '../../systems/AudioSystem';
import { pointerLockManager } from '../../systems/PointerLockManager';

/**
 * Room-Isolated Interactive Puzzle Modal for all 10 Rooms (room_01 .. room_10).
 * Reads and updates ONLY `puzzleProgress[roomKey]` for the active room's puzzle,
 * never carrying over selectedValues, codeInput, hints, or solved state from previous rooms.
 */
export const PuzzleModal: React.FC = () => {
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const puzzleProgress = useGameStore((s) => s.puzzleProgress);
  const discoveredHints = useGameStore((s) => s.discoveredHints);
  const updateRoomPuzzleProgress = useGameStore((s) => s.updateRoomPuzzleProgress);
  const resetRoomPuzzleSelection = useGameStore((s) => s.resetRoomPuzzleSelection);
  const closePuzzle = useGameStore((s) => s.closePuzzle);
  const markPuzzleSolved = useGameStore((s) => s.markPuzzleSolved);
  const showSubtitle = useGameStore((s) => s.showSubtitle);
  const forceMobileControls = useGameStore((s) => s.settings.forceMobileControls);
  const isTouchDevice =
    forceMobileControls ||
    (typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900));

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Clear transient error message & ensure Room 01 drawer laugh MP3 is preloaded
  useEffect(() => {
    setErrorMsg(null);
    if (activePuzzleId === 'puzzle_room_01') {
      void audioSystem.preloadFemaleLaugh();
    }
  }, [activePuzzleId]);

  if (!activePuzzleId) return null;
  const puzzle = ROOM_PUZZLES[activePuzzleId];
  if (!puzzle) return null;

  const roomKey = getRoomKey(puzzle.roomId);
  const roomState = puzzleProgress[roomKey];
  const discoveredHint = discoveredHints[roomKey];

  // Strictly filter selectedValues against this room's valid options so cross-room pollution is impossible
  const validOptions = puzzle.options ?? [];
  const sequence = roomState.selectedValues.filter((v) => validOptions.includes(v));
  const codeInput = roomState.codeInput;
  const showHint = roomState.hintRevealed;
  const hintStep = roomState.hintStep ?? 0;
  const progressiveHints = puzzle.progressiveHints;

  const expectedLen =
    puzzle.type === 'sequence' ? puzzle.solution.split(',').length : puzzle.solution.length;

  const handleCloseAndResume = () => {
    setErrorMsg(null);
    closePuzzle();
    pointerLockManager.requestLock();
  };

  const verifyAnswer = (candidate: string, submittedValues: string[]) => {
    // Prevent rapid double-clicks on OK from re-running validation
    if (roomState.solved) return;

    const isRoom01Drawer = puzzle.id === 'puzzle_room_01';
    if (isRoom01Drawer) {
      console.info(`[DRAWER] Input submitted: ${candidate}`);
    }

    if (candidate.trim().toUpperCase() === puzzle.solution.toUpperCase()) {
      if (isRoom01Drawer) {
        console.info('[DRAWER] Code validation: SUCCESS');
        console.info('[DRAWER] Drawer unlocked: TRUE');
      }
      audioSystem.playPickup();
      updateRoomPuzzleProgress(roomKey, {
        selectedValues: submittedValues,
        unlockedValues: submittedValues,
        attempts: roomState.attempts + 1,
        solved: true,
      });
      markPuzzleSolved(puzzle.id);
      closePuzzle();
      pointerLockManager.requestLock();
      showSubtitle(
        `${puzzle.compartmentLabel} unlocked! Collect the ${puzzle.rewardKeyName}.`,
        undefined,
        3600
      );
    } else {
      if (isRoom01Drawer) {
        console.info('[DRAWER] Code validation: FAILED');
        console.info('[HORROR AUDIO] Playback: BLOCKED (source=keypad_ok_incorrect)');
      }
      audioSystem.playMetalImpact();
      updateRoomPuzzleProgress(roomKey, {
        selectedValues: [],
        codeInput: '',
        attempts: roomState.attempts + 1,
      });
      setErrorMsg(
        puzzle.wrongFeedback ??
          (isTouchDevice
            ? 'Incorrect combination. Check your Journal for discovered clues.'
            : 'Incorrect combination. Check your Journal [J] for discovered clues.')
      );
    }
  };

  const handleDigit = (d: string) => {
    setErrorMsg(null);
    if (codeInput.length >= expectedLen) return;
    const next = codeInput + d;
    updateRoomPuzzleProgress(roomKey, { codeInput: next });
    // Require explicit OK button press to validate code (never auto-trigger on final digit!)
  };

  const handleSequencePick = (opt: string) => {
    setErrorMsg(null);
    if (sequence.includes(opt)) return;
    const next = [...sequence, opt];
    updateRoomPuzzleProgress(roomKey, { selectedValues: next });
    if (next.length === expectedLen) {
      verifyAnswer(next.join(','), next);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleCloseAndResume}
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-[#0b0a0a] border border-[#3a1c1c] p-6 sm:p-7 shadow-[0_0_70px_rgba(0,0,0,0.95)]"
      >
        <button
          onClick={handleCloseAndResume}
          className="absolute top-4 right-4 text-[#777] hover:text-white cursor-pointer"
          aria-label="Close Puzzle"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 font-cinzel text-[10px] tracking-[0.35em] text-[#A00000] uppercase mb-1">
          <Lock className="w-3.5 h-3.5" />
          ROOM {puzzle.roomId.toString().padStart(2, '0')} MECHANISM
        </div>

        <h3 className="font-cinzel text-lg tracking-[0.16em] text-[#e0d8d0] mb-2">
          {puzzle.title}
        </h3>
        <p className="font-inter text-xs text-[#9c968e] leading-relaxed mb-5">
          {puzzle.description}
        </p>

        {/* CODE KEYPAD PUZZLE */}
        {puzzle.type === 'code' && (
          <div>
            <div className="mb-4 py-3 bg-[#050505] border border-[#2a2222] text-center font-cinzel text-2xl tracking-[0.55em] text-[#d4af37]">
              {codeInput.padEnd(expectedLen, '_')}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'OK'].map((btn) => (
                <button
                  key={btn}
                  type="button"
                  onClick={() => {
                    if (btn === 'CLR') {
                      resetRoomPuzzleSelection(roomKey);
                      setErrorMsg(null);
                    } else if (btn === 'OK') {
                      verifyAnswer(codeInput, [codeInput]);
                    } else {
                      handleDigit(btn);
                    }
                  }}
                  className="py-3 bg-[#141111] hover:bg-[#2a1010] border border-[#2d2424] font-cinzel text-sm text-[#e0d8d0] cursor-pointer active:scale-95 transition-transform"
                >
                  {btn}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ORDERED SEQUENCE PUZZLE */}
        {puzzle.type === 'sequence' && validOptions.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3 px-3 py-2 bg-[#050505] border border-[#262020] min-h-[38px]">
              <span className="font-cinzel text-xs tracking-[0.18em] text-[#d4af37]">
                {sequence.length > 0 ? sequence.join('  →  ') : 'SELECT IN ORDER...'}
              </span>
              {sequence.length > 0 && (
                <button
                  type="button"
                  onClick={() => resetRoomPuzzleSelection(roomKey)}
                  className="text-[#888] hover:text-white cursor-pointer"
                  title="Reset"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className={`grid gap-2.5 ${validOptions.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {validOptions.map((opt) => {
                const idx = sequence.indexOf(opt);
                const wireColor = opt.startsWith('RED-')
                  ? '#dc2626'
                  : opt.startsWith('AMBER-')
                    ? '#f59e0b'
                    : opt.startsWith('BLUE-')
                      ? '#3b82f6'
                      : opt.startsWith('GREEN-')
                        ? '#22c55e'
                        : null;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSequencePick(opt)}
                    className={`py-3 px-3 border font-cinzel text-xs tracking-[0.18em] uppercase transition-colors cursor-pointer inline-flex items-center justify-center gap-2 ${
                      idx >= 0
                        ? 'bg-[#650000] border-[#cc2222] text-white'
                        : 'bg-[#141212] hover:bg-[#241212] border-[#2e2626] text-[#d0c8c0]'
                    }`}
                  >
                    {wireColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: wireColor }}
                      />
                    )}
                    <span>
                      {idx >= 0 ? `${idx + 1}. ` : ''}
                      {opt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SINGLE CHOICE PUZZLE */}
        {puzzle.type === 'choice' && validOptions.length > 0 && (
          <div className="flex flex-col gap-2.5">
            {validOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => verifyAnswer(opt, [opt])}
                className="py-3 px-4 bg-[#141212] hover:bg-[#2a1010] border border-[#2e2626] font-cinzel text-xs tracking-[0.2em] text-[#e0d8d0] uppercase text-left flex items-center justify-between cursor-pointer"
              >
                <span>{opt}</span>
                <KeyRound className="w-3.5 h-3.5 text-[#888]" />
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <p className="mt-4 text-xs text-[#e04848] font-inter">{errorMsg}</p>
        )}

        {/* Progressive 3-Level Hint System (Available Across All 11 Rooms) */}
        <div className="mt-5 pt-4 border-t border-[#1f1a1a] space-y-3">
          {progressiveHints ? (
            <div className="space-y-2">
              {hintStep > 0 && (
                <div className="space-y-1.5">
                  {progressiveHints.slice(0, hintStep).map((h, idx) => (
                    <p key={idx} className="text-xs text-[#d4c298] leading-relaxed">
                      <span className="font-cinzel text-[10px] tracking-[0.16em] text-[#d4af37] mr-1.5">
                        {idx === 0
                          ? 'HINT 1 (WHERE TO LOOK):'
                          : idx === 1
                            ? 'HINT 2 (CLUES TO CONNECT):'
                            : 'HINT 3 (HOW TO SOLVE):'}
                      </span>
                      {h}
                    </p>
                  ))}
                </div>
              )}
              {hintStep < progressiveHints.length && (
                <button
                  type="button"
                  onClick={() => updateRoomPuzzleProgress(roomKey, { hintStep: hintStep + 1 })}
                  className="text-[11px] font-cinzel tracking-[0.18em] text-[#d4af37] hover:text-[#f0d882] inline-flex items-center gap-1.5 uppercase cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {hintStep === 0
                    ? 'Show Hint 1 / 3 — Where to Investigate'
                    : hintStep === 1
                      ? 'Show Hint 2 / 3 — Which Clues to Connect'
                      : 'Show Hint 3 / 3 — How to Solve'}
                </button>
              )}
            </div>
          ) : !discoveredHint ? (
            <div className="text-[11px] font-inter text-[#7a746c] flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 text-[#665e54] shrink-0" />
              <span>
                Optional hint not yet discovered in Room {puzzle.roomId.toString().padStart(2, '0')} — explore behind panels or under furniture with your flashlight.
              </span>
            </div>
          ) : !showHint ? (
            <button
              type="button"
              onClick={() => updateRoomPuzzleProgress(roomKey, { hintRevealed: true })}
              className="text-[11px] font-cinzel tracking-[0.2em] text-[#d4af37] hover:text-[#f0d882] inline-flex items-center gap-1.5 uppercase cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              View Discovered Optional Hint
            </button>
          ) : (
            <p className="text-xs text-[#d4c298] italic leading-relaxed">
              Discovered Hint: {discoveredHint.clueSummary}
            </p>
          )}
          <div className="text-center pt-1">
            {isTouchDevice ? (
              <button
                type="button"
                onClick={handleCloseAndResume}
                className="px-5 py-2 bg-[#161212] active:bg-[#2a1010] border border-[#3a2020] font-cinzel text-[10px] tracking-[0.26em] text-[#d8cfc5] uppercase cursor-pointer"
              >
                CLOSE PUZZLE
              </button>
            ) : (
              <span className="font-cinzel text-[10px] tracking-[0.26em] text-[#777] uppercase">
                PRESS ENTER OR ESC TO CLOSE
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
