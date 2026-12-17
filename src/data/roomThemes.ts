import { RoomId } from '../types/horror';

export type WallSurfaceStyle =
  | 'reception_green'
  | 'clinical_tile'
  | 'mirror_slate'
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
  | 'stained_lobby_tile'
  | 'clinical_linoleum'
  | 'wet_slate_checker'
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
  | 'acoustic_grid'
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
    accentLightColor: string;
    accentLightIntensity: number;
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
 * Centralized 13-Room Psychological Horror Theme Configuration.
 * Calibrated for Three.js r169 physically-based lighting (decay=1.55, ACESFilmicToneMapping)
 * so every room has realistic visibility, selective shadows, and unmistakable identity.
 */
export const ROOM_THEMES: Record<RoomId, RoomTheme> = {
  // ROOM 01 — THE RECEPTION: Muted Sickly Olive-Charcoal & Aged Fluorescent Horror
  1: {
    id: 1,
    themeName: 'Abandoned Institutional Reception',
    palette: {
      primary: '#4b5746',
      secondary: '#242a21',
      accent: '#8a9470',
      trim: '#2c3329',
      wallTop: '#1c211b',
      wallMid: '#2b3228',
      wallBottom: '#181c17',
      floorBase: '#1b1f1a',
      floorAlt: '#242922',
      ceilingBase: '#141713',
      ceilingTile: '#1f241d',
    },
    surfaces: {
      wall: 'reception_green',
      floor: 'stained_lobby_tile',
      ceiling: 'acoustic_grid',
      wallRoughness: 0.9,
      wallMetalness: 0.04,
      floorRoughness: 0.74,
      floorMetalness: 0.05,
    },
    lighting: {
      fogColor: '#070907',
      fogDensity: 0.064,
      ambientColor: '#515c4d',
      ambientIntensity: 0.17,
      hemiSkyColor: '#667360',
      hemiGroundColor: '#121511',
      hemiIntensity: 0.15,
      fixtureColor: '#b8bfa2',
      fixtureIntensity: 4.8,
      fixtureDistance: 10.5,
      accentLightColor: '#8d967c',
      accentLightIntensity: 2.2,
    },
    particles: {
      color: '#9ea68d',
      size: 0.036,
      opacity: 0.28,
      driftSpeed: 0.28,
      riseSpeed: 0.012,
    },
    ambience: { baseFreq: 34.0, harmonicFreq: 51.3, filterCutoff: 98 },
  },

  // ROOM 02 — THE PATIENT WARD: Muted Cold Slate-Cyan & Deep Shadowed Ward
  2: {
    id: 2,
    themeName: 'Abandoned Clinical Patient Ward',
    palette: {
      primary: '#495f63',
      secondary: '#1e2a2c',
      accent: '#88a6ab',
      trim: '#2c3b3d',
      wallTop: '#1a2426',
      wallMid: '#283638',
      wallBottom: '#161e20',
      floorBase: '#1c2325',
      floorAlt: '#252e30',
      ceilingBase: '#13191a',
      ceilingTile: '#1f282a',
    },
    surfaces: {
      wall: 'clinical_tile',
      floor: 'clinical_linoleum',
      ceiling: 'fluorescent_louver',
      wallRoughness: 0.76,
      wallMetalness: 0.06,
      floorRoughness: 0.76,
      floorMetalness: 0.05,
    },
    lighting: {
      fogColor: '#060a0b',
      fogDensity: 0.065,
      ambientColor: '#4d6166',
      ambientIntensity: 0.17,
      hemiSkyColor: '#637c82',
      hemiGroundColor: '#101517',
      hemiIntensity: 0.15,
      fixtureColor: '#b3c7cc',
      fixtureIntensity: 5.0,
      fixtureDistance: 10.5,
      accentLightColor: '#879fa6',
      accentLightIntensity: 2.4,
    },
    particles: {
      color: '#9eb3b8',
      size: 0.035,
      opacity: 0.26,
      driftSpeed: 0.24,
      riseSpeed: 0.01,
    },
    ambience: { baseFreq: 36.7, harmonicFreq: 55.0, filterCutoff: 112 },
  },

  // ROOM 03 — THE MIRROR ROOM: Deep Steel Blue & Subtle Silver Slate
  3: {
    id: 3,
    themeName: 'Cold Steel Reflection Hall',
    palette: {
      primary: '#425666',
      secondary: '#1b242c',
      accent: '#7c99b0',
      trim: '#2a3845',
      wallTop: '#182129',
      wallMid: '#263340',
      wallBottom: '#141c24',
      floorBase: '#182026',
      floorAlt: '#222d36',
      ceilingBase: '#12181f',
      ceilingTile: '#1d2630',
    },
    surfaces: {
      wall: 'mirror_slate',
      floor: 'wet_slate_checker',
      ceiling: 'dark_coffered',
      wallRoughness: 0.78,
      wallMetalness: 0.14,
      floorRoughness: 0.52,
      floorMetalness: 0.16,
    },
    lighting: {
      fogColor: '#05090e',
      fogDensity: 0.066,
      ambientColor: '#4a6073',
      ambientIntensity: 0.16,
      hemiSkyColor: '#617d94',
      hemiGroundColor: '#0f161c',
      hemiIntensity: 0.14,
      fixtureColor: '#99b4c7',
      fixtureIntensity: 4.8,
      fixtureDistance: 10.5,
      accentLightColor: '#6e8ba3',
      accentLightIntensity: 2.2,
    },
    particles: {
      color: '#93adc2',
      size: 0.036,
      opacity: 0.28,
      driftSpeed: 0.34,
      riseSpeed: 0.016,
    },
    ambience: { baseFreq: 32.7, harmonicFreq: 49.0, filterCutoff: 105 },
  },

  // ROOM 04 — THE NURSERY: Desaturated Dusty Purple & Faded Pink
  4: {
    id: 4,
    themeName: 'Faded Pastel Nursery',
    palette: {
      primary: '#5e485c',
      secondary: '#261c26',
      accent: '#9c7890',
      trim: '#3d2d3c',
      wallTop: '#241b24',
      wallMid: '#362836',
      wallBottom: '#1e161e',
      floorBase: '#241e21',
      floorAlt: '#2e262a',
      ceilingBase: '#1a141a',
      ceilingTile: '#261e26',
    },
    surfaces: {
      wall: 'nursery_wallpaper',
      floor: 'worn_nursery_wood',
      ceiling: 'stained_plaster',
      wallRoughness: 0.9,
      wallMetalness: 0.03,
      floorRoughness: 0.78,
      floorMetalness: 0.04,
    },
    lighting: {
      fogColor: '#0a070a',
      fogDensity: 0.066,
      ambientColor: '#614d5e',
      ambientIntensity: 0.16,
      hemiSkyColor: '#7a6276',
      hemiGroundColor: '#171016',
      hemiIntensity: 0.14,
      fixtureColor: '#bda0b4',
      fixtureIntensity: 4.6,
      fixtureDistance: 10.5,
      accentLightColor: '#917188',
      accentLightIntensity: 2.1,
    },
    particles: {
      color: '#b89db0',
      size: 0.038,
      opacity: 0.28,
      driftSpeed: 0.24,
      riseSpeed: 0.02,
    },
    ambience: { baseFreq: 38.9, harmonicFreq: 58.3, filterCutoff: 118 },
  },

  // ROOM 05 — THE OPERATING ROOM: Restrained Blood Red & Dark Steel
  5: {
    id: 5,
    themeName: 'Crimson Surgical Laboratory',
    palette: {
      primary: '#5e2c2e',
      secondary: '#1a1012',
      accent: '#9e4b4d',
      trim: '#381b1d',
      wallTop: '#1c1113',
      wallMid: '#2b191b',
      wallBottom: '#160d0f',
      floorBase: '#191617',
      floorAlt: '#241c1e',
      ceilingBase: '#120b0c',
      ceilingTile: '#1d1315',
    },
    surfaces: {
      wall: 'biohazard_lab',
      floor: 'surgical_grate',
      ceiling: 'steel_gantry',
      wallRoughness: 0.74,
      wallMetalness: 0.18,
      floorRoughness: 0.64,
      floorMetalness: 0.18,
    },
    lighting: {
      fogColor: '#0a0506',
      fogDensity: 0.066,
      ambientColor: '#61393b',
      ambientIntensity: 0.16,
      hemiSkyColor: '#7a494c',
      hemiGroundColor: '#160b0c',
      hemiIntensity: 0.14,
      fixtureColor: '#bd8484',
      fixtureIntensity: 5.0,
      fixtureDistance: 10.5,
      accentLightColor: '#944a4a',
      accentLightIntensity: 2.3,
    },
    particles: {
      color: '#b57c7c',
      size: 0.036,
      opacity: 0.28,
      driftSpeed: 0.34,
      riseSpeed: 0.024,
    },
    ambience: { baseFreq: 30.9, harmonicFreq: 46.2, filterCutoff: 88 },
  },

  // ROOM 06 — THE BASEMENT: Muted Rust Orange & Dark Brown
  6: {
    id: 6,
    themeName: 'Rusted Boiler Basement',
    palette: {
      primary: '#664129',
      secondary: '#241810',
      accent: '#a36b43',
      trim: '#402718',
      wallTop: '#21160f',
      wallMid: '#332217',
      wallBottom: '#1a110b',
      floorBase: '#1f1712',
      floorAlt: '#291f18',
      ceilingBase: '#160f0b',
      ceilingTile: '#221710',
    },
    surfaces: {
      wall: 'rusted_boiler',
      floor: 'grimy_concrete',
      ceiling: 'exposed_pipes',
      wallRoughness: 0.88,
      wallMetalness: 0.22,
      floorRoughness: 0.8,
      floorMetalness: 0.08,
    },
    lighting: {
      fogColor: '#0b0704',
      fogDensity: 0.072,
      ambientColor: '#63432d',
      ambientIntensity: 0.15,
      hemiSkyColor: '#7d563b',
      hemiGroundColor: '#170e09',
      hemiIntensity: 0.13,
      fixtureColor: '#c28f65',
      fixtureIntensity: 4.8,
      fixtureDistance: 10.5,
      accentLightColor: '#99643d',
      accentLightIntensity: 2.2,
    },
    particles: {
      color: '#b88d69',
      size: 0.038,
      opacity: 0.3,
      driftSpeed: 0.4,
      riseSpeed: 0.028,
    },
    ambience: { baseFreq: 29.1, harmonicFreq: 43.7, filterCutoff: 82 },
  },

  // ROOM 07 — THE MORGUE: Cold Ice Blue & Charcoal
  7: {
    id: 7,
    themeName: 'Cryogenic Ice Morgue',
    palette: {
      primary: '#3f5f73',
      secondary: '#182229',
      accent: '#7ba6bf',
      trim: '#293e4c',
      wallTop: '#17222b',
      wallMid: '#243442',
      wallBottom: '#131c24',
      floorBase: '#172026',
      floorAlt: '#212d36',
      ceilingBase: '#10181f',
      ceilingTile: '#1b2730',
    },
    surfaces: {
      wall: 'morgue_steel',
      floor: 'frosted_morgue_tile',
      ceiling: 'freezer_ducts',
      wallRoughness: 0.64,
      wallMetalness: 0.28,
      floorRoughness: 0.62,
      floorMetalness: 0.14,
    },
    lighting: {
      fogColor: '#050b10',
      fogDensity: 0.068,
      ambientColor: '#486578',
      ambientIntensity: 0.16,
      hemiSkyColor: '#61859c',
      hemiGroundColor: '#0e171f',
      hemiIntensity: 0.14,
      fixtureColor: '#9bc0d4',
      fixtureIntensity: 5.0,
      fixtureDistance: 10.5,
      accentLightColor: '#6f99b3',
      accentLightIntensity: 2.3,
    },
    particles: {
      color: '#95b7cc',
      size: 0.035,
      opacity: 0.28,
      driftSpeed: 0.22,
      riseSpeed: -0.016,
    },
    ambience: { baseFreq: 35.5, harmonicFreq: 53.2, filterCutoff: 115 },
  },

  // ROOM 08 — THE RING: Dark Indigo & Faded Static Grey (intentionally dim for Ring TV sequence)
  8: {
    id: 8,
    themeName: 'Indigo Broadcast Ward',
    palette: {
      primary: '#3d4566',
      secondary: '#151824',
      accent: '#6f7aa8',
      trim: '#262c42',
      wallTop: '#141724',
      wallMid: '#202438',
      wallBottom: '#10131e',
      floorBase: '#141721',
      floorAlt: '#1c202e',
      ceilingBase: '#0e101a',
      ceilingTile: '#171b29',
    },
    surfaces: {
      wall: 'vhs_concrete',
      floor: 'damp_indigo_tile',
      ceiling: 'dark_concrete',
      wallRoughness: 0.82,
      wallMetalness: 0.1,
      floorRoughness: 0.68,
      floorMetalness: 0.1,
    },
    lighting: {
      fogColor: '#04060d',
      fogDensity: 0.076,
      ambientColor: '#363f5e',
      ambientIntensity: 0.11,
      hemiSkyColor: '#48547a',
      hemiGroundColor: '#090b14',
      hemiIntensity: 0.1,
      fixtureColor: '#7582b0',
      fixtureIntensity: 3.0,
      fixtureDistance: 9.5,
      accentLightColor: '#5c6896',
      accentLightIntensity: 1.5,
    },
    particles: {
      color: '#8892b8',
      size: 0.032,
      opacity: 0.24,
      driftSpeed: 0.42,
      riseSpeed: 0.008,
    },
    ambience: { baseFreq: 30.0, harmonicFreq: 60.0, filterCutoff: 90 },
  },

  // ROOM 09 — THE CHAPEL: Deep Crimson & Restrained Antique Gold
  9: {
    id: 9,
    themeName: 'Crimson & Gold Sanctuary',
    palette: {
      primary: '#612b28',
      secondary: '#241411',
      accent: '#a38144',
      trim: '#543f1f',
      wallTop: '#241413',
      wallMid: '#361e1c',
      wallBottom: '#1c100f',
      floorBase: '#1e1614',
      floorAlt: '#291e1b',
      ceilingBase: '#170f0d',
      ceilingTile: '#241714',
    },
    surfaces: {
      wall: 'gothic_chapel',
      floor: 'cathedral_marble',
      ceiling: 'gothic_timber',
      wallRoughness: 0.86,
      wallMetalness: 0.08,
      floorRoughness: 0.66,
      floorMetalness: 0.08,
    },
    lighting: {
      fogColor: '#0b0605',
      fogDensity: 0.068,
      ambientColor: '#664132',
      ambientIntensity: 0.16,
      hemiSkyColor: '#825740',
      hemiGroundColor: '#170d0a',
      hemiIntensity: 0.14,
      fixtureColor: '#c4995c',
      fixtureIntensity: 4.8,
      fixtureDistance: 10.5,
      accentLightColor: '#964636',
      accentLightIntensity: 2.2,
    },
    particles: {
      color: '#bfa16b',
      size: 0.036,
      opacity: 0.3,
      driftSpeed: 0.24,
      riseSpeed: 0.036,
    },
    ambience: { baseFreq: 32.7, harmonicFreq: 49.0, filterCutoff: 102 },
  },

  // ROOM 10 — THE ARCHIVE: Dark Forest Green & Antique Sepia
  10: {
    id: 10,
    themeName: 'Emerald & Sepia Library',
    palette: {
      primary: '#395240',
      secondary: '#241d16',
      accent: '#96825c',
      trim: '#453827',
      wallTop: '#18241c',
      wallMid: '#24362a',
      wallBottom: '#1d1711',
      floorBase: '#211b14',
      floorAlt: '#2b231a',
      ceilingBase: '#151813',
      ceilingTile: '#20241c',
    },
    surfaces: {
      wall: 'library_wood',
      floor: 'sepia_parquet',
      ceiling: 'coffered_study',
      wallRoughness: 0.88,
      wallMetalness: 0.05,
      floorRoughness: 0.74,
      floorMetalness: 0.05,
    },
    lighting: {
      fogColor: '#070a07',
      fogDensity: 0.068,
      ambientColor: '#4e5e48',
      ambientIntensity: 0.16,
      hemiSkyColor: '#69755a',
      hemiGroundColor: '#17130d',
      hemiIntensity: 0.14,
      fixtureColor: '#b5a076',
      fixtureIntensity: 4.6,
      fixtureDistance: 10.5,
      accentLightColor: '#618268',
      accentLightIntensity: 2.1,
    },
    particles: {
      color: '#b0a184',
      size: 0.036,
      opacity: 0.28,
      driftSpeed: 0.22,
      riseSpeed: 0.014,
    },
    ambience: { baseFreq: 34.6, harmonicFreq: 51.9, filterCutoff: 96 },
  },

  // ROOM 11 — THE CONJURING: MISS ME: Dirty Beige & Aged Ochre (kept dark for flashlight MISS ME reveal!)
  11: {
    id: 11,
    themeName: 'Decayed Ochre Chamber',
    palette: {
      primary: '#695e43',
      secondary: '#241f15',
      accent: '#8f7e56',
      trim: '#403624',
      wallTop: '#241f16',
      wallMid: '#332c20',
      wallBottom: '#1c1811',
      floorBase: '#1c1712',
      floorAlt: '#262018',
      ceilingBase: '#16120c',
      ceilingTile: '#211c13',
    },
    surfaces: {
      wall: 'decayed_plaster',
      floor: 'splintered_oak',
      ceiling: 'rotting_joists',
      wallRoughness: 0.94,
      wallMetalness: 0.03,
      floorRoughness: 0.84,
      floorMetalness: 0.04,
    },
    lighting: {
      // Kept intentionally moody so flashlight dramatically reveals the crimson "MISS ME" wall
      fogColor: '#070604',
      fogDensity: 0.078,
      ambientColor: '#453c2b',
      ambientIntensity: 0.1,
      hemiSkyColor: '#544a36',
      hemiGroundColor: '#0e0c08',
      hemiIntensity: 0.09,
      fixtureColor: '#998860',
      fixtureIntensity: 2.8,
      fixtureDistance: 9.5,
      accentLightColor: '#7a6842',
      accentLightIntensity: 1.5,
    },
    particles: {
      color: '#a89c7b',
      size: 0.035,
      opacity: 0.24,
      driftSpeed: 0.18,
      riseSpeed: 0.012,
    },
    ambience: { baseFreq: 27.5, harmonicFreq: 41.2, filterCutoff: 74 },
  },

  // ROOM 12 — THE FINAL CORRIDOR: Deep Violet & Obsidian Black
  12: {
    id: 12,
    themeName: 'Surreal Violet Void',
    palette: {
      primary: '#4f3673',
      secondary: '#140d1f',
      accent: '#8262b0',
      trim: '#352052',
      wallTop: '#140d1f',
      wallMid: '#211533',
      wallBottom: '#0f0917',
      floorBase: '#110c1a',
      floorAlt: '#1a1229',
      ceilingBase: '#0b0712',
      ceilingTile: '#140d1f',
    },
    surfaces: {
      wall: 'void_obsidian',
      floor: 'void_mirror_floor',
      ceiling: 'void_abyss',
      wallRoughness: 0.68,
      wallMetalness: 0.2,
      floorRoughness: 0.42,
      floorMetalness: 0.24,
    },
    lighting: {
      fogColor: '#07040d',
      fogDensity: 0.072,
      ambientColor: '#523b73',
      ambientIntensity: 0.15,
      hemiSkyColor: '#6d5094',
      hemiGroundColor: '#0f081a',
      hemiIntensity: 0.13,
      fixtureColor: '#9173bd',
      fixtureIntensity: 4.8,
      fixtureDistance: 10.5,
      accentLightColor: '#724ca8',
      accentLightIntensity: 2.2,
    },
    particles: {
      color: '#9e85c4',
      size: 0.04,
      opacity: 0.32,
      driftSpeed: 0.46,
      riseSpeed: 0.042,
    },
    ambience: { baseFreq: 31.5, harmonicFreq: 47.3, filterCutoff: 126 },
  },

  // ROOM 13 — THE CURSE: Subterranean Crimson & Dark Basalt Grey
  13: {
    id: 13,
    themeName: 'Crimson Abyssal Exit',
    palette: {
      primary: '#6e242b',
      secondary: '#1a1416',
      accent: '#b03e48',
      trim: '#42161b',
      wallTop: '#1a1315',
      wallMid: '#261b1e',
      wallBottom: '#140e10',
      floorBase: '#171214',
      floorAlt: '#21181b',
      ceilingBase: '#0f0a0c',
      ceilingTile: '#191214',
    },
    surfaces: {
      wall: 'basalt_curse',
      floor: 'ritual_basalt',
      ceiling: 'cavern_stone',
      wallRoughness: 0.88,
      wallMetalness: 0.12,
      floorRoughness: 0.7,
      floorMetalness: 0.12,
    },
    lighting: {
      fogColor: '#0a0406',
      fogDensity: 0.074,
      ambientColor: '#5c282e',
      ambientIntensity: 0.13,
      hemiSkyColor: '#75333b',
      hemiGroundColor: '#14080a',
      hemiIntensity: 0.12,
      fixtureColor: '#b34d56',
      fixtureIntensity: 4.4,
      fixtureDistance: 10.5,
      accentLightColor: '#96353e',
      accentLightIntensity: 2.0,
    },
    particles: {
      color: '#bd666e',
      size: 0.04,
      opacity: 0.34,
      driftSpeed: 0.38,
      riseSpeed: 0.055,
    },
    ambience: { baseFreq: 26.0, harmonicFreq: 39.0, filterCutoff: 84 },
  },
};

export function getRoomTheme(roomId: RoomId): RoomTheme {
  return ROOM_THEMES[roomId] ?? ROOM_THEMES[1];
}
