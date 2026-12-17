import { Howler } from 'howler';
import { MusicIntensityLevel } from '../types/horror';

export type JumpScareAudioVariant =
  | 'door_slam'
  | 'ear_whisper'
  | 'radio_burst'
  | 'ceiling_crash'
  | 'metal_impact'
  | 'glass_shatter'
  | 'telephone_static'
  | 'deep_stinger'
  | 'final_impact';

/**
 * Professional Multi-Channel Spatial Psychological Horror Audio Engine:
 * - Separate Master, Music, Environmental, and Jump-Scare channels + Spatial Audio toggle
 * - Procedural Convolution Reverb for realistic abandoned hospital hall acoustics
 * - Master DynamicsCompressor prevents clipping/distortion
 * - 5-Level Dynamic Horror Music System (Exploration -> Suspicion -> Investigation -> Danger -> Scare)
 * - Interruptible spatial sequences (footsteps behind / ear breathing stop the instant player turns!)
 * - 10 unique room soundscapes
 */
class AudioSystemImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private scareGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private femaleLaughBuffer: AudioBuffer | null = null;
  private femaleLaughLoading: Promise<AudioBuffer | null> | null = null;
  private activeFemaleLaughStop: (() => void) | null = null;
  private readonly FEMALE_LAUGH_URL = './audio/possessed-laugh.mp3';
  private vampireMonsterBuffer: AudioBuffer | null = null;
  private vampireMonsterLoading: Promise<AudioBuffer | null> | null = null;
  private readonly VAMPIRE_MONSTER_URL = './audio/the-vampires-monster.mp3';
  private roboticJumpscareBuffer: AudioBuffer | null = null;
  private roboticJumpscareLoading: Promise<AudioBuffer | null> | null = null;
  private readonly ROBOTIC_JUMPSCARE_URL = './audio/robotic_jumpscare.mp3';
  private missMeBuffer: AudioBuffer | null = null;
  private missMeLoading: Promise<AudioBuffer | null> | null = null;
  private activeMissMeStop: (() => void) | null = null;
  private readonly MISS_ME_URL = './audio/freesound_community.mp3';

  // Dedicated preloaded buffer for Random Supernatural Torch Disturbance (light_blinking.mp3, ~2.74s)
  private torchDisturbanceBuffer: AudioBuffer | null = null;
  private torchDisturbanceLoading: Promise<AudioBuffer | null> | null = null;
  private activeTorchDisturbanceStop: (() => void) | null = null;
  private readonly TORCH_DISTURBANCE_URL = './audio/light_blinking.mp3';

  // Dedicated preloaded buffer for Room 01 Polaroid Secret ("YOU ARE NOT ALONE", not-alone.mp3, ~4.1s)
  private notAloneBuffer: AudioBuffer | null = null;
  private notAloneLoading: Promise<AudioBuffer | null> | null = null;
  private activeNotAloneStop: (() => void) | null = null;
  private readonly NOT_ALONE_URL = './audio/not-alone.mp3';

  // Dedicated singleton streaming audio player for Room 06 — Basement (kiravale-horror.mp3, 2:24)
  private room06Audio: HTMLAudioElement | null = null;
  private room06MusicCompleted = false;
  private room06FadeRaf: number | null = null;
  private room06FadingOut = false;
  private readonly ROOM_06_MUSIC_URL = './audio/kiravale-horror.mp3';

  // Dedicated singleton streaming audio players for Room 11 Final Exit Sequence
  private finalScreamAudio: HTMLAudioElement | null = null;
  private finalPianoAudio: HTMLAudioElement | null = null;
  private readonly FINAL_SCREAM_URL = './audio/ghost_screams_sound.mp3';
  private readonly FINAL_PIANO_URL = './audio/piano-riff-sound.mp3';

  private ambientNodes: AudioNode[] = [];
  private ambientDroneOscs: OscillatorNode[] = [];
  private ambientDroneFilters: BiquadFilterNode[] = [];
  private droneGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private ambientRunning = false;
  private initialized = false;

  private masterVol = 0.85;
  private musicVol = 0.65;
  private envVol = 0.85;
  private scareVol = 0.9;
  private spatialEnabled = true;
  private muted = false;

  // Interruptible sequence timers (stopped instantly when player turns around!)
  private interruptTimers: ReturnType<typeof setTimeout>[] = [];
  private interruptNodes: AudioNode[] = [];

  // Dedicated single-instance audio player for Room 12 -> Room 13 Elevator Descent (./audio/elevator-sound.mp3)
  private elevatorAudio: HTMLAudioElement | null = null;
  private elevatorActive = false;
  private elevatorPausedByGame = false;
  private readonly ELEVATOR_AUDIO_URL = './audio/elevator-sound.mp3';

  public unlock(): boolean {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.envGain = this.ctx.createGain();
        this.scareGain = this.ctx.createGain();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
        compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

        // Procedural dark hospital corridor impulse reverb
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.createReverbImpulse(2.2, 2.8);
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.setValueAtTime(0.28, this.ctx.currentTime);

        this.musicGain.connect(this.masterGain);
        this.envGain.connect(this.masterGain);
        this.envGain.connect(this.reverbSend);
        this.scareGain.connect(this.masterGain);
        this.scareGain.connect(this.reverbSend);
        this.reverbSend.connect(this.reverbNode);
        this.reverbNode.connect(this.masterGain);

        this.masterGain.connect(compressor);
        compressor.connect(this.ctx.destination);

        this.createNoiseBuffer();
        this.applyVolumes();
        void this.preloadFemaleLaugh();
        void this.preloadVampireMonster();
        void this.preloadRoboticJumpscare();
        void this.preloadMissMeScare();
        void this.preloadTorchDisturbance();
        void this.preloadNotAlonePolaroid();
        this.preloadElevatorAudio();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      Howler.mute(this.muted);
      Howler.volume(this.masterVol);
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  public isReady(): boolean {
    return this.initialized && this.ctx !== null && this.ctx.state === 'running';
  }

  public getContextState(): AudioContextState | 'uninitialized' {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  public getDiagnostics() {
    return {
      contextState: this.getContextState(),
      initialized: this.initialized,
      noiseBufferReady: this.noiseBuffer !== null,
      reverbReady: this.reverbNode !== null,
      masterVolume: this.masterVol,
      muted: this.muted,
      spatialEnabled: this.spatialEnabled,
    };
  }

  public async ensureRunning(): Promise<boolean> {
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    return this.ctx.state === 'running';
  }

  private createReverbImpulse(durationSec: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setAudioConfig(cfg: {
    masterVolume: number;
    musicVolume: number;
    envVolume: number;
    scareVolume: number;
    spatialAudio: boolean;
    muted: boolean;
  }) {
    this.masterVol = cfg.masterVolume;
    this.musicVol = cfg.musicVolume;
    this.envVol = cfg.envVolume;
    this.scareVol = cfg.scareVolume;
    this.spatialEnabled = cfg.spatialAudio;
    this.muted = cfg.muted;
    Howler.mute(cfg.muted);
    Howler.volume(cfg.masterVolume);
    this.applyVolumes();
  }

  private applyVolumes() {
    if (this.room06Audio && !this.room06FadingOut) {
      this.room06Audio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.musicVol));
      this.room06Audio.muted = this.muted;
    }
    if (this.finalScreamAudio) {
      this.finalScreamAudio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.scareVol));
      this.finalScreamAudio.muted = this.muted;
    }
    if (this.finalPianoAudio) {
      this.finalPianoAudio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.musicVol));
      this.finalPianoAudio.muted = this.muted;
    }
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.envGain || !this.scareGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.12);
    this.envGain.gain.setTargetAtTime(this.envVol, now, 0.08);
    this.scareGain.gain.setTargetAtTime(this.scareVol, now, 0.05);
  }

  private cancelRoom06Fade(): void {
    if (this.room06FadeRaf !== null) {
      cancelAnimationFrame(this.room06FadeRaf);
      this.room06FadeRaf = null;
    }
    this.room06FadingOut = false;
  }

  /** Smoothly fades out Room 06 music over 6.5s when physically crossing into Room 07 */
  private startRoom06FadeOut(durationMs = 6500, markCompletedAfter = true): void {
    if (!this.room06Audio || this.room06Audio.paused) {
      if (markCompletedAfter) this.room06MusicCompleted = true;
      return;
    }
    if (this.room06FadingOut) return;

    this.room06FadingOut = true;
    const el = this.room06Audio;
    const startVol = el.volume;
    const startAt = performance.now();

    const step = (now: number) => {
      if (!this.room06Audio || !this.room06FadingOut) return;
      const t = Math.min(1, (now - startAt) / durationMs);
      // Smooth ease-out curve for natural, click-free fade
      const eased = 1 - Math.pow(1 - t, 2);
      el.volume = Math.max(0, startVol * (1 - eased));

      if (t < 1) {
        this.room06FadeRaf = requestAnimationFrame(step);
      } else {
        this.room06FadeRaf = null;
        this.room06FadingOut = false;
        el.pause();
        el.currentTime = 0;
        if (markCompletedAfter) {
          this.room06MusicCompleted = true;
        }
      }
    };

    this.room06FadeRaf = requestAnimationFrame(step);
  }

  private getOrCreateRoom06Audio(onNaturalEnd: () => void): HTMLAudioElement {
    if (!this.room06Audio) {
      const el = new Audio(this.ROOM_06_MUSIC_URL);
      el.preload = 'auto';
      el.loop = false; // Explicit replay controlled strictly via ended event + completion check
      el.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.musicVol));
      el.muted = this.muted;
      el.addEventListener('ended', onNaturalEnd);
      el.addEventListener('error', () => {
        console.error('[AudioSystem] Failed to play ./audio/kiravale-horror.mp3');
      });
      this.room06Audio = el;
    }
    return this.room06Audio;
  }

  /**
   * Synchronizes Room 06 Basement continuous horror music (kiravale-horror.mp3, 2:24)
   * with actual physical room transition state (NOT merely opening the door!).
   * - Opening the Room 07 door while still in Room 06 keeps music playing smoothly.
   * - Physically crossing into Room 07 triggers a smooth 6.5s fade-out, then stops & locks completion.
   * - Returning to an incomplete Room 06 resumes from the saved playback position.
   */
  public syncRoom06Music(
    inRoom06: boolean,
    gameplayActive: boolean,
    room06Completed: boolean,
    onCheckReplay: () => boolean
  ): void {
    // Pause immediately when game is paused (preserving exact currentTime)
    if (!gameplayActive) {
      if (this.room06Audio && !this.room06Audio.paused) {
        this.room06Audio.pause();
      }
      return;
    }

    // Player has physically left Room 06
    if (!inRoom06) {
      if (room06Completed) {
        // Smooth 6.5s fade-out as player transitions into Room 07, then stop & mark completed
        if (!this.room06MusicCompleted) {
          this.startRoom06FadeOut(6500, true);
        }
      } else {
        // Left Room 06 before completing it (e.g. stepped back to Room 05): pause & keep position
        this.cancelRoom06Fade();
        if (this.room06Audio && !this.room06Audio.paused) {
          this.room06Audio.pause();
        }
      }
      return;
    }

    // Player is physically inside Room 06:
    // If Room 06 was already completed & faded out on a previous visit, never restart!
    if (this.room06MusicCompleted) {
      return;
    }

    // Cancel any fade if player stepped back into incomplete Room 06
    this.cancelRoom06Fade();

    const el = this.getOrCreateRoom06Audio(() => {
      if (this.room06MusicCompleted || this.room06FadingOut) return;
      if (onCheckReplay()) {
        el.currentTime = 0;
        el.play().catch((err) => {
          console.error('[AudioSystem] Room 06 music replay blocked:', err);
        });
      }
    });

    el.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.musicVol));
    el.muted = this.muted;

    if (el.paused) {
      el.play().catch(() => {
        // Will retry cleanly on next user gesture / tick
      });
    }
  }

  /** Resets Room 06 music state when starting a completely new game */
  public resetRoom06Music(): void {
    this.cancelRoom06Fade();
    this.room06MusicCompleted = false;
    if (this.room06Audio) {
      this.room06Audio.pause();
      this.room06Audio.currentTime = 0;
    }
  }

  /** Preload both Room 11 final exit audio tracks (singleton elements, never duplicated) */
  public preloadFinalExitAudio(): void {
    if (!this.finalScreamAudio) {
      const scream = new Audio(this.FINAL_SCREAM_URL);
      scream.preload = 'auto';
      scream.loop = false;
      this.finalScreamAudio = scream;
    }
    if (!this.finalPianoAudio) {
      const piano = new Audio(this.FINAL_PIANO_URL);
      piano.preload = 'auto';
      piano.loop = false;
      this.finalPianoAudio = piano;
    }
  }

  /**
   * Plays the Room 11 Final Exit sequence strictly in order:
   * 1. ./audio/ghost_screams_sound.mp3 (~7s, non-looping)
   * 2. Immediately upon scream's native 'ended' event (0 artificial delay):
   *    ./audio/piano-riff-sound.mp3 (~1:41, non-looping)
   * Never overlaps tracks; if scream playback fails/blocks, piano does NOT start.
   */
  public playFinalExitAudioSequence(
    onSequenceComplete: () => void,
    onError: (errMsg: string) => void
  ): void {
    this.preloadFinalExitAudio();
    const scream = this.finalScreamAudio!;
    const piano = this.finalPianoAudio!;

    // Stop any previous playback & clear old handlers so listeners never duplicate
    this.stopFinalExitAudio();

    scream.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.scareVol));
    scream.muted = this.muted;
    piano.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.masterVol * this.musicVol));
    piano.muted = this.muted;

    scream.onended = () => {
      scream.onended = null;
      // Start piano riff immediately after ghost scream genuinely finishes (zero delay)
      piano.currentTime = 0;
      piano.onended = () => {
        piano.onended = null;
        onSequenceComplete();
      };
      piano.onerror = () => {
        piano.onerror = null;
        onError('Failed to load ./audio/piano-riff-sound.mp3');
      };
      piano.play().catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        onError(`Piano playback blocked: ${msg}`);
      });
    };

    scream.onerror = () => {
      scream.onerror = null;
      scream.onended = null;
      onError('Failed to load ./audio/ghost_screams_sound.mp3');
    };

    scream.currentTime = 0;
    scream.play().catch((err) => {
      scream.onended = null;
      const msg = err instanceof Error ? err.message : String(err);
      onError(`Ghost scream playback blocked: ${msg}`);
    });
  }

  /** Cleanly stops both final exit tracks (used on Play Again / Main Menu) */
  public stopFinalExitAudio(): void {
    if (this.finalScreamAudio) {
      this.finalScreamAudio.onended = null;
      this.finalScreamAudio.onerror = null;
      this.finalScreamAudio.pause();
      this.finalScreamAudio.currentTime = 0;
    }
    if (this.finalPianoAudio) {
      this.finalPianoAudio.onended = null;
      this.finalPianoAudio.onerror = null;
      this.finalPianoAudio.pause();
      this.finalPianoAudio.currentTime = 0;
    }
  }

  public updateListener(
    pos: [number, number, number],
    forward: [number, number, number],
    up: [number, number, number] = [0, 1, 0]
  ) {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos[0], now, 0.03);
      listener.positionY.setTargetAtTime(pos[1], now, 0.03);
      listener.positionZ.setTargetAtTime(pos[2], now, 0.03);
      listener.forwardX.setTargetAtTime(forward[0], now, 0.03);
      listener.forwardY.setTargetAtTime(forward[1], now, 0.03);
      listener.forwardZ.setTargetAtTime(forward[2], now, 0.03);
      listener.upX.setTargetAtTime(up[0], now, 0.03);
      listener.upY.setTargetAtTime(up[1], now, 0.03);
      listener.upZ.setTargetAtTime(up[2], now, 0.03);
    }
  }

  private routeDestination(
    bus: 'env' | 'scare',
    position?: [number, number, number]
  ): AudioNode {
    if (!this.ctx || !this.envGain || !this.scareGain) throw new Error('AudioContext not ready');
    const targetBus = bus === 'scare' ? this.scareGain : this.envGain;
    if (!position || !this.spatialEnabled) return targetBus;

    const panner = this.ctx.createPanner();
    // Use equalpower with balanced refDistance/rolloff so spatial sounds stay clearly audible across the room on headphones & mobile speakers
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3.2;
    panner.maxDistance = 36;
    panner.rolloffFactor = 0.82;
    panner.positionX.setValueAtTime(position[0], this.ctx.currentTime);
    panner.positionY.setValueAtTime(position[1], this.ctx.currentTime);
    panner.positionZ.setValueAtTime(position[2], this.ctx.currentTime);
    panner.connect(targetBus);
    return panner;
  }

  /** Starts 5-level dynamic horror background music engine */
  public startAmbient() {
    if (!this.ctx || !this.musicGain || this.ambientRunning) return;
    this.ambientRunning = true;
    const now = this.ctx.currentTime;

    // Layer 1: Deep cinematic sub-drone (always subtle in exploration)
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.001, now);
    this.droneGain.gain.exponentialRampToValueAtTime(0.16, now + 3.0);
    this.droneGain.connect(this.musicGain);

    [34, 51.3].forEach((f, idx) => {
      if (!this.ctx || !this.droneGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(95, now);
      osc.connect(lp);
      lp.connect(this.droneGain);
      osc.start(now);
      this.ambientNodes.push(osc, lp);
      this.ambientDroneOscs.push(osc);
      this.ambientDroneFilters.push(lp);
    });

    // Layer 2: Unsettling dissonant strings/rumble (scales up at Music Intensity Levels 3-4)
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.setValueAtTime(0.001, now);
    this.tensionGain.connect(this.musicGain);

    [73.42, 77.78].forEach((f) => {
      if (!this.ctx || !this.tensionGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(220, now);
      osc.connect(lp);
      lp.connect(this.tensionGain);
      osc.start(now);
      this.ambientNodes.push(osc, lp);
    });

    this.ambientNodes.push(this.droneGain, this.tensionGain);
  }

  /** Smoothly crossfades music layers according to Dynamic Music Intensity Level 1–5 */
  public setMusicIntensity(level: MusicIntensityLevel, timeConstant = 0.5) {
    if (!this.ctx || !this.droneGain || !this.tensionGain) return;
    const now = this.ctx.currentTime;
    const droneLevels: Record<MusicIntensityLevel, number> = {
      1: 0.14,
      2: 0.2,
      3: 0.24,
      4: 0.3,
      5: 0.02, // Strategic silence drop during Level 5 scare or Room 06 track
    };
    const tensionLevels: Record<MusicIntensityLevel, number> = {
      1: 0.005,
      2: 0.03,
      3: 0.075,
      4: 0.13,
      5: 0.002,
    };
    this.droneGain.gain.setTargetAtTime(droneLevels[level], now, timeConstant);
    this.tensionGain.gain.setTargetAtTime(tensionLevels[level], now, timeConstant);
  }

  /** Smoothly shifts ambient drone tone & lowpass filter to match each room's horror atmosphere */
  public setRoomAmbience(baseFreq: number, harmonicFreq: number, filterCutoff: number) {
    if (!this.ctx || !this.ambientRunning) return;
    const now = this.ctx.currentTime;
    if (this.ambientDroneOscs[0]) {
      this.ambientDroneOscs[0].frequency.setTargetAtTime(baseFreq, now, 1.2);
    }
    if (this.ambientDroneOscs[1]) {
      this.ambientDroneOscs[1].frequency.setTargetAtTime(harmonicFreq, now, 1.2);
    }
    this.ambientDroneFilters.forEach((lp) => {
      lp.frequency.setTargetAtTime(filterCutoff, now, 1.2);
    });
  }

  public stopAmbient() {
    this.stopInterruptibleAudio();
    this.ambientNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientNodes = [];
    this.ambientDroneOscs = [];
    this.ambientDroneFilters = [];
    this.droneGain = null;
    this.tensionGain = null;
    this.ambientRunning = false;
    this.resetRoom06Music();
  }

  /** Strategic complete silence before a scare, then gradual return */
  public silenceForTension(durationMs: number) {
    if (!this.ctx || !this.musicGain || !this.envGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(0.0005, now, 0.12);
    this.envGain.gain.setTargetAtTime(0.04, now, 0.12);
    setTimeout(() => {
      if (this.ctx && this.musicGain && this.envGain) {
        this.musicGain.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 1.2);
        this.envGain.gain.setTargetAtTime(this.envVol, this.ctx.currentTime, 0.9);
      }
    }, durationMs);
  }

  /** Stops any currently playing approaching footsteps / ear breathing (when player turns around!) */
  public stopInterruptibleAudio() {
    this.interruptTimers.forEach((t) => clearTimeout(t));
    this.interruptTimers = [];
    this.interruptNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.interruptNodes = [];
  }

  /** Approaching footsteps behind player — stops immediately if player turns around! */
  public startApproachingFootsteps(
    startPos: [number, number, number],
    playerPos: [number, number, number],
    steps = 6,
    fast = false,
    aboveCeiling = false
  ) {
    if (!this.ctx || !this.noiseBuffer) return;
    this.stopInterruptibleAudio();
    const interval = fast ? 220 : 460;

    for (let i = 0; i < steps; i++) {
      const t = setTimeout(() => {
        if (!this.ctx || !this.noiseBuffer) return;
        const frac = (i + 1) / steps;
        const sx = startPos[0] + (playerPos[0] - startPos[0]) * frac * 0.8;
        const sz = startPos[2] + (playerPos[2] - startPos[2]) * frac * 0.8;
        const sy = aboveCeiling ? 3.8 : 0.12;
        const dest = this.routeDestination('scare', [sx, sy, sz]);

        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(aboveCeiling ? 240 : 480, this.ctx.currentTime);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.16 + frac * 0.42, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);

        src.connect(lp);
        lp.connect(gain);
        gain.connect(dest);
        src.start(this.ctx.currentTime, Math.random(), 0.16);
        this.interruptNodes.push(src);
      }, i * interval);
      this.interruptTimers.push(t);
    }
  }

  /** Extremely close raspy breathing right behind player's ear — stops when they turn around! */
  public startEarBreathing(earPos: [number, number, number]) {
    if (!this.ctx || !this.noiseBuffer) return;
    this.stopInterruptibleAudio();
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', earPos);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.Q.setValueAtTime(3.2, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.65);
    g.gain.linearRampToValueAtTime(0.04, now + 1.3);
    g.gain.linearRampToValueAtTime(0.36, now + 1.95);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.1);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + 3.2);
    this.interruptNodes.push(src, g);
  }

  /** Slow dissonant Silent Hill-style piano note */
  public playDissonantPianoNote() {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const notes = [220, 233.08, 277.18, 311.13, 466.16];
    const freq = notes[Math.floor(Math.random() * notes.length)];

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);

    osc.connect(g);
    g.connect(this.musicGain);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 3.3);
  }

  public playBreathing(position?: [number, number, number]) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.Q.setValueAtTime(2.8, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.7);
    gain.gain.linearRampToValueAtTime(0.03, now + 1.4);
    gain.gain.linearRampToValueAtTime(0.22, now + 2.0);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.1);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + 3.2);
  }

  public playHeavyDoorOpen() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env');
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(148, now + 0.9);
    osc.frequency.exponentialRampToValueAtTime(58, now + 2.1);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.Q.setValueAtTime(9, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 2.3);
  }

  public playDoorCreak(position?: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180 + Math.random() * 60, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.45);
    osc.frequency.linearRampToValueAtTime(140, now + 1.15);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.Q.setValueAtTime(11, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  public playFootstep(running = false, wet = false) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env');
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = wet ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(wet ? 1100 + Math.random() * 400 : 320 + Math.random() * 140, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(running ? 0.2 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (wet ? 0.12 : 0.08));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 1.5, 0.14);
  }

  public playFlashlightClick() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env');
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(now, 0, 0.04);
  }

  public playPickup() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env');
    [1240, 1680, 2120].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.24);
    });
  }

  public playSpatialWhisper(position: [number, number, number], bus: 'env' | 'scare' = 'env') {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination(bus, position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1400, now);
    f1.frequency.linearRampToValueAtTime(2300, now + 0.45);
    f1.frequency.linearRampToValueAtTime(950, now + 1.1);
    f1.frequency.linearRampToValueAtTime(1850, now + 1.8);
    f1.Q.setValueAtTime(6.8, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(bus === 'scare' ? 0.45 : 0.26, now + 0.25);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.9);
    gain.gain.linearRampToValueAtTime(bus === 'scare' ? 0.5 : 0.3, now + 1.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    src.connect(f1);
    f1.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + 2.3);
  }

  public playKnocking(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    [0, 0.34, 0.7].forEach((offset, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(155 - idx * 8, now + offset);
      osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.42, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    });
  }

  public playMetalImpact(position?: [number, number, number], bus: 'env' | 'scare' = 'env') {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination(bus, position);
    [165, 298, 492, 812].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(bus === 'scare' ? 0.22 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.1);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 1.15);
    });
  }

  public playGlassCrack(position?: [number, number, number], bus: 'env' | 'scare' = 'env') {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination(bus, position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2400, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(bus === 'scare' ? 0.55 : 0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(now, 0, 0.45);
  }

  /**
   * Authentic vintage twin-bell rotary telephone ring:
   * Dual metallic bell partials (1380Hz + 1890Hz + 440Hz) modulated by a 20Hz mechanical clapper
   * across configurable ring duration (default 3.8s = two full rings), returning a stop handle.
   */
  public playTelephoneRing(
    position: [number, number, number],
    durationSec = 1.85,
    bus: 'env' | 'scare' = 'scare',
    onEnded?: () => void
  ): () => void {
    if (!this.ctx || this.ctx.state !== 'running') return () => {};
    const now = this.ctx.currentTime;
    const dest = this.routeDestination(bus, position);
    const activeNodes: AudioScheduledSourceNode[] = [];
    let endedFired = false;
    const notifyEnded = () => {
      if (endedFired) return;
      endedFired = true;
      onEnded?.();
    };

    // Ring cadence: single crisp ring for <=2.5s, or two bursts for longer durations
    const burstLen = durationSec <= 2.5 ? durationSec : Math.min(1.45, durationSec * 0.4);
    const offsets = durationSec >= 2.6 ? [0, burstLen + 0.55] : [0];
    let lastOsc: OscillatorNode | null = null;

    offsets.forEach((offset) => {
      if (!this.ctx || offset >= durationSec) return;
      const len = Math.min(burstLen, durationSec - offset);
      const start = now + offset;
      const end = start + len;

      // 20Hz mechanical clapper amplitude modulation
      const clapper = this.ctx.createOscillator();
      clapper.type = 'square';
      clapper.frequency.setValueAtTime(20, start);
      const clapperDepth = this.ctx.createGain();
      clapperDepth.gain.setValueAtTime(0.24, start);

      const envGain = this.ctx.createGain();
      envGain.gain.setValueAtTime(0.001, start);
      envGain.gain.linearRampToValueAtTime(0.32, start + 0.02);
      envGain.gain.setValueAtTime(0.32, Math.max(start + 0.03, end - 0.06));
      envGain.gain.exponentialRampToValueAtTime(0.001, end);

      clapper.connect(clapperDepth);
      clapperDepth.connect(envGain.gain);

      // Metallic twin-bell frequencies
      [1380, 1890, 2640].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start);
        const partGain = this.ctx.createGain();
        partGain.gain.setValueAtTime(idx === 0 ? 0.55 : idx === 1 ? 0.4 : 0.2, start);
        osc.connect(partGain);
        partGain.connect(envGain);
        osc.start(start);
        osc.stop(end + 0.03);
        activeNodes.push(osc);
        lastOsc = osc;
      });

      envGain.connect(dest);
      clapper.start(start);
      clapper.stop(end + 0.03);
      activeNodes.push(clapper);
    });

    // Attach genuine Web Audio hardware onended callback to the final oscillator
    if (lastOsc) {
      (lastOsc as OscillatorNode).onended = notifyEnded;
    }

    return () => {
      activeNodes.forEach((n) => {
        try {
          n.onended = null;
          n.stop();
        } catch {
          // already stopped
        }
      });
    };
  }

  /** Preload and decode the supplied Room 01 horror laugh MP3 into a Web Audio buffer */
  public preloadFemaleLaugh(): Promise<AudioBuffer | null> {
    if (this.femaleLaughBuffer) return Promise.resolve(this.femaleLaughBuffer);
    if (this.femaleLaughLoading) return this.femaleLaughLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.femaleLaughLoading = fetch(this.FEMALE_LAUGH_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.FEMALE_LAUGH_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.femaleLaughBuffer = decoded;
        this.femaleLaughLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load possessed-laugh.mp3:', err);
        this.femaleLaughLoading = null;
        return null;
      });

    return this.femaleLaughLoading;
  }

  /**
   * Plays the supplied Room 01 horror laugh MP3 (./audio/possessed-laugh.mp3) directly
   * with 3D spatial positioning, non-looping playback, and genuine hardware onended callback.
   * Never falls back to any synthesized laugh.
   */
  public playFemaleCreepyLaugh(
    position: [number, number, number],
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (!this.ctx || this.ctx.state !== 'running') {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.femaleLaughBuffer) {
      void this.preloadFemaleLaugh();
      return {
        ok: false,
        durationMs: 0,
        stop: () => {},
        error: 'Loading ./audio/possessed-laugh.mp3...',
      };
    }

    // Enforce single active playback instance (never allow overlapping possessed-laugh.mp3 instances)
    if (this.activeFemaleLaughStop) {
      this.activeFemaleLaughStop();
      this.activeFemaleLaughStop = null;
    }

    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.femaleLaughBuffer;
    src.loop = false;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.92, now);

    src.connect(gain);
    gain.connect(dest);

    let endedFired = false;
    const stopFn = () => {
      try {
        src.onended = null;
        src.stop();
      } catch {
        // already stopped
      }
      if (this.activeFemaleLaughStop === stopFn) {
        this.activeFemaleLaughStop = null;
      }
    };
    this.activeFemaleLaughStop = stopFn;

    src.onended = () => {
      if (this.activeFemaleLaughStop === stopFn) {
        this.activeFemaleLaughStop = null;
      }
      if (endedFired) return;
      endedFired = true;
      onEnded?.();
    };

    src.start(now);

    const durationMs = Math.ceil(this.femaleLaughBuffer.duration * 1000);
    return {
      ok: true,
      durationMs,
      stop: stopFn,
    };
  }

  /** Preload and decode the supplied Room 03 Mirror Room MP3 into a Web Audio buffer */
  public preloadVampireMonster(): Promise<AudioBuffer | null> {
    if (this.vampireMonsterBuffer) return Promise.resolve(this.vampireMonsterBuffer);
    if (this.vampireMonsterLoading) return this.vampireMonsterLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.vampireMonsterLoading = fetch(this.VAMPIRE_MONSTER_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.VAMPIRE_MONSTER_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.vampireMonsterBuffer = decoded;
        this.vampireMonsterLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load the-vampires-monster.mp3:', err);
        this.vampireMonsterLoading = null;
        return null;
      });

    return this.vampireMonsterLoading;
  }

  /**
   * Plays the supplied Room 03 horror audio (./audio/the-vampires-monster.mp3) directly
   * with 3D spatial positioning, non-looping playback, and genuine hardware onended callback.
   */
  public playVampireMonster(
    position: [number, number, number],
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (!this.ctx || this.ctx.state !== 'running') {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.vampireMonsterBuffer) {
      void this.preloadVampireMonster();
      return {
        ok: false,
        durationMs: 0,
        stop: () => {},
        error: 'Loading ./audio/the-vampires-monster.mp3...',
      };
    }

    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.vampireMonsterBuffer;
    src.loop = false;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);

    src.connect(gain);
    gain.connect(dest);

    let endedFired = false;
    src.onended = () => {
      if (endedFired) return;
      endedFired = true;
      onEnded?.();
    };

    src.start(now);

    const durationMs = Math.ceil(this.vampireMonsterBuffer.duration * 1000);
    return {
      ok: true,
      durationMs,
      stop: () => {
        try {
          src.onended = null;
          src.stop();
        } catch {
          // already stopped
        }
      },
    };
  }

  /** Preload and decode the supplied Room 07 Morgue jumpscare MP3 into a Web Audio buffer */
  public preloadRoboticJumpscare(): Promise<AudioBuffer | null> {
    if (this.roboticJumpscareBuffer) return Promise.resolve(this.roboticJumpscareBuffer);
    if (this.roboticJumpscareLoading) return this.roboticJumpscareLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.roboticJumpscareLoading = fetch(this.ROBOTIC_JUMPSCARE_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.ROBOTIC_JUMPSCARE_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.roboticJumpscareBuffer = decoded;
        this.roboticJumpscareLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load robotic_jumpscare.mp3:', err);
        this.roboticJumpscareLoading = null;
        return null;
      });

    return this.roboticJumpscareLoading;
  }

  /**
   * Plays the supplied Room 07 Morgue jumpscare MP3 (./audio/robotic_jumpscare.mp3) directly
   * with 3D spatial positioning, non-looping playback, and genuine hardware onended callback.
   */
  public playRoboticJumpscare(
    position: [number, number, number],
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (!this.ctx || this.ctx.state !== 'running') {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.roboticJumpscareBuffer) {
      void this.preloadRoboticJumpscare();
      return {
        ok: false,
        durationMs: 0,
        stop: () => {},
        error: 'Loading ./audio/robotic_jumpscare.mp3...',
      };
    }

    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.roboticJumpscareBuffer;
    src.loop = false;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);

    src.connect(gain);
    gain.connect(dest);

    let endedFired = false;
    src.onended = () => {
      if (endedFired) return;
      endedFired = true;
      onEnded?.();
    };

    src.start(now);

    const durationMs = Math.ceil(this.roboticJumpscareBuffer.duration * 1000);
    return {
      ok: true,
      durationMs,
      stop: () => {
        try {
          src.onended = null;
          src.stop();
        } catch {
          // already stopped
        }
      },
    };
  }

  public stopMissMeScare(): void {
    if (this.activeMissMeStop) {
      this.activeMissMeStop();
      this.activeMissMeStop = null;
    }
  }

  /** Preload and decode the supplied Room 10 MISS ME scare MP3 into a Web Audio buffer */
  public preloadMissMeScare(): Promise<AudioBuffer | null> {
    if (this.missMeBuffer) return Promise.resolve(this.missMeBuffer);
    if (this.missMeLoading) return this.missMeLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.missMeLoading = fetch(this.MISS_ME_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.MISS_ME_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.missMeBuffer = decoded;
        this.missMeLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load freesound_community.mp3:', err);
        this.missMeLoading = null;
        return null;
      });

    return this.missMeLoading;
  }

  /**
   * Plays the supplied Room 10 MISS ME scare MP3 (./audio/freesound_community.mp3, ~5s)
   * directly with 3D spatial positioning, single-instance guard, non-looping playback, and onended.
   */
  public playMissMeScare(
    position: [number, number, number],
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (!this.ctx || this.ctx.state !== 'running') {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.missMeBuffer) {
      void this.preloadMissMeScare();
      return {
        ok: false,
        durationMs: 0,
        stop: () => {},
        error: 'Loading ./audio/freesound_community.mp3...',
      };
    }

    if (this.activeMissMeStop) {
      return {
        ok: false,
        durationMs: 0,
        stop: this.activeMissMeStop,
        error: 'MISS ME audio is already playing',
      };
    }

    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.missMeBuffer;
    src.loop = false;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);

    src.connect(gain);
    gain.connect(dest);

    let endedFired = false;
    const stopFn = () => {
      try {
        src.onended = null;
        src.stop();
      } catch {
        // already stopped
      }
      if (this.activeMissMeStop === stopFn) {
        this.activeMissMeStop = null;
      }
    };
    this.activeMissMeStop = stopFn;

    src.onended = () => {
      if (this.activeMissMeStop === stopFn) {
        this.activeMissMeStop = null;
      }
      if (endedFired) return;
      endedFired = true;
      onEnded?.();
    };

    src.start(now, 0);

    const durationMs = Math.ceil(this.missMeBuffer.duration * 1000);
    return {
      ok: true,
      durationMs,
      stop: stopFn,
    };
  }

  /** Preload and decode the supplied torch disturbance MP3 (./audio/light_blinking.mp3) */
  public preloadTorchDisturbance(): Promise<AudioBuffer | null> {
    if (this.torchDisturbanceBuffer) return Promise.resolve(this.torchDisturbanceBuffer);
    if (this.torchDisturbanceLoading) return this.torchDisturbanceLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.torchDisturbanceLoading = fetch(this.TORCH_DISTURBANCE_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.TORCH_DISTURBANCE_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.torchDisturbanceBuffer = decoded;
        this.torchDisturbanceLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load light_blinking.mp3:', err);
        this.torchDisturbanceLoading = null;
        return null;
      });

    return this.torchDisturbanceLoading;
  }

  /**
   * Plays ./audio/light_blinking.mp3 (~2.74s) once, synchronized with the flashlight flicker.
   * - Single-instance guard (never overlaps).
   * - Never loops, never interrupts Room 06 music or other room scare audio.
   * - Respects master volume, environmental volume, and mute settings via envGain -> masterGain.
   */
  public playTorchDisturbance(
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (this.muted) {
      return { ok: true, durationMs: 2736, stop: () => {} };
    }
    if (!this.ctx || this.ctx.state !== 'running' || !this.envGain) {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.torchDisturbanceBuffer) {
      void this.preloadTorchDisturbance();
      return {
        ok: false,
        durationMs: 0,
        stop: () => {},
        error: 'Loading ./audio/light_blinking.mp3...',
      };
    }
    // Enforce strict single-instance playback (no overlapping instances)
    if (this.activeTorchDisturbanceStop) {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'Torch disturbance audio already playing' };
    }

    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.torchDisturbanceBuffer;
      src.loop = false;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(1.15, now);

      src.connect(gain);
      gain.connect(this.envGain);

      let endedFired = false;
      const stopFn = () => {
        try {
          src.onended = null;
          src.stop();
        } catch {
          // already stopped
        }
        if (this.activeTorchDisturbanceStop === stopFn) {
          this.activeTorchDisturbanceStop = null;
        }
      };
      this.activeTorchDisturbanceStop = stopFn;

      src.onended = () => {
        if (this.activeTorchDisturbanceStop === stopFn) {
          this.activeTorchDisturbanceStop = null;
        }
        if (endedFired) return;
        endedFired = true;
        onEnded?.();
      };

      src.start(now);
      const durationMs = Math.ceil(this.torchDisturbanceBuffer.duration * 1000);
      return { ok: true, durationMs, stop: stopFn };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[AudioSystem] Torch disturbance playback failed:', msg);
      return { ok: false, durationMs: 0, stop: () => {}, error: msg };
    }
  }

  public stopTorchDisturbance(): void {
    if (this.activeTorchDisturbanceStop) {
      this.activeTorchDisturbanceStop();
      this.activeTorchDisturbanceStop = null;
    }
  }

  /** Preload and decode ./audio/not-alone.mp3 for Room 01 Polaroid "YOU ARE NOT ALONE" reveal */
  public preloadNotAlonePolaroid(): Promise<AudioBuffer | null> {
    if (this.notAloneBuffer) return Promise.resolve(this.notAloneBuffer);
    if (this.notAloneLoading) return this.notAloneLoading;
    if (!this.ctx) return Promise.resolve(null);

    const ctx = this.ctx;
    this.notAloneLoading = fetch(this.NOT_ALONE_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${this.NOT_ALONE_URL}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.notAloneBuffer = decoded;
        this.notAloneLoading = null;
        return decoded;
      })
      .catch((err) => {
        console.error('[AudioSystem] Failed to load not-alone.mp3:', err);
        this.notAloneLoading = null;
        return null;
      });

    return this.notAloneLoading;
  }

  /**
   * Plays ./audio/not-alone.mp3 (~4.1s) once, non-looping, single-instance guarded.
   * Respects master volume, scare volume, and mute settings; never interferes with other Room 01 audio.
   */
  public playNotAlonePolaroid(
    onEnded?: () => void
  ): { ok: boolean; durationMs: number; stop: () => void; error?: string } {
    if (this.muted) {
      onEnded?.();
      return { ok: true, durationMs: 4100, stop: () => {} };
    }
    if (!this.ctx || this.ctx.state !== 'running' || !this.scareGain) {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'AudioContext not running' };
    }
    if (!this.notAloneBuffer) {
      void this.preloadNotAlonePolaroid();
      return { ok: false, durationMs: 0, stop: () => {}, error: 'Loading ./audio/not-alone.mp3...' };
    }
    if (this.activeNotAloneStop) {
      return { ok: false, durationMs: 0, stop: () => {}, error: 'not-alone.mp3 already playing' };
    }

    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.notAloneBuffer;
      src.loop = false;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.95, now);

      src.connect(gain);
      gain.connect(this.scareGain);

      let endedFired = false;
      const stopFn = () => {
        try {
          src.onended = null;
          src.stop();
        } catch {
          // already stopped
        }
        if (this.activeNotAloneStop === stopFn) {
          this.activeNotAloneStop = null;
        }
      };
      this.activeNotAloneStop = stopFn;

      src.onended = () => {
        if (this.activeNotAloneStop === stopFn) {
          this.activeNotAloneStop = null;
        }
        if (endedFired) return;
        endedFired = true;
        onEnded?.();
      };

      src.start(now);
      return { ok: true, durationMs: Math.ceil(this.notAloneBuffer.duration * 1000), stop: stopFn };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[AudioSystem] not-alone.mp3 playback failed:', msg);
      return { ok: false, durationMs: 0, stop: () => {}, error: msg };
    }
  }

  /** Preload the supplied Room 12->13 elevator audio (./audio/elevator-sound.mp3, ~35s) */
  public preloadElevatorAudio(): void {
    if (typeof window === 'undefined') return;
    if (!this.elevatorAudio) {
      const el = new Audio(this.ELEVATOR_AUDIO_URL);
      el.preload = 'auto';
      el.loop = false;
      el.onerror = () => {
        console.error('[AudioSystem] Failed to load ./audio/elevator-sound.mp3');
      };
      this.elevatorAudio = el;
      try {
        el.load();
      } catch {
        // ignore preload error
      }
    }
  }

  /**
   * Starts the single-instance supplied elevator audio (./audio/elevator-sound.mp3).
   * - Never loops or creates duplicate instances.
   * - Volume is dynamically modulated by setElevatorDescentVolume() and smoothly faded out at arrival (~12s).
   */
  public startElevatorDescentAudio(): void {
    if (this.elevatorActive) return;
    this.preloadElevatorAudio();
    const el = this.elevatorAudio;
    if (!el) return;

    this.elevatorActive = true;
    this.elevatorPausedByGame = false;

    try {
      el.pause();
      el.currentTime = 0;
      el.loop = false;
      el.muted = this.muted;
      el.volume = Math.max(0, Math.min(1, this.masterVol * this.envVol * 0.2));
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          console.warn('[AudioSystem] Elevator audio playback blocked:', err);
        });
      }
    } catch (err) {
      console.error('[AudioSystem] Elevator audio error:', err);
    }
  }

  /** Synchronizes elevator audio volume smoothly with descent phases & arrival fade-out */
  public setElevatorDescentVolume(normalizedLevel: number): void {
    if (!this.elevatorActive || !this.elevatorAudio) return;
    this.elevatorAudio.muted = this.muted;
    const target = Math.max(0, Math.min(1, this.masterVol * this.envVol * normalizedLevel));
    this.elevatorAudio.volume = target;
  }

  /** Pauses or resumes elevator-sound.mp3 from its exact playback position */
  public setElevatorAudioPaused(paused: boolean): void {
    if (!this.elevatorActive || !this.elevatorAudio) return;
    if (paused && !this.elevatorPausedByGame) {
      this.elevatorPausedByGame = true;
      try {
        this.elevatorAudio.pause();
      } catch {
        // ignore
      }
    } else if (!paused && this.elevatorPausedByGame) {
      this.elevatorPausedByGame = false;
      this.elevatorAudio.muted = this.muted;
      this.elevatorAudio.play().catch((err) => {
        console.warn('[AudioSystem] Resume elevator audio failed:', err);
      });
    }
  }

  public stopElevatorDescentAudio(): void {
    this.elevatorActive = false;
    this.elevatorPausedByGame = false;
    if (this.elevatorAudio) {
      try {
        this.elevatorAudio.pause();
        this.elevatorAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  /** Crisp brass desk reception service bell ping */
  public playReceptionBell(position: [number, number, number]) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    [2240, 4490, 6710].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.36 : idx === 1 ? 0.18 : 0.08;
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (idx === 0 ? 1.6 : 0.85));
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  /** Rapid erratic hospital ECG / vital-signs monitor beeps */
  public playMonitorAlarm(position: [number, number, number]) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    [0, 0.24, 0.48, 0.72, 1.05].forEach((offset, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 4 ? 760 : 980, now + offset);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + (idx === 4 ? 0.65 : 0.14));
      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + (idx === 4 ? 0.7 : 0.16));
    });
  }

  /** Deep resonant bronze chapel bell toll */
  public playChurchBell(position: [number, number, number]) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    [196, 392, 588, 932].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.42 : 0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (idx === 0 ? 3.2 : 1.9));
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  }

  /** Mechanical vintage typewriter keystrokes + carriage bell */
  public playTypewriterBurst(position: [number, number, number]) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const hits = [0, 0.13, 0.24, 0.39, 0.51, 0.62, 0.78, 0.92];
    hits.forEach((offset) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400 + Math.random() * 700, now + offset);
      bp.Q.setValueAtTime(3.2, now + offset);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now + offset, Math.random() * 0.5, 0.06);
    });
    // Carriage return ding
    const ding = this.ctx.createOscillator();
    ding.type = 'sine';
    ding.frequency.setValueAtTime(3100, now + 1.15);
    const dg = this.ctx.createGain();
    dg.gain.setValueAtTime(0.24, now + 1.15);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    ding.connect(dg);
    dg.connect(dest);
    ding.start(now + 1.15);
    ding.stop(now + 1.85);
  }

  /**
   * Realistic rolling outdoor thunderstorm audio:
   * Combines an initial sharp atmospheric thunder crack (for closer strikes) with
   * a deep, low-pass filtered rolling rumble that fades naturally over 3.6–5.2 seconds.
   * @param distanceFactor 0 = close heavy storm, 1 = distant rolling thunder
   */
  public playThunder(distanceFactor = 0.35) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const clampedDist = Math.max(0, Math.min(1, distanceFactor));
    const dest = this.routeDestination('env');

    // Layer 1: Initial crack / boom (stronger when storm is closer)
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(380 - clampedDist * 220, now);
    crackFilter.Q.setValueAtTime(0.85, now);
    const crackGain = this.ctx.createGain();
    const crackPeak = (0.58 - clampedDist * 0.28);
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(crackPeak, now + 0.045);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(dest);
    crackSrc.start(now, 0, 0.9);

    // Layer 2: Deep rolling thunder rumble (multi-swell lowpass noise)
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = this.noiseBuffer;
    rumbleSrc.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(165 - clampedDist * 55, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + 4.4);
    const rumbleGain = this.ctx.createGain();
    const rumblePeak = 0.62 - clampedDist * 0.24;
    rumbleGain.gain.setValueAtTime(0.001, now);
    rumbleGain.gain.linearRampToValueAtTime(rumblePeak, now + 0.22);
    rumbleGain.gain.linearRampToValueAtTime(rumblePeak * 0.48, now + 1.15);
    rumbleGain.gain.linearRampToValueAtTime(rumblePeak * 0.72, now + 1.75);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 4.6);

    rumbleSrc.connect(lp);
    lp.connect(rumbleGain);
    rumbleGain.connect(dest);
    rumbleSrc.start(now);
    rumbleSrc.stop(now + 4.7);

    // Layer 3: Sub-bass pressure wave (felt through the building walls)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 2.8);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32 - clampedDist * 0.14, now + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    sub.connect(subGain);
    subGain.connect(dest);
    sub.start(now);
    sub.stop(now + 3.1);
  }

  public playMusicBox(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    const notes = [659.25, 622.25, 659.25, 493.88, 587.33, 523.25];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * (1 - idx * 0.004), now + idx * 0.44);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.44);
      g.gain.linearRampToValueAtTime(0.16, now + idx * 0.44 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.44 + 0.55);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.44);
      osc.stop(now + idx * 0.44 + 0.6);
    });
  }

  public playHospitalMachinery(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    [0, 0.95, 1.9].forEach((offset) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now + offset);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    });
  }

  public playWaterDrip(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playChapelChant(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    [146.83, 174.61, 220].forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(460, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.8);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 2.9);
    });
  }

  public playRadioTransmission(position: [number, number, number], bus: 'env' | 'scare' = 'env') {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination(bus, position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.linearRampToValueAtTime(850, now + 0.8);
    bp.frequency.linearRampToValueAtTime(2200, now + 1.5);
    bp.Q.setValueAtTime(7.5, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(bus === 'scare' ? 0.42 : 0.22, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, 0, 1.7);
  }

  public playWallScratch(position: [number, number, number]) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('env', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(1050, now + 0.75);
    bp.Q.setValueAtTime(14, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, 0, 0.9);
  }

  /** Realistic fabric/sheet rustle for Room 07 morgue sequence */
  public playClothRustle(position: [number, number, number]) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250, now);
    bp.frequency.linearRampToValueAtTime(680, now + 0.75);
    bp.Q.setValueAtTime(2.2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, 0, 0.9);
  }

  /** Subtle low-frequency morgue warning rumble when player nears the examination table */
  public playMorgueRumble(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(42, now);
    osc.frequency.linearRampToValueAtTime(34, now + 1.0);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.38, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  /** Heavy dull body-impact thud + stainless table ring when corpse falls backward */
  public playBodyTableImpact(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(95, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.32);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    thud.connect(g);
    g.connect(dest);
    thud.start(now);
    thud.stop(now + 0.42);
    this.playMetalImpact(position, 'scare');
  }

  /** Deep cinematic impact + horror string sting + disturbing guttural breath when corpse sits up */
  public playMorgueStandImpact(position: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);

    // Deep sub-bass cinematic impact
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.9);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.92, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    sub.connect(sg);
    sg.connect(dest);
    sub.start(now);
    sub.stop(now + 1.15);

    // Brief dissonant horror string sting synchronized with sitting upright
    [138.59, 146.83, 207.65, 293.66].forEach((f) => {
      if (!this.ctx) return;
      const st = this.ctx.createOscillator();
      st.type = 'sawtooth';
      st.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      const stg = this.ctx.createGain();
      stg.gain.setValueAtTime(0.001, now);
      stg.gain.linearRampToValueAtTime(0.18, now + 0.04);
      stg.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      st.connect(lp);
      lp.connect(stg);
      stg.connect(dest);
      st.start(now);
      st.stop(now + 1.4);
    });

    // Disturbing low guttural throat breath
    const throat = this.ctx.createOscillator();
    throat.type = 'sawtooth';
    throat.frequency.setValueAtTime(60, now + 0.12);
    throat.frequency.linearRampToValueAtTime(46, now + 1.45);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(17, now);
    const lg = this.ctx.createGain();
    lg.gain.setValueAtTime(0.22, now);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(460, now);
    bp.Q.setValueAtTime(4.0, now);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.28, now + 0.18);
    lfo.connect(lg);
    lg.connect(tg.gain);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    throat.connect(bp);
    bp.connect(tg);
    tg.connect(dest);
    throat.start(now + 0.12);
    lfo.start(now + 0.12);
    throat.stop(now + 1.55);
    lfo.stop(now + 1.55);
  }

  public playHeartbeat(intensity = 0.42) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare');
    [0, 0.22].forEach((offset, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? intensity : intensity * 0.65, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  /** Plays subtle non-scare background room atmosphere ONLY (Room 06 uses dedicated kiravale-horror.mp3 only) */
  public playRoomAmbientCue(roomId: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Room 08 (The Ring) & Room 11 (The Conjuring: MISS ME) — stay quiet for maximum tension
    if (roomId === 8 || roomId === 11) {
      this.playDissonantPianoNote();
    }
  }

  /** Psychological Audio Jump-Scare Impacts (professional cinematic acoustics, NO cartoon screams!) */
  public playAudioScareImpact(variant: JumpScareAudioVariant, position?: [number, number, number]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest = this.routeDestination('scare', position);

    if (variant === 'door_slam' || variant === 'ceiling_crash' || variant === 'final_impact') {
      // Heavy cinematic low-end slam + metallic room reverb rattle
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.82, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      sub.connect(sg);
      sg.connect(dest);
      sub.start(now);
      sub.stop(now + 0.75);
      this.playMetalImpact(position, 'scare');
    } else if (variant === 'ear_whisper') {
      this.playSpatialWhisper(position ?? [0.6, 1.65, 0], 'scare');
    } else if (variant === 'radio_burst' || variant === 'telephone_static') {
      this.playRadioTransmission(position ?? [0, 1.5, -1], 'scare');
    } else if (variant === 'glass_shatter') {
      this.playGlassCrack(position, 'scare');
    } else if (variant === 'metal_impact') {
      this.playMetalImpact(position, 'scare');
    } else {
      // Deep atmospheric dissonant string/sub stinger
      [65.4, 69.3, 130.8, 138.6].forEach((f) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(620, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
        osc.connect(lp);
        lp.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + 1.55);
      });
    }
  }
}

export const audioSystem = new AudioSystemImpl();
