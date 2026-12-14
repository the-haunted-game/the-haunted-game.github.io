import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { PlayerController } from '../components/Flashlight/PlayerController';
import { DustParticles } from '../components/Interactions/InteractiveProps';
import { TenRoomsWorld } from './TenRoomsWorld';
import { textureGenerator } from '../systems/TextureGenerator';
import { lightingController } from '../systems/LightingController';
import { mobileInputController } from '../systems/MobileInputController';

/** Darker Cinematic Atmospheric Fog & Dim Room-Specific Ambient Lighting */
const CinematicAtmosphere: React.FC = () => {
  const { scene } = useThree();
  const currentLevel = useGameStore((s) => s.currentLevel);

  const profile = useMemo(() => lightingController.getProfile(currentLevel), [currentLevel]);

  useEffect(() => {
    scene.fog = new THREE.FogExp2(profile.fogColor, profile.fogDensity);
    scene.background = new THREE.Color(profile.fogColor);
  }, [scene, profile]);

  return (
    <>
      <ambientLight intensity={profile.ambientIntensity} color={profile.ambientColor} />
      <hemisphereLight
        args={[profile.hemiSkyColor, profile.hemiGroundColor, profile.hemiIntensity]}
      />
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

export const AsylumWorld: React.FC = () => {
  const quality = useGameStore((s) => s.settings.graphicsQuality);
  const isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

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
          toneMappingExposure: 0.88,
        }}
      >
        <CinematicAtmosphere />
        <AdaptivePerformanceGuard />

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
