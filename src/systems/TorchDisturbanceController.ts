import { useGameStore } from '../store/gameStore';
import { RoomId } from '../types/horror';
import { audioSystem } from './AudioSystem';
import { horrorAudioManager } from './HorrorAudioManager';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

/**
 * Selected rooms affected by supernatural energy disturbing the player's flashlight.
 * Strictly limited to Rooms 03, 06, 09, and 10.
 */
const TORCH_DISTURBANCE_EVENT_IDS: Partial<Record<RoomId, string>> = {
  3: 'torch_disturbance_room_03',
  6: 'torch_disturbance_room_06',
  9: 'torch_disturbance_room_09',
  10: 'torch_disturbance_room_10',
};

/**
 * Keyframe envelope (timeSec, intensityMultiplier) tightly matched to public/audio/light_blinking.mp3 (2.736s):
 * - 0.20s–0.58s: initial irregular electrical buzz & wavering beam
 * - 0.90s–1.32s: strongest audio burst followed by brief near-black dropout
 * - 1.40s–2.15s: uneven sputter & natural restoration to 1.00
 */
const FLICKER_KEYFRAMES: ReadonlyArray<readonly [number, number]> = [
  [0.0, 1.0],
  [0.18, 0.94],
  [0.22, 0.2],
  [0.31, 0.68],
  [0.41, 0.28],
  [0.51, 0.76],
  [0.59, 0.42],
  [0.72, 0.86],
  [0.86, 0.76],
  [0.91, 0.04],
  [1.26, 0.05],
  [1.41, 0.58],
  [1.52, 0.22],
  [1.62, 0.14],
  [1.74, 0.74],
  [1.86, 0.36],
  [1.99, 0.84],
  [2.11, 0.62],
  [2.3, 0.96],
  [2.55, 1.0],
];

const DEFAULT_DURATION_MS = 2736;
const MIN_DELAY_MS = 14_000;
const MAX_DELAY_MS = 34_000;

/**
 * Centralized Supernatural Torch Disturbance Controller:
 * - Active ONLY in Rooms 03, 06, 09, and 10.
 * - Schedules an independent, unpredictable active-gameplay delay per selected room.
 * - Cancels pending triggers immediately on room exit or game reset.
 * - Enforces strict one-time execution per selected room per playthrough (persisted via scareEventStates).
 * - Synchronizes ./audio/light_blinking.mp3 with the exact flashlight flicker envelope on the same frame.
 */
class TorchDisturbanceControllerImpl {
  private trackedRoom: RoomId | null = null;
  private lastTickAt = 0;
  private roomActiveElapsedMs = 0;
  private pendingDelayMs: number | null = null;

  // Active disturbance playback state (zero React state churn during flicker)
  private activeEventId: string | null = null;
  private activeRoomId: RoomId | null = null;
  private startedAtPerfMs = 0;
  private durationMs = DEFAULT_DURATION_MS;
  private finishTimeoutId: number | null = null;

  // Synchronous in-memory guard preventing duplicate triggers across StrictMode / rapid ticks
  private sessionExecuted = new Set<string>();

  public reset(): void {
    this.cancelActiveDisturbance();
    this.trackedRoom = null;
    this.lastTickAt = 0;
    this.roomActiveElapsedMs = 0;
    this.pendingDelayMs = null;
    this.sessionExecuted.clear();
  }

  private rollUnpredictableDelayMs(): number {
    // Combine two uniform samples + jitter for varied, non-uniform timing across rooms
    const r = (Math.random() + Math.random()) * 0.5;
    const jitter = (Math.random() - 0.5) * 4_500;
    const raw = MIN_DELAY_MS + r * (MAX_DELAY_MS - MIN_DELAY_MS) + jitter;
    return Math.round(Math.max(MIN_DELAY_MS, Math.min(MAX_DELAY_MS + 3_000, raw)));
  }

  private cancelActiveDisturbance(): void {
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    audioSystem.stopTorchDisturbance();
    this.activeEventId = null;
    this.activeRoomId = null;
    this.startedAtPerfMs = 0;
  }

  private completeActiveDisturbance(eventId: string, roomId: RoomId): void {
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    if (this.activeEventId === eventId) {
      this.activeEventId = null;
      this.activeRoomId = null;
      this.startedAtPerfMs = 0;
    }
    const state = useGameStore.getState();
    if (state.getScareEventState(eventId) !== 'completed') {
      state.setScareEventState(eventId, 'completed', true);
      if (IS_DEV) {
        console.info(`[TORCH] ${eventId} | COMPLETED | room=${roomId}`);
      }
    }
  }

  public tick(nowMs: number): void {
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

    const currentRoom = state.currentLevel;

    // Room changed: cancel any pending trigger from the previous room (and cleanly stop any mid-flight flicker)
    if (currentRoom !== this.trackedRoom) {
      if (this.activeRoomId !== null && this.activeRoomId !== currentRoom) {
        const prevEventId = this.activeEventId;
        const prevRoom = this.activeRoomId;
        this.cancelActiveDisturbance();
        if (prevEventId) {
          this.completeActiveDisturbance(prevEventId, prevRoom);
        }
      }

      this.trackedRoom = currentRoom;
      this.roomActiveElapsedMs = 0;
      this.lastTickAt = nowMs;

      const eventId = TORCH_DISTURBANCE_EVENT_IDS[currentRoom];
      if (eventId && !this.isAlreadyDone(eventId)) {
        this.pendingDelayMs = this.rollUnpredictableDelayMs();
        void audioSystem.preloadTorchDisturbance();
      } else {
        this.pendingDelayMs = null;
      }
      return;
    }

    if (this.lastTickAt === 0) {
      this.lastTickAt = nowMs;
      return;
    }

    const deltaMs = Math.min(Math.max(0, nowMs - this.lastTickAt), 500);
    this.lastTickAt = nowMs;

    const eventId = TORCH_DISTURBANCE_EVENT_IDS[currentRoom];
    if (!eventId || this.pendingDelayMs === null) {
      return;
    }

    if (this.isAlreadyDone(eventId)) {
      this.pendingDelayMs = null;
      return;
    }

    this.roomActiveElapsedMs += deltaMs;

    if (this.roomActiveElapsedMs < this.pendingDelayMs) {
      return;
    }

    // Wait until flashlight is on and no other room scare audio is actively playing
    // (Note: Room 06 continuous kiravale-horror.mp3 is independent of horrorAudioManager.isBusy())
    if (!state.flashlightOn || horrorAudioManager.isBusy() || this.activeEventId !== null) {
      return;
    }

    const started = this.triggerDisturbance(currentRoom, eventId);
    if (!started) {
      // Retry shortly if audio buffer was still decoding or AudioContext was suspended
      this.pendingDelayMs = this.roomActiveElapsedMs + 2_000;
    }
  }

  private isAlreadyDone(eventId: string): boolean {
    if (this.sessionExecuted.has(eventId)) return true;
    const persisted = useGameStore.getState().getScareEventState(eventId);
    if (persisted === 'completed' || persisted === 'executing') {
      this.sessionExecuted.add(eventId);
      return true;
    }
    return false;
  }

  private triggerDisturbance(roomId: RoomId, eventId: string): boolean {
    if (this.isAlreadyDone(eventId) || this.activeEventId !== null) {
      return false;
    }

    const state = useGameStore.getState();

    // Mark executing synchronously BEFORE starting audio & animation
    this.sessionExecuted.add(eventId);
    state.setScareEventState(eventId, 'executing', false);

    const res = audioSystem.playTorchDisturbance(() => {
      this.completeActiveDisturbance(eventId, roomId);
    });

    if (!res.ok) {
      // Audio wasn't ready yet — revert cleanly so it can fire once unlocked/decoded
      this.sessionExecuted.delete(eventId);
      state.setScareEventState(eventId, 'pending', false);
      return false;
    }

    // Synchronize visual flicker start to exact same moment as audio start
    this.pendingDelayMs = null;
    this.activeEventId = eventId;
    this.activeRoomId = roomId;
    this.startedAtPerfMs = performance.now();
    this.durationMs = Math.max(2400, res.durationMs || DEFAULT_DURATION_MS);

    // Persist immediately so a mid-flicker page reload never replays the disturbance
    state.saveProgress();

    // Safety fallback completion timer (e.g., if muted or audio onended is delayed)
    this.finishTimeoutId = window.setTimeout(() => {
      this.completeActiveDisturbance(eventId, roomId);
    }, this.durationMs + 150);

    if (IS_DEV) {
      console.info(`[TORCH] ${eventId} | TRIGGERED | room=${roomId} | durationMs=${this.durationMs}`);
    }

    return true;
  }

  /**
   * Returns a [0.04..1.0] intensity multiplier for the player's flashlight in useFrame.
   * Always returns 1.0 when no disturbance is active (zero allocations, zero React re-renders).
   */
  public getIntensityMultiplier(nowPerfMs: number, reducedFlashing: boolean): number {
    if (this.activeEventId === null) return 1.0;

    const elapsedSec = (nowPerfMs - this.startedAtPerfMs) / 1000;
    if (elapsedSec <= 0) return 1.0;

    const last = FLICKER_KEYFRAMES[FLICKER_KEYFRAMES.length - 1];
    if (elapsedSec >= last[0]) {
      return 1.0;
    }

    let mult = 1.0;
    for (let i = 0; i < FLICKER_KEYFRAMES.length - 1; i++) {
      const [t0, v0] = FLICKER_KEYFRAMES[i];
      const [t1, v1] = FLICKER_KEYFRAMES[i + 1];
      if (elapsedSec >= t0 && elapsedSec <= t1) {
        const span = Math.max(0.0001, t1 - t0);
        const alpha = (elapsedSec - t0) / span;
        mult = v0 + (v1 - v0) * alpha;
        break;
      }
    }

    if (reducedFlashing) {
      return Math.max(0.38, mult);
    }
    return mult;
  }

  public isActive(): boolean {
    return this.activeEventId !== null;
  }
}

export const torchDisturbanceController = new TorchDisturbanceControllerImpl();
