import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../store/gameStore';
import { PlayerController } from '../components/Flashlight/PlayerController';
import { DustParticles } from '../components/Interactions/InteractiveProps';
import { TenRoomsWorld } from './TenRoomsWorld';
import { textureGenerator } from '../systems/TextureGenerator';
import { lightingController } from '../systems/LightingController';
import { isMobileDevice, mobileInputController } from '../systems/MobileInputController';
import { getRoomTheme } from '../data/roomThemes';
import { audioSystem } from '../systems/AudioSystem';

/** Smoothly Transitioning Per-Room Atmospheric Fog, Ambient Mood & Thunderstorm Flash */
const CinematicAtmosphere: React.FC = () => {
  const { scene } = useThree();
  const currentLevel = useGameStore((s) => s.currentLevel);
  const lightningFlash = useGameStore((s) => s.envState.lightningFlash);

  const profile = useMemo(() => lightingController.getProfile(currentLevel), [currentLevel]);

  const fogRef = useRef<THREE.FogExp2 | null>(null);
  const bgColorRef = useRef<THREE.Color | null>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);

  const targetFogColor = useRef(new THREE.Color(profile.fogColor));
  const targetAmbColor = useRef(new THREE.Color(profile.ambientColor));
  const targetHemiSky = useRef(new THREE.Color(profile.hemiSkyColor));
  const targetHemiGround = useRef(new THREE.Color(profile.hemiGroundColor));
  const flashColor = useRef(new THREE.Color('#bcd4eb'));
  const flashSkyColor = useRef(new THREE.Color('#cde2f7'));

  useEffect(() => {
    if (!fogRef.current) {
      fogRef.current = new THREE.FogExp2(profile.fogColor, profile.fogDensity);
      bgColorRef.current = new THREE.Color(profile.fogColor);
      scene.fog = fogRef.current;
      scene.background = bgColorRef.current;
    }
    targetFogColor.current.set(profile.fogColor);
    targetAmbColor.current.set(profile.ambientColor);
    targetHemiSky.current.set(profile.hemiSkyColor);
    targetHemiGround.current.set(profile.hemiGroundColor);

    const { ambience } = getRoomTheme(currentLevel);
    audioSystem.setRoomAmbience(ambience.baseFreq, ambience.harmonicFreq, ambience.filterCutoff);
  }, [scene, profile, currentLevel]);

  useFrame((_, rawDelta) => {
    const alpha = 1 - Math.exp(-2.8 * Math.min(rawDelta, 0.05));
    const flash = useGameStore.getState().envState.lightningFlash;

    if (fogRef.current && bgColorRef.current) {
      fogRef.current.color.lerp(targetFogColor.current, alpha);
      fogRef.current.density = THREE.MathUtils.lerp(fogRef.current.density, profile.fogDensity, alpha);
      bgColorRef.current.copy(fogRef.current.color);
    }

    if (ambientRef.current) {
      ambientRef.current.color.lerp(flash > 0.05 ? flashColor.current : targetAmbColor.current, alpha);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        profile.ambientIntensity + flash * 0.95,
        flash > 0.05 ? 0.5 : alpha
      );
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(flash > 0.05 ? flashSkyColor.current : targetHemiSky.current, alpha);
      hemiRef.current.groundColor.lerp(targetHemiGround.current, alpha);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        profile.hemiIntensity + flash * 1.1,
        flash > 0.05 ? 0.5 : alpha
      );
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={profile.ambientIntensity} color={profile.ambientColor} />
      <hemisphereLight
        ref={hemiRef}
        args={[profile.hemiSkyColor, profile.hemiGroundColor, profile.hemiIntensity]}
      />
      {/* External storm directional light illuminating walls, doors & furniture from high outside windows */}
      {lightningFlash > 0.02 && (
        <directionalLight
          position={[8, 14, playerRuntime.position.z - 6]}
          intensity={lightningFlash * 2.8}
          color="#cfe3fa"
        />
      )}
    </>
  );
};

/**
 * Automatic Adaptive FPS Guard:
 * Monitors rolling frame rate during gameplay and automatically steps down
 * graphicsQuality (high -> medium -> low) if sustained FPS drops below 24 FPS.
 */
const AdaptivePerformanceGuard: React.FC = () => {
  const frames = useRef(0);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;
    if (state.settings.graphicsQuality === 'low') return;

    frames.current += 1;
    elapsed.current += Math.min(delta, 0.2);

    if (elapsed.current >= 3.0) {
      const avgFps = frames.current / elapsed.current;
      frames.current = 0;
      elapsed.current = 0;

      if (avgFps < 24) {
        const next = state.settings.graphicsQuality === 'high' ? 'medium' : 'low';
        state.updateSettings({ graphicsQuality: next });
      }
    }
  });

  return null;
};

/**
 * Mobile-Only Viewport & Camera Orientation Sync:
 * Recalculates renderer dimensions, camera aspect ratio, and orientation-appropriate FOV
 * immediately when a mobile device rotates or switches orientation, without reloading or
 * resetting player state. Completely inert on desktop devices.
 */
const MobileViewportSync: React.FC<{ isMobile: boolean }> = ({ isMobile }) => {
  const { camera, gl } = useThree();

  useEffect(() => {
    if (!isMobile || typeof window === 'undefined') return;

    let settleTimer: number | null = null;

    const syncViewport = () => {
      const w = Math.max(1, Math.round(window.visualViewport?.width ?? window.innerWidth));
      const h = Math.max(1, Math.round(window.visualViewport?.height ?? window.innerHeight));
      gl.setSize(w, h, false);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = w / h;
        camera.fov = w >= h ? 70 : 76;
        camera.updateProjectionMatrix();
      }
    };

    const onOrientationOrResize = () => {
      syncViewport();
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        syncViewport();
      }, 150);
    };

    syncViewport();
    window.addEventListener('resize', onOrientationOrResize, { passive: true });
    window.addEventListener('orientationchange', onOrientationOrResize, { passive: true });
    window.visualViewport?.addEventListener('resize', onOrientationOrResize, { passive: true });
    try {
      screen.orientation?.addEventListener?.('change', onOrientationOrResize);
    } catch {
      // Ignore unsupported EventTarget on screen.orientation
    }

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('resize', onOrientationOrResize);
      window.removeEventListener('orientationchange', onOrientationOrResize);
      window.visualViewport?.removeEventListener('resize', onOrientationOrResize);
      try {
        screen.orientation?.removeEventListener?.('change', onOrientationOrResize);
      } catch {
        // Ignore
      }
    };
  }, [isMobile, camera, gl]);

  return null;
};

export const AsylumWorld: React.FC = () => {
  const quality = useGameStore((s) => s.settings.graphicsQuality);
  const isMobile = useMemo(() => isMobileDevice(), []);

  useEffect(() => {
    // Default mobile devices to LOW quality for immediate 45-60 FPS stability
    if (isMobile && useGameStore.getState().settings.graphicsQuality !== 'low') {
      useGameStore.getState().updateSettings({ graphicsQuality: 'low' });
    }
    return () => {
      mobileInputController.setStartupFlag('rendererReady', false);
      textureGenerator.disposeAll();
    };
  }, [isMobile]);

  const dpr: [number, number] =
    quality === 'low'
      ? [0.7, 1]
      : quality === 'medium'
        ? [0.85, 1.25]
        : [1, 1.6];

  return (
    <div className="fixed inset-0 w-full h-full bg-[#040506]">
      <Canvas
        shadows={!isMobile && quality !== 'low'}
        dpr={dpr}
        onCreated={() => {
          mobileInputController.setStartupFlag('rendererReady', true);
        }}
        camera={{
          fov: isMobile ? 76 : 72,
          near: 0.1,
          far: isMobile ? 36 : 55,
          position: [0, 1.65, 5.2],
        }}
        gl={{
          antialias: !isMobile && quality === 'high',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isMobile ? 1.06 : 0.88,
        }}
      >
        <CinematicAtmosphere />
        <AdaptivePerformanceGuard />
        {isMobile && <MobileViewportSync isMobile={isMobile} />}

        <Suspense fallback={null}>
          <PlayerController />
          <DustParticles />

          {/* Streamed 10 Connected Psychological Horror Rooms — ZERO Visible Ghosts */}
          <TenRoomsWorld />
        </Suspense>
      </Canvas>
    </div>
  );
};
