import { useGameStore, playerRuntime } from '../store/gameStore';
import { AudioScareKind, RoomId } from '../types/horror';
import { audioSystem, JumpScareAudioVariant } from './AudioSystem';
import { horrorAudioManager } from './HorrorAudioManager';
import { pointerLockManager } from './PointerLockManager';

export interface AudioScareDef {
  id: string;
  roomId: RoomId;
  title: string;
  kind: AudioScareKind;
  durationMs: number;
  audio: JumpScareAudioVariant;
  shake: number;
  subtitle?: string;
}

const AUDIO_SCARES_BY_ROOM: Record<
  RoomId,
  Array<{ title: string; kind: AudioScareKind; audio: JumpScareAudioVariant; subtitle?: string }>
> = {
  1: [
    { title: 'THE TELEPHONE', kind: 'telephone_ring', audio: 'telephone_static', subtitle: 'The dead telephone on the desk just rang...' },
    { title: 'FOOTSTEPS BEHIND', kind: 'footsteps_behind', audio: 'deep_stinger', subtitle: 'Footsteps are getting closer behind me...' },
    { title: 'THE RECEPTION BELL', kind: 'door_creak_slam', audio: 'door_slam' },
    { title: 'EAR WHISPER', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'RADIO INTERFERENCE', kind: 'radio_static_warning', audio: 'radio_burst' },
  ],
  2: [
    { title: 'WHEELCHAIR ROLLING', kind: 'metal_drag_impact', audio: 'metal_impact', subtitle: 'Something just moved across the ward...' },
    { title: 'HEAVY BREATHING', kind: 'breathing_ear', audio: 'ear_whisper', subtitle: 'Something is breathing right behind my neck...' },
    { title: 'DOOR SLAM BEHIND', kind: 'door_creak_slam', audio: 'door_slam' },
    { title: 'CEILING FOOTSTEPS', kind: 'ceiling_footsteps_crash', audio: 'ceiling_crash' },
    { title: 'RUNNING BEHIND', kind: 'running_behind', audio: 'deep_stinger' },
  ],
  3: [
    { title: 'GLASS CRACKING', kind: 'glass_crack_knock', audio: 'glass_shatter', subtitle: 'The mirror glass cracked from the inside...' },
    { title: 'KNOCKING BEHIND GLASS', kind: 'door_creak_slam', audio: 'door_slam' },
    { title: 'REVERSED WHISPER', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'FOOTSTEPS IN THE GLASS', kind: 'footsteps_behind', audio: 'deep_stinger' },
    { title: 'SHATTERED IMPACT', kind: 'glass_crack_knock', audio: 'glass_shatter' },
  ],
  4: [
    { title: 'ROCKING CHAIR CREAK', kind: 'door_creak_slam', audio: 'deep_stinger', subtitle: 'The rocking chair started moving faster...' },
    { title: 'NURSERY FOOTSTEPS', kind: 'footsteps_behind', audio: 'ear_whisper' },
    { title: 'TOY BOX SLAM', kind: 'ceiling_footsteps_crash', audio: 'ceiling_crash' },
    { title: 'QUIET WHISPER', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'RUNNING IN THE DARK', kind: 'running_behind', audio: 'door_slam' },
  ],
  5: [
    { title: 'FALLING SCALPELS', kind: 'metal_drag_impact', audio: 'metal_impact', subtitle: 'Surgical steel crashed onto the tile...' },
    { title: 'ACCELERATING HEARTBEAT', kind: 'document_heartbeat', audio: 'deep_stinger' },
    { title: 'OPERATING DOOR SLAM', kind: 'door_creak_slam', audio: 'door_slam' },
    { title: 'BREATHING BY THE TABLE', kind: 'breathing_ear', audio: 'ear_whisper' },
    { title: 'ELECTRICAL STATIC', kind: 'radio_static_warning', audio: 'radio_burst' },
  ],
  6: [
    { title: 'METAL DRAGGING', kind: 'metal_drag_impact', audio: 'metal_impact', subtitle: 'Heavy chains dragged across the wet concrete...' },
    { title: 'CEILING VENT CRASH', kind: 'ceiling_footsteps_crash', audio: 'ceiling_crash' },
    { title: 'SPRINTING IN TUNNEL', kind: 'running_behind', audio: 'door_slam' },
    { title: 'BREATHING IN THE PIPE', kind: 'breathing_ear', audio: 'ear_whisper' },
    { title: 'FINAL SILENCE IMPACT', kind: 'final_silence_impact', audio: 'final_impact' },
  ],
  7: [
    { title: 'MORGUE DRAWER SLAM', kind: 'door_creak_slam', audio: 'door_slam', subtitle: 'A refrigerated drawer slammed shut behind me...' },
    { title: 'COLD BREATHING', kind: 'breathing_ear', audio: 'ear_whisper' },
    { title: 'METAL TABLE IMPACT', kind: 'metal_drag_impact', audio: 'metal_impact' },
    { title: 'SILENT WHISPER', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'FOOTSTEPS IN COLD STORAGE', kind: 'footsteps_behind', audio: 'deep_stinger' },
  ],
  8: [
    { title: 'THE RING BROADCAST', kind: 'radio_static_warning', audio: 'radio_burst' },
  ],
  9: [
    { title: 'CHAPEL DOOR SLAM', kind: 'door_creak_slam', audio: 'door_slam', subtitle: 'The heavy sanctuary doors shook...' },
    { title: 'PEW FOOTSTEPS', kind: 'footsteps_behind', audio: 'deep_stinger' },
    { title: 'WHISPER AT THE ALTAR', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'FALLING CANDELABRA', kind: 'ceiling_footsteps_crash', audio: 'ceiling_crash' },
    { title: 'RAPID APPROACH', kind: 'running_behind', audio: 'final_impact' },
  ],
  10: [
    { title: 'FILING CABINET SLAM', kind: 'door_creak_slam', audio: 'door_slam', subtitle: 'A steel drawer slammed in the next aisle...' },
    { title: 'RADIO WARNING', kind: 'radio_static_warning', audio: 'radio_burst' },
    { title: 'FOOTSTEPS BETWEEN SHELVES', kind: 'footsteps_behind', audio: 'deep_stinger' },
    { title: 'CLOSE EAR BREATHING', kind: 'breathing_ear', audio: 'ear_whisper' },
    { title: 'DOCUMENT HEARTBEAT', kind: 'document_heartbeat', audio: 'deep_stinger' },
  ],
  11: [
    { title: 'MISS ME WALL DISCOVERY', kind: 'silence_ear_whisper', audio: 'ear_whisper', subtitle: 'MISS ME...' },
  ],
  12: [
    { title: 'APPROACHING CORRIDOR STEPS', kind: 'footsteps_behind', audio: 'deep_stinger', subtitle: 'Something is walking right behind me...' },
    { title: 'CORRIDOR SILENCE WHISPER', kind: 'silence_ear_whisper', audio: 'ear_whisper' },
    { title: 'SPRINTING FROM BEHIND', kind: 'running_behind', audio: 'door_slam' },
    { title: 'THE FINAL SILENCE', kind: 'final_silence_impact', audio: 'final_impact' },
    { title: 'FINAL EXIT ENCOUNTER', kind: 'final_silence_impact', audio: 'final_impact', subtitle: 'The footsteps stopped right behind the door.' },
  ],
  13: [
    { title: 'SUBTERRANEAN CURSE ECHO', kind: 'final_silence_impact', audio: 'final_impact', subtitle: 'Floor -13 was never meant to be found.' },
  ],
};

// Build all distinct audio-driven psychological jump scares across all 13 rooms
export const ALL_50_SCARES: Record<string, AudioScareDef> = {};
([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]).forEach((roomId) => {
  AUDIO_SCARES_BY_ROOM[roomId].forEach((entry, idx) => {
    const id = `R${roomId.toString().padStart(2, '0')}_A${idx + 1}`;
    ALL_50_SCARES[id] = {
      id,
      roomId,
      title: entry.title,
      kind: entry.kind,
      durationMs: 2800,
      audio: entry.audio,
      shake: entry.kind === 'door_creak_slam' || entry.kind === 'final_silence_impact' ? 0.55 : 0.22,
      subtitle: entry.subtitle,
    };
  });
});

class JumpScareManagerImpl {
  private activeTimer: ReturnType<typeof setTimeout> | null = null;
  private subTimers: ReturnType<typeof setTimeout>[] = [];

  private getCooldownMs(): number {
    const { horrorIntensity } = useGameStore.getState().settings;
    if (horrorIntensity === 'normal') return 11000;
    if (horrorIntensity === 'nightmare') return 6500;
    return 3600;
  }

  public canTrigger(id: string, bypassCooldown = false): boolean {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return false;
    if (state.activeScare !== null) return false;
    if (state.activePuzzleId || state.inspectedDocument || state.showJournal) return false;
    if (state.triggeredScares.includes(id)) return false;
    if (!bypassCooldown && Date.now() < state.scareCooldownUntil) return false;
    return true;
  }

  public triggerById(
    id: string,
    options?: { bypassCooldown?: boolean; onComplete?: () => void }
  ): boolean {
    const cfg = ALL_50_SCARES[id];
    if (!cfg || !this.canTrigger(id, options?.bypassCooldown)) return false;

    const store = useGameStore.getState();
    const px = playerRuntime.position.x;
    const pz = playerRuntime.position.z;
    const lx = playerRuntime.lookDirection.x;
    const lz = playerRuntime.lookDirection.z;

    // Positions relative to player for true 3D spatial terror
    const behindFar: [number, number, number] = [px - lx * 6, 1.2, pz - lz * 6];
    const behindClose: [number, number, number] = [px - lx * 1.1, 1.65, pz - lz * 1.1];
    const earSide: [number, number, number] = [
      px + (Math.random() > 0.5 ? 0.55 : -0.55),
      1.68,
      pz - lz * 0.4,
    ];

    store.startScare({
      id: cfg.id,
      roomId: cfg.roomId,
      title: cfg.title,
      kind: cfg.kind,
      startedAt: Date.now(),
      duration: cfg.durationMs,
      intensity: 1,
    });
    store.setMusicIntensity(5);
    audioSystem.setMusicIntensity(5);

    if (cfg.subtitle) {
      store.showSubtitle(cfg.subtitle, undefined, cfg.durationMs + 900);
    }

    // Subtle localized environmental reactions (NO visible ghosts!)
    store.updateEnvState({
      flickerRoomId: cfg.roomId,
      wheelchairRoll: cfg.roomId === 1 || cfg.roomId === 2 ? Math.random() * 1.4 - 0.7 : 0,
      monitorStatic: cfg.roomId === 1 || cfg.kind === 'radio_static_warning',
      rockingBoost: cfg.roomId === 4,
    });

    // Execute tailored spatial audio choreography for each psychological scare kind
    switch (cfg.kind) {
      case 'footsteps_behind':
        audioSystem.startApproachingFootsteps(behindFar, [px, 1.65, pz], 6, false, false);
        break;
      case 'running_behind':
        audioSystem.startApproachingFootsteps(behindFar, [px, 1.65, pz], 7, true, false);
        break;
      case 'breathing_ear':
        audioSystem.startEarBreathing(earSide);
        break;
      case 'door_creak_slam':
        audioSystem.playDoorCreak(behindFar);
        this.schedule(() => {
          audioSystem.playAudioScareImpact('door_slam', behindClose);
          this.applySubtleCameraImpact(cfg.shake);
        }, 1250);
        break;
      case 'telephone_ring':
        audioSystem.playTelephoneRing([-2.6, 1.2, 0.5]);
        this.schedule(() => audioSystem.playSpatialWhisper(earSide, 'scare'), 1350);
        break;
      case 'ceiling_footsteps_crash':
        audioSystem.startApproachingFootsteps([px, 3.8, pz - 4], [px, 3.8, pz], 5, false, true);
        this.schedule(() => {
          audioSystem.playAudioScareImpact('ceiling_crash', [px + 2.5, 0.5, pz - 3]);
          this.applySubtleCameraImpact(cfg.shake);
        }, 1900);
        break;
      case 'silence_ear_whisper':
        audioSystem.silenceForTension(2600);
        this.schedule(() => audioSystem.playSpatialWhisper(earSide, 'scare'), 750);
        break;
      case 'document_heartbeat':
        [0, 620, 1120, 1520, 1840].forEach((ms, idx) => {
          this.schedule(() => audioSystem.playHeartbeat(0.32 + idx * 0.1), ms);
        });
        break;
      case 'radio_static_warning':
        audioSystem.playSpatialWhisper([px + 1.8, 1.4, pz - 2], 'env');
        this.schedule(() => audioSystem.playAudioScareImpact('radio_burst', [px + 1.5, 1.4, pz - 1.5]), 1100);
        break;
      case 'final_silence_impact':
        audioSystem.silenceForTension(2600);
        this.schedule(() => {
          audioSystem.playAudioScareImpact('final_impact', behindClose);
          this.applySubtleCameraImpact(0.65);
        }, 1350);
        break;
      default:
        audioSystem.playAudioScareImpact(cfg.audio, behindClose);
        this.applySubtleCameraImpact(cfg.shake);
        break;
    }

    this.activeTimer = setTimeout(() => {
      const cur = useGameStore.getState();
      cur.endScare();
      cur.setCameraShake(0);
      cur.setGlitchIntensity(0);
      cur.updateEnvState({ flickerRoomId: null, monitorStatic: false, rockingBoost: false });
      const restoreLvl = cur.currentLevel >= 9 ? 4 : cur.currentLevel >= 5 ? 3 : 2;
      cur.setMusicIntensity(restoreLvl);
      audioSystem.setMusicIntensity(restoreLvl);
      cur.setScareCooldown(Date.now() + this.getCooldownMs());
      options?.onComplete?.();
    }, cfg.durationMs);

    return true;
  }

  private applySubtleCameraImpact(amount: number) {
    const s = useGameStore.getState();
    if (!s.settings.reducedMotion) {
      s.setCameraShake(amount * s.settings.motionIntensity);
      this.schedule(() => useGameStore.getState().setCameraShake(0), 380);
    }
  }

  public triggerNextRoomScare(roomId: RoomId, bypassCooldown = false): boolean {
    const prefix = `R${roomId.toString().padStart(2, '0')}_A`;
    const candidates = [1, 2, 3, 4, 5]
      .map((n) => `${prefix}${n}`)
      .filter((id) => this.canTrigger(id, bypassCooldown));
    if (candidates.length === 0) return false;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return this.triggerById(pick, { bypassCooldown });
  }

  /**
   * Complete Psychological Ending Sequence:
   * Ambient fades to silence -> Footsteps approach behind player -> Footsteps stop ->
   * Final unexpected audio impact -> Transition to "YOU FOUND THE WAY OUT. / BUT YOU WERE NEVER ALONE."
   */
  public triggerFinalEndingScare() {
    const store = useGameStore.getState();
    store.unlockAchievement('survivor');
    audioSystem.preloadFinalExitAudio();
    audioSystem.silenceForTension(5500);
    store.showSubtitle('The corridor fell completely silent...', undefined, 2500);

    const px = playerRuntime.position.x;
    const pz = playerRuntime.position.z;

    this.schedule(() => {
      audioSystem.startApproachingFootsteps([px, 0.1, pz + 7], [px, 0.1, pz + 1], 5, false, false);
    }, 950);

    this.schedule(() => {
      audioSystem.stopInterruptibleAudio();
      this.applySubtleCameraImpact(0.75);
      useGameStore.getState().setEndingFade(1);
    }, 3400);

    // Authoritative Room 11 exit completion: transition into dark ending screen & start
    // one-time sequential audio (ghost_screams_sound.mp3 -> piano-riff-sound.mp3)
    this.schedule(() => {
      const cur = useGameStore.getState();
      cur.setPhase('ending');
      pointerLockManager.releaseLock();
      horrorAudioManager.triggerFinalRoom11ExitSequence('room_11_exit_complete');
    }, 4300);
  }

  private schedule(fn: () => void, ms: number) {
    const t = setTimeout(fn, ms);
    this.subTimers.push(t);
  }

  public clearAll() {
    if (this.activeTimer) clearTimeout(this.activeTimer);
    this.activeTimer = null;
    this.subTimers.forEach((t) => clearTimeout(t));
    this.subTimers = [];
    audioSystem.stopInterruptibleAudio();
  }
}

export const jumpScareManager = new JumpScareManagerImpl();
