import { getRoomTheme } from '../data/roomThemes';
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
 * - Reads directly from the centralized 13-room ROOM_THEMES registry.
 * - Deep shadows, distinct room-specific ambient moods, atmospheric fog, and limited light sources.
 * - Flashlight serves as the crisp primary exploration tool so every clue & puzzle stays navigable.
 * - No prolonged full-screen blackouts; brief localized fixture flickers only.
 */
class LightingControllerImpl {
  public getProfile(roomId: RoomId): RoomLightingProfile {
    const { lighting } = getRoomTheme(roomId);
    return {
      fogColor: lighting.fogColor,
      fogDensity: lighting.fogDensity,
      ambientIntensity: lighting.ambientIntensity,
      ambientColor: lighting.ambientColor,
      hemiSkyColor: lighting.hemiSkyColor,
      hemiGroundColor: lighting.hemiGroundColor,
      hemiIntensity: lighting.hemiIntensity,
    };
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
