export type GamePhase = 'intro' | 'loading' | 'transition' | 'playing' | 'paused' | 'ending';

export type RoomId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export type RoomKey =
  | 'room_01'
  | 'room_02'
  | 'room_03'
  | 'room_04'
  | 'room_05'
  | 'room_06'
  | 'room_07'
  | 'room_08'
  | 'room_09'
  | 'room_10'
  | 'room_11'
  | 'room_12'
  | 'room_13';

export function getRoomKey(roomId: RoomId): RoomKey {
  return `room_${roomId.toString().padStart(2, '0')}` as RoomKey;
}

export interface RoomPuzzleProgress {
  roomKey: RoomKey;
  selectedValues: string[];
  unlockedValues: string[];
  codeInput: string;
  attempts: number;
  solved: boolean;
  hintRevealed: boolean;
  hintStep?: number;
}

export type LevelId = RoomId;

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type HorrorIntensity = 'normal' | 'nightmare' | 'extreme';

export type ScareFrequency = 'low' | 'normal' | 'high';

export type RandomScareCategory = 'audio' | 'environmental' | 'cinematic' | 'suspense';

export type MusicIntensityLevel = 1 | 2 | 3 | 4 | 5;

export type ObjectiveState =
  | 'INVESTIGATION'
  | 'PUZZLE_SOLVING'
  | 'KEY_DISCOVERED'
  | 'NEXT_ROOM'
  | 'ROOM_COMPLETED';

export type AudioScareKind =
  | 'footsteps_behind'
  | 'breathing_ear'
  | 'door_creak_slam'
  | 'telephone_ring'
  | 'ceiling_footsteps_crash'
  | 'silence_ear_whisper'
  | 'document_heartbeat'
  | 'radio_static_warning'
  | 'running_behind'
  | 'final_silence_impact'
  | 'metal_drag_impact'
  | 'glass_crack_knock';

export interface ActiveScare {
  id: string;
  roomId: RoomId;
  title: string;
  kind: AudioScareKind;
  startedAt: number;
  duration: number;
  intensity: number;
}

export type DiscoveryCategory = 'essential_clue' | 'optional_hint' | 'secret';

export type PresentationMedium =
  | 'terminal'
  | 'telephone'
  | 'audio_tape'
  | 'wall_inscription'
  | 'metal_plate'
  | 'mirror_reflection'
  | 'child_drawing'
  | 'medical_display'
  | 'electrical_panel'
  | 'carved_symbol'
  | 'hidden_compartment'
  | 'photo'
  | 'record';

export interface InspectableDocument {
  id: string;
  roomId: RoomId;
  title: string;
  subtitle?: string;
  content: string;
  clueSummary: string;
  type: 'photo' | 'record' | 'note' | 'symbol' | 'secret';
  category?: DiscoveryCategory;
  medium?: PresentationMedium;
  haunted?: boolean;
  hauntedRevealed?: boolean;
  isSecret?: boolean;
}

export interface PuzzleDef {
  id: string;
  roomId: RoomId;
  title: string;
  description: string;
  hint: string;
  progressiveHints?: [string, string, string];
  wrongFeedback?: string;
  type: 'code' | 'sequence' | 'choice';
  options?: string[];
  solution: string;
  rewardKeyId: string;
  rewardKeyName: string;
  compartmentLabel: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export interface InteractionPrompt {
  id: string;
  label: string;
  actionText: string;
  locked?: boolean;
  requiredKey?: string;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  envVolume: number;
  scareVolume: number;
  spatialAudio: boolean;
  muted: boolean;
  mouseSensitivity: number;
  graphicsQuality: GraphicsQuality;
  motionIntensity: number;
  horrorIntensity: HorrorIntensity;
  flashlightSensitivity: number;
  reducedFlashing: boolean;
  reducedMotion: boolean;
  fullscreen: boolean;
  forceMobileControls: boolean;
  randomScaresEnabled: boolean;
  scareFrequency: ScareFrequency;
  audioScareIntensity: number;
  envScareIntensity: number;
  cinematicScareIntensity: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  doorId?: string;
}

export interface RoomMetadata {
  id: RoomId;
  code: string;
  name: string;
  subtitle: string;
  atmosphereTag: string;
  objective: string;
  zStart: number;
  zEnd: number;
  keyId: string;
  keyName: string;
  doorId: string;
  puzzleId: string;
  accentColor: string;
}
