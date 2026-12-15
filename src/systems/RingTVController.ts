import { useGameStore } from '../store/gameStore';
import { audioSystem } from './AudioSystem';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

export const ROOM_08_RING_EVENT_ID = 'room_08_the_ring_tv_sequence';
const VIDEO_URL = './clip/the_ring.mp4';
const ENTRY_WAIT_MS = 5_000; // Exactly 5 seconds of active gameplay after entering Room 08
const POWER_ON_FLICKER_MS = 420; // Brief CRT power-on static/flicker transition
const POST_FLICKER_DURATION_MS = 1_550; // Brief irregular flashlight restoration flicker

/** Irregular flashlight blink-back-on envelope after TV switches OFF */
const POST_FLICKER_KEYFRAMES: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.05],
  [0.14, 0.58],
  [0.26, 0.1],
  [0.44, 0.72],
  [0.6, 0.16],
  [0.78, 0.85],
  [0.94, 0.34],
  [1.14, 0.92],
  [1.34, 0.72],
  [1.55, 1.0],
];

export type RingTVPhase =
  | 'idle'
  | 'counting_5s'
  | 'powering_on'
  | 'playing_video'
  | 'post_flicker'
  | 'completed';

export interface RingTVVisualState {
  phase: RingTVPhase;
  tvOn: boolean;
  isStaticFlicker: boolean;
  videoPlaying: boolean;
  crtGlowIntensity: number;
}

/**
 * Independent Centralized Controller for Room 08 – The Ring:
 * - Event ID: room_08_the_ring_tv_sequence (one-time per playthrough, persisted via scareEventStates).
 * - Sequence:
 *   1. Enter Room 08 -> wait 5s of active gameplay (pause/modal safe; cancels if leaving early).
 *   2. Automatically turn player flashlight OFF (room becomes noticeably darker).
 *   3. Turn TV ON with brief CRT power-on static/flicker -> play ./clip/the_ring.mp4 with original audio.
 *   4. Pause/resume video+audio cleanly if game is paused; cannot be skipped or restarted.
 *   5. On genuine video onended -> turn TV OFF, clear display, briefly flicker flashlight irregularly,
 *      restore flashlight to ON at full brightness, and persist completion.
 */
class RingTVControllerImpl {
  private phase: RingTVPhase = 'idle';
  private lastTickAt = 0;
  private roomElapsedMs = 0;
  private powerOnStartedAt = 0;
  private postFlickerStartedAt = 0;

  private videoEl: HTMLVideoElement | null = null;
  private preloaded = false;
  private videoPausedByGame = false;
  private sessionExecuted = false;
  private powerOnTimer: number | null = null;
  private postFlickerTimer: number | null = null;

  public reset(): void {
    this.clearTimers();
    this.stopVideoCleanly();
    this.phase = 'idle';
    this.lastTickAt = 0;
    this.roomElapsedMs = 0;
    this.powerOnStartedAt = 0;
    this.postFlickerStartedAt = 0;
    this.videoPausedByGame = false;
    this.sessionExecuted = false;
  }

  private clearTimers(): void {
    if (this.powerOnTimer !== null) {
      window.clearTimeout(this.powerOnTimer);
      this.powerOnTimer = null;
    }
    if (this.postFlickerTimer !== null) {
      window.clearTimeout(this.postFlickerTimer);
      this.postFlickerTimer = null;
    }
  }

  private ensureVideoElement(): HTMLVideoElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.videoEl) {
      const video = document.createElement('video');
      video.src = VIDEO_URL;
      video.preload = 'auto';
      video.loop = false;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.onended = () => {
        if (this.phase === 'playing_video') {
          this.handleVideoEnded();
        }
      };
      video.onerror = () => {
        console.error('[RingTV] Failed to load or play ./clip/the_ring.mp4');
        if (this.phase === 'playing_video' || this.phase === 'powering_on') {
          this.handleVideoEnded();
        }
      };
      this.videoEl = video;
    }
    if (!this.preloaded) {
      this.preloaded = true;
      try {
        this.videoEl.load();
      } catch {
        // ignore preload error
      }
    }
    return this.videoEl;
  }

  public getVideoElement(): HTMLVideoElement | null {
    return this.ensureVideoElement();
  }

  public preload(): void {
    this.ensureVideoElement();
  }

  private stopVideoCleanly(): void {
    if (!this.videoEl) return;
    try {
      this.videoEl.pause();
      this.videoEl.currentTime = 0;
    } catch {
      // ignore
    }
  }

  private isAlreadyCompleted(): boolean {
    if (this.sessionExecuted) return true;
    const persisted = useGameStore.getState().getScareEventState(ROOM_08_RING_EVENT_ID);
    if (persisted === 'completed' || persisted === 'executing') {
      this.sessionExecuted = true;
      this.phase = 'completed';
      return true;
    }
    return false;
  }

  public tick(nowMs: number): void {
    const state = useGameStore.getState();

    // Preload video when entering Room 07 (Morgue) or Room 08 (The Ring)
    if ((state.currentLevel === 7 || state.currentLevel === 8) && !this.preloaded) {
      this.preload();
    }

    // Handle pause/resume & live audio settings while video is playing
    if (this.phase === 'playing_video' && this.videoEl) {
      this.videoEl.muted = state.settings.muted;
      this.videoEl.volume = Math.max(0, Math.min(1, state.settings.masterVolume));

      const shouldPauseVideo = state.phase !== 'playing';
      if (shouldPauseVideo && !this.videoPausedByGame) {
        this.videoPausedByGame = true;
        try {
          this.videoEl.pause();
        } catch {
          // ignore
        }
      } else if (!shouldPauseVideo && this.videoPausedByGame) {
        this.videoPausedByGame = false;
        this.videoEl.play().catch((err) => {
          console.warn('[RingTV] Resume video failed:', err);
        });
      }
      return;
    }

    if (this.phase === 'powering_on' || this.phase === 'post_flicker' || this.phase === 'completed') {
      return;
    }

    if (this.isAlreadyCompleted()) {
      return;
    }

    // If player leaves Room 08 before the 5-second countdown completes, cancel pending timer cleanly
    if (state.currentLevel !== 8) {
      if (this.phase === 'counting_5s') {
        this.phase = 'idle';
        this.roomElapsedMs = 0;
        this.lastTickAt = 0;
      }
      return;
    }

    // Active gameplay check (do NOT advance 5s countdown during pause, modals, or room transition)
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

    if (this.phase === 'idle') {
      this.phase = 'counting_5s';
      this.roomElapsedMs = 0;
      this.lastTickAt = nowMs;
      return;
    }

    if (this.lastTickAt === 0) {
      this.lastTickAt = nowMs;
      return;
    }

    const deltaMs = Math.min(Math.max(0, nowMs - this.lastTickAt), 500);
    this.lastTickAt = nowMs;
    this.roomElapsedMs += deltaMs;

    if (this.roomElapsedMs >= ENTRY_WAIT_MS) {
      this.startSequence();
    }
  }

  private startSequence(): void {
    if (this.isAlreadyCompleted() || this.phase === 'powering_on' || this.phase === 'playing_video') {
      return;
    }

    const state = useGameStore.getState();

    // Atomic one-time lock BEFORE triggering anything
    this.sessionExecuted = true;
    state.setScareEventState(ROOM_08_RING_EVENT_ID, 'executing', true);

    // Step 2: Automatically switch flashlight OFF (do not permanently disable it)
    audioSystem.playFlashlightClick();
    state.setFlashlightOn(false);

    // Step 3a: Turn TV ON with brief CRT power-on flicker/static
    this.phase = 'powering_on';
    this.powerOnStartedAt = performance.now();

    const video = this.ensureVideoElement();
    if (IS_DEV) {
      console.info(`[RING TV] ${ROOM_08_RING_EVENT_ID} | STARTED (torch OFF -> CRT power-on)`);
    }

    this.powerOnTimer = window.setTimeout(() => {
      this.powerOnTimer = null;
      if (this.phase !== 'powering_on') return;

      // Step 3b & Step 4: Start ./clip/the_ring.mp4 with original embedded audio
      this.phase = 'playing_video';
      this.videoPausedByGame = false;

      if (!video) {
        this.handleVideoEnded();
        return;
      }

      const cur = useGameStore.getState();
      video.currentTime = 0;
      video.loop = false;
      video.muted = cur.settings.muted;
      video.volume = Math.max(0, Math.min(1, cur.settings.masterVolume));

      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          console.warn('[RingTV] Video playback with audio blocked, retrying muted:', err);
          // Fallback only if browser autoplay policy rejected unmuted playback
          video.muted = true;
          video.play().catch(() => {
            this.handleVideoEnded();
          });
        });
      }
    }, POWER_ON_FLICKER_MS);
  }

  private handleVideoEnded(): void {
    this.clearTimers();
    this.stopVideoCleanly();

    // Step 5: TV OFF -> irregular flashlight blinking -> flashlight ON -> normal lighting
    this.phase = 'post_flicker';
    this.postFlickerStartedAt = performance.now();

    const state = useGameStore.getState();
    // Restore flashlight ON (regardless of previous state) while post-flicker modulates it smoothly back to 1.0
    audioSystem.playFlashlightClick();
    state.setFlashlightOn(true);

    if (IS_DEV) {
      console.info(`[RING TV] ${ROOM_08_RING_EVENT_ID} | VIDEO ENDED -> TV OFF -> TORCH RESTORING ON`);
    }

    this.postFlickerTimer = window.setTimeout(() => {
      this.postFlickerTimer = null;
      this.phase = 'completed';
      const cur = useGameStore.getState();
      cur.setFlashlightOn(true);
      cur.setScareEventState(ROOM_08_RING_EVENT_ID, 'completed', false);
      cur.markRoomScareCompleted(8);
      if (IS_DEV) {
        console.info(`[RING TV] ${ROOM_08_RING_EVENT_ID} | COMPLETED`);
      }
    }, POST_FLICKER_DURATION_MS + 60);
  }

  public getVisualState(nowPerfMs: number): RingTVVisualState {
    if (this.phase === 'powering_on') {
      const elapsed = nowPerfMs - this.powerOnStartedAt;
      const flicker = Math.sin(elapsed * 0.09) > 0 ? 1.4 : 0.35;
      return {
        phase: this.phase,
        tvOn: true,
        isStaticFlicker: true,
        videoPlaying: false,
        crtGlowIntensity: flicker,
      };
    }

    if (this.phase === 'playing_video') {
      const subtleFlicker = 1.65 + Math.sin(nowPerfMs * 0.017) * 0.18 + Math.sin(nowPerfMs * 0.043) * 0.1;
      return {
        phase: this.phase,
        tvOn: true,
        isStaticFlicker: false,
        videoPlaying: true,
        crtGlowIntensity: subtleFlicker,
      };
    }

    return {
      phase: this.phase,
      tvOn: false,
      isStaticFlicker: false,
      videoPlaying: false,
      crtGlowIntensity: 0,
    };
  }

  public isDarkeningRoom(): boolean {
    return this.phase === 'powering_on' || this.phase === 'playing_video';
  }

  /**
   * Returns [0.05..1.0] irregular flashlight flicker multiplier during Step 5 restoration,
   * and 1.0 at all other times (zero per-frame allocations).
   */
  public getPostFlickerMultiplier(nowPerfMs: number, reducedFlashing: boolean): number {
    if (this.phase !== 'post_flicker') return 1.0;

    const elapsedSec = (nowPerfMs - this.postFlickerStartedAt) / 1000;
    if (elapsedSec <= 0) return reducedFlashing ? 0.4 : 0.05;

    const last = POST_FLICKER_KEYFRAMES[POST_FLICKER_KEYFRAMES.length - 1];
    if (elapsedSec >= last[0]) return 1.0;

    let mult = 1.0;
    for (let i = 0; i < POST_FLICKER_KEYFRAMES.length - 1; i++) {
      const [t0, v0] = POST_FLICKER_KEYFRAMES[i];
      const [t1, v1] = POST_FLICKER_KEYFRAMES[i + 1];
      if (elapsedSec >= t0 && elapsedSec <= t1) {
        const alpha = (elapsedSec - t0) / Math.max(0.0001, t1 - t0);
        mult = v0 + (v1 - v0) * alpha;
        break;
      }
    }

    return reducedFlashing ? Math.max(0.38, mult) : mult;
  }
}

export const ringTVController = new RingTVControllerImpl();
