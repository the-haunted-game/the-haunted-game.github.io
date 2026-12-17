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
 * Calibrated Psychological Horror LightingController:
 * - Reads directly from the centralized 13-room ROOM_THEMES registry.
 * - Balanced PBR visibility with selective darkness, shadows, and room-specific atmosphere.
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
