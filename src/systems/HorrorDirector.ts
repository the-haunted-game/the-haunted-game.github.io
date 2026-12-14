import { useGameStore, playerRuntime } from '../store/gameStore';
import { audioSystem } from './AudioSystem';
import { randomHorrorDirector } from './RandomHorrorDirector';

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

  public reset() {
    const now = Date.now();
    this.nextAmbientAt = now + 5000;
    this.nextPianoAt = now + 16000;
    this.lastYaw = playerRuntime.rotation.yaw;
    randomHorrorDirector.reset();
  }

  public tick(now: number) {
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

    const px = playerRuntime.position.x;
    const pz = playerRuntime.position.z;
    const lx = playerRuntime.lookDirection.x;
    const lz = playerRuntime.lookDirection.z;

    const behindPos: [number, number, number] = [
      px - lx * (3.4 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
      1.5,
      pz - lz * (3.4 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
    ];

    // Update 5-level dynamic music intensity smoothly
    if (!state.activeScare) {
      const targetMusicLvl =
        state.currentLevel >= 9
          ? 4
          : state.currentLevel >= 5
            ? 3
            : state.discoveredClues.length > 0
              ? 2
              : 1;
      if (state.musicIntensity !== targetMusicLvl) {
        state.setMusicIntensity(targetMusicLvl);
        audioSystem.setMusicIntensity(targetMusicLvl);
      }
    }

    // Occasional Silent Hill-style slow dissonant piano note (gentle background tension only)
    if (now > this.nextPianoAt && !state.activeScare) {
      this.nextPianoAt = now + 28000 + Math.random() * 18000;
      audioSystem.playDissonantPianoNote();
    }

    // Subtle non-scare room atmosphere (e.g. basement water drip) — NEVER replays scare sounds!
    if (now > this.nextAmbientAt && !state.activeScare) {
      this.nextAmbientAt = now + 16000 + Math.random() * 12000;
      audioSystem.playRoomAmbientCue(state.currentLevel, behindPos);
    }

    // Centralized one-time primary room scare & thunderstorm director
    randomHorrorDirector.tick(now);
  }
}

export const horrorDirector = new HorrorDirectorImpl();
