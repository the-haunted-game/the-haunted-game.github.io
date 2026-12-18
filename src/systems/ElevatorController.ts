import { playerRuntime, useGameStore } from '../store/gameStore';
import { audioSystem } from './AudioSystem';

const IS_DEV = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

export const ELEVATOR_EVENT_ID = 'room_12_elevator_descent_to_room_13';
export const ELEVATOR_ONE_WAY_COMPLETED_ID = 'room_12_elevator_one_way_completed';

export const ELEVATOR_CABIN_CENTER: readonly [number, number, number] = [0, 0, -166.9];
const DESCENT_STOP_SEC = 12.0;
const DOORS_OPEN_START_SEC = 12.35;
const SEQUENCE_END_SEC = 13.55;

export interface ElevatorVisualFrame {
  active: boolean;
  completed: boolean;
  elapsedSec: number;
  /** South door (facing Room 12): 0 = closed, 1 = open */
  southDoorOpen: number;
  /** North door (facing Room 13): 0 = closed, 1 = open */
  northDoorOpen: number;
  /** Cabin local offset [dx, dy, dz] during descent */
  cabinOffset: [number, number, number];
  /** Subtle camera micro-shake [dx, dy, roll] */
  cameraOffset: [number, number, number];
  /** Ceiling cage light intensity multiplier */
  lightIntensity: number;
  /** Abnormal LED floor indicator text */
  floorLabel: string;
  /** Shaft vertical scroll offset for subtle passing slit illumination */
  shaftScroll: number;
}

/**
 * Centralized One-Time Controller for the Room 12 -> Room 13 Underground Elevator Descent:
 * - Event ID: room_12_elevator_descent_to_room_13 (executes AT MOST ONCE per playthrough).
 * - Timeline (~12s descent + 1.5s arrival/door opening):
 *   0–2s:   Doors close, motor starts, light vibration
 *   2–4s:   Descent begins, floor indicator B1 -> B2
 *   4–7s:   Moderate cabin vibration + metal cable creaking
 *   7–9s:   Stronger shake, ceiling light flicker, abnormal indicator (B7 -> ?? -> ERR)
 *   9–11s:  Heavy vibration + sudden mechanical impact at 9.7s, indicator -> -13
 *   11–12s: Slowdown, mechanical brake stop, cabin settles to y = 0
 *   12.35–13.55s: North doors slide open directly into Room 13 – THE CURSE, restoring normal controls!
 */
class ElevatorControllerImpl {
  private active = false;
  private elapsedSec = 0;
  private lastPerfMs = 0;
  private sessionExecuted = false;

  // Post-arrival Room 13 exit tracking: once player walks into Room 13, North doors close & seal permanently
  private oneWayLocked = false;
  private playerExitedIntoRoom13 = false;
  private northCloseElapsedSec = 0;
  private lastPostPerfMs = 0;

  // One-shot sequence transition flags within the single descent
  private impactPlayed = false;
  private doorsOpened = false;

  // Entry interpolation start position
  private entryStartX = 0;
  private entryStartZ = -165.0;

  public reset(): void {
    audioSystem.stopElevatorDescentAudio();
    this.active = false;
    this.elapsedSec = 0;
    this.lastPerfMs = 0;
    this.sessionExecuted = false;
    this.oneWayLocked = false;
    this.playerExitedIntoRoom13 = false;
    this.northCloseElapsedSec = 0;
    this.lastPostPerfMs = 0;
    this.resetCueFlags();
  }

  private resetCueFlags(): void {
    this.impactPlayed = false;
    this.doorsOpened = false;
  }

  public isCompleted(): boolean {
    if (this.sessionExecuted && !this.active) return true;
    const state = useGameStore.getState();
    const persisted = state.getScareEventState(ELEVATOR_EVENT_ID);
    const oneWay = state.getScareEventState(ELEVATOR_ONE_WAY_COMPLETED_ID);
    if (persisted === 'completed' || persisted === 'executing' || oneWay === 'completed') {
      this.sessionExecuted = true;
      return true;
    }
    return false;
  }

  /** Permanent one-way lock: true once the elevator has arrived at Room 13 (blocks Room 12 forever) */
  public isOneWayLocked(): boolean {
    if (this.oneWayLocked) return true;
    const state = useGameStore.getState();
    if (state.getScareEventState(ELEVATOR_ONE_WAY_COMPLETED_ID) === 'completed') {
      this.oneWayLocked = true;
      return true;
    }
    return false;
  }

  /** True once the player has exited into Room 13 (or loaded a Room 13 save), sealing the North doors shut */
  public isRoom13EntrySealed(): boolean {
    if (!this.isOneWayLocked()) return false;
    if (this.playerExitedIntoRoom13) return true;
    if (playerRuntime.position.z <= -169.1) {
      this.playerExitedIntoRoom13 = true;
      return true;
    }
    return false;
  }

  public isPlayerLocked(): boolean {
    return this.active;
  }

  public canStartDescent(): boolean {
    return !this.active && !this.isCompleted();
  }

  public startDescent(): boolean {
    if (!this.canStartDescent()) {
      return false;
    }

    const state = useGameStore.getState();

    // Atomic synchronous lock BEFORE starting sequence
    this.sessionExecuted = true;
    state.setScareEventState(ELEVATOR_EVENT_ID, 'executing', true);

    this.active = true;
    this.elapsedSec = 0;
    this.lastPerfMs = performance.now();
    this.resetCueFlags();

    this.entryStartX = playerRuntime.position.x;
    this.entryStartZ = playerRuntime.position.z;

    // Ensure Room 12 exit door is marked open (advances Room 12 objective to ROOM_COMPLETED)
    state.setDoorOpen('door_room_10', true);

    // Start the supplied ./audio/elevator-sound.mp3 as doors close & descent begins
    audioSystem.startElevatorDescentAudio();

    state.showSubtitle('The old hospital elevator doors sealed shut... descending below ground.', undefined, 3800);

    if (IS_DEV) {
      console.info(`[ELEVATOR] ${ELEVATOR_EVENT_ID} | STARTED`);
    }
    return true;
  }

  /** Advances descent timeline smoothly inside useFrame (pauses cleanly when game is paused) */
  public updateFrame(nowPerfMs: number): ElevatorVisualFrame {
    const state = useGameStore.getState();

    // Preload ./audio/elevator-sound.mp3 when approaching Room 12
    if (state.currentLevel >= 11) {
      audioSystem.preloadElevatorAudio();
    }

    // If not active, handle post-arrival permanent one-way state (doors close after player exits into Room 13)
    if (!this.active) {
      const oneWay = this.isOneWayLocked();
      if (oneWay) {
        // Detect the moment the player walks out of the elevator cabin into Room 13 (z <= -169.1)
        if (!this.playerExitedIntoRoom13 && playerRuntime.position.z <= -169.1) {
          this.playerExitedIntoRoom13 = true;
          this.northCloseElapsedSec = 0;
          this.lastPostPerfMs = nowPerfMs;
          audioSystem.playDoorCreak([0, 1.5, -168.3]);
          audioSystem.playMetalImpact([0, 1.5, -168.3], 'env');
          state.showSubtitle('The elevator doors sealed shut behind you. There is no way back.', undefined, 3800);
        }

        let northDoorOpen = 1;
        if (this.playerExitedIntoRoom13) {
          if (this.lastPostPerfMs === 0) {
            // Loaded directly into sealed Room 13 save -> doors already closed
            northDoorOpen = 0;
          } else {
            const dt = Math.min(Math.max(0, (nowPerfMs - this.lastPostPerfMs) / 1000), 0.08);
            this.lastPostPerfMs = nowPerfMs;
            this.northCloseElapsedSec += dt;
            northDoorOpen = Math.max(0, 1 - this.northCloseElapsedSec / 0.9);
          }
        }

        return {
          active: false,
          completed: true,
          elapsedSec: SEQUENCE_END_SEC,
          southDoorOpen: 0, // Room 12 side stays PERMANENTLY SEALED
          northDoorOpen,
          cabinOffset: [0, 0, 0],
          cameraOffset: [0, 0, 0],
          lightIntensity: this.playerExitedIntoRoom13 ? 0.35 : 1.05,
          floorLabel: '-13',
          shaftScroll: 0,
        };
      }

      return {
        active: false,
        completed: false,
        elapsedSec: 0,
        southDoorOpen: 0,
        northDoorOpen: 0,
        cabinOffset: [0, 0, 0],
        cameraOffset: [0, 0, 0],
        lightIntensity: 0.75,
        floorLabel: '01',
        shaftScroll: 0,
      };
    }

    // Pause/resume supplied elevator-sound.mp3 cleanly when game is paused
    if (state.phase !== 'playing') {
      audioSystem.setElevatorAudioPaused(true);
      this.lastPerfMs = nowPerfMs;
    } else {
      audioSystem.setElevatorAudioPaused(false);
      const dt = Math.min(Math.max(0, (nowPerfMs - this.lastPerfMs) / 1000), 0.08);
      this.lastPerfMs = nowPerfMs;
      this.elapsedSec += dt;
    }

    const t = this.elapsedSec;
    const reducedMotion = state.settings.reducedMotion;
    const reducedFlashing = state.settings.reducedFlashing;
    const motionScale = reducedMotion ? 0.35 : 1.0;

    // Smoothly guide player into cabin standing position (slightly aft of center at z=-166.55 so
    // floor, side walls, handrails, sliding doors & LED indicator are all clearly framed in portrait & landscape)
    const standZ = ELEVATOR_CABIN_CENTER[2] + 0.35;
    if (t <= 1.25) {
      const alpha = Math.min(1, t / 1.15);
      const ease = 1 - Math.pow(1 - alpha, 3);
      playerRuntime.position.x = this.entryStartX + (ELEVATOR_CABIN_CENTER[0] - this.entryStartX) * ease;
      playerRuntime.position.z = this.entryStartZ + (standZ - this.entryStartZ) * ease;
    } else {
      playerRuntime.position.x = ELEVATOR_CABIN_CENTER[0];
      playerRuntime.position.z = standZ;
    }

    // Synchronize supplied ./audio/elevator-sound.mp3 volume naturally with descent phases & arrival fade-out
    let audioLevel = 0;
    if (t < 1.8) {
      audioLevel = 0.2 + (t / 1.8) * 0.5;
    } else if (t < 7.0) {
      audioLevel = 0.7 + ((t - 1.8) / 5.2) * 0.14;
    } else if (t < 10.6) {
      audioLevel = 0.84 + ((t - 7.0) / 3.6) * 0.16;
    } else if (t < DOORS_OPEN_START_SEC) {
      // Smooth arrival fade-out (10.6s -> 12.35s) — never waits for full 35s audio to finish
      const fadeProgress = (t - 10.6) / (DOORS_OPEN_START_SEC - 10.6);
      audioLevel = Math.max(0, 1.0 * (1 - fadeProgress));
    } else {
      audioLevel = 0;
    }
    audioSystem.setElevatorDescentVolume(audioLevel);

    if (t >= 9.7 && !this.impactPlayed) {
      this.impactPlayed = true;
      audioSystem.playMetalImpact(undefined, 'env');
    }
    if (t >= DOORS_OPEN_START_SEC && !this.doorsOpened) {
      this.doorsOpened = true;
      audioSystem.stopElevatorDescentAudio();
      // Transition current room to Room 13 as the doors reveal THE CURSE
      if (state.currentLevel !== 13) {
        state.setCurrentLevel(13);
      }
      state.showSubtitle('FLOOR -13 — THE CURSE', undefined, 3600);
    }

    // Doors animation
    const southDoorOpen = t < 1.6 ? Math.max(0, 1 - t / 1.45) : 0;
    const northDoorOpen =
      t < DOORS_OPEN_START_SEC
        ? 0
        : Math.min(1, (t - DOORS_OPEN_START_SEC) / (SEQUENCE_END_SEC - DOORS_OPEN_START_SEC));

    // Layered vibration & vertical downward feel (0-12s)
    let vibAmp = 0;
    let verticalDrop = 0;
    if (t >= 1.2 && t < 4.0) {
      // Light vibration & initial downward pull
      const p = (t - 1.2) / 2.8;
      vibAmp = 0.004 + p * 0.006;
      verticalDrop = -0.025 * Math.sin(p * Math.PI * 0.5);
    } else if (t >= 4.0 && t < 7.0) {
      // Moderate cabin vibration
      vibAmp = 0.013;
      verticalDrop = -0.03 + Math.sin(t * 7.5) * 0.008;
    } else if (t >= 7.0 && t < 9.0) {
      // Stronger shake & abnormal flicker
      vibAmp = 0.022;
      verticalDrop = -0.038 + Math.sin(t * 11.2) * 0.012;
    } else if (t >= 9.0 && t < 11.0) {
      // Heavy vibration + sudden impact pulse at 9.7s
      const impactPulse = Math.exp(-Math.pow((t - 9.75) * 5.2, 2)) * 0.055;
      vibAmp = 0.028 + impactPulse;
      verticalDrop = -0.045 - impactPulse * 0.8 + Math.sin(t * 14.0) * 0.014;
    } else if (t >= 11.0 && t < DESCENT_STOP_SEC) {
      // Slowing down & settling back to y = 0
      const p = (t - 11.0) / (DESCENT_STOP_SEC - 11.0);
      const decay = 1 - p;
      vibAmp = 0.018 * decay * decay;
      verticalDrop = -0.03 * decay + Math.sin(p * Math.PI * 2) * 0.008 * decay;
    }

    const dx = Math.sin(t * 31.7) * vibAmp * motionScale;
    const dy = (verticalDrop + Math.cos(t * 23.3) * vibAmp * 0.7) * motionScale;
    const dz = Math.sin(t * 19.1) * vibAmp * 0.55 * motionScale;
    const camRoll = Math.sin(t * 17.3) * vibAmp * 0.5 * motionScale;

    // Ceiling light flickering (stronger during 7-11s)
    let lightIntensity = 1.15;
    if (!reducedFlashing) {
      if (t >= 7.0 && t < 11.0) {
        const flick = Math.sin(t * 28.0) * Math.sin(t * 13.7);
        lightIntensity = flick > 0.25 ? 1.45 : flick < -0.35 ? 0.12 : 0.75;
      } else if (t >= 2.0 && t < 7.0) {
        lightIntensity = 0.95 + Math.sin(t * 15.0) * 0.18;
      }
    }

    // Abnormal floor indicator progression
    let floorLabel = '01';
    if (t >= 10.4) floorLabel = '-13';
    else if (t >= 9.5) floorLabel = 'ERR';
    else if (t >= 8.7) floorLabel = 'B9';
    else if (t >= 7.9) floorLabel = '??';
    else if (t >= 7.1) floorLabel = 'B7';
    else if (t >= 5.8) floorLabel = 'B5';
    else if (t >= 4.5) floorLabel = 'B4';
    else if (t >= 3.2) floorLabel = 'B2';
    else if (t >= 2.1) floorLabel = 'B1';

    // Passing shaft slit scroll speed
    const shaftScroll = t < 1.5 ? 0 : t < DESCENT_STOP_SEC ? (t - 1.5) * 3.4 : (DESCENT_STOP_SEC - 1.5) * 3.4;

    // Finish sequence cleanly once doors have opened into Room 13 -> enforce permanent one-way lock
    if (t >= SEQUENCE_END_SEC) {
      this.active = false;
      this.oneWayLocked = true;
      audioSystem.stopElevatorDescentAudio();
      state.setScareEventState(ELEVATOR_EVENT_ID, 'completed', false);
      state.setScareEventState(ELEVATOR_ONE_WAY_COMPLETED_ID, 'completed', true);
      if (IS_DEV) {
        console.info(
          `[ELEVATOR] ${ELEVATOR_EVENT_ID} & ${ELEVATOR_ONE_WAY_COMPLETED_ID} | COMPLETED -> One-way lock active`
        );
      }
    }

    return {
      active: this.active,
      completed: !this.active,
      elapsedSec: t,
      southDoorOpen,
      northDoorOpen,
      cabinOffset: [dx, dy, dz],
      cameraOffset: [dx * 0.55, dy * 0.65, camRoll],
      lightIntensity,
      floorLabel,
      shaftScroll,
    };
  }
}

export const elevatorController = new ElevatorControllerImpl();
