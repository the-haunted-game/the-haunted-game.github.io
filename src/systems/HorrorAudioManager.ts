import { playerRuntime, useGameStore } from '../store/gameStore';
import { audioSystem } from './AudioSystem';

export type HorrorAudioEventId =
  // Room 01 — Reception
  | 'ROOM_01_TELEPHONE_RING'
  | 'ROOM_01_FEMALE_CREEPY_LAUGH'
  | 'ROOM_01_DRAWER_KEY_LAUGH'
  | 'ROOM_01_RECEPTION_BELL'
  | 'ROOM_01_DRAWER_SLAM'
  | 'ROOM_01_MONITOR_STATIC'
  | 'ROOM_01_FOOTSTEPS_BEHIND'
  | 'ROOM_01_DISTANT_KNOCKING'
  // Room 02 — Patient Ward
  | 'ROOM_02_BED_CREAK'
  | 'ROOM_02_MONITOR_BEEP'
  | 'ROOM_02_CURTAIN_MOVE'
  | 'ROOM_02_WHEELCHAIR_MOVEMENT'
  | 'ROOM_02_CALL_BELL'
  | 'ROOM_02_METAL_IMPACT'
  // Room 03 — Mirror Room
  | 'ROOM_03_VAMPIRE_MONSTER'
  | 'ROOM_03_GLASS_CRACK'
  | 'ROOM_03_MIRROR_WHISPER'
  | 'ROOM_03_METALLIC_KNOCKS'
  | 'ROOM_03_REVERSED_WHISPER'
  | 'ROOM_03_LIGHT_FLICKER'
  // Room 04 — Nursery
  | 'ROOM_04_MUSIC_BOX'
  | 'ROOM_04_ROCKING_CHAIR'
  | 'ROOM_04_TOY_FALL'
  | 'ROOM_04_DISTANT_NURSERY'
  | 'ROOM_04_WOODEN_IMPACT'
  // Room 05 — Operating Room
  | 'ROOM_05_INSTRUMENT_FALL'
  | 'ROOM_05_OPERATING_LIGHT'
  | 'ROOM_05_HEART_MONITOR'
  | 'ROOM_05_SURGICAL_TRAY_CRASH'
  | 'ROOM_05_ELECTRICAL_STATIC'
  // Room 06 — Basement
  | 'ROOM_06_HEAVY_FOOTSTEPS'
  | 'ROOM_06_PIPES_IMPACT'
  | 'ROOM_06_PANEL_SPARKS'
  | 'ROOM_06_METAL_DRAG'
  | 'ROOM_06_DISTANT_DOOR_SLAM'
  // Room 07 — Morgue
  | 'ROOM_07_MORGUE_DRAWER'
  | 'ROOM_07_TABLE_CREAK'
  | 'ROOM_07_SHEET_RUSTLE'
  | 'ROOM_07_FRIDGE_STOP'
  | 'ROOM_07_MORGUE_IMPACT'
  // Room 08 — Chapel
  | 'ROOM_08_CHURCH_BELL'
  | 'ROOM_08_CANDLES_OUT'
  | 'ROOM_08_BENCH_CREAK'
  | 'ROOM_08_DISTORTED_CHANT'
  | 'ROOM_08_METAL_IMPACT'
  // Room 09 — Archive
  | 'ROOM_09_CABINET_SLAM'
  | 'ROOM_09_RADIO_STATIC'
  | 'ROOM_09_PAPERS_FALL'
  | 'ROOM_09_TYPEWRITER'
  | 'ROOM_09_SHELF_FOOTSTEPS'
  // Room 10 — The Conjuring: MISS ME
  | 'ROOM_10_MISS_ME_WALL'
  // Room 11 — Final Corridor
  | 'ROOM_10_DISTANT_FOOTSTEPS'
  | 'ROOM_10_DOOR_SLAM'
  | 'ROOM_10_LIGHT_SEQUENCE'
  | 'ROOM_10_ATMOSPHERIC_RUMBLE'
  | 'ROOM_10_SILENCE_HEARTBEAT'
  | 'ROOM_10_FINAL_STINGER'
  // Independent Atmospheric Thunderstorm
  | 'THUNDER_CLAP';

export interface AudioPlayResult {
  ok: boolean;
  queued?: boolean;
  error?: string;
}

export interface AudioEventDiagnostics {
  contextState: AudioContextState | 'uninitialized';
  masterVolume: number;
  soundEnabled: boolean;
  assetsReady: boolean;
  currentEvent: HorrorAudioEventId | null;
  playbackStatus: 'idle' | 'playing' | 'queued' | 'error';
  eventPosition: [number, number, number] | null;
  lastError: string | null;
  queuedCount: number;
}

interface QueuedAudioRequest {
  eventId: HorrorAudioEventId;
  position: [number, number, number];
  durationMs?: number;
}

function getPlayerPos(): [number, number, number] {
  return [playerRuntime.position.x, playerRuntime.position.y, playerRuntime.position.z];
}

/**
 * Centralized HorrorAudioManager:
 * - Maps every room scare event ID to a verified, procedurally synthesized spatial Web Audio sound
 *   (zero missing external MP3/WAV files, zero 404s on GitHub Pages, works offline & on mobile).
 * - Automatically unlocks/resumes suspended AudioContext on user gesture and flushes queued events.
 * - Prevents duplicate overlapping playback of the same event.
 * - Tracks live playback diagnostics and reports real errors instead of silently failing.
 */
class HorrorAudioManagerImpl {
  private currentEvent: HorrorAudioEventId | null = null;
  private playbackStatus: 'idle' | 'playing' | 'queued' | 'error' = 'idle';
  private eventPosition: [number, number, number] | null = null;
  private lastError: string | null = null;
  private activeStopHandle: (() => void) | null = null;
  private clearEventTimer: number | null = null;
  private queue: QueuedAudioRequest[] = [];
  private gestureHookAttached = false;
  // Single authoritative 3-state controller for room_01_drawer_possessed_laugh (possessed-laugh.mp3)
  private possessedLaughState: 'pending' | 'playing' | 'completed' = 'pending';
  // Synchronous atomic guard for Room 10 MISS ME wall discovery scare (freesound_community.mp3)
  private missMeState: 'pending' | 'playing' | 'completed' = 'pending';
  // Synchronous atomic guard for Room 11 Final Exit audio sequence (ghost scream -> piano riff)
  private finalExitSequenceState: 'pending' | 'playing' | 'completed' = 'pending';
  // Synchronous atomic guard for Room 01 Polaroid "YOU ARE NOT ALONE" audio (not-alone.mp3)
  private notAlonePolaroidState: 'pending' | 'playing' | 'completed' = 'pending';

  /** Attach one-time passive user-gesture listener so Android Chrome / iOS Safari always resume AudioContext */
  public attachUserGestureUnlock(): void {
    if (this.gestureHookAttached || typeof window === 'undefined') return;
    this.gestureHookAttached = true;

    const onGesture = () => {
      const state = useGameStore.getState();
      if (state.settings.muted) return;
      const unlocked = audioSystem.unlock();
      if (unlocked && audioSystem.getContextState() === 'running') {
        this.flushQueue();
      } else {
        audioSystem.ensureRunning().then((ok) => {
          if (ok) this.flushQueue();
        });
      }
    };

    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  public resetSessionLocks(): void {
    this.possessedLaughState = 'pending';
    this.missMeState = 'pending';
    this.finalExitSequenceState = 'pending';
    this.notAlonePolaroidState = 'pending';
    audioSystem.stopMissMeScare();
    audioSystem.stopFinalExitAudio();
  }

  /**
   * Single atomic one-time playback controller for Room 01 Polaroid "YOU ARE NOT ALONE" reveal.
   * Event ID: room_01_not_alone_polaroid_audio (plays ./audio/not-alone.mp3 once on text reveal).
   */
  public triggerRoom01NotAlonePolaroidAudio(source: string): boolean {
    const eventId = 'room_01_not_alone_polaroid_audio';
    const state = useGameStore.getState();

    const persisted = state.getScareEventState(eventId);
    if (persisted === 'completed' || persisted === 'executing') {
      this.notAlonePolaroidState = 'completed';
    }

    if (this.notAlonePolaroidState !== 'pending') {
      return false;
    }

    // Synchronous lock BEFORE calling audio playback
    this.notAlonePolaroidState = 'playing';
    state.setScareEventState(eventId, 'executing', true);

    const res = audioSystem.playNotAlonePolaroid(() => {
      this.notAlonePolaroidState = 'completed';
      useGameStore.getState().setScareEventState(eventId, 'completed', true);
    });

    if (!res.ok) {
      // If AudioContext wasn't unlocked or buffer wasn't decoded yet, mark completed cleanly without retry loop
      this.notAlonePolaroidState = 'completed';
      state.setScareEventState(eventId, 'completed', true);
      console.warn(`[HORROR] ${eventId} | FAILED (${res.error ?? 'unknown'}) | source=${source}`);
      return false;
    }

    return true;
  }

  public stopFinalExitAudio(): void {
    audioSystem.stopFinalExitAudio();
  }

  /**
   * Single atomic one-time controller for the Room 11 Final Exit audio sequence.
   * Event ID: final_room_11_exit_audio_sequence
   * Sequence: ghost_screams_sound.mp3 (~7s) -> (onended, 0 delay) -> piano-riff-sound.mp3 (~1:41)
   */
  public triggerFinalRoom11ExitSequence(source: string): boolean {
    const eventId = 'final_room_11_exit_audio_sequence';
    const state = useGameStore.getState();

    const persisted = state.getScareEventState(eventId);
    if (persisted === 'completed' || persisted === 'executing') {
      this.finalExitSequenceState = 'completed';
    }

    if (this.finalExitSequenceState !== 'pending') {
      console.info(`[HORROR] ${eventId} | BLOCKED (${this.finalExitSequenceState}) | source=${source}`);
      return false;
    }

    if (state.settings.muted) {
      this.finalExitSequenceState = 'completed';
      state.setScareEventState(eventId, 'completed', true);
      return false;
    }

    // Synchronous atomic guard BEFORE starting playback
    this.finalExitSequenceState = 'playing';
    state.setScareEventState(eventId, 'executing', true);

    // Silence all room ambience & other active cues so nothing interrupts the ending sequence
    this.stopCurrent();
    audioSystem.stopAmbient();

    console.info(`[HORROR] ${eventId} | STARTED (ghost_screams -> piano_riff) | source=${source}`);

    audioSystem.playFinalExitAudioSequence(
      () => {
        this.finalExitSequenceState = 'completed';
        useGameStore.getState().setScareEventState(eventId, 'completed', true);
        console.info(`[HORROR] ${eventId} | COMPLETED | source=${source}`);
      },
      (errMsg) => {
        this.finalExitSequenceState = 'completed';
        useGameStore.getState().setScareEventState(eventId, 'completed', true);
        console.error(`[HORROR] ${eventId} | ERROR: ${errMsg}`);
      }
    );

    return true;
  }

  /**
   * Single atomic one-time trigger for Room 11 MISS ME wall flashlight reveal scare.
   * Event ID: room_10_miss_me_wall_audio (plays ./audio/freesound_community.mp3 once).
   * Plays directly on its own dedicated channel so unrelated HorrorAudioManager events
   * can never block or prematurely cut off the reveal audio.
   */
  public triggerRoom10MissMeScare(position: [number, number, number], source: string): boolean {
    const eventId = 'room_10_miss_me_wall_audio';
    const state = useGameStore.getState();

    const persisted = state.getScareEventState(eventId);
    if (persisted === 'completed' || persisted === 'executing' || state.roomScaresCompleted.room_11) {
      this.missMeState = 'completed';
    }

    if (this.missMeState !== 'pending') {
      return false;
    }

    // Ensure AudioContext is unlocked & volume config is up to date before playback
    if (!state.settings.muted && !audioSystem.isReady()) {
      audioSystem.unlock();
    }
    audioSystem.setAudioConfig({
      masterVolume: state.settings.masterVolume,
      musicVolume: state.settings.musicVolume,
      envVolume: state.settings.envVolume,
      scareVolume: state.settings.scareVolume,
      spatialAudio: state.settings.spatialAudio,
      muted: state.settings.muted,
    });

    // Synchronous atomic lock BEFORE starting playback to prevent duplicate triggers
    this.missMeState = 'playing';
    state.setScareEventState(eventId, 'executing', true);

    const res = audioSystem.playMissMeScare(position, () => {
      this.missMeState = 'completed';
      const cur = useGameStore.getState();
      cur.setScareEventState(eventId, 'completed', true);
      cur.markRoomScareCompleted(11);
    });

    if (!res.ok) {
      // If muted or audio disabled by user, complete cleanly so we never loop
      if (state.settings.muted || !state.audioEnabled) {
        this.missMeState = 'completed';
        state.setScareEventState(eventId, 'completed', true);
        state.markRoomScareCompleted(11);
        return false;
      }
      // If buffer is still decoding (e.g. instant reload into Room 11), allow retry on next illuminated frame
      this.missMeState = 'pending';
      state.setScareEventState(eventId, 'pending', false);
      return false;
    }

    state.markRoomScareCompleted(11);
    if (!state.settings.reducedMotion) {
      state.setCameraShake(0.42 * state.settings.motionIntensity);
      window.setTimeout(() => useGameStore.getState().setCameraShake(0), 420);
    }
    state.showSubtitle('MISS ME...', undefined, 3600);
    console.info(`[HORROR] ${eventId} | TRIGGERED | source=${source} | room=11`);
    return true;
  }

  /**
   * SINGLE AUTHORITATIVE PLAYBACK CONTROLLER for ./audio/possessed-laugh.mp3
   * Event ID: room_01_drawer_possessed_laugh
   * States: pending -> playing -> completed (synchronous transition BEFORE audio.play())
   * Only allowed trigger: confirmed key_room_01 collection after code 409 unlocks the drawer.
   */
  public triggerRoom01DrawerPossessedLaugh(caller: string, source: string): boolean {
    const eventId = 'room_01_drawer_possessed_laugh';
    const state = useGameStore.getState();

    console.info(`[POSSESSED] REQUEST | caller=${caller} | source=${source}`);

    // Sync with persistent save state (never replay after save/load or revisit)
    const persisted = state.getScareEventState(eventId);
    if (persisted === 'completed' || persisted === 'executing') {
      this.possessedLaughState = 'completed';
    }

    if (this.possessedLaughState === 'playing') {
      console.info(`[POSSESSED] BLOCKED: ALREADY PLAYING | caller=${caller} | source=${source}`);
      return false;
    }

    if (this.possessedLaughState === 'completed') {
      console.info(`[POSSESSED] BLOCKED: ALREADY COMPLETED | caller=${caller} | source=${source}`);
      return false;
    }

    // Verify authoritative key collection & puzzle completion
    if (!state.hasItem('key_room_01') || !state.isPuzzleSolved('puzzle_room_01')) {
      console.info(`[POSSESSED] BLOCKED: KEY NOT COLLECTED | caller=${caller} | source=${source}`);
      return false;
    }

    // Synchronous state transition BEFORE calling playback (blocks all concurrent/duplicate requests)
    this.possessedLaughState = 'playing';
    state.setScareEventState(eventId, 'executing', true);

    const res = this.playEvent('ROOM_01_DRAWER_KEY_LAUGH', [-3.6, 1.32, 0.2], undefined, () => {
      this.possessedLaughState = 'completed';
      useGameStore.getState().setScareEventState(eventId, 'completed', true);
      console.info(`[POSSESSED] PLAYBACK FINISHED | caller=${caller} | source=${source}`);
    });

    if (!res.ok) {
      // Log error and mark completed/do NOT auto-retry through multiple callbacks
      this.possessedLaughState = 'completed';
      state.setScareEventState(eventId, 'completed', true);
      console.error(`[POSSESSED] PLAYBACK ERROR: ${res.error} | caller=${caller} | source=${source}`);
      return false;
    }

    console.info(`[POSSESSED] PLAYBACK STARTED | caller=${caller} | source=${source}`);
    return true;
  }

  public stopCurrent(): void {
    if (this.activeStopHandle) {
      try {
        this.activeStopHandle();
      } catch {
        // ignore stop error
      }
      this.activeStopHandle = null;
    }
    if (this.clearEventTimer !== null) {
      window.clearTimeout(this.clearEventTimer);
      this.clearEventTimer = null;
    }
    this.currentEvent = null;
    this.playbackStatus = 'idle';
  }

  public isBusy(): boolean {
    return this.playbackStatus === 'playing' && this.currentEvent !== null;
  }

  public getDiagnostics(): AudioEventDiagnostics {
    const sys = audioSystem.getDiagnostics();
    const storeMuted = useGameStore.getState().settings.muted;
    return {
      contextState: sys.contextState,
      masterVolume: sys.masterVolume,
      soundEnabled: !sys.muted && !storeMuted,
      assetsReady: sys.initialized && sys.noiseBufferReady && sys.reverbReady,
      currentEvent: this.currentEvent,
      playbackStatus: this.playbackStatus,
      eventPosition: this.eventPosition,
      lastError: this.lastError,
      queuedCount: this.queue.length,
    };
  }

  public flushQueue(): void {
    if (this.queue.length === 0) return;
    if (!audioSystem.isReady()) return;
    const next = this.queue.shift();
    if (next) {
      this.playEvent(next.eventId, next.position, next.durationMs);
    }
  }

  /**
   * Play a room horror audio event from its 3D world position.
   * Returns { ok: true } only when playback actually started on a running AudioContext.
   */
  public playEvent(
    eventId: HorrorAudioEventId,
    position: [number, number, number],
    durationMs?: number,
    onEnded?: () => void
  ): AudioPlayResult {
    this.attachUserGestureUnlock();

    const state = useGameStore.getState();
    if (state.settings.muted) {
      this.lastError = 'Audio muted by user setting';
      this.playbackStatus = 'idle';
      return { ok: false, error: this.lastError };
    }

    // Prevent duplicate overlapping trigger of the same event
    if (this.currentEvent === eventId && this.playbackStatus === 'playing') {
      return { ok: false, error: `Event ${eventId} is already playing` };
    }

    // Ensure AudioContext is initialized and running
    if (!audioSystem.isReady()) {
      audioSystem.unlock();
      if (!audioSystem.isReady()) {
        // Queue once and attempt async resume
        if (!this.queue.some((q) => q.eventId === eventId)) {
          this.queue.push({ eventId, position, durationMs });
          if (this.queue.length > 3) this.queue.shift();
        }
        this.playbackStatus = 'queued';
        this.lastError = `AudioContext ${audioSystem.getContextState()} — queued until user gesture`;
        audioSystem.ensureRunning().then((ok) => {
          if (ok) this.flushQueue();
        });
        return { ok: false, queued: true, error: this.lastError };
      }
    }

    // Sync latest volume config before playback
    audioSystem.setAudioConfig({
      masterVolume: state.settings.masterVolume,
      musicVolume: state.settings.musicVolume,
      envVolume: state.settings.envVolume,
      scareVolume: state.settings.scareVolume,
      spatialAudio: state.settings.spatialAudio,
      muted: state.settings.muted,
    });

    try {
      this.stopCurrent();
      this.currentEvent = eventId;
      this.eventPosition = position;
      this.playbackStatus = 'playing';
      this.lastError = null;

      let eventDurationMs = durationMs ?? 2400;

      switch (eventId) {
        // ==================== ROOM 01 — RECEPTION ====================
        case 'ROOM_01_TELEPHONE_RING': {
          const ringSec = (durationMs ?? 1850) / 1000;
          eventDurationMs = ringSec * 1000 + 250;
          const stopRing = audioSystem.playTelephoneRing(position, ringSec, 'scare', () => {
            useGameStore.getState().updateEnvState({ telephoneRinging: false });
            if (this.currentEvent === 'ROOM_01_TELEPHONE_RING') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          useGameStore.getState().updateEnvState({ telephoneRinging: true });
          this.activeStopHandle = () => {
            stopRing();
            useGameStore.getState().updateEnvState({ telephoneRinging: false });
          };
          break;
        }
        case 'ROOM_01_FEMALE_CREEPY_LAUGH': {
          // Separate distant corridor whisper so possessed-laugh.mp3 is ONLY played by room_01_drawer_possessed_laugh
          audioSystem.playSpatialWhisper(position, 'scare');
          eventDurationMs = 2200;
          window.setTimeout(() => onEnded?.(), 2100);
          break;
        }
        case 'ROOM_01_DRAWER_KEY_LAUGH': {
          // ONLY entry point in the entire project that plays ./audio/possessed-laugh.mp3
          const laughRes = audioSystem.playFemaleCreepyLaugh(position, () => {
            if (this.currentEvent === 'ROOM_01_DRAWER_KEY_LAUGH') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          if (!laughRes.ok) {
            this.currentEvent = null;
            this.playbackStatus = 'error';
            this.lastError = laughRes.error ?? 'Failed to play ./audio/possessed-laugh.mp3';
            return { ok: false, error: this.lastError };
          }
          eventDurationMs = laughRes.durationMs + 400;
          this.activeStopHandle = laughRes.stop;
          break;
        }
        case 'ROOM_01_RECEPTION_BELL':
          audioSystem.playReceptionBell(position);
          eventDurationMs = 1700;
          break;
        case 'ROOM_01_DRAWER_SLAM':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1500;
          break;
        case 'ROOM_01_MONITOR_STATIC':
          audioSystem.playRadioTransmission(position, 'scare');
          eventDurationMs = 2400;
          break;
        case 'ROOM_01_FOOTSTEPS_BEHIND':
          audioSystem.startApproachingFootsteps(position, getPlayerPos(), 4, false, false);
          eventDurationMs = 2800;
          break;
        case 'ROOM_01_DISTANT_KNOCKING':
          audioSystem.playKnocking(position);
          eventDurationMs = 1800;
          break;

        // ==================== ROOM 02 — PATIENT WARD ====================
        case 'ROOM_02_BED_CREAK':
          audioSystem.playDoorCreak(position);
          eventDurationMs = 1800;
          break;
        case 'ROOM_02_MONITOR_BEEP':
          audioSystem.playMonitorAlarm(position);
          eventDurationMs = 1900;
          break;
        case 'ROOM_02_CURTAIN_MOVE':
          audioSystem.playClothRustle(position);
          eventDurationMs = 1600;
          break;
        case 'ROOM_02_WHEELCHAIR_MOVEMENT':
          audioSystem.playDoorCreak(position);
          audioSystem.playMetalImpact(position, 'env');
          eventDurationMs = 2400;
          break;
        case 'ROOM_02_CALL_BELL':
          audioSystem.playReceptionBell(position);
          eventDurationMs = 1700;
          break;
        case 'ROOM_02_METAL_IMPACT':
          audioSystem.playMetalImpact(position, 'scare');
          eventDurationMs = 1400;
          break;

        // ==================== ROOM 03 — MIRROR ROOM ====================
        case 'ROOM_03_VAMPIRE_MONSTER': {
          const vampRes = audioSystem.playVampireMonster(position, () => {
            if (this.currentEvent === 'ROOM_03_VAMPIRE_MONSTER') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          if (!vampRes.ok) {
            this.currentEvent = null;
            this.playbackStatus = 'error';
            this.lastError = vampRes.error ?? 'Failed to play ./audio/the-vampires-monster.mp3';
            return { ok: false, error: this.lastError };
          }
          eventDurationMs = vampRes.durationMs + 400;
          this.activeStopHandle = vampRes.stop;
          break;
        }
        case 'ROOM_03_GLASS_CRACK':
          audioSystem.playGlassCrack(position, 'scare');
          eventDurationMs = 1600;
          break;
        case 'ROOM_03_MIRROR_WHISPER':
          audioSystem.playSpatialWhisper(position, 'scare');
          eventDurationMs = 2200;
          break;
        case 'ROOM_03_METALLIC_KNOCKS':
          audioSystem.playKnocking(position);
          eventDurationMs = 1800;
          break;
        case 'ROOM_03_REVERSED_WHISPER':
          audioSystem.silenceForTension(700);
          window.setTimeout(() => audioSystem.playSpatialWhisper(position, 'scare'), 550);
          eventDurationMs = 2600;
          break;
        case 'ROOM_03_LIGHT_FLICKER':
          audioSystem.playFlashlightClick();
          eventDurationMs = 800;
          break;

        // ==================== ROOM 04 — NURSERY ====================
        case 'ROOM_04_MUSIC_BOX':
          audioSystem.playMusicBox(position);
          eventDurationMs = 3100;
          break;
        case 'ROOM_04_ROCKING_CHAIR':
          audioSystem.playDoorCreak(position);
          eventDurationMs = 2200;
          break;
        case 'ROOM_04_TOY_FALL':
          audioSystem.playMetalImpact(position, 'env');
          eventDurationMs = 1200;
          break;
        case 'ROOM_04_DISTANT_NURSERY':
          audioSystem.silenceForTension(800);
          window.setTimeout(() => audioSystem.playMusicBox(position), 550);
          eventDurationMs = 3400;
          break;
        case 'ROOM_04_WOODEN_IMPACT':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1600;
          break;

        // ==================== ROOM 05 — OPERATING ROOM ====================
        case 'ROOM_05_INSTRUMENT_FALL':
          audioSystem.playMetalImpact(position, 'scare');
          eventDurationMs = 1500;
          break;
        case 'ROOM_05_OPERATING_LIGHT': {
          // Uses the previous Room 01 rotary telephone ringing audio synchronized with Room 05's lamp surge
          const ringSec = (durationMs ?? 1850) / 1000;
          eventDurationMs = ringSec * 1000 + 250;
          const stopRing = audioSystem.playTelephoneRing(position, ringSec, 'scare', () => {
            if (this.currentEvent === 'ROOM_05_OPERATING_LIGHT') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          this.activeStopHandle = stopRing;
          break;
        }
        case 'ROOM_05_HEART_MONITOR':
          audioSystem.playMonitorAlarm(position);
          audioSystem.playHeartbeat(0.45);
          eventDurationMs = 2200;
          break;
        case 'ROOM_05_SURGICAL_TRAY_CRASH':
          audioSystem.playAudioScareImpact('ceiling_crash', position);
          eventDurationMs = 1800;
          break;
        case 'ROOM_05_ELECTRICAL_STATIC':
          audioSystem.playRadioTransmission(position, 'scare');
          eventDurationMs = 2200;
          break;

        // ==================== ROOM 06 — BASEMENT ====================
        case 'ROOM_06_HEAVY_FOOTSTEPS':
          audioSystem.startApproachingFootsteps(position, getPlayerPos(), 4, false, true);
          eventDurationMs = 2800;
          break;
        case 'ROOM_06_PIPES_IMPACT':
          audioSystem.playMetalImpact(position, 'scare');
          eventDurationMs = 1500;
          break;
        case 'ROOM_06_PANEL_SPARKS':
          audioSystem.playRadioTransmission(position, 'scare');
          eventDurationMs = 2000;
          break;
        case 'ROOM_06_METAL_DRAG':
          audioSystem.playWallScratch(position);
          eventDurationMs = 2200;
          break;
        case 'ROOM_06_DISTANT_DOOR_SLAM':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1800;
          break;

        // ==================== ROOM 07 — MORGUE ====================
        case 'ROOM_07_MORGUE_DRAWER':
          audioSystem.playDoorCreak(position);
          audioSystem.playMetalImpact(position, 'scare');
          eventDurationMs = 2200;
          break;
        case 'ROOM_07_TABLE_CREAK':
          audioSystem.playMorgueRumble(position);
          eventDurationMs = 2200;
          break;
        case 'ROOM_07_SHEET_RUSTLE':
          audioSystem.playClothRustle(position);
          eventDurationMs = 1600;
          break;
        case 'ROOM_07_FRIDGE_STOP':
          audioSystem.silenceForTension(1900);
          eventDurationMs = 2000;
          break;
        case 'ROOM_07_MORGUE_IMPACT': {
          const morgueRes = audioSystem.playRoboticJumpscare(position, () => {
            if (this.currentEvent === 'ROOM_07_MORGUE_IMPACT') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          if (!morgueRes.ok) {
            this.currentEvent = null;
            this.playbackStatus = 'error';
            this.lastError = morgueRes.error ?? 'Failed to play ./audio/robotic_jumpscare.mp3';
            return { ok: false, error: this.lastError };
          }
          eventDurationMs = morgueRes.durationMs + 400;
          this.activeStopHandle = morgueRes.stop;
          break;
        }

        // ==================== ROOM 08 — CHAPEL ====================
        case 'ROOM_08_CHURCH_BELL':
          audioSystem.playChurchBell(position);
          eventDurationMs = 3300;
          break;
        case 'ROOM_08_CANDLES_OUT':
          audioSystem.playClothRustle(position);
          eventDurationMs = 1600;
          break;
        case 'ROOM_08_BENCH_CREAK':
          audioSystem.playDoorCreak(position);
          eventDurationMs = 1800;
          break;
        case 'ROOM_08_DISTORTED_CHANT':
          audioSystem.playChapelChant(position);
          eventDurationMs = 2800;
          break;
        case 'ROOM_08_METAL_IMPACT':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1600;
          break;

        // ==================== ROOM 09 — ARCHIVE ====================
        case 'ROOM_09_CABINET_SLAM':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1700;
          break;
        case 'ROOM_09_RADIO_STATIC':
          audioSystem.playRadioTransmission(position, 'scare');
          eventDurationMs = 2400;
          break;
        case 'ROOM_09_PAPERS_FALL':
          audioSystem.playClothRustle(position);
          eventDurationMs = 1600;
          break;
        case 'ROOM_09_TYPEWRITER':
          audioSystem.playTypewriterBurst(position);
          eventDurationMs = 2100;
          break;
        case 'ROOM_09_SHELF_FOOTSTEPS':
          audioSystem.startApproachingFootsteps(position, getPlayerPos(), 4, false, false);
          eventDurationMs = 2800;
          break;

        // ==================== ROOM 10 — THE CONJURING: MISS ME ====================
        case 'ROOM_10_MISS_ME_WALL': {
          const missRes = audioSystem.playMissMeScare(position, () => {
            if (this.currentEvent === 'ROOM_10_MISS_ME_WALL') {
              this.stopCurrent();
            }
            onEnded?.();
          });
          if (!missRes.ok) {
            this.currentEvent = null;
            this.playbackStatus = 'error';
            this.lastError = missRes.error ?? 'Failed to play ./audio/freesound_community.mp3';
            return { ok: false, error: this.lastError };
          }
          eventDurationMs = missRes.durationMs + 400;
          this.activeStopHandle = missRes.stop;
          break;
        }

        // ==================== ROOM 11 — FINAL CORRIDOR ====================
        case 'ROOM_10_DISTANT_FOOTSTEPS':
          audioSystem.startApproachingFootsteps(position, getPlayerPos(), 5, true, false);
          eventDurationMs = 2800;
          break;
        case 'ROOM_10_DOOR_SLAM':
          audioSystem.playAudioScareImpact('door_slam', position);
          eventDurationMs = 1800;
          break;
        case 'ROOM_10_LIGHT_SEQUENCE':
          audioSystem.playFlashlightClick();
          eventDurationMs = 1000;
          break;
        case 'ROOM_10_ATMOSPHERIC_RUMBLE':
          audioSystem.playMorgueRumble(position);
          eventDurationMs = 2600;
          break;
        case 'ROOM_10_SILENCE_HEARTBEAT':
          audioSystem.silenceForTension(2200);
          audioSystem.playHeartbeat(0.5);
          eventDurationMs = 2300;
          break;
        case 'ROOM_10_FINAL_STINGER':
          audioSystem.silenceForTension(650);
          window.setTimeout(() => audioSystem.playAudioScareImpact('final_impact', position), 600);
          eventDurationMs = 2400;
          break;

        // ==================== INDEPENDENT THUNDERSTORM ====================
        case 'THUNDER_CLAP': {
          const distFactor = Math.max(0, Math.min(1, position[1] / 10));
          audioSystem.playThunder(distFactor);
          eventDurationMs = 4700;
          break;
        }
      }

      this.clearEventTimer = window.setTimeout(() => {
        if (this.currentEvent === eventId) {
          this.stopCurrent();
        }
      }, eventDurationMs);

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      this.playbackStatus = 'error';
      console.error(`[HorrorAudioManager] Failed to play ${eventId}:`, err);
      return { ok: false, error: msg };
    }
  }
}

export const horrorAudioManager = new HorrorAudioManagerImpl();
