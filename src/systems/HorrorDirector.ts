import { useGameStore, playerRuntime } from '../store/gameStore';
import { audioSystem } from './AudioSystem';
import { jumpScareManager } from './JumpScareManager';

/**
 * Psychological HorrorAudioDirector & EnvironmentalEventManager:
 * Monitors player movement, stillness, gaze turns, room location, and puzzle progress.
 * - Stops approaching footsteps/breathing the instant the player turns around!
 * - Triggers unexplained sounds if the player stands still too long.
 * - Dynamically scales the 5-level horror music system and room-specific soundscapes.
 */
class HorrorDirectorImpl {
  private nextAmbientAt = 0;
  private nextScareAt = 0;
  private nextPianoAt = 0;
  private lastYaw = 0;

  public reset() {
    const now = Date.now();
    this.nextAmbientAt = now + 4000;
    this.nextScareAt = now + 9000;
    this.nextPianoAt = now + 14000;
    this.lastYaw = playerRuntime.rotation.yaw;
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

    // Occasional Silent Hill-style slow dissonant piano note
    if (now > this.nextPianoAt && !state.activeScare) {
      this.nextPianoAt = now + 15000 + Math.random() * 14000;
      audioSystem.playDissonantPianoNote();
    }

    // Room-specific spatial soundscape & environmental disturbance
    if (now > this.nextAmbientAt && !state.activeScare) {
      this.nextAmbientAt = now + 6200 + Math.random() * 5800;
      audioSystem.playRoomAmbientCue(state.currentLevel, behindPos);
    }

    // Paranoia trigger: if player stands still too long (>14s) OR timer expires, fire a room audio scare
    const idleLong = now - playerRuntime.lastMoveAt > 14000;
    if ((now > this.nextScareAt || idleLong) && !state.activeScare) {
      const intensity = state.settings.horrorIntensity;
      const gap = intensity === 'extreme' ? 10000 : intensity === 'nightmare' ? 14500 : 21000;
      this.nextScareAt = now + gap + Math.random() * 5500;
      playerRuntime.lastMoveAt = now;
      jumpScareManager.triggerNextRoomScare(state.currentLevel, false);
    }
  }
}

export const horrorDirector = new HorrorDirectorImpl();
