import { RoomId } from '../types/horror';

export interface RoomLightingProfile {
  fogColor: string;
  fogDensity: number;
  ambientIntensity: number;
  ambientColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
}

/**
 * Darker Cinematic Psychological Horror LightingController:
 * - Deep shadows, dim room-specific ambient moods, atmospheric fog, and limited light sources.
 * - Flashlight serves as the crisp primary exploration tool so every clue & puzzle stays navigable.
 * - No prolonged full-screen blackouts; brief localized fixture flickers only.
 */
class LightingControllerImpl {
  private readonly profiles: Record<RoomId, RoomLightingProfile> = {
    1: {
      fogColor: '#060809',
      fogDensity: 0.064,
      ambientIntensity: 0.19,
      ambientColor: '#566868',
      hemiSkyColor: '#697d7e',
      hemiGroundColor: '#121514',
      hemiIntensity: 0.16,
    },
    2: {
      fogColor: '#050808',
      fogDensity: 0.068,
      ambientIntensity: 0.17,
      ambientColor: '#4e615f',
      hemiSkyColor: '#5d7370',
      hemiGroundColor: '#101413',
      hemiIntensity: 0.15,
    },
    3: {
      fogColor: '#05090d',
      fogDensity: 0.064,
      ambientIntensity: 0.18,
      ambientColor: '#4d6678',
      hemiSkyColor: '#648399',
      hemiGroundColor: '#0e1419',
      hemiIntensity: 0.16,
    },
    4: {
      fogColor: '#080706',
      fogDensity: 0.068,
      ambientIntensity: 0.17,
      ambientColor: '#6b6052',
      hemiSkyColor: '#7d7161',
      hemiGroundColor: '#15120f',
      hemiIntensity: 0.15,
    },
    5: {
      fogColor: '#050909',
      fogDensity: 0.062,
      ambientIntensity: 0.2,
      ambientColor: '#57706c',
      hemiSkyColor: '#6f8c87',
      hemiGroundColor: '#141010',
      hemiIntensity: 0.16,
    },
    6: {
      fogColor: '#04090e',
      fogDensity: 0.076,
      ambientIntensity: 0.14,
      ambientColor: '#3c5d70',
      hemiSkyColor: '#4d778f',
      hemiGroundColor: '#0b1116',
      hemiIntensity: 0.13,
    },
    7: {
      fogColor: '#040a0e',
      fogDensity: 0.072,
      ambientIntensity: 0.16,
      ambientColor: '#48687a',
      hemiSkyColor: '#5d8396',
      hemiGroundColor: '#0c1317',
      hemiIntensity: 0.14,
    },
    8: {
      // Room 08 — The Ring (cold CRT observation room)
      fogColor: '#040608',
      fogDensity: 0.078,
      ambientIntensity: 0.095,
      ambientColor: '#2c3d46',
      hemiSkyColor: '#3a525e',
      hemiGroundColor: '#070a0d',
      hemiIntensity: 0.1,
    },
    9: {
      // Room 09 — The Chapel
      fogColor: '#0a0706',
      fogDensity: 0.068,
      ambientIntensity: 0.16,
      ambientColor: '#6e5745',
      hemiSkyColor: '#826752',
      hemiGroundColor: '#16100d',
      hemiIntensity: 0.14,
    },
    10: {
      // Room 10 — The Archive
      fogColor: '#080706',
      fogDensity: 0.07,
      ambientIntensity: 0.17,
      ambientColor: '#635c4e',
      hemiSkyColor: '#786f5f',
      hemiGroundColor: '#14120e',
      hemiIntensity: 0.14,
    },
    11: {
      // Room 11 — The Conjuring: MISS ME (very dark abandoned chamber; flashlight reveals blood writing)
      fogColor: '#040405',
      fogDensity: 0.082,
      ambientIntensity: 0.075,
      ambientColor: '#292226',
      hemiSkyColor: '#30262b',
      hemiGroundColor: '#090708',
      hemiIntensity: 0.09,
    },
    12: {
      // Room 12 — The Final Corridor
      fogColor: '#0c0405',
      fogDensity: 0.074,
      ambientIntensity: 0.15,
      ambientColor: '#784444',
      hemiSkyColor: '#8c5252',
      hemiGroundColor: '#160a0a',
      hemiIntensity: 0.14,
    },
    13: {
      // Room 13 — THE CURSE (Subterranean Forbidden Chamber below Floor -13)
      fogColor: '#060203',
      fogDensity: 0.08,
      ambientIntensity: 0.1,
      ambientColor: '#5c1f22',
      hemiSkyColor: '#6e252a',
      hemiGroundColor: '#0c0405',
      hemiIntensity: 0.11,
    },
  };

  public getProfile(roomId: RoomId): RoomLightingProfile {
    return this.profiles[roomId] || this.profiles[1];
  }

  /**
   * Brief localized fixture flicker (never darkens the whole room for long periods).
   */
  public getFixtureMultiplier(fixtureSeed: number, reducedFlashing: boolean, activeFlicker = false): number {
    if (reducedFlashing) return 0.92;
    const now = performance.now() * 0.004;
    if (activeFlicker) {
      return Math.sin(now * 16 + fixtureSeed) > 0.15 ? 0.85 : 0.25;
    }
    return 0.88 + Math.sin(now + fixtureSeed * 3.7) * 0.08;
  }
}

export const lightingController = new LightingControllerImpl();
