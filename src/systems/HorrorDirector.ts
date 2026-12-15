import { useGameStore, playerRuntime } from '../store/gameStore';
import { audioSystem } from './AudioSystem';
import { horrorAudioManager } from './HorrorAudioManager';
import { randomHorrorDirector } from './RandomHorrorDirector';
import { torchDisturbanceController } from './TorchDisturbanceController';
import { ringTVController } from './RingTVController';
import { elevatorController } from './ElevatorController';

/**
 * Psychological HorrorAudioDirector & EnvironmentalEventManager:
 * Monitors player movement, stillness, gaze turns, room location, and puzzle progress.
 * - Stops approaching footsteps/breathing the instant the player turns around!
 * - Delegates randomized room-specific jump scares & suspense events to RandomHorrorDirector.
 * - Dynamically scales the 5-level horror music system and room-specific soundscapes.
 */
class HorrorDirectorImpl {
  private nextAmbientAt = 0;
  private nextPianoAt = 0;
  private lastYaw = 0;
  private room06SubAttached = false;

  private syncRoom06MusicFromStore() {
    const s = useGameStore.getState();
    const room06Done =
      s.completedStages.includes(6) || s.roomObjectives[6] === 'ROOM_COMPLETED';
    const inRoom06 = s.currentLevel === 6;
    // Keep playing during Room 06 -> Room 07 door opening & transition banner so fade-out runs smoothly
    const active = s.phase === 'playing';
    audioSystem.syncRoom06Music(inRoom06, active, room06Done, () => {
      const cur = useGameStore.getState();
      const done = cur.completedStages.includes(6) || cur.roomObjectives[6] === 'ROOM_COMPLETED';
      return !done && cur.currentLevel === 6 && cur.phase === 'playing';
    });
  }

  private ensureRoom06Subscription() {
    if (this.room06SubAttached) return;
    this.room06SubAttached = true;
    // Instant reaction to pause/resume, room entry/exit, and Room 06 completion (zero duplicate listeners)
    useGameStore.subscribe(() => {
      this.syncRoom06MusicFromStore();
    });
  }

  public reset() {
    const now = Date.now();
    this.nextAmbientAt = now + 5000;
    this.nextPianoAt = now + 16000;
    this.lastYaw = playerRuntime.rotation.yaw;
    audioSystem.resetRoom06Music();
    horrorAudioManager.resetSessionLocks();
    this.ensureRoom06Subscription();
    randomHorrorDirector.reset();
    torchDisturbanceController.reset();
    ringTVController.reset();
    elevatorController.reset();
  }

  public tick(now: number) {
    this.ensureRoom06Subscription();
    this.syncRoom06MusicFromStore();

    // Centralized one-time supernatural torch disturbance controller (Rooms 01, 03, 07, 09, 11 only)
    // Called before early pause/modal return so pause durations never accumulate into its countdown
    torchDisturbanceController.tick(now);

    // Independent one-time scripted TV sequence controller for Room 08 — The Ring
    ringTVController.tick(now);

    const state = useGameStore.getState();
    if (
      state.phase !== 'playing' ||
      state.inspectedDocument ||
      state.activePuzzleId ||
      state.showJournal
    ) {
      return;
    }

    // Detect sharp turn-around (> 70 degrees) — immediately stop footsteps/breathing behind player!
    const yawDelta = Math.abs(playerRuntime.rotation.yaw - this.lastYaw);
    if (yawDelta > 1.2) {
      this.lastYaw = playerRuntime.rotation.yaw;
      if (
        state.activeScare &&
        (state.activeScare.kind === 'footsteps_behind' ||
          state.activeScare.kind === 'running_behind' ||
          state.activeScare.kind === 'breathing_ear')
      ) {
        audioSystem.stopInterruptibleAudio();
        state.showSubtitle('It stopped the moment I turned around...', undefined, 2600);
      }
    }

    // Update 5-level dynamic music intensity smoothly (mute background drone in Room 06 so kiravale-horror.mp3 shines)
    if (!state.activeScare) {
      const targetMusicLvl =
        state.currentLevel === 6
          ? 5
          : state.currentLevel >= 9
            ? 4
            : state.currentLevel >= 5
              ? 3
              : state.discoveredClues.length > 0
                ? 2
                : 1;
      if (state.musicIntensity !== targetMusicLvl) {
        const wasRoom06Duck = state.musicIntensity === 5 && state.currentLevel === 7;
        state.setMusicIntensity(targetMusicLvl);
        // Smooth 5.5s crossfade-in of Room 07 ambience while Room 06 kiravale-horror.mp3 fades out
        audioSystem.setMusicIntensity(targetMusicLvl, wasRoom06Duck ? 1.85 : 0.5);
      }
    }

    // Occasional Silent Hill-style slow dissonant piano note (disabled in Room 06 so kiravale-horror.mp3 plays cleanly)
    if (now > this.nextPianoAt && !state.activeScare && state.currentLevel !== 6) {
      this.nextPianoAt = now + 28000 + Math.random() * 18000;
      audioSystem.playDissonantPianoNote();
    }

    // Subtle non-scare room atmosphere (disabled in Room 06)
    if (now > this.nextAmbientAt && !state.activeScare && state.currentLevel !== 6) {
      this.nextAmbientAt = now + 16000 + Math.random() * 12000;
      audioSystem.playRoomAmbientCue(state.currentLevel);
    }

    // Centralized one-time primary room scare & thunderstorm director
    randomHorrorDirector.tick(now);
  }
}

export const horrorDirector = new HorrorDirectorImpl();
