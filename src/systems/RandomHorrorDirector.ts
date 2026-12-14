import { playerRuntime, useGameStore } from '../store/gameStore';
import { RoomId, RandomScareCategory } from '../types/horror';
import { audioSystem } from './AudioSystem';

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

function getPlayerPosTuple(): [number, number, number] {
  return [playerRuntime.position.x, playerRuntime.position.y, playerRuntime.position.z];
}

export interface RandomScareEvent {
  id: string;
  roomId: RoomId;
  title: string;
  category: RandomScareCategory;
  weight: number;
  subtitle?: string;
  /** World-space origin of the spatial audio cue (if omitted, computed behind player) */
  position?: [number, number, number];
  /** Execution callback for synchronized spatial audio + lightweight environmental reaction */
  execute: (pos: [number, number, number], intensityScale: number) => void;
}

export interface RoomIntensityProfile {
  level: 'low' | 'medium' | 'high' | 'very_high' | 'extreme';
  intervalScale: number; // < 1 means slightly more frequent, > 1 means quieter
  maxScares: number;
}

/** Recommended room-by-room horror intensity distribution */
export const ROOM_SCARE_DISTRIBUTION: Record<RoomId, RoomIntensityProfile> = {
  1: { level: 'low', intervalScale: 1.25, maxScares: 2 },
  2: { level: 'medium', intervalScale: 1.0, maxScares: 3 },
  3: { level: 'medium', intervalScale: 1.0, maxScares: 3 },
  4: { level: 'high', intervalScale: 0.85, maxScares: 3 },
  5: { level: 'medium', intervalScale: 1.0, maxScares: 3 },
  6: { level: 'high', intervalScale: 0.85, maxScares: 3 },
  7: { level: 'very_high', intervalScale: 0.78, maxScares: 3 },
  8: { level: 'medium', intervalScale: 1.0, maxScares: 3 },
  9: { level: 'high', intervalScale: 0.85, maxScares: 3 },
  10: { level: 'extreme', intervalScale: 0.72, maxScares: 4 },
};

export interface RandomDirectorConfig {
  minExplorationMs: number;
  minIntervalMs: number;
  maxIntervalMs: number;
  minCooldownMs: number;
  defaultMaxScaresPerRoom: number;
}

const DEFAULT_CONFIG: RandomDirectorConfig = {
  minExplorationMs: 20_000, // 20s initial exploration grace period per room
  minIntervalMs: 35_000, // 35-100s randomized interval
  maxIntervalMs: 100_000,
  minCooldownMs: 25_000, // 25s minimum cooldown between scares
  defaultMaxScaresPerRoom: 3,
};

function pulseShake(strength: number, durationMs: number) {
  const s = useGameStore.getState();
  if (s.settings.reducedMotion || strength <= 0.02) return;
  s.setCameraShake(Math.min(1, strength));
  window.setTimeout(() => {
    useGameStore.getState().setCameraShake(0);
  }, durationMs);
}

/**
 * Room-specific randomized scare & psychological suspense catalog (Rooms 01 - 10).
 * Reuses existing procedural spatial Web Audio cues and lightweight envState reactions.
 * Zero cartoon ghosts or humanoid monsters; Room 07 corpse remains a separate one-time event.
 */
const ROOM_SCARE_CATALOG: Record<RoomId, RandomScareEvent[]> = {
  // ROOM 01 — RECEPTION (Low)
  1: [
    {
      id: 'r01_telephone_ring',
      roomId: 1,
      title: 'Telephone Rings',
      category: 'audio',
      weight: 3,
      position: [-3.1, 1.25, 0.55],
      subtitle: 'The disconnected reception telephone just rang...',
      execute: (pos) => {
        audioSystem.playTelephoneRing(pos);
      },
    },
    {
      id: 'r01_reception_bell',
      roomId: 1,
      title: 'Reception Bell Rings',
      category: 'environmental',
      weight: 3,
      position: [-2.4, 1.15, 0.6],
      subtitle: 'A service bell chimed on the empty desk.',
      execute: (pos) => {
        audioSystem.playMetalImpact(pos, 'env');
      },
    },
    {
      id: 'r01_drawer_slam',
      roomId: 1,
      title: 'Drawer Slams Shut',
      category: 'environmental',
      weight: 2,
      position: [-3.5, 0.9, 0.5],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.25 * scale, 220);
      },
    },
    {
      id: 'r01_monitor_activate',
      roomId: 1,
      title: 'Old Computer Screen Activates',
      category: 'environmental',
      weight: 2,
      position: [-2.1, 1.35, 0.45],
      execute: (pos) => {
        audioSystem.playRadioTransmission(pos, 'env');
        useGameStore.getState().updateEnvState({ monitorStatic: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ monitorStatic: false }), 2400);
      },
    },
    {
      id: 'r01_footsteps_behind',
      roomId: 1,
      title: 'Footsteps Approach From Behind',
      category: 'audio',
      weight: 2,
      execute: (pos) => {
        audioSystem.startApproachingFootsteps(pos, getPlayerPosTuple(), 4, false, false);
      },
    },
    {
      id: 'r01_distant_knocking',
      roomId: 1,
      title: 'Distant Knocking (False Alarm)',
      category: 'suspense',
      weight: 3,
      position: [0, 1.6, -7.8],
      execute: (pos) => {
        audioSystem.playKnocking(pos);
      },
    },
  ],

  // ROOM 02 — PATIENT WARD (Medium)
  2: [
    {
      id: 'r02_bed_creak',
      roomId: 2,
      title: 'Empty Hospital Bed Creaks',
      category: 'environmental',
      weight: 3,
      position: [3.6, 0.7, -11.5],
      execute: (pos) => {
        audioSystem.playDoorCreak(pos);
      },
    },
    {
      id: 'r02_monitor_rapid',
      roomId: 2,
      title: 'Medical Monitor Beeping Rapidly',
      category: 'audio',
      weight: 3,
      position: [-3.4, 1.2, -17.2],
      execute: (pos) => {
        audioSystem.playHospitalMachinery(pos);
        audioSystem.playHeartbeat(0.35);
      },
    },
    {
      id: 'r02_curtain_move',
      roomId: 2,
      title: 'Hospital Curtain Shifts',
      category: 'environmental',
      weight: 3,
      position: [-3.4, 2.0, -14.5],
      execute: (pos) => {
        audioSystem.playClothRustle(pos);
        useGameStore.getState().updateEnvState({ curtainGust: 1 });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ curtainGust: 0 }), 2200);
      },
    },
    {
      id: 'r02_wheelchair_roll',
      roomId: 2,
      title: 'Wheelchair Rolls Across Room',
      category: 'cinematic',
      weight: 1.5,
      position: [1.5, 0.5, -14.8],
      subtitle: 'Something rolled across the ward floor...',
      execute: (pos) => {
        audioSystem.playDoorCreak(pos);
        useGameStore.getState().updateEnvState({ wheelchairRoll: 1 });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ wheelchairRoll: 0 }), 3000);
      },
    },
    {
      id: 'r02_call_bell',
      roomId: 2,
      title: 'Distant Patient Call Bell (Suspense)',
      category: 'suspense',
      weight: 3,
      position: [3.6, 1.3, -17.5],
      execute: (pos) => {
        audioSystem.playTelephoneRing(pos);
      },
    },
    {
      id: 'r02_metal_behind_bed',
      roomId: 2,
      title: 'Metallic Impact Behind Bed',
      category: 'audio',
      weight: 2,
      position: [-4.4, 0.6, -17.5],
      execute: (pos, scale) => {
        audioSystem.playMetalImpact(pos, 'scare');
        pulseShake(0.28 * scale, 240);
      },
    },
  ],

  // ROOM 03 — MIRROR ROOM (Medium)
  3: [
    {
      id: 'r03_glass_crack',
      roomId: 3,
      title: 'Sudden Glass Cracking',
      category: 'audio',
      weight: 3,
      position: [-5.1, 1.75, -26.5],
      execute: (pos, scale) => {
        audioSystem.playGlassCrack(pos, 'scare');
        pulseShake(0.25 * scale, 200);
      },
    },
    {
      id: 'r03_mirror_distortion',
      roomId: 3,
      title: 'Mirror Reflection Distortion',
      category: 'cinematic',
      weight: 1.5,
      position: [5.1, 1.75, -29.0],
      subtitle: 'The mirror surface rippled as if something pressed against it.',
      execute: (pos) => {
        audioSystem.playSpatialWhisper(pos, 'scare');
        useGameStore.getState().updateEnvState({ mirrorDistortion: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ mirrorDistortion: false }), 2200);
      },
    },
    {
      id: 'r03_metallic_knocks',
      roomId: 3,
      title: 'Multiple Metallic Knocks',
      category: 'audio',
      weight: 3,
      position: [-5.1, 1.7, -31.8],
      execute: (pos) => {
        audioSystem.playKnocking(pos);
      },
    },
    {
      id: 'r03_reversed_whisper',
      roomId: 3,
      title: 'Reversed Whispering (Suspense)',
      category: 'suspense',
      weight: 3,
      execute: (pos) => {
        audioSystem.silenceForTension(700);
        window.setTimeout(() => audioSystem.playSpatialWhisper(pos, 'env'), 550);
      },
    },
    {
      id: 'r03_light_flicker',
      roomId: 3,
      title: 'Brief Light Flicker',
      category: 'environmental',
      weight: 2.5,
      execute: () => {
        triggerBriefRoomFlicker(3, 360);
      },
    },
  ],

  // ROOM 04 — NURSERY (High)
  4: [
    {
      id: 'r04_music_box',
      roomId: 4,
      title: 'Music Box Activates',
      category: 'audio',
      weight: 3,
      position: [2.8, 0.7, -43.0],
      execute: (pos) => {
        audioSystem.playMusicBox(pos);
      },
    },
    {
      id: 'r04_rocking_chair',
      roomId: 4,
      title: 'Rocking Chair Starts Moving',
      category: 'environmental',
      weight: 3,
      position: [-3.2, 0.5, -45.5],
      execute: (pos) => {
        audioSystem.playDoorCreak(pos);
        useGameStore.getState().updateEnvState({ rockingBoost: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ rockingBoost: false }), 4200);
      },
    },
    {
      id: 'r04_toy_falls',
      roomId: 4,
      title: 'Toy Falls Onto Floor',
      category: 'environmental',
      weight: 2.5,
      position: [-1.1, 0.3, -41.4],
      execute: (pos) => {
        audioSystem.playMetalImpact(pos, 'env');
      },
    },
    {
      id: 'r04_distant_nursery',
      roomId: 4,
      title: 'Distant Nursery Melody (Suspense)',
      category: 'suspense',
      weight: 2.5,
      position: [3.6, 0.9, -46.2],
      execute: (pos) => {
        audioSystem.silenceForTension(900);
        window.setTimeout(() => audioSystem.playMusicBox(pos), 600);
      },
    },
    {
      id: 'r04_wooden_impact',
      roomId: 4,
      title: 'Loud Wooden Impact',
      category: 'cinematic',
      weight: 1.5,
      position: [-3.6, 1.1, -43.0],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.32 * scale, 260);
      },
    },
  ],

  // ROOM 05 — OPERATING ROOM (Medium)
  5: [
    {
      id: 'r05_instrument_falls',
      roomId: 5,
      title: 'Surgical Instrument Falls',
      category: 'audio',
      weight: 3,
      position: [0.3, 0.95, -57.0],
      execute: (pos) => {
        audioSystem.playMetalImpact(pos, 'scare');
      },
    },
    {
      id: 'r05_operating_light',
      roomId: 5,
      title: 'Operating Light Switches On',
      category: 'environmental',
      weight: 2.5,
      position: [0, 2.85, -57.0],
      execute: (pos) => {
        audioSystem.playFlashlightClick();
        audioSystem.playHospitalMachinery(pos);
        useGameStore.getState().updateEnvState({ surgicalLampBoost: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ surgicalLampBoost: false }), 2800);
      },
    },
    {
      id: 'r05_heart_monitor',
      roomId: 5,
      title: 'Irregular Heart Monitor',
      category: 'suspense',
      weight: 3,
      position: [0.42, 1.25, -57.0],
      execute: (pos) => {
        audioSystem.playHospitalMachinery(pos);
        audioSystem.playHeartbeat(0.45);
      },
    },
    {
      id: 'r05_tray_crash',
      roomId: 5,
      title: 'Metal Tray Crashes',
      category: 'cinematic',
      weight: 1.5,
      position: [-4.6, 0.9, -57.0],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('ceiling_crash', pos);
        pulseShake(0.35 * scale, 280);
      },
    },
    {
      id: 'r05_electrical_static',
      roomId: 5,
      title: 'Electrical Static Burst',
      category: 'audio',
      weight: 2.5,
      position: [4.8, 1.3, -60.0],
      execute: (pos) => {
        audioSystem.playRadioTransmission(pos, 'scare');
        triggerBriefRoomFlicker(5, 280);
      },
    },
  ],

  // ROOM 06 — BASEMENT (High)
  6: [
    {
      id: 'r06_heavy_footsteps_above',
      roomId: 6,
      title: 'Heavy Footsteps Above',
      category: 'audio',
      weight: 3,
      position: [0, 3.8, -71.0],
      execute: (pos) => {
        audioSystem.startApproachingFootsteps(pos, getPlayerPosTuple(), 4, false, true);
      },
    },
    {
      id: 'r06_pipes_impact',
      roomId: 6,
      title: 'Pipes Loud Impact',
      category: 'environmental',
      weight: 3,
      position: [-5.1, 2.7, -71.0],
      execute: (pos, scale) => {
        audioSystem.playMetalImpact(pos, 'scare');
        pulseShake(0.3 * scale, 240);
      },
    },
    {
      id: 'r06_panel_sparks',
      roomId: 6,
      title: 'Electrical Panel Sparks',
      category: 'environmental',
      weight: 2.5,
      position: [5.1, 1.45, -70.0],
      execute: (pos) => {
        audioSystem.playRadioTransmission(pos, 'scare');
        triggerBriefRoomFlicker(6, 420);
      },
    },
    {
      id: 'r06_metal_drag',
      roomId: 6,
      title: 'Metal Dragging Sound (Suspense)',
      category: 'suspense',
      weight: 2.5,
      position: [0, 0.5, -76.5],
      execute: (pos) => {
        audioSystem.playWallScratch(pos);
      },
    },
    {
      id: 'r06_distant_door_slam',
      roomId: 6,
      title: 'Distant Door Slam',
      category: 'cinematic',
      weight: 1.5,
      position: [0, 1.5, -77.8],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.36 * scale, 280);
      },
    },
  ],

  // ROOM 07 — MORGUE (Very High; corpse sit-up stays separate one-time controlled event!)
  7: [
    {
      id: 'r07_drawer_opens',
      roomId: 7,
      title: 'Metal Morgue Drawer Opens',
      category: 'environmental',
      weight: 3,
      position: [4.8, 0.9, -85.1],
      execute: (pos) => {
        audioSystem.playDoorCreak(pos);
        audioSystem.playMetalImpact(pos, 'env');
        useGameStore.getState().updateEnvState({ morgueDrawerOpen: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ morgueDrawerOpen: false }), 4500);
      },
    },
    {
      id: 'r07_table_creak',
      roomId: 7,
      title: 'Examination Table Creaks',
      category: 'audio',
      weight: 3,
      position: [0, 0.9, -85.0],
      execute: (pos) => {
        audioSystem.playMorgueRumble(pos);
      },
    },
    {
      id: 'r07_sheet_shift',
      roomId: 7,
      title: 'Covered Body Sheet Rustles',
      category: 'environmental',
      weight: 2.5,
      position: [-2.6, 1.0, -85.0],
      execute: (pos) => {
        audioSystem.playClothRustle(pos);
      },
    },
    {
      id: 'r07_fridge_stops',
      roomId: 7,
      title: 'Refrigeration Machinery Stops (Suspense)',
      category: 'suspense',
      weight: 3,
      position: [4.9, 1.4, -84.0],
      subtitle: 'The morgue refrigeration hum suddenly cut out...',
      execute: () => {
        audioSystem.silenceForTension(1800);
      },
    },
    {
      id: 'r07_corpse_one_time',
      roomId: 7,
      title: 'Morgue Corpse Sit-Up (One-Time)',
      category: 'cinematic',
      weight: 1,
      position: [-2.6, 1.1, -85.0],
      execute: () => {
        // Strictly delegates to existing one-time controlled MorgueSetpiece event (never repeats!)
        const st = useGameStore.getState();
        if (!st.morgueCorpseTriggered && !st.morgueCorpseActive) {
          st.triggerMorgueCorpseEvent();
        }
      },
    },
  ],

  // ROOM 08 — CHAPEL (Medium)
  8: [
    {
      id: 'r08_church_bell',
      roomId: 8,
      title: 'Church Bell Rings',
      category: 'audio',
      weight: 3,
      position: [0, 3.2, -102.5],
      execute: (pos) => {
        audioSystem.playChapelChant(pos);
        audioSystem.playMetalImpact(pos, 'env');
      },
    },
    {
      id: 'r08_candles_out',
      roomId: 8,
      title: 'Candle Flames Extinguish',
      category: 'environmental',
      weight: 2.5,
      position: [0, 1.3, -102.5],
      subtitle: 'A cold draft snuffed out the altar candles.',
      execute: (pos) => {
        audioSystem.playClothRustle(pos);
        useGameStore.getState().updateEnvState({ candlesOut: true });
        window.setTimeout(() => useGameStore.getState().updateEnvState({ candlesOut: false }), 5000);
      },
    },
    {
      id: 'r08_bench_creak',
      roomId: 8,
      title: 'Wooden Bench Creaks',
      category: 'suspense',
      weight: 3,
      position: [-3.1, 0.5, -98.0],
      execute: (pos) => {
        audioSystem.playDoorCreak(pos);
      },
    },
    {
      id: 'r08_distorted_chant',
      roomId: 8,
      title: 'Distant Distorted Chanting',
      category: 'audio',
      weight: 2.5,
      position: [0, 2.0, -103.5],
      execute: (pos) => {
        audioSystem.playChapelChant(pos);
      },
    },
    {
      id: 'r08_metal_impact',
      roomId: 8,
      title: 'Sudden Metallic Impact',
      category: 'cinematic',
      weight: 1.5,
      position: [3.1, 1.2, -98.0],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.28 * scale, 220);
      },
    },
  ],

  // ROOM 09 — ARCHIVE (High)
  9: [
    {
      id: 'r09_cabinet_slam',
      roomId: 9,
      title: 'Filing Cabinet Slams',
      category: 'environmental',
      weight: 3,
      position: [-3.4, 1.3, -110.5],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.32 * scale, 240);
      },
    },
    {
      id: 'r09_radio_activates',
      roomId: 9,
      title: 'Old Radio Activates',
      category: 'audio',
      weight: 3,
      position: [-3.4, 1.2, -109.7],
      execute: (pos) => {
        audioSystem.playRadioTransmission(pos, 'scare');
      },
    },
    {
      id: 'r09_papers_fall',
      roomId: 9,
      title: 'Papers Fall From Shelves',
      category: 'environmental',
      weight: 2.5,
      position: [3.4, 1.5, -115.5],
      execute: (pos) => {
        audioSystem.playClothRustle(pos);
      },
    },
    {
      id: 'r09_typewriter',
      roomId: 9,
      title: 'Typewriter Starts Typing (Suspense)',
      category: 'suspense',
      weight: 2.5,
      position: [3.4, 1.15, -110.5],
      execute: (pos) => {
        audioSystem.playKnocking(pos);
      },
    },
    {
      id: 'r09_shelf_footsteps',
      roomId: 9,
      title: 'Footsteps Between Shelves',
      category: 'cinematic',
      weight: 2,
      position: [-3.2, 0.8, -115.5],
      execute: (pos) => {
        audioSystem.startApproachingFootsteps(pos, getPlayerPosTuple(), 4, false, true);
      },
    },
  ],

  // ROOM 10 — FINAL CORRIDOR (Extreme)
  10: [
    {
      id: 'r10_rapid_footsteps',
      roomId: 10,
      title: 'Footsteps Rapidly Approach',
      category: 'audio',
      weight: 3,
      execute: (pos) => {
        audioSystem.startApproachingFootsteps(pos, getPlayerPosTuple(), 5, true, false);
      },
    },
    {
      id: 'r10_distant_doors_slam',
      roomId: 10,
      title: 'Distant Doors Slam',
      category: 'environmental',
      weight: 3,
      position: [0, 1.6, -120.2],
      execute: (pos, scale) => {
        audioSystem.playAudioScareImpact('door_slam', pos);
        pulseShake(0.38 * scale, 280);
      },
    },
    {
      id: 'r10_lights_sequence',
      roomId: 10,
      title: 'Lights Flicker in Sequence',
      category: 'environmental',
      weight: 2.5,
      execute: () => {
        triggerBriefRoomFlicker(10, 460);
      },
    },
    {
      id: 'r10_deep_rumbling',
      roomId: 10,
      title: 'Deep Atmospheric Rumbling',
      category: 'audio',
      weight: 2.5,
      position: [0, 1.4, -134.0],
      execute: (pos) => {
        audioSystem.playMorgueRumble(pos);
      },
    },
    {
      id: 'r10_complete_silence',
      roomId: 10,
      title: 'Sudden Complete Silence (Suspense)',
      category: 'suspense',
      weight: 2.5,
      execute: () => {
        audioSystem.silenceForTension(2200);
        audioSystem.playHeartbeat(0.5);
      },
    },
    {
      id: 'r10_intense_cinematic',
      roomId: 10,
      title: 'Intense Cinematic Audio Event',
      category: 'cinematic',
      weight: 1.5,
      execute: (pos, scale) => {
        audioSystem.silenceForTension(700);
        window.setTimeout(() => {
          audioSystem.playAudioScareImpact('final_impact', pos);
          pulseShake(0.45 * scale, 360);
        }, 650);
      },
    },
  ],
};

/**
 * Centralized RandomHorrorDirector:
 * Monitors player room, exploration duration, cooldowns, and scare history inside the
 * existing game loop (ZERO uncontrolled setInterval calls).
 */
class RandomHorrorDirectorImpl {
  private config: RandomDirectorConfig = { ...DEFAULT_CONFIG };
  private trackedRoom: RoomId = 1;
  private roomEnteredAt = 0;
  private lastScareAt = 0;
  private nextEligibleAt = 0;
  private roomScareCounts: Partial<Record<RoomId, number>> = {};
  private recentIds: string[] = [];
  private recentCategories: RandomScareCategory[] = [];
  private lastEventTitle: string | null = null;

  public reset(): void {
    const now = Date.now();
    this.trackedRoom = useGameStore.getState().currentLevel;
    this.roomEnteredAt = now;
    this.lastScareAt = 0;
    this.roomScareCounts = {};
    this.recentIds = [];
    this.recentCategories = [];
    this.lastEventTitle = null;
    this.scheduleNextWindow(now, this.trackedRoom, true);
  }

  public getRoomEvents(roomId: RoomId): RandomScareEvent[] {
    return ROOM_SCARE_CATALOG[roomId] ?? [];
  }

  public getDebugSnapshot(now = Date.now()) {
    const roomCount = this.roomScareCounts[this.trackedRoom] ?? 0;
    const roomMax = ROOM_SCARE_DISTRIBUTION[this.trackedRoom].maxScares;
    return {
      room: this.trackedRoom,
      intensity: ROOM_SCARE_DISTRIBUTION[this.trackedRoom].level,
      exploredSec: Math.max(0, Math.round((now - this.roomEnteredAt) / 1000)),
      nextInSec: Math.max(0, Math.round((this.nextEligibleAt - now) / 1000)),
      roomCount,
      roomMax,
      lastEvent: this.lastEventTitle ?? 'None',
    };
  }

  private scheduleNextWindow(now: number, roomId: RoomId, isRoomEntry: boolean): void {
    const state = useGameStore.getState();
    const profile = ROOM_SCARE_DISTRIBUTION[roomId];
    const freqMult =
      state.settings.scareFrequency === 'low'
        ? 1.45
        : state.settings.scareFrequency === 'high'
          ? 0.72
          : 1.0;

    if (isRoomEntry) {
      // Never trigger immediately upon entering a room: enforce >=20s grace + random jitter
      const jitter = 6_000 + Math.random() * 24_000;
      this.nextEligibleAt = now + this.config.minExplorationMs + jitter * profile.intervalScale * freqMult;
      return;
    }

    const span = this.config.maxIntervalMs - this.config.minIntervalMs;
    const rawDelay = this.config.minIntervalMs + Math.random() * span;
    const scaled = Math.max(this.config.minCooldownMs, rawDelay * profile.intervalScale * freqMult);
    this.nextEligibleAt = now + scaled;
  }

  /** Called from the existing single game loop tick (never via uncontrolled setInterval) */
  public tick(now: number): void {
    const state = useGameStore.getState();

    // Never trigger when disabled, paused, transitioning, reading, solving puzzles, collecting keys, or during active scares
    if (
      !state.settings.randomScaresEnabled ||
      state.phase !== 'playing' ||
      state.inspectedDocument ||
      state.activePuzzleId ||
      state.showJournal ||
      state.showSettings ||
      state.stageTransition ||
      state.keyNotification ||
      state.activeScare ||
      state.morgueCorpseActive
    ) {
      return;
    }

    // Track room changes and enforce initial exploration grace period
    if (state.currentLevel !== this.trackedRoom) {
      this.trackedRoom = state.currentLevel;
      this.roomEnteredAt = now;
      this.scheduleNextWindow(now, this.trackedRoom, true);
      return;
    }

    if (this.roomEnteredAt === 0) {
      this.roomEnteredAt = now;
      this.scheduleNextWindow(now, this.trackedRoom, true);
      return;
    }

    // Check minimum exploration time, cooldown, and per-room scare limit
    if (now - this.roomEnteredAt < this.config.minExplorationMs) return;
    if (this.lastScareAt > 0 && now - this.lastScareAt < this.config.minCooldownMs) return;
    if (now < this.nextEligibleAt) return;

    const profile = ROOM_SCARE_DISTRIBUTION[this.trackedRoom];
    const countInRoom = this.roomScareCounts[this.trackedRoom] ?? 0;
    if (countInRoom >= profile.maxScares) return;

    const chosen = this.pickWeightedEvent(this.trackedRoom);
    if (!chosen) {
      this.scheduleNextWindow(now, this.trackedRoom, false);
      return;
    }

    this.executeEvent(chosen, now);
    this.scheduleNextWindow(now, this.trackedRoom, false);
  }

  /** Development-only manual trigger for testing individual room scares */
  public triggerEventById(eventId: string): boolean {
    for (const roomId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as RoomId[]) {
      const found = ROOM_SCARE_CATALOG[roomId].find((ev) => ev.id === eventId);
      if (found) {
        this.executeEvent(found, Date.now());
        return true;
      }
    }
    return false;
  }

  private pickWeightedEvent(roomId: RoomId): RandomScareEvent | null {
    const state = useGameStore.getState();
    const pool = ROOM_SCARE_CATALOG[roomId] ?? [];
    if (pool.length === 0) return null;

    const lastId = this.recentIds[this.recentIds.length - 1];
    const lastTwoSameCat =
      this.recentCategories.length >= 2 &&
      this.recentCategories[this.recentCategories.length - 1] ===
        this.recentCategories[this.recentCategories.length - 2]
        ? this.recentCategories[this.recentCategories.length - 1]
        : null;

    const weighted = pool
      .filter((ev) => {
        // Never repeat the one-time morgue corpse sit-up animation
        if (ev.id === 'r07_corpse_one_time' && state.morgueCorpseTriggered) return false;
        // Never immediately repeat the exact same scare
        if (ev.id === lastId && pool.length > 1) return false;
        // Respect category intensity toggles (0 disables that category)
        if (ev.category === 'audio' && state.settings.audioScareIntensity <= 0.05) return false;
        if (ev.category === 'environmental' && state.settings.envScareIntensity <= 0.05) return false;
        if (ev.category === 'cinematic' && state.settings.cinematicScareIntensity <= 0.05) return false;
        return true;
      })
      .map((ev) => {
        let w = ev.weight;
        if (this.recentIds.includes(ev.id)) w *= 0.25;
        if (lastTwoSameCat && ev.category === lastTwoSameCat) w *= 0.15;
        if (ev.category === 'audio') w *= state.settings.audioScareIntensity;
        if (ev.category === 'environmental') w *= state.settings.envScareIntensity;
        if (ev.category === 'cinematic') w *= state.settings.cinematicScareIntensity;
        return { ev, w: Math.max(0.05, w) };
      });

    if (weighted.length === 0) return null;
    const total = weighted.reduce((sum, item) => sum + item.w, 0);
    let roll = Math.random() * total;
    for (const item of weighted) {
      roll -= item.w;
      if (roll <= 0) return item.ev;
    }
    return weighted[weighted.length - 1].ev;
  }

  private executeEvent(ev: RandomScareEvent, now: number): void {
    const state = useGameStore.getState();
    const px = playerRuntime.position.x;
    const pz = playerRuntime.position.z;
    const lx = playerRuntime.lookDirection.x;
    const lz = playerRuntime.lookDirection.z;

    const pos: [number, number, number] = ev.position ?? [
      px - lx * (3.2 + Math.random() * 2.0) + (Math.random() - 0.5) * 1.4,
      1.5,
      pz - lz * (3.2 + Math.random() * 2.0) + (Math.random() - 0.5) * 1.4,
    ];

    const intensityScale =
      ev.category === 'audio'
        ? state.settings.audioScareIntensity
        : ev.category === 'environmental'
          ? state.settings.envScareIntensity
          : ev.category === 'cinematic'
            ? state.settings.cinematicScareIntensity
            : 0.7;

    ev.execute(pos, intensityScale);

    if (ev.subtitle) {
      state.showSubtitle(ev.subtitle, undefined, 3200);
    }

    this.lastScareAt = now;
    this.lastEventTitle = `${ev.title} (${ev.category})`;
    if (ev.category !== 'suspense') {
      this.roomScareCounts[ev.roomId] = (this.roomScareCounts[ev.roomId] ?? 0) + 1;
    }
    this.recentIds.push(ev.id);
    if (this.recentIds.length > 6) this.recentIds.shift();
    this.recentCategories.push(ev.category);
    if (this.recentCategories.length > 4) this.recentCategories.shift();
  }
}

export const randomHorrorDirector = new RandomHorrorDirectorImpl();
