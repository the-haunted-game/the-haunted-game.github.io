import { playerRuntime, useGameStore } from '../store/gameStore';
import { getRoomKey, RoomId, RandomScareCategory } from '../types/horror';
import { horrorAudioManager, HorrorAudioEventId } from './HorrorAudioManager';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

function logHorrorEvent(
  eventId: string,
  status: 'TRIGGERED' | 'COMPLETED' | 'BLOCKED – ALREADY COMPLETED' | 'BLOCKED – ALREADY EXECUTING' | 'DEFERRED',
  source: string,
  roomId: RoomId
) {
  if (!IS_DEV) return;
  console.info(`[HORROR] ${eventId} | ${status} | source=${source} | room=${roomId}`);
}

export interface PrimaryRoomScareDef {
  id: string;
  roomId: RoomId;
  title: string;
  category: RandomScareCategory;
  audioEventId: HorrorAudioEventId;
  durationMs?: number;
  subtitle?: string;
  position: [number, number, number];
  /** True for Room 07 whose existing proximity-based corpse sit-up handles its own trigger */
  proximityControlled?: boolean;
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
 * Centralized One-Time Scare Registry Definitions (Rooms 01 - 10).
 * Every individual scare effect has a unique stable ID and executes AT MOST ONCE per playthrough.
 */
export const PRIMARY_ROOM_SCARES: Record<RoomId, PrimaryRoomScareDef> = {
  1: {
    id: 'room_01_telephone_ring',
    roomId: 1,
    title: 'Automatic Telephone Ringing',
    category: 'audio',
    audioEventId: 'ROOM_01_TELEPHONE_RING',
    durationMs: 1850, // Single distinct ring burst — stops cleanly and never replays automatically
    position: [-3.1, 1.25, 0.55],
    subtitle: 'The disconnected reception telephone just rang once...',
  },
  2: {
    id: 'room_02_curtain_movement',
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
    id: 'room_03_vampire_sound',
    roomId: 3,
    title: 'Mirror Room Vampire Monster Scare',
    category: 'cinematic',
    audioEventId: 'ROOM_03_VAMPIRE_MONSTER',
    position: [5.1, 1.75, -29.0],
    subtitle: 'The mirror rippled as something snarled from behind the glass.',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ mirrorDistortion: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ mirrorDistortion: false }), 3200);
    },
  },
  4: {
    id: 'room_04_music_box',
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
    id: 'room_05_operating_light',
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
    id: 'room_06_electrical_impact',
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
    id: 'room_07_corpse_sit',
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
    id: 'room_08_the_ring_tv_sequence',
    roomId: 8,
    title: 'The Ring — Scripted Television Sequence',
    category: 'cinematic',
    audioEventId: 'ROOM_01_MONITOR_STATIC',
    position: [0, 1.55, -100.8],
    proximityControlled: true, // Handled independently by RingTVController (5s active gameplay trigger)
  },
  9: {
    id: 'room_08_chapel_bell',
    roomId: 9,
    title: 'Altar Candles Extinguish & Bell Tolls',
    category: 'environmental',
    audioEventId: 'ROOM_08_CHURCH_BELL',
    durationMs: 3300,
    position: [0, 1.8, -116.5],
    subtitle: 'A cold draft snuffed out the chapel candles as a distant bell tolled.',
    onVisualEffect: () => {
      useGameStore.getState().updateEnvState({ candlesOut: true });
      window.setTimeout(() => useGameStore.getState().updateEnvState({ candlesOut: false }), 5000);
    },
  },
  10: {
    id: 'room_09_archive_typewriter',
    roomId: 10,
    title: 'Archive Typewriter Starts Typing',
    category: 'audio',
    audioEventId: 'ROOM_09_TYPEWRITER',
    durationMs: 2200,
    position: [3.4, 1.15, -124.5],
    subtitle: 'Keys clattered rapidly on an empty typewriter between the shelves...',
  },
  11: {
    id: 'room_10_miss_me_wall_audio',
    roomId: 11,
    title: 'MISS ME Blood Wall Discovery',
    category: 'cinematic',
    audioEventId: 'ROOM_10_MISS_ME_WALL',
    position: [5.2, 1.95, -142.0],
    proximityControlled: true, // Triggered strictly on wall discovery/gaze inside Room 11, NEVER on room entry
    onVisualEffect: () => {
      horrorAudioManager.triggerRoom10MissMeScare([5.2, 1.95, -142.0], 'dev_manual');
    },
  },
  12: {
    id: 'room_10_corridor_event',
    roomId: 12,
    title: 'Final Corridor Door Slam & Flicker',
    category: 'cinematic',
    audioEventId: 'ROOM_10_DOOR_SLAM',
    durationMs: 2000,
    position: [0, 1.6, -148.4],
    subtitle: 'Something slammed the heavy corridor door shut behind you.',
    onVisualEffect: (scale) => {
      triggerBriefRoomFlicker(12, 440);
      pulseShake(0.36 * scale, 280);
    },
  },
  13: {
    id: 'room_13_curse_rumble',
    roomId: 13,
    title: 'Subterranean Curse Chamber Rumble',
    category: 'cinematic',
    audioEventId: 'ROOM_10_ATMOSPHERIC_RUMBLE',
    durationMs: 2800,
    position: [0, 1.5, -177.2],
    subtitle: 'The subterranean stone floor trembled beneath the curse altar...',
    onVisualEffect: (scale) => {
      triggerBriefRoomFlicker(13, 380);
      pulseShake(0.3 * scale, 260);
    },
  },
};

/** Finite one-time thunderstorm event IDs — thunder never loops endlessly */
const THUNDER_EVENT_IDS = ['thunder_event_01', 'thunder_event_02', 'thunder_event_03'] as const;

/** Room 01 secondary chained event: plays exactly 5 seconds after telephone audio finishes */
const ROOM_01_LAUGH_EVENT_ID = 'room_01_female_creepy_laugh';
const ROOM_01_LAUGH_DELAY_MS = 5_000;
const ROOM_01_LAUGH_POSITION: [number, number, number] = [-1.8, 1.85, -6.8];

const PRIMARY_DELAY_MIN_MS = 10_000; // 10 seconds minimum active gameplay delay
const PRIMARY_DELAY_MAX_MS = 15_000; // 15 seconds maximum active gameplay delay

const THUNDER_MIN_ROOM_EXPLORE_MS = 12_000;
const THUNDER_MIN_INTERVAL_MS = 55_000;
const THUNDER_MAX_INTERVAL_MS = 95_000;

/**
 * Strict One-Time Scare Registry & Independent Thunderstorm Director:
 * - Checks persistent `scareEventStates[eventId]` before EVERY execution (`pending` -> `executing` -> `completed`).
 * - Blocks duplicate calls even if multiple triggers fire simultaneously, on room revisit, or after reload.
 * - Uses pause-safe 10–15s active gameplay countdown per pending room.
 * - Schedules at most 3 unique one-time thunder strikes across the entire playthrough.
 */
class RandomHorrorDirectorImpl {
  private trackedRoom: RoomId = 1;
  private lastTickAt = 0;

  private roomActiveElapsedMs = 0;
  private primaryTargetDelayMs = 12_500;

  // Room 01 post-telephone 5-second pause-safe countdown for room_01_female_creepy_laugh
  private r01LaughCountdownActive = false;
  private r01LaughElapsedMs = 0;

  private thunderActiveElapsedMs = 0;
  private thunderTargetDelayMs = 58_000;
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
    this.r01LaughCountdownActive = false;
    this.r01LaughElapsedMs = 0;
    this.thunderActiveElapsedMs = 0;
    this.thunderTargetDelayMs = 38_000 + Math.random() * 35_000;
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

  private getNextPendingThunderId(): string | null {
    const state = useGameStore.getState();
    for (const id of THUNDER_EVENT_IDS) {
      if (state.getScareEventState(id) === 'pending') return id;
    }
    return null;
  }

  public getDebugSnapshot() {
    const state = useGameStore.getState();
    const roomId = state.currentLevel;
    const def = PRIMARY_ROOM_SCARES[roomId];
    const status = state.getScareEventState(def.id);
    const completed = status === 'completed' || state.roomScaresCompleted[getRoomKey(roomId)];
    const remPrimarySec = completed
      ? 0
      : Math.max(0, Math.ceil((this.primaryTargetDelayMs - this.roomActiveElapsedMs) / 1000));
    const hasPendingThunder = this.getNextPendingThunderId() !== null;
    const remThunderSec = hasPendingThunder
      ? Math.max(0, Math.ceil((this.thunderTargetDelayMs - this.thunderActiveElapsedMs) / 1000))
      : 0;
    return {
      room: roomId,
      eventId: def.id,
      status,
      completed,
      exploredSec: Math.round(this.roomActiveElapsedMs / 1000),
      nextInSec: remPrimarySec,
      thunderInSec: remThunderSec,
      lastEvent: this.lastEventTitle ?? 'None',
      lastError: this.lastError,
    };
  }

  public tick(now: number): void {
    const state = useGameStore.getState();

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
      this.lastTickAt = 0;
      return;
    }

    // Room changed: cancel previous room's pending timer; start fresh 10-15s delay ONLY if new room's scare is still pending
    if (state.currentLevel !== this.trackedRoom) {
      this.trackedRoom = state.currentLevel;
      this.roomActiveElapsedMs = 0;
      this.primaryTargetDelayMs = this.rollPrimaryDelay();
      this.lastTickAt = now;
      return;
    }

    if (this.lastTickAt === 0) {
      this.lastTickAt = now;
      return;
    }

    const deltaMs = Math.min(Math.max(0, now - this.lastTickAt), 500);
    this.lastTickAt = now;

    this.roomActiveElapsedMs += deltaMs;
    this.thunderActiveElapsedMs += deltaMs;

    // 1. ONE-TIME Primary Room Scare (disabled in Room 06 — Basement uses continuous kiravale-horror.mp3 only)
    if (state.settings.randomScaresEnabled && this.trackedRoom !== 6) {
      const roomId = this.trackedRoom;
      const scareDef = PRIMARY_ROOM_SCARES[roomId];
      const regStatus = state.getScareEventState(scareDef.id);
      const roomDone = state.roomScaresCompleted[getRoomKey(roomId)];

      if (
        regStatus === 'pending' &&
        !roomDone &&
        !scareDef.proximityControlled &&
        !this.thunderInProgress &&
        !horrorAudioManager.isBusy() &&
        this.roomActiveElapsedMs >= this.primaryTargetDelayMs
      ) {
        const played = this.executePrimaryScare(scareDef, 'delayed_room_timer');
        if (!played) {
          this.primaryTargetDelayMs = this.roomActiveElapsedMs + 2500;
        }
      }

      // 1b. Room 01 ONLY: 5-second pause-safe countdown AFTER room_01_telephone_ring finishes
      // Also seamlessly resumes if the game was saved & reloaded after telephone completed but before laugh played!
      if (roomId === 1) {
        const telStatus = state.getScareEventState('room_01_telephone_ring');
        const laughStatus = state.getScareEventState(ROOM_01_LAUGH_EVENT_ID);
        if (telStatus === 'completed' && laughStatus === 'pending') {
          if (!this.r01LaughCountdownActive) {
            this.r01LaughCountdownActive = true;
            this.r01LaughElapsedMs = 0;
          }
          this.r01LaughElapsedMs += deltaMs;
          if (
            this.r01LaughElapsedMs >= ROOM_01_LAUGH_DELAY_MS &&
            !this.thunderInProgress &&
            !horrorAudioManager.isBusy()
          ) {
            this.executeRoom01FemaleLaugh('post_telephone_5s_timer');
          }
        } else {
          this.r01LaughCountdownActive = false;
          this.r01LaughElapsedMs = 0;
        }
      }
    }

    // 2. Independent Finite One-Time Thunderstorm Events (suppressed in Room 06 & Room 08 TV room)
    const nextThunderId = this.getNextPendingThunderId();
    if (
      this.trackedRoom !== 6 &&
      this.trackedRoom !== 8 &&
      nextThunderId &&
      !this.thunderInProgress &&
      !this.r01LaughCountdownActive &&
      !horrorAudioManager.isBusy() &&
      this.roomActiveElapsedMs >= THUNDER_MIN_ROOM_EXPLORE_MS &&
      this.thunderActiveElapsedMs >= this.thunderTargetDelayMs
    ) {
      const roomDone = state.roomScaresCompleted[getRoomKey(this.trackedRoom)];
      const nearPrimary =
        !roomDone &&
        !PRIMARY_ROOM_SCARES[this.trackedRoom].proximityControlled &&
        Math.abs(this.primaryTargetDelayMs - this.roomActiveElapsedMs) < 5000;

      if (!nearPrimary) {
        this.triggerThunderstorm(nextThunderId, 'storm_scheduler');
        this.thunderActiveElapsedMs = 0;
        this.thunderTargetDelayMs = this.rollNextThunderInterval();
      }
    }
  }

  /** Trigger a one-time thunderstorm event by unique ID */
  public triggerThunderstorm(eventId?: string, source = 'manual_dev'): void {
    const state = useGameStore.getState();
    if (state.phase !== 'playing' || this.thunderInProgress) return;

    const id = eventId ?? this.getNextPendingThunderId();
    if (id) {
      const status = state.getScareEventState(id);
      if (status === 'completed') {
        logHorrorEvent(id, 'BLOCKED – ALREADY COMPLETED', source, state.currentLevel);
        return;
      }
      if (status === 'executing') {
        logHorrorEvent(id, 'BLOCKED – ALREADY EXECUTING', source, state.currentLevel);
        return;
      }
      state.setScareEventState(id, 'executing', false);
      logHorrorEvent(id, 'TRIGGERED', source, state.currentLevel);
    }

    this.clearThunderTimers();
    this.thunderInProgress = true;

    const reducedFlashing = state.settings.reducedFlashing;
    const distanceFactor = 0.15 + Math.random() * 0.7;
    const peakFlash = reducedFlashing ? 0.35 : 0.85 + (1 - distanceFactor) * 0.15;
    const thunderDelayMs = Math.round(450 + distanceFactor * 900);

    state.updateEnvState({ lightningFlash: peakFlash });

    const schedule = (fn: () => void, ms: number) => {
      const tid = window.setTimeout(fn, ms);
      this.thunderTimeouts.push(tid);
    };

    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.3 }), 110);
    if (!reducedFlashing) {
      schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.72 }), 190);
    }
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: peakFlash * 0.25 }), 310);
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: 0.08 }), 460);
    schedule(() => useGameStore.getState().updateEnvState({ lightningFlash: 0 }), 650);

    schedule(() => {
      const cur = useGameStore.getState();
      if (cur.phase === 'playing' && !cur.morgueCorpseActive && !horrorAudioManager.isBusy()) {
        horrorAudioManager.playEvent('THUNDER_CLAP', [0, distanceFactor * 10, playerRuntime.position.z]);
        this.lastEventTitle = `Thunder (${id ?? 'dev'})`;
      }
    }, thunderDelayMs);

    schedule(() => {
      this.thunderInProgress = false;
      if (id) {
        useGameStore.getState().setScareEventState(id, 'completed', true);
        logHorrorEvent(id, 'COMPLETED', source, useGameStore.getState().currentLevel);
      }
    }, thunderDelayMs + 4800);
  }

  /** Development-only manual trigger (still obeys strict one-time registry!) */
  public triggerEventById(eventId: string): boolean {
    for (const roomId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]) {
      const def = PRIMARY_ROOM_SCARES[roomId];
      if (def.id === eventId) {
        return this.executePrimaryScare(def, 'dev_manual_button');
      }
    }
    return false;
  }

  /**
   * Strict atomic one-time execution gate:
   * - Rejects immediately if status is 'completed' or 'executing'
   * - Marks 'executing', plays synchronized audio + visual once, marks 'completed', and saves!
   */
  private executePrimaryScare(def: PrimaryRoomScareDef, source: string): boolean {
    const state = useGameStore.getState();
    const currentStatus = state.getScareEventState(def.id);

    if (currentStatus === 'completed' || state.roomScaresCompleted[getRoomKey(def.roomId)]) {
      logHorrorEvent(def.id, 'BLOCKED – ALREADY COMPLETED', source, def.roomId);
      return false;
    }

    if (currentStatus === 'executing') {
      logHorrorEvent(def.id, 'BLOCKED – ALREADY EXECUTING', source, def.roomId);
      return false;
    }

    // Room 07 corpse delegates to MorgueSetpiece.tsx's existing one-time proximity controller
    if (def.proximityControlled) {
      logHorrorEvent(def.id, 'TRIGGERED', source, def.roomId);
      def.onVisualEffect?.(1);
      return true;
    }

    // 1. Mark EXECUTING atomically before triggering so concurrent callers are blocked
    state.setScareEventState(def.id, 'executing', false);

    // 2. Play synchronized one-time spatial audio
    // For Room 01 telephone: keep status 'executing' until genuine audio onended fires,
    // then mark 'completed' & start the exact 5-second countdown for room_01_female_creepy_laugh!
    const isRoom01Telephone = def.id === 'room_01_telephone_ring';
    const audioRes = horrorAudioManager.playEvent(
      def.audioEventId,
      def.position,
      def.durationMs,
      isRoom01Telephone
        ? () => {
            const cur = useGameStore.getState();
            cur.setScareEventState(def.id, 'completed', false);
            cur.markRoomScareCompleted(def.roomId);
            logHorrorEvent(def.id, 'COMPLETED', source, def.roomId);
            this.lastEventTitle = `${def.title} (COMPLETED)`;
            // Begin exact 5-second active-gameplay countdown AFTER telephone ring genuinely finished
            if (cur.getScareEventState(ROOM_01_LAUGH_EVENT_ID) === 'pending') {
              this.r01LaughCountdownActive = true;
              this.r01LaughElapsedMs = 0;
            }
          }
        : undefined
    );
    if (!audioRes.ok) {
      // Revert to pending ONLY if audio never started (e.g., AudioContext still suspended)
      state.setScareEventState(def.id, 'pending', false);
      this.lastError = audioRes.error ?? `Audio failed for ${def.audioEventId}`;
      logHorrorEvent(def.id, 'DEFERRED', source, def.roomId);
      return false;
    }

    logHorrorEvent(def.id, 'TRIGGERED', source, def.roomId);

    // 3. Synchronize visual/environmental effect
    const intensityScale =
      def.category === 'audio'
        ? state.settings.audioScareIntensity
        : def.category === 'environmental'
          ? state.settings.envScareIntensity
          : state.settings.cinematicScareIntensity;

    def.onVisualEffect?.(intensityScale);

    if (def.subtitle) {
      state.showSubtitle(def.subtitle, undefined, 3400);
    }

    // 4. Mark COMPLETED & persist immediately for non-chained rooms (Room 01 telephone persists on genuine onended,
    //    and also persists 'executing' now so even a mid-ring reload promotes it to 'completed' without replaying!)
    if (isRoom01Telephone) {
      state.saveProgress();
    } else {
      state.setScareEventState(def.id, 'completed', false);
      state.markRoomScareCompleted(def.roomId);
      logHorrorEvent(def.id, 'COMPLETED', source, def.roomId);
      this.lastEventTitle = `${def.title} (COMPLETED)`;
    }
    this.lastError = null;
    return true;
  }

  /** Room 01 ONLY: One-time distant female creepy laugh, 5 seconds after telephone finishes */
  private executeRoom01FemaleLaugh(source: string): boolean {
    const state = useGameStore.getState();
    const status = state.getScareEventState(ROOM_01_LAUGH_EVENT_ID);

    if (status === 'completed') {
      logHorrorEvent(ROOM_01_LAUGH_EVENT_ID, 'BLOCKED – ALREADY COMPLETED', source, 1);
      return false;
    }
    if (status === 'executing') {
      logHorrorEvent(ROOM_01_LAUGH_EVENT_ID, 'BLOCKED – ALREADY EXECUTING', source, 1);
      return false;
    }

    state.setScareEventState(ROOM_01_LAUGH_EVENT_ID, 'executing', false);

    const audioRes = horrorAudioManager.playEvent(
      'ROOM_01_FEMALE_CREEPY_LAUGH',
      ROOM_01_LAUGH_POSITION,
      undefined,
      () => {
        const cur = useGameStore.getState();
        cur.setScareEventState(ROOM_01_LAUGH_EVENT_ID, 'completed', true);
        logHorrorEvent(ROOM_01_LAUGH_EVENT_ID, 'COMPLETED', source, 1);
        this.lastEventTitle = 'Female Creepy Laugh (COMPLETED)';
      }
    );

    if (!audioRes.ok) {
      state.setScareEventState(ROOM_01_LAUGH_EVENT_ID, 'pending', false);
      this.lastError = audioRes.error ?? 'Audio failed for ROOM_01_FEMALE_CREEPY_LAUGH';
      // Retry in 1s if the MP3 buffer is still decoding (never replays telephone)
      this.r01LaughElapsedMs = ROOM_01_LAUGH_DELAY_MS - 1000;
      logHorrorEvent(ROOM_01_LAUGH_EVENT_ID, 'DEFERRED', source, 1);
      return false;
    }

    logHorrorEvent(ROOM_01_LAUGH_EVENT_ID, 'TRIGGERED', source, 1);
    this.r01LaughCountdownActive = false;
    this.r01LaughElapsedMs = 0;
    state.showSubtitle('Someone is laughing softly in the dark corridor...', undefined, 3400);
    // Persist 'executing' immediately so a mid-laugh reload never replays it
    state.saveProgress();
    this.lastError = null;
    return true;
  }
}

export const randomHorrorDirector = new RandomHorrorDirectorImpl();
