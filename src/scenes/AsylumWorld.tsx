import React, { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { PlayerController } from '../components/Flashlight/PlayerController';
import { DustParticles } from '../components/Interactions/InteractiveProps';
import { TenRoomsWorld } from './TenRoomsWorld';
import { textureGenerator } from '../systems/TextureGenerator';
import { lightingController } from '../systems/LightingController';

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

export const AsylumWorld: React.FC = () => {
  const quality = useGameStore((s) => s.settings.graphicsQuality);
  const isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    if (isMobile && useGameStore.getState().settings.graphicsQuality === 'high') {
      useGameStore.getState().updateSettings({ graphicsQuality: 'medium' });
    }
    return () => {
      textureGenerator.disposeAll();
    };
  }, [isMobile]);

  const dpr: [number, number] = isMobile
    ? [0.75, 1.15]
    : quality === 'low'
      ? [0.7, 1]
      : quality === 'medium'
        ? [0.9, 1.25]
        : [1, 1.65];

  return (
    <div className="fixed inset-0 w-full h-full bg-[#040506]">
      <Canvas
        shadows={!isMobile && quality !== 'low'}
        dpr={dpr}
        camera={{ fov: isMobile ? 76 : 72, near: 0.1, far: 60, position: [0, 1.65, 5.2] }}
        gl={{
          antialias: !isMobile && quality !== 'low',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.88,
        }}
      >
        <CinematicAtmosphere />

        <Suspense fallback={null}>
          <PlayerController />
          <DustParticles />

          {/* All 10 Connected Psychological Horror Rooms — ZERO Visible Ghosts */}
          <TenRoomsWorld />
        </Suspense>
      </Canvas>
    </div>
  );
};
