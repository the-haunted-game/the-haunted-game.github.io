import { create } from 'zustand';
import {
  AchievementDef,
  ActiveScare,
  GamePhase,
  GameSettings,
  getRoomKey,
  InspectableDocument,
  InteractionPrompt,
  MusicIntensityLevel,
  ObjectiveState,
  RoomId,
  RoomKey,
  RoomPuzzleProgress,
} from '../types/horror';
import { ACHIEVEMENTS, ROOM_PUZZLES, ROOMS_METADATA } from '../data/roomsData';
import { pointerLockManager } from '../systems/PointerLockManager';
import { objectiveManager } from '../systems/ObjectiveManager';

interface SubtitleMessage {
  text: string;
  speaker?: string;
  id: number;
}

interface EnvironmentalState {
  wheelchairRoll: number;
  monitorStatic: boolean;
  rockingBoost: boolean;
  curtainGust: number;
  flickerRoomId: RoomId | null;
  candlesOut: boolean;
  morgueDrawerOpen: boolean;
  mirrorDistortion: boolean;
  surgicalLampBoost: boolean;
  telephoneRinging: boolean;
  lightningFlash: number;
}

interface GameState {
  phase: GamePhase;
  loadingProgress: number;
  loadingStatus: string;
  audioEnabled: boolean;
  pointerLocked: boolean;
  showSettings: boolean;
  showJournal: boolean;
  journalTab: 'clues' | 'rooms' | 'achievements';

  currentLevel: RoomId;
  completedStages: RoomId[];
  roomObjectives: Record<RoomId, ObjectiveState>;
  stageTransition: { name: string; subtitle: string } | null;
  levelBanner: { id: number; roomId: RoomId; name: string; subtitle: string } | null;
  keyNotification: { id: number; keyName: string } | null;
  hintNotification: { id: number; roomId: RoomId; title: string } | null;
  objective: string;
  musicIntensity: MusicIntensityLevel;

  flashlightOn: boolean;
  sanity: number;
  isRunning: boolean;

  inventory: string[];
  openedDoors: Record<string, boolean>;
  toggledLights: Record<string, boolean>;
  solvedPuzzles: string[];
  puzzleProgress: Record<RoomKey, RoomPuzzleProgress>;
  activePuzzleId: string | null;
  discoveredClues: InspectableDocument[];
  discoveredHints: Record<RoomKey, InspectableDocument | null>;
  discoveredSecrets: string[];
  achievements: string[];
  achievementBanner: AchievementDef | null;

  interactionPrompt: InteractionPrompt | null;
  inspectedDocument: InspectableDocument | null;
  subtitle: SubtitleMessage | null;

  activeScare: ActiveScare | null;
  triggeredScares: string[];
  roomScaresCompleted: Record<RoomKey, boolean>;
  scareEventStates: Record<string, 'pending' | 'executing' | 'completed'>;
  scareCooldownUntil: number;

  envState: EnvironmentalState;
  morgueCorpseTriggered: boolean;
  morgueCorpseActive: boolean;

  cameraShake: number;
  glitchIntensity: number;
  bloodOverlay: number;
  endingFade: number;

  playerPosition: [number, number, number];
  stats: {
    startedAt: number;
    scaresExperienced: number;
    documentsRead: number;
    doorsOpened: number;
  };

  settings: GameSettings;

  // Actions
  setPhase: (phase: GamePhase) => void;
  setLoading: (progress: number, status: string) => void;
  setAudioEnabled: (enabled: boolean) => void;
  setPointerLocked: (locked: boolean) => void;
  setShowSettings: (show: boolean) => void;
  setShowJournal: (show: boolean, tab?: 'clues' | 'rooms' | 'achievements') => void;

  setCurrentLevel: (level: RoomId) => void;
  syncObjectives: () => void;
  clearStageTransition: () => void;
  triggerRoomBanner: (roomId: RoomId) => void;
  clearLevelBanner: () => void;
  clearKeyNotification: () => void;
  clearHintNotification: () => void;
  setObjective: (objective: string) => void;
  setMusicIntensity: (lvl: MusicIntensityLevel) => void;

  toggleFlashlight: () => void;
  setFlashlightOn: (on: boolean) => void;
  adjustSanity: (delta: number) => void;
  setIsRunning: (running: boolean) => void;

  addItem: (item: string) => void;
  hasItem: (item: string) => boolean;
  setDoorOpen: (doorId: string, open: boolean) => void;
  toggleLightSwitch: (switchId: string) => void;

  openPuzzle: (puzzleId: string) => void;
  closePuzzle: () => void;
  markPuzzleSolved: (puzzleId: string) => void;
  isPuzzleSolved: (puzzleId: string) => boolean;
  updateRoomPuzzleProgress: (roomKey: RoomKey, partial: Partial<RoomPuzzleProgress>) => void;
  resetRoomPuzzleSelection: (roomKey: RoomKey) => void;

  unlockAchievement: (achievementId: string) => void;
  clearAchievementBanner: () => void;

  setInteractionPrompt: (prompt: InteractionPrompt | null) => void;
  openDocument: (doc: InspectableDocument) => void;
  revealHauntedPhoto: () => void;
  closeDocument: () => void;
  showSubtitle: (text: string, speaker?: string, durationMs?: number) => void;

  startScare: (scare: ActiveScare) => void;
  markRoomScareCompleted: (roomId: RoomId) => void;
  isRoomScareCompleted: (roomId: RoomId) => boolean;
  setScareEventState: (eventId: string, status: 'pending' | 'executing' | 'completed', persist?: boolean) => void;
  getScareEventState: (eventId: string) => 'pending' | 'executing' | 'completed';
  endScare: () => void;
  setScareCooldown: (untilMs: number) => void;

  updateEnvState: (partial: Partial<EnvironmentalState>) => void;
  triggerMorgueCorpseEvent: () => void;
  finishMorgueCorpseEvent: () => void;

  setCameraShake: (shake: number) => void;
  setGlitchIntensity: (intensity: number) => void;
  setBloodOverlay: (amount: number) => void;
  setEndingFade: (amount: number) => void;

  setPlayerPosition: (pos: [number, number, number]) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  saveProgress: () => void;
  loadProgress: () => boolean;
  hasSavedProgress: () => boolean;
  resetGame: () => void;
}

let subtitleTimeout: ReturnType<typeof setTimeout> | null = null;
let achTimeout: ReturnType<typeof setTimeout> | null = null;
let keyNotifTimeout: ReturnType<typeof setTimeout> | null = null;
let hintNotifTimeout: ReturnType<typeof setTimeout> | null = null;
let levelBannerTimeout: ReturnType<typeof setTimeout> | null = null;
let stageTransitionTimeout: ReturnType<typeof setTimeout> | null = null;
let bannerSeq = 0;
let lastAnnouncedRoomId: RoomId | null = null;

const SAVE_KEY = 'the_haunted_psych_v4';

function createInitialPuzzleProgress(): Record<RoomKey, RoomPuzzleProgress> {
  const map = {} as Record<RoomKey, RoomPuzzleProgress>;
  ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
    const rk = getRoomKey(id);
    map[rk] = {
      roomKey: rk,
      selectedValues: [],
      unlockedValues: [],
      codeInput: '',
      attempts: 0,
      solved: false,
      hintRevealed: false,
    };
  });
  return map;
}

function createInitialDiscoveredHints(): Record<RoomKey, InspectableDocument | null> {
  const map = {} as Record<RoomKey, InspectableDocument | null>;
  ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
    map[getRoomKey(id)] = null;
  });
  return map;
}

function createInitialRoomScaresCompleted(): Record<RoomKey, boolean> {
  const map = {} as Record<RoomKey, boolean>;
  ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
    map[getRoomKey(id)] = false;
  });
  return map;
}

const defaultSettings: GameSettings = {
  masterVolume: 0.85,
  musicVolume: 0.65,
  envVolume: 0.85,
  scareVolume: 0.9,
  spatialAudio: true,
  muted: false,
  mouseSensitivity: 1.0,
  graphicsQuality: 'high',
  motionIntensity: 1.0,
  horrorIntensity: 'nightmare',
  flashlightSensitivity: 1.0,
  reducedFlashing: false,
  reducedMotion: false,
  fullscreen: false,
  forceMobileControls: false,
  randomScaresEnabled: true,
  scareFrequency: 'normal',
  audioScareIntensity: 0.85,
  envScareIntensity: 0.85,
  cinematicScareIntensity: 0.85,
};

export const useGameStore = create<GameState>((set, get) => ({
  phase: 'intro',
  loadingProgress: 0,
  loadingStatus: 'ENTERING ST. JUDE ASYLUM...',
  audioEnabled: false,
  pointerLocked: false,
  showSettings: false,
  showJournal: false,
  journalTab: 'clues',

  currentLevel: 1,
  completedStages: [],
  roomObjectives: objectiveManager.createInitialStates(),
  stageTransition: null,
  levelBanner: null,
  keyNotification: null,
  hintNotification: null,
  objective: objectiveManager.getObjectiveText(1, 'INVESTIGATION'),
  musicIntensity: 1,

  flashlightOn: true,
  sanity: 100,
  isRunning: false,

  inventory: [],
  openedDoors: {},
  toggledLights: {},
  solvedPuzzles: [],
  puzzleProgress: createInitialPuzzleProgress(),
  activePuzzleId: null,
  discoveredClues: [],
  discoveredHints: createInitialDiscoveredHints(),
  discoveredSecrets: [],
  achievements: [],
  achievementBanner: null,

  interactionPrompt: null,
  inspectedDocument: null,
  subtitle: null,

  activeScare: null,
  triggeredScares: [],
  roomScaresCompleted: createInitialRoomScaresCompleted(),
  scareEventStates: {},
  scareCooldownUntil: 0,

  envState: {
    wheelchairRoll: 0,
    monitorStatic: false,
    rockingBoost: false,
    curtainGust: 0,
    flickerRoomId: null,
    candlesOut: false,
    morgueDrawerOpen: false,
    mirrorDistortion: false,
    surgicalLampBoost: false,
    telephoneRinging: false,
    lightningFlash: 0,
  },
  morgueCorpseTriggered: false,
  morgueCorpseActive: false,

  cameraShake: 0,
  glitchIntensity: 0,
  bloodOverlay: 0,
  endingFade: 0,

  playerPosition: [0, 1.65, 4.2],
  stats: {
    startedAt: Date.now(),
    scaresExperienced: 0,
    documentsRead: 0,
    doorsOpened: 0,
  },

  settings: defaultSettings,

  setPhase: (phase) => {
    if (phase === 'intro') {
      lastAnnouncedRoomId = null;
      if (levelBannerTimeout) {
        clearTimeout(levelBannerTimeout);
        levelBannerTimeout = null;
      }
      set({ phase, levelBanner: null });
      return;
    }
    set({ phase });
  },
  setLoading: (loadingProgress, loadingStatus) => set({ loadingProgress, loadingStatus }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  setShowSettings: (showSettings) => set({ showSettings }),
  setShowJournal: (showJournal, tab) => {
    if (showJournal) pointerLockManager.releaseLock();
    set((s) => ({ showJournal, journalTab: tab ?? s.journalTab }));
  },

  syncObjectives: () => {
    const s = get();
    const clueRoomIds = s.discoveredClues.map((c) => c.roomId);
    const nextMap = { ...s.roomObjectives };
    const nextCompleted = [...s.completedStages];

    ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((r) => {
      const evaluated = objectiveManager.evaluateRoomState(r, {
        discoveredClueRoomIds: clueRoomIds,
        solvedPuzzles: s.solvedPuzzles,
        inventory: s.inventory,
        openedDoors: s.openedDoors,
      });
      nextMap[r] = evaluated;
      if (evaluated === 'ROOM_COMPLETED' && !nextCompleted.includes(r)) {
        nextCompleted.push(r);
      }
    });

    const curObjState = nextMap[s.currentLevel];
    set({
      roomObjectives: nextMap,
      completedStages: nextCompleted,
      objective: objectiveManager.getObjectiveText(s.currentLevel, curObjState),
    });
  },

  setCurrentLevel: (level) => {
    const prev = get().currentLevel;
    if (prev === level) return;
    const meta = ROOMS_METADATA[level];
    const completed = get().completedStages;
    const nextCompleted =
      level > prev && !completed.includes(prev) ? [...completed, prev] : completed;

    set({
      currentLevel: level,
      completedStages: nextCompleted,
      stageTransition: level > prev ? { name: meta.name, subtitle: meta.subtitle } : null,
      musicIntensity: level >= 9 ? 4 : level >= 5 ? 3 : level >= 2 ? 2 : 1,
    });

    get().triggerRoomBanner(level);
    get().syncObjectives();

    if (level === 2) get().unlockAchievement('first_key');
    if (level >= 6) get().unlockAchievement('halfway');

    if (stageTransitionTimeout) {
      clearTimeout(stageTransitionTimeout);
      stageTransitionTimeout = null;
    }
    if (level > prev) {
      stageTransitionTimeout = setTimeout(() => {
        stageTransitionTimeout = null;
        get().clearStageTransition();
      }, 1400);
    }
    get().saveProgress();
  },

  clearStageTransition: () => {
    if (stageTransitionTimeout) {
      clearTimeout(stageTransitionTimeout);
      stageTransitionTimeout = null;
    }
    set({ stageTransition: null });
  },
  triggerRoomBanner: (roomId) => {
    // Strictly prevent duplicate banner triggers while already inside the same room
    if (lastAnnouncedRoomId === roomId) return;
    lastAnnouncedRoomId = roomId;

    const meta = ROOMS_METADATA[roomId] || ROOMS_METADATA[1];
    if (levelBannerTimeout) {
      clearTimeout(levelBannerTimeout);
      levelBannerTimeout = null;
    }
    const id = ++bannerSeq;
    set({
      levelBanner: {
        id,
        roomId,
        name: meta.name,
        subtitle: meta.subtitle,
      },
    });
    levelBannerTimeout = setTimeout(() => {
      levelBannerTimeout = null;
      if (get().levelBanner?.id === id) {
        set({ levelBanner: null });
      }
    }, 3000);
  },
  clearLevelBanner: () => {
    if (levelBannerTimeout) {
      clearTimeout(levelBannerTimeout);
      levelBannerTimeout = null;
    }
    set({ levelBanner: null });
  },
  clearKeyNotification: () => set({ keyNotification: null }),
  clearHintNotification: () => set({ hintNotification: null }),
  setObjective: (objective) => set({ objective }),
  setMusicIntensity: (musicIntensity) => set({ musicIntensity }),

  toggleFlashlight: () => set((s) => ({ flashlightOn: !s.flashlightOn })),
  setFlashlightOn: (flashlightOn) => set({ flashlightOn }),
  adjustSanity: (delta) =>
    set((s) => ({ sanity: Math.max(0, Math.min(100, s.sanity + delta)) })),
  setIsRunning: (isRunning) => set({ isRunning }),

  addItem: (item) => {
    const alreadyHas = get().inventory.includes(item);
    if (alreadyHas) return;

    const matchedRoom = Object.values(ROOMS_METADATA).find((m) => m.keyId === item);
    const notifId = Date.now();

    // Immediately remove completed key prompt & obsolete hints on key collection
    set((s) => ({
      inventory: [...s.inventory, item],
      interactionPrompt: null,
      subtitle: null,
      keyNotification: matchedRoom ? { id: notifId, keyName: matchedRoom.keyName } : null,
    }));

    if (matchedRoom) {
      if (keyNotifTimeout) clearTimeout(keyNotifTimeout);
      keyNotifTimeout = setTimeout(() => {
        if (get().keyNotification?.id === notifId) {
          get().clearKeyNotification();
        }
      }, 2200);
    }

    get().syncObjectives();
    get().saveProgress();
  },
  hasItem: (item) => get().inventory.includes(item),

  setDoorOpen: (doorId, open) => {
    set((s) => ({
      openedDoors: { ...s.openedDoors, [doorId]: open },
      stats:
        open && !s.openedDoors[doorId]
          ? { ...s.stats, doorsOpened: s.stats.doorsOpened + 1 }
          : s.stats,
    }));
    get().syncObjectives();
    get().saveProgress();
  },

  toggleLightSwitch: (switchId) =>
    set((s) => ({
      toggledLights: { ...s.toggledLights, [switchId]: !s.toggledLights[switchId] },
    })),

  openPuzzle: (puzzleId) => {
    pointerLockManager.releaseLock();
    set({ activePuzzleId: puzzleId });
  },
  closePuzzle: () => set({ activePuzzleId: null }),

  markPuzzleSolved: (puzzleId) => {
    const def = ROOM_PUZZLES[puzzleId];
    const roomNum = (def?.roomId ?? (parseInt(puzzleId.replace('puzzle_room_', ''), 10) || 1)) as RoomId;
    const roomKey = getRoomKey(roomNum in ROOMS_METADATA ? roomNum : 1);
    set((s) => {
      const existing = s.puzzleProgress[roomKey];
      return {
        solvedPuzzles: s.solvedPuzzles.includes(puzzleId)
          ? s.solvedPuzzles
          : [...s.solvedPuzzles, puzzleId],
        puzzleProgress: {
          ...s.puzzleProgress,
          [roomKey]: {
            ...existing,
            solved: true,
          },
        },
        interactionPrompt: null,
      };
    });
    get().syncObjectives();
    get().saveProgress();
  },
  isPuzzleSolved: (puzzleId) => get().solvedPuzzles.includes(puzzleId),

  updateRoomPuzzleProgress: (roomKey, partial) => {
    set((s) => ({
      puzzleProgress: {
        ...s.puzzleProgress,
        [roomKey]: {
          ...s.puzzleProgress[roomKey],
          ...partial,
          roomKey,
        },
      },
    }));
    get().saveProgress();
  },

  resetRoomPuzzleSelection: (roomKey) => {
    set((s) => ({
      puzzleProgress: {
        ...s.puzzleProgress,
        [roomKey]: {
          ...s.puzzleProgress[roomKey],
          selectedValues: [],
          codeInput: '',
        },
      },
    }));
    get().saveProgress();
  },

  unlockAchievement: (achievementId) => {
    const state = get();
    if (state.achievements.includes(achievementId)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!def) return;
    set((s) => ({
      achievements: [...s.achievements, achievementId],
      achievementBanner: def,
    }));
    if (achTimeout) clearTimeout(achTimeout);
    achTimeout = setTimeout(() => get().clearAchievementBanner(), 4200);
    get().saveProgress();
  },
  clearAchievementBanner: () => set({ achievementBanner: null }),

  setInteractionPrompt: (interactionPrompt) => set({ interactionPrompt }),

  openDocument: (doc) => {
    // Release pointer lock so the mouse cursor becomes visible to click X if desired
    pointerLockManager.releaseLock();
    const isOptionalHint = doc.category === 'optional_hint';
    const roomKey = getRoomKey(doc.roomId);
    const isNewHint = isOptionalHint && !get().discoveredHints[roomKey];

    set((s) => {
      const alreadyFound = s.discoveredClues.some((c) => c.id === doc.id);
      const nextClues = alreadyFound ? s.discoveredClues : [...s.discoveredClues, doc];
      const nextSecrets =
        doc.isSecret && !s.discoveredSecrets.includes(doc.id)
          ? [...s.discoveredSecrets, doc.id]
          : s.discoveredSecrets;
      const nextHints = isOptionalHint
        ? { ...s.discoveredHints, [roomKey]: doc }
        : s.discoveredHints;
      return {
        inspectedDocument: doc,
        discoveredClues: nextClues,
        discoveredHints: nextHints,
        discoveredSecrets: nextSecrets,
        stats: alreadyFound ? s.stats : { ...s.stats, documentsRead: s.stats.documentsRead + 1 },
      };
    });

    if (isNewHint) {
      const notifId = Date.now();
      set({ hintNotification: { id: notifId, roomId: doc.roomId, title: doc.title } });
      if (hintNotifTimeout) clearTimeout(hintNotifTimeout);
      hintNotifTimeout = setTimeout(() => {
        if (get().hintNotification?.id === notifId) {
          get().clearHintNotification();
        }
      }, 2800);
    }

    const cur = get();
    cur.syncObjectives();
    if (doc.isSecret) cur.unlockAchievement('secret_finder');
    if (cur.discoveredClues.length >= 8) cur.unlockAchievement('clue_hunter');
    cur.saveProgress();
  },

  revealHauntedPhoto: () =>
    set((s) =>
      s.inspectedDocument && s.inspectedDocument.type === 'photo'
        ? { inspectedDocument: { ...s.inspectedDocument, hauntedRevealed: true } }
        : s
    ),
  closeDocument: () => set({ inspectedDocument: null }),

  showSubtitle: (text, speaker, durationMs = 4200) => {
    if (subtitleTimeout) clearTimeout(subtitleTimeout);
    const id = Date.now();
    set({ subtitle: { text, speaker, id } });
    subtitleTimeout = setTimeout(() => {
      if (get().subtitle?.id === id) {
        set({ subtitle: null });
      }
    }, durationMs);
  },

  startScare: (scare) =>
    set((s) => ({
      activeScare: scare,
      triggeredScares: s.triggeredScares.includes(scare.id)
        ? s.triggeredScares
        : [...s.triggeredScares, scare.id],
      stats: {
        ...s.stats,
        scaresExperienced: s.stats.scaresExperienced + 1,
      },
    })),

  markRoomScareCompleted: (roomId) => {
    const rk = getRoomKey(roomId);
    if (get().roomScaresCompleted[rk]) return;
    set((s) => ({
      roomScaresCompleted: {
        ...s.roomScaresCompleted,
        [rk]: true,
      },
      stats: {
        ...s.stats,
        scaresExperienced: s.stats.scaresExperienced + 1,
      },
    }));
    get().saveProgress();
  },

  isRoomScareCompleted: (roomId) => Boolean(get().roomScaresCompleted[getRoomKey(roomId)]),

  setScareEventState: (eventId, status, persist = false) => {
    set((s) => ({
      scareEventStates: {
        ...s.scareEventStates,
        [eventId]: status,
      },
    }));
    if (persist) {
      get().saveProgress();
    }
  },

  getScareEventState: (eventId) => get().scareEventStates[eventId] ?? 'pending',

  endScare: () => set({ activeScare: null }),
  setScareCooldown: (scareCooldownUntil) => set({ scareCooldownUntil }),

  updateEnvState: (partial) =>
    set((s) => ({ envState: { ...s.envState, ...partial } })),

  triggerMorgueCorpseEvent: () => {
    const s = get();
    if (
      s.morgueCorpseTriggered ||
      s.morgueCorpseActive ||
      s.roomScaresCompleted.room_07 ||
      s.scareEventStates['room_07_corpse_sit'] === 'completed' ||
      s.scareEventStates['room_07_corpse_sit'] === 'executing'
    ) {
      return;
    }
    set((cur) => ({
      morgueCorpseTriggered: true,
      morgueCorpseActive: true,
      roomScaresCompleted: {
        ...cur.roomScaresCompleted,
        room_07: true,
      },
      scareEventStates: {
        ...cur.scareEventStates,
        room_07_corpse_sit: 'completed',
      },
    }));
    get().saveProgress();
  },

  finishMorgueCorpseEvent: () => {
    set({ morgueCorpseActive: false });
  },

  setCameraShake: (cameraShake) => set({ cameraShake }),
  setGlitchIntensity: (glitchIntensity) => set({ glitchIntensity }),
  setBloodOverlay: (bloodOverlay) => set({ bloodOverlay }),
  setEndingFade: (endingFade) => set({ endingFade }),

  setPlayerPosition: (playerPosition) => set({ playerPosition }),
  updateSettings: (partial) =>
    set((s) => ({ settings: { ...s.settings, ...partial } })),

  saveProgress: () => {
    try {
      const s = get();
      const payload = {
        currentLevel: s.currentLevel,
        completedStages: s.completedStages,
        roomObjectives: s.roomObjectives,
        inventory: s.inventory,
        openedDoors: s.openedDoors,
        solvedPuzzles: s.solvedPuzzles,
        puzzleProgress: s.puzzleProgress,
        discoveredClues: s.discoveredClues,
        discoveredHints: s.discoveredHints,
        discoveredSecrets: s.discoveredSecrets,
        achievements: s.achievements,
        morgueCorpseTriggered: s.morgueCorpseTriggered,
        roomScaresCompleted: s.roomScaresCompleted,
        scareEventStates: s.scareEventStates,
        playerPosition: [
          playerRuntime.position.x,
          playerRuntime.position.y,
          playerRuntime.position.z,
        ],
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  },

  hasSavedProgress: () => {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  },

  loadProgress: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      const lvl = (data.currentLevel as RoomId) || 1;
      const meta = ROOMS_METADATA[lvl] || ROOMS_METADATA[1];
      if (Array.isArray(data.playerPosition) && data.playerPosition.length === 3) {
        playerRuntime.position = {
          x: data.playerPosition[0],
          y: 1.65,
          z: data.playerPosition[2],
        };
      }
      const freshPuzzles = createInitialPuzzleProgress();
      if (data.puzzleProgress && typeof data.puzzleProgress === 'object') {
        ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
          const rk = getRoomKey(id);
          if (data.puzzleProgress[rk]) {
            freshPuzzles[rk] = { ...freshPuzzles[rk], ...data.puzzleProgress[rk], roomKey: rk };
          }
        });
      }
      const freshHints = createInitialDiscoveredHints();
      if (data.discoveredHints && typeof data.discoveredHints === 'object') {
        ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
          const rk = getRoomKey(id);
          if (data.discoveredHints[rk]) freshHints[rk] = data.discoveredHints[rk];
        });
      }
      const freshScaresCompleted = createInitialRoomScaresCompleted();
      if (data.roomScaresCompleted && typeof data.roomScaresCompleted === 'object') {
        ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((id) => {
          const rk = getRoomKey(id);
          if (typeof data.roomScaresCompleted[rk] === 'boolean') {
            freshScaresCompleted[rk] = data.roomScaresCompleted[rk];
          }
        });
      }
      const freshEventStates: Record<string, 'pending' | 'executing' | 'completed'> = {};
      if (data.scareEventStates && typeof data.scareEventStates === 'object') {
        Object.entries(data.scareEventStates).forEach(([k, v]) => {
          // Any interrupted 'executing' event is promoted to 'completed' on reload so it never replays
          if (v === 'completed' || v === 'executing') {
            freshEventStates[k] = 'completed';
          }
        });
      }
      if (data.morgueCorpseTriggered || freshScaresCompleted.room_07) {
        freshScaresCompleted.room_07 = true;
        freshEventStates['room_07_corpse_sit'] = 'completed';
      }
      // Enforce permanent one-way elevator transition to Room 13 across save/load (including mid-descent saves)
      const elevatorOneWayDone =
        freshEventStates['room_12_elevator_one_way_completed'] === 'completed' ||
        freshEventStates['room_12_elevator_descent_to_room_13'] === 'completed' ||
        lvl === 13;
      const effectiveLvl: RoomId = elevatorOneWayDone ? 13 : lvl;
      if (elevatorOneWayDone) {
        freshEventStates['room_12_elevator_descent_to_room_13'] = 'completed';
        freshEventStates['room_12_elevator_one_way_completed'] = 'completed';
        if (playerRuntime.position.z > -169.4) {
          playerRuntime.position = { x: 0, y: 1.65, z: -170.2 };
        }
      }
      lastAnnouncedRoomId = null;
      set({
        currentLevel: effectiveLvl,
        completedStages: Array.isArray(data.completedStages) ? data.completedStages : [],
        roomObjectives: data.roomObjectives || objectiveManager.createInitialStates(),
        inventory: Array.isArray(data.inventory) ? data.inventory : [],
        openedDoors: data.openedDoors || {},
        solvedPuzzles: Array.isArray(data.solvedPuzzles) ? data.solvedPuzzles : [],
        puzzleProgress: freshPuzzles,
        discoveredClues: Array.isArray(data.discoveredClues) ? data.discoveredClues : [],
        discoveredHints: freshHints,
        discoveredSecrets: Array.isArray(data.discoveredSecrets) ? data.discoveredSecrets : [],
        achievements: Array.isArray(data.achievements) ? data.achievements : [],
        morgueCorpseTriggered: Boolean(data.morgueCorpseTriggered || freshScaresCompleted.room_07),
        morgueCorpseActive: false,
        roomScaresCompleted: freshScaresCompleted,
        scareEventStates: freshEventStates,
        levelBanner: null,
      });
      get().triggerRoomBanner(effectiveLvl);
      get().syncObjectives();
      return true;
    } catch {
      return false;
    }
  },

  resetGame: () => {
    lastAnnouncedRoomId = null;
    if (levelBannerTimeout) {
      clearTimeout(levelBannerTimeout);
      levelBannerTimeout = null;
    }
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    set((s) => ({
      phase: 'playing',
      currentLevel: 1,
      completedStages: [],
      roomObjectives: objectiveManager.createInitialStates(),
      stageTransition: null,
      levelBanner: null,
      keyNotification: null,
      objective: objectiveManager.getObjectiveText(1, 'INVESTIGATION'),
      musicIntensity: 1,
      flashlightOn: true,
      sanity: 100,
      inventory: [],
      openedDoors: {},
      solvedPuzzles: [],
      puzzleProgress: createInitialPuzzleProgress(),
      activePuzzleId: null,
      discoveredClues: [],
      discoveredHints: createInitialDiscoveredHints(),
      discoveredSecrets: [],
      hintNotification: null,
      achievements: [],
      achievementBanner: null,
      inspectedDocument: null,
      interactionPrompt: null,
      activeScare: null,
      triggeredScares: [],
      roomScaresCompleted: createInitialRoomScaresCompleted(),
      scareEventStates: {},
      scareCooldownUntil: 0,
      envState: {
        wheelchairRoll: 0,
        monitorStatic: false,
        rockingBoost: false,
        curtainGust: 0,
        flickerRoomId: null,
        candlesOut: false,
        morgueDrawerOpen: false,
        mirrorDistortion: false,
        surgicalLampBoost: false,
        telephoneRinging: false,
        lightningFlash: 0,
      },
      morgueCorpseTriggered: false,
      morgueCorpseActive: false,
      cameraShake: 0,
      glitchIntensity: 0,
      bloodOverlay: 0,
      endingFade: 0,
      showSettings: false,
      showJournal: false,
      playerPosition: [0, 1.65, 4.2],
      stats: {
        startedAt: Date.now(),
        scaresExperienced: 0,
        documentsRead: 0,
        doorsOpened: 0,
      },
      settings: s.settings,
    }));
  },
}));

/** High-frequency mutable runtime refs for 60 FPS useFrame loops */
export const playerRuntime = {
  position: { x: 0, y: 1.65, z: 4.2 },
  rotation: { yaw: 0, pitch: 0 },
  lookDirection: { x: 0, y: 0, z: -1 },
  mobileInput: {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    running: false,
  },
  resetPosition: false,
  lastMoveAt: Date.now(),
  turnedAroundFlag: false,
};
