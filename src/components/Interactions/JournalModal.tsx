import React, { useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { Award, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, KeyRound, Lock, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ACHIEVEMENTS, ROOMS_METADATA } from '../../data/roomsData';
import { pointerLockManager } from '../../systems/PointerLockManager';
import { mobileOrientationManager } from '../../systems/MobileOrientationManager';
import { RoomId } from '../../types/horror';

/**
 * Interactive Investigator's Journal [J]:
 * Displays discovered clues & documents, 13-room progression & collected keys,
 * hidden secrets, and unlocked achievements.
 */
export const JournalModal: React.FC = () => {
  const showJournal = useGameStore((s) => s.showJournal);
  const journalTab = useGameStore((s) => s.journalTab);
  const setShowJournal = useGameStore((s) => s.setShowJournal);
  const discoveredClues = useGameStore((s) => s.discoveredClues);
  const inventory = useGameStore((s) => s.inventory);
  const completedStages = useGameStore((s) => s.completedStages);
  const currentLevel = useGameStore((s) => s.currentLevel);
  const solvedPuzzles = useGameStore((s) => s.solvedPuzzles);
  const achievements = useGameStore((s) => s.achievements);
  const discoveredSecrets = useGameStore((s) => s.discoveredSecrets);
  const forceMobileControls = useGameStore((s) => s.settings.forceMobileControls);
  const isTouchDevice =
    forceMobileControls ||
    (typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900));

  const [cluePage, setCluePage] = useState(0);
  const [roomsPage, setRoomsPage] = useState(0);
  const orientation = useSyncExternalStore(
    mobileOrientationManager.subscribe,
    mobileOrientationManager.getSnapshot
  );
  const isMobileLandscape = orientation.isMobile && orientation.actualOrientation === 'landscape';

  const tab = journalTab;
  const setTab = (next: 'clues' | 'rooms' | 'achievements') => setShowJournal(true, next);

  if (!showJournal) return null;

  const roomIds = (Object.keys(ROOMS_METADATA).map(Number) as RoomId[]).sort((a, b) => a - b);
  const totalRooms = roomIds.length;
  const collectedKeysCount = roomIds.filter((id) => inventory.includes(ROOMS_METADATA[id].keyId)).length;

  const handleClose = () => {
    setShowJournal(false);
    pointerLockManager.requestLock();
  };

  if (isMobileLandscape) {
    const cluePagesCount = Math.max(1, Math.ceil(discoveredClues.length / 2));
    const safeCluePage = Math.min(cluePage, cluePagesCount - 1);
    const visibleClues = discoveredClues.slice(safeCluePage * 2, safeCluePage * 2 + 2);

    const roomsPerPage = 8;
    const roomPagesCount = Math.max(1, Math.ceil(roomIds.length / roomsPerPage));
    const safeRoomsPage = Math.min(roomsPage, roomPagesCount - 1);
    const visibleRooms = roomIds.slice(safeRoomsPage * roomsPerPage, safeRoomsPage * roomsPerPage + roomsPerPage);

    return (
      <div
        className="mobile-landscape-backdrop pointer-events-auto fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2"
        onClick={handleClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[min(95vw,780px)] max-h-[calc(100dvh-14px)] overflow-hidden flex flex-col bg-[#0a0909] border border-[#301a1a] p-3 shadow-[0_0_80px_rgba(0,0,0,0.95)]"
        >
          {/* Compact Top Bar: Title + Tabs + Close */}
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#241c1c] shrink-0">
            <div className="flex items-center gap-2 shrink-0">
              <BookOpen className="w-4 h-4 text-[#A00000]" />
              <h2 className="font-cinzel text-xs tracking-[0.18em] text-[#e0d8d0]">JOURNAL</h2>
            </div>

            <div className="flex items-center gap-1.5 flex-1 justify-center">
              {[
                { id: 'clues', label: `CLUES (${discoveredClues.length})` },
                { id: 'rooms', label: `${totalRooms} ROOMS (${collectedKeysCount}/${totalRooms})` },
                { id: 'achievements', label: 'AWARDS' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`px-2.5 py-1 font-cinzel text-[9px] tracking-[0.14em] uppercase border cursor-pointer ${
                    tab === t.id
                      ? 'bg-[#650000] border-[#b82020] text-white'
                      : 'bg-[#121010] border-[#262020] text-[#888]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                className="px-2.5 py-1 bg-[#161212] active:bg-[#2a1010] border border-[#3a2020] font-cinzel text-[9px] tracking-[0.2em] text-[#d8cfc5] uppercase cursor-pointer"
              >
                CLOSE
              </button>
              <button onClick={handleClose} className="text-[#888] hover:text-white cursor-pointer" aria-label="Close Journal">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Zero-Scroll Paginated Content */}
          <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            {tab === 'clues' && (
              <>
                {discoveredClues.length === 0 ? (
                  <p className="text-center text-[11px] text-[#666] py-8 font-cinzel tracking-[0.18em]">
                    NO CLUES DISCOVERED YET. INSPECT DOCUMENTS AND OBJECTS IN EACH ROOM.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
                    {visibleClues.map((doc) => (
                      <div key={doc.id} className="p-2.5 bg-[#12100f] border border-[#292220] flex flex-col justify-between overflow-hidden">
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="font-cinzel text-[8px] tracking-[0.2em] text-[#A00000] uppercase truncate">
                              ROOM {doc.roomId.toString().padStart(2, '0')} — {doc.subtitle}
                            </span>
                            {doc.isSecret && <Sparkles className="w-3 h-3 text-[#d4af37] shrink-0" />}
                          </div>
                          <h4 className="font-cinzel text-xs text-[#e0d8d0] truncate mb-1">{doc.title}</h4>
                          <p className="text-[10px] text-[#d4af37] font-medium leading-snug mb-1">
                            Key Clue: {doc.clueSummary}
                          </p>
                          <p className="text-[10px] text-[#9c968e] leading-snug line-clamp-5 whitespace-pre-line">
                            {doc.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {cluePagesCount > 1 && (
                  <div className="mt-2 pt-1.5 border-t border-[#241c1c] flex items-center justify-between shrink-0">
                    <button
                      type="button"
                      disabled={safeCluePage === 0}
                      onClick={() => setCluePage((p) => Math.max(0, p - 1))}
                      className="px-2.5 py-1 border border-[#2b2222] bg-[#131010] disabled:opacity-35 font-cinzel text-[9px] tracking-[0.18em] text-[#ccc] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3 h-3" /> PREV
                    </button>
                    <span className="font-cinzel text-[9px] tracking-[0.2em] text-[#888]">
                      PAGE {safeCluePage + 1} / {cluePagesCount}
                    </span>
                    <button
                      type="button"
                      disabled={safeCluePage >= cluePagesCount - 1}
                      onClick={() => setCluePage((p) => Math.min(cluePagesCount - 1, p + 1))}
                      className="px-2.5 py-1 border border-[#2b2222] bg-[#131010] disabled:opacity-35 font-cinzel text-[9px] tracking-[0.18em] text-[#ccc] inline-flex items-center gap-1 cursor-pointer"
                    >
                      NEXT <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </>
            )}

            {tab === 'rooms' && (
              <>
                <div className="grid grid-cols-4 gap-1.5 flex-1 min-h-0">
                  {visibleRooms.map((id) => {
                    const m = ROOMS_METADATA[id];
                    const hasKey = inventory.includes(m.keyId);
                    const solved = solvedPuzzles.includes(m.puzzleId);
                    const done = completedStages.includes(id);
                    const isCurrent = currentLevel === id;

                    return (
                      <div
                        key={id}
                        className={`p-2 border flex flex-col justify-between ${
                          isCurrent ? 'bg-[#1a0d0d] border-[#8c1818]' : 'bg-[#111010] border-[#252020]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-cinzel text-[8px] tracking-[0.18em] text-[#A00000] truncate">
                              {m.code} {isCurrent ? '• NOW' : ''}
                            </span>
                            {done || hasKey ? (
                              <CheckCircle2 className="w-3 h-3 text-[#48b86a] shrink-0" />
                            ) : (
                              <Lock className="w-3 h-3 text-[#555] shrink-0" />
                            )}
                          </div>
                          <div className="font-cinzel text-[10px] text-[#e0d8d0] truncate mt-0.5">{m.name}</div>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-1.5 text-[8px] font-cinzel">
                          <span className={solved ? 'text-[#48b86a]' : 'text-[#666]'}>
                            {solved ? 'SOLVED' : 'UNSOLVED'}
                          </span>
                          <span className={hasKey ? 'text-[#d4af37] truncate' : 'text-[#666]'}>
                            {hasKey ? 'KEY ✓' : 'LOCKED'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {roomPagesCount > 1 && (
                  <div className="mt-2 pt-1.5 border-t border-[#241c1c] flex items-center justify-between shrink-0">
                    <button
                      type="button"
                      disabled={safeRoomsPage === 0}
                      onClick={() => setRoomsPage((p) => Math.max(0, p - 1))}
                      className="px-2.5 py-1 border border-[#2b2222] bg-[#131010] disabled:opacity-35 font-cinzel text-[9px] tracking-[0.18em] text-[#ccc] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3 h-3" /> ROOMS 01–08
                    </button>
                    <span className="font-cinzel text-[9px] tracking-[0.2em] text-[#888]">
                      PAGE {safeRoomsPage + 1} / {roomPagesCount} ({collectedKeysCount}/{totalRooms} KEYS)
                    </span>
                    <button
                      type="button"
                      disabled={safeRoomsPage >= roomPagesCount - 1}
                      onClick={() => setRoomsPage((p) => Math.min(roomPagesCount - 1, p + 1))}
                      className="px-2.5 py-1 border border-[#2b2222] bg-[#131010] disabled:opacity-35 font-cinzel text-[9px] tracking-[0.18em] text-[#ccc] inline-flex items-center gap-1 cursor-pointer"
                    >
                      ROOMS 09–13 <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </>
            )}

            {tab === 'achievements' && (
              <div className="space-y-1.5 flex-1 min-h-0">
                <div className="px-3 py-1.5 bg-[#14110f] border border-[#2a221c] flex items-center justify-between">
                  <span className="font-cinzel text-[10px] tracking-[0.18em] text-[#d4af37] uppercase">
                    HIDDEN SECRETS DISCOVERED
                  </span>
                  <span className="font-cinzel text-xs text-[#e0d8d0]">
                    {discoveredSecrets.length} / 3
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = achievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`p-2 border flex items-center gap-2 ${
                          unlocked
                            ? 'bg-[#17110d] border-[#8c6b28]'
                            : 'bg-[#0e0e0e] border-[#222] opacity-55'
                        }`}
                      >
                        <Award className={`w-4 h-4 shrink-0 ${unlocked ? 'text-[#d4af37]' : 'text-[#444]'}`} />
                        <div className="min-w-0">
                          <div className="font-cinzel text-[10px] tracking-[0.14em] text-[#e0d8d0] truncate">
                            {ach.title}
                          </div>
                          <div className="text-[10px] text-[#888] leading-tight line-clamp-2">{ach.description}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[86vh] flex flex-col bg-[#0a0909] border border-[#301a1a] p-6 shadow-[0_0_80px_rgba(0,0,0,0.95)]"
      >
        <div className="flex items-center justify-between border-b border-[#241c1c] pb-4 mb-4">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-[#A00000]" />
            <div>
              <p className="font-cinzel text-[10px] tracking-[0.35em] text-[#A00000] uppercase">
                ST. JUDE INVESTIGATION LOG
              </p>
              <h2 className="font-cinzel text-lg tracking-[0.2em] text-[#e0d8d0]">
                JOURNAL &amp; INVENTORY
              </h2>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-[#888] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { id: 'clues', label: `CLUES (${discoveredClues.length})` },
            { id: 'rooms', label: `${totalRooms} ROOMS (${collectedKeysCount}/${totalRooms} KEYS)` },
            { id: 'achievements', label: `SECRETS & AWARDS` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`py-2 font-cinzel text-[10px] sm:text-xs tracking-[0.18em] uppercase border cursor-pointer ${
                tab === t.id
                  ? 'bg-[#650000] border-[#b82020] text-white'
                  : 'bg-[#121010] border-[#262020] text-[#888] hover:text-[#ccc]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 pr-1 space-y-3">
          {tab === 'clues' && (
            <>
              {discoveredClues.length === 0 ? (
                <p className="text-center text-xs text-[#666] py-10 font-cinzel tracking-[0.2em]">
                  NO CLUES DISCOVERED YET. INSPECT DOCUMENTS AND OBJECTS IN EACH ROOM.
                </p>
              ) : (
                discoveredClues.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 bg-[#12100f] border border-[#292220]"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-cinzel text-[10px] tracking-[0.25em] text-[#A00000] uppercase">
                        ROOM {doc.roomId.toString().padStart(2, '0')} — {doc.subtitle}
                      </span>
                      {doc.category === 'optional_hint' && (
                        <span className="px-1.5 py-0.5 bg-[#12222b] border border-[#3e6b82] text-[9px] text-[#8fd0ee] font-cinzel uppercase">
                          OPTIONAL HINT
                        </span>
                      )}
                      {doc.isSecret && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#d4af37] font-cinzel">
                          <Sparkles className="w-3 h-3" /> SECRET
                        </span>
                      )}
                    </div>
                    <h4 className="font-cinzel text-sm text-[#e0d8d0] mb-1.5">{doc.title}</h4>
                    <p className="text-xs text-[#d4af37] font-medium mb-2">
                      Key Clue: {doc.clueSummary}
                    </p>
                    <p className="text-xs text-[#9c968e] leading-relaxed whitespace-pre-line">
                      {doc.content}
                    </p>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'rooms' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {roomIds.map((id) => {
                const m = ROOMS_METADATA[id];
                const hasKey = inventory.includes(m.keyId);
                const solved = solvedPuzzles.includes(m.puzzleId);
                const done = completedStages.includes(id);
                const isCurrent = currentLevel === id;

                return (
                  <div
                    key={id}
                    className={`p-3 border ${
                      isCurrent
                        ? 'bg-[#1a0d0d] border-[#8c1818]'
                        : 'bg-[#111010] border-[#252020]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-cinzel text-[10px] tracking-[0.22em] text-[#A00000]">
                        {m.code} {isCurrent ? '• CURRENT' : ''}
                      </span>
                      {done || hasKey ? (
                        <CheckCircle2 className="w-4 h-4 text-[#48b86a]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#555]" />
                      )}
                    </div>
                    <div className="font-cinzel text-xs text-[#e0d8d0] mt-0.5">{m.name}</div>
                    <div className="text-[11px] text-[#777] mt-1">{m.atmosphereTag}</div>
                    <div className="flex items-center gap-2 mt-2 text-[10px] font-cinzel">
                      <span className={solved ? 'text-[#48b86a]' : 'text-[#666]'}>
                        PUZZLE: {solved ? 'SOLVED' : 'UNSOLVED'}
                      </span>
                      <span className="text-[#333]">|</span>
                      <span className={hasKey ? 'text-[#d4af37] inline-flex items-center gap-1' : 'text-[#666]'}>
                        {hasKey && <KeyRound className="w-3 h-3" />}
                        {hasKey ? m.keyName.toUpperCase() : 'KEY HIDDEN'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-3">
              <div className="p-3 bg-[#14110f] border border-[#2a221c] flex items-center justify-between">
                <span className="font-cinzel text-xs tracking-[0.2em] text-[#d4af37] uppercase">
                  HIDDEN SECRETS DISCOVERED
                </span>
                <span className="font-cinzel text-sm text-[#e0d8d0]">
                  {discoveredSecrets.length} / 3
                </span>
              </div>

              {ACHIEVEMENTS.map((ach) => {
                const unlocked = achievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-3.5 border flex items-center gap-3 ${
                      unlocked
                        ? 'bg-[#17110d] border-[#8c6b28]'
                        : 'bg-[#0e0e0e] border-[#222] opacity-55'
                    }`}
                  >
                    <Award className={`w-5 h-5 ${unlocked ? 'text-[#d4af37]' : 'text-[#444]'}`} />
                    <div>
                      <div className="font-cinzel text-xs tracking-[0.18em] text-[#e0d8d0]">
                        {ach.title}
                      </div>
                      <div className="text-xs text-[#888] mt-0.5">{ach.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-[#241c1c] text-center">
          {isTouchDevice ? (
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2 bg-[#161212] active:bg-[#2a1010] border border-[#3a2020] font-cinzel text-[10px] tracking-[0.28em] text-[#d8cfc5] uppercase cursor-pointer"
            >
              CLOSE JOURNAL
            </button>
          ) : (
            <span className="font-cinzel text-[10px] tracking-[0.28em] text-[#888] uppercase">
              PRESS ENTER OR ESC TO CLOSE
            </span>
          )}
        </div>
      </motion.div>
    </div>
  );
};
