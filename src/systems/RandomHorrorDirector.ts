import { playerRuntime, useGameStore } from '../store/gameStore';
import { getRoomKey, RoomId, RandomScareCategory } from '../types/horror';
import { horrorAudioManager, HorrorAudioEventId } from './HorrorAudioManager';

export interface PrimaryRoomScareDef {
  id: string;
  roomId: RoomId;
  title: string;
  category: RandomScareCategory;
  audioEventId: HorrorAudioEventId;
  durationMs?: number;
  subtitle?: string;
  /** World-space origin of the spatial audio cue */
  position: [number, number, number];
  /** True for Room 07 whose existing proximity-based corpse sit-up handles its own trigger */
  proximityControlled?: boolean;
  /** Synchronized lightweight environmental/visual effect */
  onVisualEffect?: (scale: number) => void;
}

function triggerBriefRoomFlicker(roomId: RoomId, durationMs = 360) {
  const s = useGameStore.getState();
  if (s.settings.reducedFlashing) return;
  s.updateEnvState({ flickerRoomId: roomId });
  window.setTimeout(() => {
    if (useGameStore.getState().envState.flickerRoomId === roomId) {
      useGameStore.getState().updateEnvState({ flickerRoomId: null });
    }
  }, durationMs);
}

function pulseShake(strength: number, durationMs: number) {
  const s = useGameStore.getState();
  if (s.settings.reducedMotion || strength <= 0.02) return;
  s.setCameraShake(Math.min(1, strength));
  window.setTimeout(() => {
    useGameStore.getState().setCameraShake(0);
  }, durationMs);
}

/**
 * One Designated Primary Scare Per Room (Rooms 01 - 10).
 * Each fires AT MOST ONCE per playthrough and is permanently persisted in localStorage.
 * Room 07 preserves its existing one-time proximity corpse sit-up animation in MorgueSetpiece.tsx.
 */
export const PRIMARY_ROOM_SCARES: Record<RoomId, PrimaryRoomScareDef> = {
  1: {
    id: 'primary_room_01_telephone',
    roomId: 1,
    title: 'Automatic Telephone Ringing',
    category: 'audio',
    audioEventId: 'ROOM_01_TELEPHONE_RING',
    durationMs: 3800,
    position: [-3.1, 1.25, 0.55],
    subtitle: 'The disconnected reception telephone just started ringing...',
  },
  2: {
    id: 'primary_room_02_curtain',
    roomId: 2,
    title: 'Hospital Curtain Shifts Unexpectedly',
    category: 'environmental',
    audioEventId: 'ROOM_02_CURTAIN_MOVE',
    durationMs: 2200,
    position: [-3.4, 2.0, -14.5],
    subtitle: 'The patient curtain shifted as if someone brushed past it...',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ curtainGust: 1 });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ curtainGust: 0 }), 2400);
    },
  },
  3: {
    id: 'primary_room_03_mirror',
    roomId: 3,
    title: 'Mirror Surface Distortion',
    category: 'cinematic',
    audioEventId: 'ROOM_03_MIRROR_WHISPER',
    durationMs: 2400,
    position: [5.1, 1.75, -29.0],
    subtitle: 'The mirror rippled as if something pressed against the glass.',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ mirrorDistortion: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ mirrorDistortion: false }), 2400);
    },
  },
  4: {
    id: 'primary_room_04_music_box',
    roomId: 4,
    title: 'Nursery Music Box Activates',
    category: 'audio',
    audioEventId: 'ROOM_04_MUSIC_BOX',
    durationMs: 3200,
    position: [2.8, 0.7, -43.0],
    subtitle: 'An old music box began playing by itself...',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ rockingBoost: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ rockingBoost: false }), 3800);
    },
  },
  5: {
    id: 'primary_room_05_operating_light',
    roomId: 5,
    title: 'Operating Light & Surgical Equipment',
    category: 'environmental',
    audioEventId: 'ROOM_05_OPERATING_LIGHT',
    durationMs: 2600,
    position: [0, 2.85, -57.0],
    subtitle: 'The overhead surgical lamp surged on by itself...',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ surgicalLampBoost: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ surgicalLampBoost: false }), 2800);
    },
  },
  6: {
    id: 'primary_room_06_electrical',
    roomId: 6,
    title: 'Basement Electrical Panel Surge',
    category: 'environmental',
    audioEventId: 'ROOM_06_PANEL_SPARKS',
    durationMs: 2200,
    position: [5.1, 1.45, -70.0],
    subtitle: 'The basement junction panel violently sparked in the dark.',
    onVisualEffect: (scale) => {
      triggerBriefRoomFlicker(6, 420);
      pulseShake(0.28 * scale, 240);
    },
  },
  7: {
    id: 'primary_room_07_morgue_corpse',
    roomId: 7,
    title: 'Morgue Corpse Sits Upright (Proximity)',
    category: 'cinematic',
    audioEventId: 'ROOM_07_MORGUE_IMPACT',
    position: [-2.6, 1.1, -85.0],
    proximityControlled: true,
    onVisualEffect: () => {
      const st = useGameStore.getState();
      if (!st.morgueCorpseTriggered && !st.morgueCorpseActive) {
        st.triggerMorgueCorpseEvent();
      }
    },
  },
  8: {
    id: 'primary_room_08_chapel_candles',
    roomId: 8,
    title: 'Altar Candles Extinguish & Bell Tolls',
    category: 'environmental',
    audioEventId: 'ROOM_08_CHURCH_BELL',
    durationMs: 3300,
    position: [0, 1.8, -102.5],
    subtitle: 'A cold draft snuffed out the chapel candles as a distant bell tolled.',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ candlesOut: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ candlesOut: false }), 5000);
    },
  },
  9: {
    id: 'primary_room_09_archive_typewriter',
    roomId: 9,
    title: 'Archive Typewriter Starts Typing',
    category: 'audio',
    audioEventId: 'ROOM_09_TYPEWRITER',
    durationMs: 2200,
    position: [3.4, 1.15, -110.5],
    subtitle: 'Keys clattered rapidly on an empty typewriter between the shelves...',
  },
  10: {
    id: 'primary_room_10_corridor_slam',
    roomId: 10,
    title: 'Final Corridor Door Slam & Flicker',
    category: 'cinematic',
    audioEventId: 'ROOM_10_DOOR_SLAM',
    durationMs: 2000,
    position: [0, 1.6, -120.4],
    subtitle: 'Something slammed the heavy corridor door shut behind you.',
    onVisualEffect: (scale) => {
      triggerBriefRoomFlicker(10, 440);
      pulseShake(0.36 * scale, 280);
    },
  },
};

const PRIMARY_DELAY_MIN_MS = 10_000; // 10 seconds minimum active gameplay delay
const PRIMARY_DELAY_MAX_MS = 15_000; // 15 seconds maximum active gameplay delay

const THUNDER_MIN_ROOM_EXPLORE_MS = 12_000; // Never trigger thunder immediately upon entering a room
const THUNDER_MIN_INTERVAL_MS = 45_000; // Infrequent atmospheric storm (45-90s between strikes)
const THUNDER_MAX_INTERVAL_MS = 90_000;

/**
 * Controlled One-Time Primary Scare & Independent Thunderstorm Director:
 * - Enforces MAX ONE designated primary scare per room per playthrough (persisted in localStorage).
 * - Uses pause-safe active-gameplay elapsed time (10–15s) that pauses during modals/pause/transitions
 *   and resumes seamlessly without restarting; cancels cleanly if player leaves room early.
 * - Runs an independent, infrequent dynamic thunderstorm (lightning flash + delayed thunder audio)
 *   that can occur in any of the 10 rooms without counting as or overlapping a primary scare.
 */
class RandomHorrorDirectorImpl {
  private trackedRoom: RoomId = 1;
  private lastTickAt = 0;

  // Pause-safe active gameplay countdown for current room's one-time primary scare
  private roomActiveElapsedMs = 0;
  private primaryTargetDelayMs = 12_500;
  private primaryFiredThisVisit = false;

  // Independent atmospheric thunderstorm state
  private thunderActiveElapsedMs = 0;
  private thunderTargetDelayMs = 52_000;
  private thunderInProgress = false;
  private thunderTimeouts: number[] = [];

  private lastEventTitle: string | null = null;
  private lastError: string | null = null;

  public reset(): void {
    this.clearThunderTimers();
    this.trackedRoom = useGameStore.getState().currentLevel;
    this.lastTickAt = 0;
    this.roomActiveElapsedMs = 0;
    this.primaryTargetDelayMs = this.rollPrimaryDelay();
    this.primaryFiredThisVisit = false;
    this.thunderActiveElapsedMs = 0;
    this.thunderTargetDelayMs = 28_000 + Math.random() * 32_000;
    this.thunderInProgress = false;
    this.lastEventTitle = null;
    this.lastError = null;
    horrorAudioManager.stopCurrent();
    horrorAudioManager.attachUserGestureUnlock();
    useGameStore.getState().updateEnvState({ lightningFlash: 0, telephoneRinging: false });
  }

  private rollPrimaryDelay(): number {
    return PRIMARY_DELAY_MIN_MS + Math.random() * (PRIMARY_DELAY_MAX_MS - PRIMARY_DELAY_MIN_MS);
  }

  private rollNextThunderInterval(): number {
    return THUNDER_MIN_INTERVAL_MS + Math.random() * (THUNDER_MAX_INTERVAL_MS - THUNDER_MIN_INTERVAL_MS);
  }

  private clearThunderTimers(): void {
    this.thunderTimeouts.forEach((id) => window.clearTimeout(id));
    this.thunderTimeouts = [];
    this.thunderInProgress = false;
  }

  public getRoomEvents(roomId: RoomId): PrimaryRoomScareDef[] {
    return [PRIMARY_ROOM_SCARES[roomId]];
  }

  public getDebugSnapshot() {
    const state = useGameStore.getState();
    const roomId = state.currentLevel;
    const completed = state.roomScaresCompleted[getRoomKey(roomId)];
    const remPrimarySec = completed
      ? 0
      : Math.max(0, Math.ceil((this.primaryTargetDelayMs - this.roomActiveElapsedMs) / 1000));
    const remThunderSec = Math.max(
      0,
      Math.ceil((this.thunderTargetDelayMs - this.thunderActiveElapsedMs) / 1000)
    );
    return {
      room: roomId,
      completed,
      exploredSec: Math.round(this.roomActiveElapsedMs / 1000),
      nextInSec: remPrimarySec,
      thunderInSec: remThunderSec,
      lastEvent: this.lastEventTitle ?? 'None',
      lastError: this.lastError,
    };
  }

  /** Called from the existing single game loop tick (zero setInterval timers) */
  public tick(now: number): void {
    const state = useGameStore.getState();

    // Pause both countdowns whenever gameplay is not actively running
    const gameplayActive =
      state.phase === 'playing' &&
      !state.inspectedDocument &&
      !state.activePuzzleId &&
      !state.showJournal &&
      !state.showSettings &&
      !state.stageTransition &&
      !state.keyNotification &&
      !state.activeScare &&
      !state.morgueCorpseActive;

    if (!gameplayActive) {
      // Freeze delta reference so resuming continues with remaining countdown intact
      this.lastTickAt = 0;
      return;
    }

    // Detect room change: cancel previous room's pending timer & start a fresh 10-15s timer if uncompleted
    if (state.currentLevel !== this.trackedRoom) {
      this.trackedRoom = state.currentLevel;
      this.roomActiveElapsedMs = 0;
      this.primaryTargetDelayMs = this.rollPrimaryDelay();
      this.primaryFiredThisVisit = false;
      this.lastTickAt = now;
      return;
    }

    if (this.lastTickAt === 0) {
      this.lastTickAt = now;
      return;
    }

    // Clamp delta to avoid spikes after tab switch
    const deltaMs = Math.min(Math.max(0, now - this.lastTickAt), 500);
    this.lastTickAt = now;

    this.roomActiveElapsedMs += deltaMs;
    this.thunderActiveElapsedMs += deltaMs;

    // 1. Check ONE-TIME Primary Room Scare (10-15s active exploration delay)
    if (state.settings.randomScaresEnabled) {
      const roomId = this.trackedRoom;
      const scareDef = PRIMARY_ROOM_SCARES[roomId];
      const alreadyCompleted = state.roomScaresCompleted[getRoomKey(roomId)];

      if (
        !alreadyCompleted &&
        !this.primaryFiredThisVisit &&
        !scareDef.proximityControlled &&
        !this.thunderInProgress &&
        !horrorAudioManager.isBusy() &&
        this.roomActiveElapsedMs >= this.primaryTargetDelayMs
      ) {
        const played = this.executePrimaryScare(scareDef);
        if (played) {
          this.primaryFiredThisVisit = true;
        } else {
          // AudioContext suspended or busy — retry briefly without losing the one-time scare
          this.primaryTargetDelayMs = this.roomActiveElapsedMs + 2500;
        }
      }
    }

    // 2. Check Independent Dynamic Thunderstorm (can occur in any of the 10 rooms)
    if (
      !this.thunderInProgress &&
      !horrorAudioManager.isBusy() &&
      this.roomActiveElapsedMs >= THUNDER_MIN_ROOM_EXPLORE_MS &&
      this.thunderActiveElapsedMs >= this.thunderTargetDelayMs
    ) {
      // Ensure we don't fire thunder right as a pending primary scare is about to trigger
      const roomCompleted = state.roomScaresCompleted[getRoomKey(this.trackedRoom)];
      const nearPrimary =
        !roomCompleted &&
        !PRIMARY_ROOM_SCARES[this.trackedRoom].proximityControlled &&
        Math.abs(this.primaryTargetDelayMs - this.roomActiveElapsedMs) < 5000;

      if (!nearPrimary) {
        this.triggerThunderstorm();
        this.thunderActiveElapsedMs = 0;
        this.thunderTargetDelayMs = this.rollNextThunderInterval();
      }
    }
  }

  /** Trigger realistic lightning flash + naturally delayed rolling thunder audio (independent of primary scares) */
  public triggerThunderstorm(): void {
    if (this.thunderInProgress) return;
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;

    this.clearThunderTimers();
    this.thunderInProgress = true;

    const reducedFlashing = state.settings.reducedFlashing;
    // Distance variation: 0.15 (close storm) to 0.85 (distant storm)
    const distanceFactor = 0.15 + Math.random() * 0.7;
    const peakFlash = reducedFlashing ? 0.35 : 0.85 + (1 - distanceFactor) * 0.15;
    // Natural speed-of-sound delay between lightning flash and thunder roll (450ms – 1350ms)
    const thunderDelayMs = Math.round(450 + distanceFactor * 900);

    // Step 1: Sharp initial external lightning illumination
    state.updateEnvState({ lightningFlash: peakFlash });

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      this.thunderTimeouts.push(id);
    };

    // Step 2: Brief realistic secondary double-flash then smooth decay (no rapid strobing)
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.3 }), 110);
    if (!reducedFlashing) {
      schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.72 }), 190);
    }
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.25 }), 310);
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: 0.08 }), 460);
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: 0 }), 650);

    // Step 3: Delayed thunder roll (checks that no primary scare started in the meantime)
    schedule(() => {
      const cur = useGameStore.getState();
      if (cur.phase === 'playing' && !cur.morgueCorpseActive && !horrorAudioManager.isBusy()) {
        horrorAudioManager.playEvent('THUNDER_CLAP', [0, distanceFactor * 10, playerRuntime.position.z]);
        this.lastEventTitle = `Thunderstorm (dist ${Math.round(distanceFactor * 100)}%)`;
      }
    }, thunderDelayMs);

    schedule(() => {
      this.thunderInProgress = false;
    }, thunderDelayMs + 4800);
  }

  /** Development-only manual trigger for testing a room's primary scare */
  public triggerEventById(eventId: string): boolean {
    for (const roomId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as RoomId[]) {
      const def = PRIMARY_ROOM_SCARES[roomId];
      if (def.id === eventId) {
        return this.executePrimaryScare(def);
      }
    }
    return false;
  }

  private executePrimaryScare(def: PrimaryRoomScareDef): boolean {
    const state = useGameStore.getState();

    // Room 07 corpse uses its existing controlled animation + audio in MorgueSetpiece.tsx
    if (def.proximityControlled) {
      def.onVisualEffect?.(1);
      return true;
    }

    // Play synchronized spatial audio first and verify it started cleanly
    const audioRes = horrorAudioManager.playEvent(def.audioEventId, def.position, def.durationMs);
    if (!audioRes.ok) {
      this.lastError = audioRes.error ?? `Audio failed for ${def.audioEventId}`;
      return false;
    }

    const intensityScale =
      def.category === 'audio'
        ? state.settings.audioScareIntensity
        : def.category === 'environmental'
          ? state.settings.envScareIntensity
          : state.settings.cinematicScareIntensity;

    // Synchronize visual/environmental effect with the started audio
    def.onVisualEffect?.(intensityScale);

    if (def.subtitle) {
      state.showSubtitle(def.subtitle, undefined, 3400);
    }

    // Permanently mark this room's one-time primary scare completed & persist to localStorage
    state.markRoomScareCompleted(def.roomId);
    this.lastEventTitle = `${def.title} (COMPLETED)`;
    this.lastError = null;
    return true;
  }
}

export const randomHorrorDirector = new RandomHorrorDirectorImpl();
