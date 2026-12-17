import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { textureGenerator } from '../../systems/TextureGenerator';
import { lightingController } from '../../systems/LightingController';
import { getRoomTheme } from '../../data/roomThemes';

interface HorrorDoorProps {
  doorId: string;
  position: [number, number, number];
  rotationY?: number;
  variant?: 'wood' | 'steel' | 'exit';
  width?: number;
  height?: number;
}

export const HorrorDoor: React.FC<HorrorDoorProps> = ({
  doorId,
  position,
  rotationY = 0,
  variant = 'wood',
  width = 1.48,
  height = 2.65,
}) => {
  const pivotRef = useRef<THREE.Group>(null);
  const isOpen = useGameStore((s) => Boolean(s.openedDoors[doorId]));
  const doorTex = useMemo(() => textureGenerator.getDoorTexture(variant), [variant]);

  useFrame((_, delta) => {
    if (!pivotRef.current) return;
    if (useGameStore.getState().phase !== 'playing') return;
    const targetRot = isOpen ? Math.PI * 0.56 : 0;
    if (Math.abs(pivotRef.current.rotation.y - targetRot) < 0.002) {
      pivotRef.current.rotation.y = targetRot;
      return;
    }
    pivotRef.current.rotation.y = THREE.MathUtils.lerp(
      pivotRef.current.rotation.y,
      targetRot,
      Math.min(1, delta * 3.8)
    );
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Door Frame */}
      <mesh position={[-width / 2 - 0.06, height / 2, 0]}>
        <boxGeometry args={[0.12, height + 0.1, 0.24]} />
        <meshStandardMaterial color="#121212" roughness={0.9} />
      </mesh>
      <mesh position={[width / 2 + 0.06, height / 2, 0]}>
        <boxGeometry args={[0.12, height + 0.1, 0.24]} />
        <meshStandardMaterial color="#121212" roughness={0.9} />
      </mesh>
      <mesh position={[0, height + 0.06, 0]}>
        <boxGeometry args={[width + 0.24, 0.14, 0.24]} />
        <meshStandardMaterial color="#121212" roughness={0.9} />
      </mesh>

      {/* Glowing green EXIT sign above false exit door (emissive, zero extra pointLight) */}
      {variant === 'exit' && (
        <group position={[0, height + 0.34, 0.12]}>
          <mesh>
            <boxGeometry args={[0.72, 0.24, 0.08]} />
            <meshStandardMaterial
              color="#0a2e14"
              emissive="#1bff5c"
              emissiveIntensity={2.2}
            />
          </mesh>
        </group>
      )}

      {/* Hinged Door Leaf */}
      <group ref={pivotRef} position={[-width / 2, 0, 0]}>
        <mesh position={[width / 2, height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, height, 0.09]} />
          <meshStandardMaterial
            map={doorTex}
            roughness={variant === 'steel' ? 0.55 : 0.85}
            metalness={variant === 'steel' ? 0.45 : 0.1}
          />
        </mesh>
        {/* Brass/rusted doorknob */}
        <mesh position={[width - 0.18, 1.05, 0.08]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#756142" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[width - 0.18, 1.05, -0.08]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#756142" metalness={0.75} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
};

interface FlickeringLightProps {
  position: [number, number, number];
  color?: string;
  intensity?: number;
  distance?: number;
  decay?: number;
  flickerSpeed?: number;
  switchId?: string;
}

export const FlickeringLight: React.FC<FlickeringLightProps> = ({
  position,
  color = '#9bb8b0',
  intensity = 3.2,
  distance = 11,
  decay = 1.85,
  flickerSpeed = 1,
  switchId,
}) => {
  const lightRef = useRef<THREE.PointLight>(null);
  const bulbRef = useRef<THREE.MeshStandardMaterial>(null);
  const seedRef = useRef(position[0] * 3.1 + position[2] * 1.7 + flickerSpeed);

  useFrame(() => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;
    const switchedOn = switchId ? state.toggledLights[switchId] !== false : true;

    if (!switchedOn) {
      if (lightRef.current) lightRef.current.intensity = 0;
      if (bulbRef.current) bulbRef.current.emissiveIntensity = 0;
      return;
    }

    // Centralized LightingController enforces brief 100-300ms flickers & >=15% floor
    const factor = lightingController.getFixtureMultiplier(
      seedRef.current,
      state.settings.reducedFlashing
    );

    if (lightRef.current) lightRef.current.intensity = intensity * 1.15 * factor;
    if (bulbRef.current) bulbRef.current.emissiveIntensity = 1.35 * factor;
  });

  return (
    <group position={position}>
      {/* Fluorescent housing */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.26, 0.08, 1.35]} />
        <meshStandardMaterial color="#1f2423" roughness={0.8} metalness={0.3} />
      </mesh>
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[0.16, 0.04, 1.2]} />
        <meshStandardMaterial
          ref={bulbRef}
          color={color}
          emissive={color}
          emissiveIntensity={2.2}
        />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, -0.22, 0]}
        color={color}
        intensity={intensity}
        distance={distance}
        decay={decay}
      />
    </group>
  );
};

export const HospitalBed: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Rusty frame */}
    <mesh position={[0, 0.45, 0]} castShadow>
      <boxGeometry args={[2.0, 0.12, 0.95]} />
      <meshStandardMaterial color="#3c3a37" metalness={0.6} roughness={0.75} />
    </mesh>
    {/* Headboard & Footboard */}
    <mesh position={[-0.98, 0.72, 0]}>
      <boxGeometry args={[0.06, 1.05, 0.95]} />
      <meshStandardMaterial color="#353330" metalness={0.65} roughness={0.7} />
    </mesh>
    <mesh position={[0.98, 0.58, 0]}>
      <boxGeometry args={[0.06, 0.78, 0.95]} />
      <meshStandardMaterial color="#353330" metalness={0.65} roughness={0.7} />
    </mesh>
    {/* Dirty stained mattress */}
    <mesh position={[0, 0.59, 0]} receiveShadow>
      <boxGeometry args={[1.88, 0.18, 0.88]} />
      <meshStandardMaterial color="#6e6b62" roughness={0.95} />
    </mesh>
    {/* Blood stain on mattress */}
    <mesh position={[0.15, 0.685, 0.05]} rotation={[-Math.PI / 2, 0, 0.2]}>
      <circleGeometry args={[0.26, 12]} />
      <meshStandardMaterial color="#4e0505" roughness={0.7} transparent opacity={0.85} />
    </mesh>
    {/* Pillow */}
    <mesh position={[-0.72, 0.72, 0]}>
      <boxGeometry args={[0.32, 0.1, 0.62]} />
      <meshStandardMaterial color="#7a766c" roughness={0.95} />
    </mesh>
  </group>
);

export const Wheelchair: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Seat & Backrest */}
    <mesh position={[0, 0.52, 0]}>
      <boxGeometry args={[0.56, 0.07, 0.54]} />
      <meshStandardMaterial color="#1f1d1b" roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.88, -0.25]}>
      <boxGeometry args={[0.56, 0.66, 0.06]} />
      <meshStandardMaterial color="#1c1a18" roughness={0.9} />
    </mesh>
    {/* Large side wheels */}
    <mesh position={[-0.32, 0.42, -0.04]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.36, 0.025, 8, 20]} />
      <meshStandardMaterial color="#333536" metalness={0.7} roughness={0.5} />
    </mesh>
    <mesh position={[0.32, 0.42, -0.04]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.36, 0.025, 8, 20]} />
      <meshStandardMaterial color="#333536" metalness={0.7} roughness={0.5} />
    </mesh>
    {/* Front caster wheels */}
    <mesh position={[-0.24, 0.12, 0.26]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.1, 0.02, 6, 12]} />
      <meshStandardMaterial color="#252525" />
    </mesh>
    <mesh position={[0.24, 0.12, 0.26]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.1, 0.02, 6, 12]} />
      <meshStandardMaterial color="#252525" />
    </mesh>
  </group>
);

export const KeyPickup: React.FC<{
  itemId: string;
  position: [number, number, number];
}> = ({ itemId, position }) => {
  const hasKey = useGameStore((s) => s.inventory.includes(itemId));
  const meshRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (useGameStore.getState().phase !== 'playing') return;
    if (meshRef.current) {
      meshRef.current.rotation.y = clock.getElapsedTime() * 1.4;
      meshRef.current.position.y = position[1] + Math.sin(clock.getElapsedTime() * 3) * 0.03;
    }
  });

  if (hasKey) return null;

  return (
    <group ref={meshRef} position={position}>
      {/* Key bow */}
      <mesh position={[-0.08, 0, 0]}>
        <torusGeometry args={[0.045, 0.012, 8, 14]} />
        <meshStandardMaterial
          color="#d4af37"
          emissive="#7a5810"
          emissiveIntensity={0.85}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {/* Key shaft */}
      <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.01, 0.01, 0.18, 6]} />
        <meshStandardMaterial
          color="#d4af37"
          emissive="#7a5810"
          emissiveIntensity={0.85}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {/* Teeth */}
      <mesh position={[0.1, -0.022, 0]}>
        <boxGeometry args={[0.04, 0.03, 0.012]} />
        <meshStandardMaterial
          color="#d4af37"
          emissive="#8a6214"
          emissiveIntensity={0.95}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
};

export const DocumentProp: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  isPhoto?: boolean;
}> = ({ position, rotationY = 0, isPhoto = false }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={isPhoto ? [0.22, 0.26] : [0.34, 0.44]} />
      <meshStandardMaterial
        color={isPhoto ? '#c8c4b8' : '#b7ad93'}
        emissive="#2b2418"
        emissiveIntensity={0.3}
        roughness={0.9}
      />
    </mesh>
    {isPhoto && (
      <mesh position={[0, 0.002, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, 0.18]} />
        <meshStandardMaterial color="#181b1a" roughness={0.6} />
      </mesh>
    )}
  </group>
);

export const BloodDecal: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({ position, rotation = [-Math.PI / 2, 0, 0], scale = 1 }) => {
  const tex = useMemo(() => textureGenerator.getBloodDecal(), []);
  return (
    <mesh position={position} rotation={rotation} scale={scale}>
      <planeGeometry args={[1.4, 1.4]} />
      <meshStandardMaterial map={tex} transparent depthWrite={false} roughness={0.35} />
    </mesh>
  );
};

export const WallWriting: React.FC<{
  text: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}> = ({ text, position, rotation = [0, 0, 0], scale = [2.4, 1.1, 1] }) => {
  const tex = useMemo(() => textureGenerator.getWallWriting(text), [text]);
  return (
    <mesh position={position} rotation={rotation} scale={scale}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial map={tex} transparent depthWrite={false} roughness={0.5} />
    </mesh>
  );
};

export const DustParticles: React.FC = () => {
  const quality = useGameStore((s) => s.settings.graphicsQuality);
  const currentLevel = useGameStore((s) => s.currentLevel);
  const count = quality === 'low' ? 60 : quality === 'medium' ? 160 : 340;
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);
  const targetColorRef = useRef(new THREE.Color('#9aa3a0'));

  const themeParticles = useMemo(() => getRoomTheme(currentLevel).particles, [currentLevel]);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = 0.2 + Math.random() * 3.4;
      arr[i * 3 + 2] = 6 - Math.random() * 190;
    }
    return arr;
  }, [count]);

  useFrame(({ clock }, rawDelta) => {
    if (useGameStore.getState().phase !== 'playing') return;
    const t = clock.getElapsedTime();
    if (pointsRef.current) {
      pointsRef.current.position.y =
        Math.sin(t * themeParticles.driftSpeed) * 0.14 +
        ((t * themeParticles.riseSpeed) % 0.45) -
        0.22;
    }
    if (matRef.current) {
      const alpha = 1 - Math.exp(-3.0 * Math.min(rawDelta, 0.05));
      targetColorRef.current.set(themeParticles.color);
      matRef.current.color.lerp(targetColorRef.current, alpha);
      matRef.current.size = THREE.MathUtils.lerp(matRef.current.size, themeParticles.size, alpha);
      matRef.current.opacity = THREE.MathUtils.lerp(
        matRef.current.opacity,
        themeParticles.opacity,
        alpha
      );
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={matRef}
        color={themeParticles.color}
        size={themeParticles.size}
        transparent
        opacity={themeParticles.opacity}
        depthWrite={false}
      />
    </points>
  );
};
