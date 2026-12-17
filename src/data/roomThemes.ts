import { RoomId } from '../types/horror';

export type WallSurfaceStyle =
  | 'steel_lobby'
  | 'clinical_tile'
  | 'mirror_panels'
  | 'nursery_wallpaper'
  | 'biohazard_lab'
  | 'rusted_boiler'
  | 'morgue_steel'
  | 'vhs_concrete'
  | 'gothic_chapel'
  | 'library_wood'
  | 'decayed_plaster'
  | 'void_obsidian'
  | 'basalt_curse';

export type FloorSurfaceStyle =
  | 'wet_slate_checker'
  | 'clinical_linoleum'
  | 'obsidian_terrazzo'
  | 'worn_nursery_wood'
  | 'surgical_grate'
  | 'grimy_concrete'
  | 'frosted_morgue_tile'
  | 'damp_indigo_tile'
  | 'cathedral_marble'
  | 'sepia_parquet'
  | 'splintered_oak'
  | 'void_mirror_floor'
  | 'ritual_basalt';

export type CeilingSurfaceStyle =
  | 'recessed_grid'
  | 'fluorescent_louver'
  | 'dark_coffered'
  | 'stained_plaster'
  | 'steel_gantry'
  | 'exposed_pipes'
  | 'freezer_ducts'
  | 'dark_concrete'
  | 'gothic_timber'
  | 'coffered_study'
  | 'rotting_joists'
  | 'void_abyss'
  | 'cavern_stone';

export interface RoomTheme {
  id: RoomId;
  themeName: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    trim: string;
    wallTop: string;
    wallMid: string;
    wallBottom: string;
    floorBase: string;
    floorAlt: string;
    ceilingBase: string;
    ceilingTile: string;
  };
  surfaces: {
    wall: WallSurfaceStyle;
    floor: FloorSurfaceStyle;
    ceiling: CeilingSurfaceStyle;
    wallRoughness: number;
    wallMetalness: number;
    floorRoughness: number;
    floorMetalness: number;
  };
  lighting: {
    fogColor: string;
    fogDensity: number;
    ambientColor: string;
    ambientIntensity: number;
    hemiSkyColor: string;
    hemiGroundColor: string;
    hemiIntensity: number;
    fixtureColor: string;
    fixtureIntensity: number;
    fixtureDistance: number;
    accentGlowColor: string;
    accentGlowIntensity: number;
  };
  particles: {
    color: string;
    size: number;
    opacity: number;
    driftSpeed: number;
    riseSpeed: number;
  };
  ambience: {
    baseFreq: number;
    harmonicFreq: number;
    filterCutoff: number;
  };
}

/**
 * Centralized 13-Room Psychological Horror Theme Registry.
 * Each room has a distinct color palette, architectural surface style, lighting mood,
 * particle tint, and ambient drone profile while preserving established room stories & gameplay.
 */
export const ROOM_THEMES: Record<RoomId, RoomTheme> = {
  // ROOM 01 — THE RECEPTION: Cold Steel Blue / Desolate Intake Grey
  1: {
    id: 1,
    themeName: 'Cold Steel Intake',
    palette: {
      primary: '#4f6d82',
      secondary: '#26323b',
      accent: '#7aa6c2',
      trim: '#354856',
      wallTop: '#162028',
      wallMid: '#24323d',
      wallBottom: '#131a20',
      floorBase: '#171f26',
      floorAlt: '#212b33',
      ceilingBase: '#0f1419',
      ceilingTile: '#1b232b',
    },
    surfaces: {
      wall: 'steel_lobby',
      floor: 'wet_slate_checker',
      ceiling: 'recessed_grid',
      wallRoughness: 0.78,
      wallMetalness: 0.14,
      floorRoughness: 0.28,
      floorMetalness: 0.24,
    },
    lighting: {
      fogColor: '#060a0e',
      fogDensity: 0.062,
      ambientColor: '#56748a',
      ambientIntensity: 0.2,
      hemiSkyColor: '#7395ad',
      hemiGroundColor: '#12181f',
      hemiIntensity: 0.17,
      fixtureColor: '#8eb8d4',
      fixtureIntensity: 1.75,
      fixtureDistance: 13,
      accentGlowColor: '#5c9ec2',
      accentGlowIntensity: 0.9,
    },
    particles: {
      color: '#9ec0d6',
      size: 0.042,
      opacity: 0.42,
      driftSpeed: 0.35,
      riseSpeed: 0.02,
    },
    ambience: { baseFreq: 34, harmonicFreq: 51.3, filterCutoff: 98 },
  },

  // ROOM 02 — THE PATIENT WARD: Clinical Cyan / Cold White
  2: {
    id: 2,
    themeName: 'Clinical Cyan Ward',
    palette: {
      primary: '#4da8a8',
      secondary: '#20383a',
      accent: '#9ee6e6',
      trim: '#356063',
      wallTop: '#182b2d',
      wallMid: '#284547',
      wallBottom: '#142224',
      floorBase: '#1d2b2c',
      floorAlt: '#273a3b',
      ceilingBase: '#101b1c',
      ceilingTile: '#203133',
    },
    surfaces: {
      wall: 'clinical_tile',
      floor: 'clinical_linoleum',
      ceiling: 'fluorescent_louver',
      wallRoughness: 0.55,
      wallMetalness: 0.12,
      floorRoughness: 0.3,
      floorMetalness: 0.18,
    },
    lighting: {
      fogColor: '#050c0d',
      fogDensity: 0.064,
      ambientColor: '#568d8f',
      ambientIntensity: 0.19,
      hemiSkyColor: '#7bc4c7',
      hemiGroundColor: '#0f1b1c',
      hemiIntensity: 0.16,
      fixtureColor: '#98e0e0',
      fixtureIntensity: 1.75,
      fixtureDistance: 13,
      accentGlowColor: '#66d1d1',
      accentGlowIntensity: 0.95,
    },
    particles: {
      color: '#b4e8e8',
      size: 0.04,
      opacity: 0.38,
      driftSpeed: 0.3,
      riseSpeed: 0.015,
    },
    ambience: { baseFreq: 36.7, harmonicFreq: 55.0, filterCutoff: 112 },
  },

  // ROOM 03 — THE MIRROR ROOM: Sickly Green / Institutional Yellow
  3: {
    id: 3,
    themeName: 'Sickly Reflection Hall',
    palette: {
      primary: '#5d8a52',
      secondary: '#283622',
      accent: '#b4c968',
      trim: '#405434',
      wallTop: '#182417',
      wallMid: '#283b24',
      wallBottom: '#141e13',
      floorBase: '#172116',
      floorAlt: '#222f1e',
      ceilingBase: '#10170f',
      ceilingTile: '#1d291a',
    },
    surfaces: {
      wall: 'mirror_panels',
      floor: 'obsidian_terrazzo',
      ceiling: 'dark_coffered',
      wallRoughness: 0.62,
      wallMetalness: 0.22,
      floorRoughness: 0.22,
      floorMetalness: 0.32,
    },
    lighting: {
      fogColor: '#060b06',
      fogDensity: 0.065,
      ambientColor: '#5c7d4d',
      ambientIntensity: 0.18,
      hemiSkyColor: '#84a668',
      hemiGroundColor: '#10170e',
      hemiIntensity: 0.16,
      fixtureColor: '#a8cc78',
      fixtureIntensity: 1.7,
      fixtureDistance: 13,
      accentGlowColor: '#8eb85c',
      accentGlowIntensity: 0.9,
    },
    particles: {
      color: '#bdd48a',
      size: 0.044,
      opacity: 0.42,
      driftSpeed: 0.42,
      riseSpeed: 0.025,
    },
    ambience: { baseFreq: 32.7, harmonicFreq: 49.0, filterCutoff: 105 },
  },

  // ROOM 04 — THE NURSERY: Faded Purple / Dusty Pink
  4: {
    id: 4,
    themeName: 'Faded Pastel Nursery',
    palette: {
      primary: '#875c82',
      secondary: '#362335',
      accent: '#d18cb8',
      trim: '#543852',
      wallTop: '#241826',
      wallMid: '#3a263c',
      wallBottom: '#1c131d',
      floorBase: '#241c21',
      floorAlt: '#30252c',
      ceilingBase: '#181219',
      ceilingTile: '#261d28',
    },
    surfaces: {
      wall: 'nursery_wallpaper',
      floor: 'worn_nursery_wood',
      ceiling: 'stained_plaster',
      wallRoughness: 0.88,
      wallMetalness: 0.04,
      floorRoughness: 0.65,
      floorMetalness: 0.06,
    },
    lighting: {
      fogColor: '#0c070c',
      fogDensity: 0.066,
      ambientColor: '#805b7c',
      ambientIntensity: 0.18,
      hemiSkyColor: '#ad7ba6',
      hemiGroundColor: '#1a1119',
      hemiIntensity: 0.16,
      fixtureColor: '#d496bf',
      fixtureIntensity: 1.65,
      fixtureDistance: 13,
      accentGlowColor: '#b86ca8',
      accentGlowIntensity: 0.95,
    },
    particles: {
      color: '#e0b0cf',
      size: 0.048,
      opacity: 0.44,
      driftSpeed: 0.28,
      riseSpeed: 0.03,
    },
    ambience: { baseFreq: 38.9, harmonicFreq: 58.3, filterCutoff: 118 },
  },

  // ROOM 05 — THE OPERATING ROOM: Experimental Blood Red / Clinical Black
  5: {
    id: 5,
    themeName: 'Crimson Surgical Theater',
    palette: {
      primary: '#8f2424',
      secondary: '#1c1012',
      accent: '#d94545',
      trim: '#4a181a',
      wallTop: '#170d0e',
      wallMid: '#261416',
      wallBottom: '#11090a',
      floorBase: '#141214',
      floorAlt: '#1e1618',
      ceilingBase: '#0d090a',
      ceilingTile: '#181113',
    },
    surfaces: {
      wall: 'biohazard_lab',
      floor: 'surgical_grate',
      ceiling: 'steel_gantry',
      wallRoughness: 0.58,
      wallMetalness: 0.28,
      floorRoughness: 0.34,
      floorMetalness: 0.38,
    },
    lighting: {
      fogColor: '#0b0405',
      fogDensity: 0.064,
      ambientColor: '#7d3a3c',
      ambientIntensity: 0.19,
      hemiSkyColor: '#a64d50',
      hemiGroundColor: '#170a0b',
      hemiIntensity: 0.16,
      fixtureColor: '#d46868',
      fixtureIntensity: 1.8,
      fixtureDistance: 13,
      accentGlowColor: '#c92a2a',
      accentGlowIntensity: 1.15,
    },
    particles: {
      color: '#d97373',
      size: 0.045,
      opacity: 0.45,
      driftSpeed: 0.45,
      riseSpeed: 0.035,
    },
    ambience: { baseFreq: 30.9, harmonicFreq: 46.2, filterCutoff: 88 },
  },

  // ROOM 06 — THE BASEMENT: Gritty Rust Orange / Industrial Brown
  6: {
    id: 6,
    themeName: 'Rusted Boiler Tunnels',
    palette: {
      primary: '#a35628',
      secondary: '#2b1b12',
      accent: '#e08543',
      trim: '#59331b',
      wallTop: '#21150f',
      wallMid: '#362216',
      wallBottom: '#180f0a',
      floorBase: '#1c1511',
      floorAlt: '#261c16',
      ceilingBase: '#120c09',
      ceilingTile: '#1f1510',
    },
    surfaces: {
      wall: 'rusted_boiler',
      floor: 'grimy_concrete',
      ceiling: 'exposed_pipes',
      wallRoughness: 0.86,
      wallMetalness: 0.36,
      floorRoughness: 0.62,
      floorMetalness: 0.22,
    },
    lighting: {
      fogColor: '#0d0704',
      fogDensity: 0.074,
      ambientColor: '#825030',
      ambientIntensity: 0.16,
      hemiSkyColor: '#a8693e',
      hemiGroundColor: '#1a0f09',
      hemiIntensity: 0.14,
      fixtureColor: '#e08d4f',
      fixtureIntensity: 1.75,
      fixtureDistance: 13,
      accentGlowColor: '#d96f29',
      accentGlowIntensity: 1.1,
    },
    particles: {
      color: '#e09a63',
      size: 0.05,
      opacity: 0.48,
      driftSpeed: 0.5,
      riseSpeed: 0.04,
    },
    ambience: { baseFreq: 29.1, harmonicFreq: 43.7, filterCutoff: 82 },
  },

  // ROOM 07 — THE MORGUE: Lifeless Ice Blue / Cold Charcoal
  7: {
    id: 7,
    themeName: 'Cryogenic Ice Morgue',
    palette: {
      primary: '#467fa3',
      secondary: '#17222b',
      accent: '#8cd3fa',
      trim: '#2f4e63',
      wallTop: '#121e28',
      wallMid: '#1e3040',
      wallBottom: '#0e1720',
      floorBase: '#121b22',
      floorAlt: '#1b2833',
      ceilingBase: '#0b1217',
      ceilingTile: '#15222c',
    },
    surfaces: {
      wall: 'morgue_steel',
      floor: 'frosted_morgue_tile',
      ceiling: 'freezer_ducts',
      wallRoughness: 0.44,
      wallMetalness: 0.45,
      floorRoughness: 0.24,
      floorMetalness: 0.32,
    },
    lighting: {
      fogColor: '#040a10',
      fogDensity: 0.07,
      ambientColor: '#4a7a99',
      ambientIntensity: 0.17,
      hemiSkyColor: '#6da8cc',
      hemiGroundColor: '#0a141c',
      hemiIntensity: 0.15,
      fixtureColor: '#8ccdf2',
      fixtureIntensity: 1.75,
      fixtureDistance: 13,
      accentGlowColor: '#5cb8eb',
      accentGlowIntensity: 1.0,
    },
    particles: {
      color: '#a8dcf7',
      size: 0.042,
      opacity: 0.46,
      driftSpeed: 0.26,
      riseSpeed: -0.02,
    },
    ambience: { baseFreq: 35.5, harmonicFreq: 53.2, filterCutoff: 115 },
  },

  // ROOM 08 — THE RING: Nostalgic Indigo / Cold VHS Static Grey (preserves Ring TV darkness!)
  8: {
    id: 8,
    themeName: 'Indigo Broadcast Ward',
    palette: {
      primary: '#4c588f',
      secondary: '#161926',
      accent: '#8b9be0',
      trim: '#2e3654',
      wallTop: '#121524',
      wallMid: '#1e2338',
      wallBottom: '#0e101c',
      floorBase: '#111420',
      floorAlt: '#191d2e',
      ceilingBase: '#0a0c14',
      ceilingTile: '#141726',
    },
    surfaces: {
      wall: 'vhs_concrete',
      floor: 'damp_indigo_tile',
      ceiling: 'dark_concrete',
      wallRoughness: 0.76,
      wallMetalness: 0.16,
      floorRoughness: 0.26,
      floorMetalness: 0.25,
    },
    lighting: {
      fogColor: '#04060d',
      fogDensity: 0.078,
      ambientColor: '#364266',
      ambientIntensity: 0.1,
      hemiSkyColor: '#4c5c8a',
      hemiGroundColor: '#070912',
      hemiIntensity: 0.1,
      fixtureColor: '#7c8fd4',
      fixtureIntensity: 1.1,
      fixtureDistance: 11,
      accentGlowColor: '#6678cc',
      accentGlowIntensity: 0.8,
    },
    particles: {
      color: '#9aa7db',
      size: 0.038,
      opacity: 0.36,
      driftSpeed: 0.52,
      riseSpeed: 0.01,
    },
    ambience: { baseFreq: 30.0, harmonicFreq: 60.0, filterCutoff: 90 },
  },

  // ROOM 09 — THE CHAPEL: Sacrilegious Deep Red / Burnished Gold
  9: {
    id: 9,
    themeName: 'Crimson & Gold Sanctuary',
    palette: {
      primary: '#8c2828',
      secondary: '#261410',
      accent: '#d9a441',
      trim: '#7a5923',
      wallTop: '#241212',
      wallMid: '#361b19',
      wallBottom: '#1a0d0c',
      floorBase: '#1a1210',
      floorAlt: '#291c18',
      ceilingBase: '#140c0a',
      ceilingTile: '#211411',
    },
    surfaces: {
      wall: 'gothic_chapel',
      floor: 'cathedral_marble',
      ceiling: 'gothic_timber',
      wallRoughness: 0.8,
      wallMetalness: 0.14,
      floorRoughness: 0.32,
      floorMetalness: 0.2,
    },
    lighting: {
      fogColor: '#0d0605',
      fogDensity: 0.066,
      ambientColor: '#874c36',
      ambientIntensity: 0.17,
      hemiSkyColor: '#b36b46',
      hemiGroundColor: '#1a0c0a',
      hemiIntensity: 0.15,
      fixtureColor: '#e3a852',
      fixtureIntensity: 1.7,
      fixtureDistance: 13,
      accentGlowColor: '#cc3322',
      accentGlowIntensity: 1.1,
    },
    particles: {
      color: '#f0be6a',
      size: 0.048,
      opacity: 0.48,
      driftSpeed: 0.3,
      riseSpeed: 0.05,
    },
    ambience: { baseFreq: 32.7, harmonicFreq: 49.0, filterCutoff: 102 },
  },

  // ROOM 10 — THE ARCHIVE: Forgotten Dark Green / Antique Sepia
  10: {
    id: 10,
    themeName: 'Emerald & Sepia Archive',
    palette: {
      primary: '#3c6348',
      secondary: '#241d15',
      accent: '#c4a46c',
      trim: '#4f3e2a',
      wallTop: '#142119',
      wallMid: '#1f3326',
      wallBottom: '#17130e',
      floorBase: '#211a12',
      floorAlt: '#2e2419',
      ceilingBase: '#121410',
      ceilingTile: '#1d2119',
    },
    surfaces: {
      wall: 'library_wood',
      floor: 'sepia_parquet',
      ceiling: 'coffered_study',
      wallRoughness: 0.82,
      wallMetalness: 0.08,
      floorRoughness: 0.56,
      floorMetalness: 0.1,
    },
    lighting: {
      fogColor: '#070a07',
      fogDensity: 0.068,
      ambientColor: '#5c7356',
      ambientIntensity: 0.17,
      hemiSkyColor: '#859670',
      hemiGroundColor: '#17130d',
      hemiIntensity: 0.15,
      fixtureColor: '#d1b57b',
      fixtureIntensity: 1.65,
      fixtureDistance: 13,
      accentGlowColor: '#569c6a',
      accentGlowIntensity: 0.9,
    },
    particles: {
      color: '#d9c396',
      size: 0.046,
      opacity: 0.44,
      driftSpeed: 0.25,
      riseSpeed: 0.02,
    },
    ambience: { baseFreq: 34.6, harmonicFreq: 51.9, filterCutoff: 96 },
  },

  // ROOM 11 — THE CONJURING: MISS ME: Claustrophobic Dirty Beige / Aged Ochre (preserves flashlight reveal darkness!)
  11: {
    id: 11,
    themeName: 'Decayed Ochre Chamber',
    palette: {
      primary: '#8f7d52',
      secondary: '#262116',
      accent: '#b89e63',
      trim: '#4a3f28',
      wallTop: '#241f15',
      wallMid: '#383020',
      wallBottom: '#1b170f',
      floorBase: '#1b1610',
      floorAlt: '#261f16',
      ceilingBase: '#14110b',
      ceilingTile: '#211c13',
    },
    surfaces: {
      wall: 'decayed_plaster',
      floor: 'splintered_oak',
      ceiling: 'rotting_joists',
      wallRoughness: 0.94,
      wallMetalness: 0.03,
      floorRoughness: 0.78,
      floorMetalness: 0.05,
    },
    lighting: {
      // Kept intentionally dim so flashlight dramatically reveals the crimson "MISS ME" wall
      fogColor: '#070604',
      fogDensity: 0.082,
      ambientColor: '#453c2a',
      ambientIntensity: 0.08,
      hemiSkyColor: '#574c35',
      hemiGroundColor: '#0d0b08',
      hemiIntensity: 0.09,
      fixtureColor: '#a89260',
      fixtureIntensity: 0.9,
      fixtureDistance: 10,
      accentGlowColor: '#8c723c',
      accentGlowIntensity: 0.5,
    },
    particles: {
      color: '#c9b88c',
      size: 0.045,
      opacity: 0.35,
      driftSpeed: 0.22,
      riseSpeed: 0.015,
    },
    ambience: { baseFreq: 27.5, harmonicFreq: 41.2, filterCutoff: 74 },
  },

  // ROOM 12 — THE FINAL CORRIDOR: Surreal Void Violet / Obsidian Black
  12: {
    id: 12,
    themeName: 'Surreal Violet Void',
    palette: {
      primary: '#7846b8',
      secondary: '#140c1f',
      accent: '#b37dff',
      trim: '#462673',
      wallTop: '#120a1c',
      wallMid: '#1f1230',
      wallBottom: '#0c0612',
      floorBase: '#0d0814',
      floorAlt: '#170f24',
      ceilingBase: '#07040c',
      ceilingTile: '#120a1c',
    },
    surfaces: {
      wall: 'void_obsidian',
      floor: 'void_mirror_floor',
      ceiling: 'void_abyss',
      wallRoughness: 0.52,
      wallMetalness: 0.35,
      floorRoughness: 0.16,
      floorMetalness: 0.48,
    },
    lighting: {
      fogColor: '#07030d',
      fogDensity: 0.072,
      ambientColor: '#664394',
      ambientIntensity: 0.16,
      hemiSkyColor: '#8f62c7',
      hemiGroundColor: '#0e0717',
      hemiIntensity: 0.15,
      fixtureColor: '#a978eb',
      fixtureIntensity: 1.75,
      fixtureDistance: 14,
      accentGlowColor: '#9146ff',
      accentGlowIntensity: 1.15,
    },
    particles: {
      color: '#c49eff',
      size: 0.052,
      opacity: 0.54,
      driftSpeed: 0.58,
      riseSpeed: 0.06,
    },
    ambience: { baseFreq: 31.5, harmonicFreq: 47.3, filterCutoff: 126 },
  },

  // ROOM 13 — THE CURSE: Subterranean Crimson / Dark Basalt Grey
  13: {
    id: 13,
    themeName: 'Crimson Abyssal Exit',
    palette: {
      primary: '#a81c28',
      secondary: '#171416',
      accent: '#ff3b4a',
      trim: '#521319',
      wallTop: '#171113',
      wallMid: '#24181b',
      wallBottom: '#120c0e',
      floorBase: '#120f11',
      floorAlt: '#1c1518',
      ceilingBase: '#0a0708',
      ceilingTile: '#140e10',
    },
    surfaces: {
      wall: 'basalt_curse',
      floor: 'ritual_basalt',
      ceiling: 'cavern_stone',
      wallRoughness: 0.84,
      wallMetalness: 0.2,
      floorRoughness: 0.42,
      floorMetalness: 0.24,
    },
    lighting: {
      fogColor: '#090305',
      fogDensity: 0.078,
      ambientColor: '#752932',
      ambientIntensity: 0.12,
      hemiSkyColor: '#99333f',
      hemiGroundColor: '#120608',
      hemiIntensity: 0.12,
      fixtureColor: '#e03a48',
      fixtureIntensity: 1.5,
      fixtureDistance: 14,
      accentGlowColor: '#ff293b',
      accentGlowIntensity: 1.25,
    },
    particles: {
      color: '#ff6673',
      size: 0.054,
      opacity: 0.56,
      driftSpeed: 0.48,
      riseSpeed: 0.08,
    },
    ambience: { baseFreq: 26.0, harmonicFreq: 39.0, filterCutoff: 84 },
  },
};

export function getRoomTheme(roomId: RoomId): RoomTheme {
  return ROOM_THEMES[roomId] ?? ROOM_THEMES[1];
}
