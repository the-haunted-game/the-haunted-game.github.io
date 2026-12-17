import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOMS_METADATA } from '../data/roomsData';
import { getRoomTheme } from '../data/roomThemes';
import { RoomThemeShell } from './RoomThemeShell';
import { playerRuntime, useGameStore } from '../store/gameStore';
import { textureGenerator } from '../systems/TextureGenerator';
import { audioSystem } from '../systems/AudioSystem';
import { horrorAudioManager } from '../systems/HorrorAudioManager';
import { torchDisturbanceController } from '../systems/TorchDisturbanceController';
import {
  BloodDecal,
  DocumentProp,
  FlickeringLight,
  HorrorDoor,
  HospitalBed,
  KeyPickup,
  WallWriting,
  Wheelchair,
} from '../components/Interactions/InteractiveProps';
import { MorgueSetpiece } from './MorgueSetpiece';
import { RingTVSetpiece } from './RingTVSetpiece';
import { ElevatorAndCurseSetpiece } from './ElevatorAndCurseSetpiece';

/** Key that only materializes after its corresponding room puzzle is solved */
const GatedKeyPickup: React.FC<{
  itemId: string;
  puzzleId: string;
  position: [number, number, number];
}> = ({ itemId, puzzleId, position }) => {
  const solved = useGameStore((s) => s.solvedPuzzles.includes(puzzleId));
  if (!solved) return null;
  return <KeyPickup itemId={itemId} position={position} />;
};

/** Subtle glowing indicator on puzzle mechanisms until solved (emissive only — zero extra PointLights) */
const PuzzlePedestal: React.FC<{
  puzzleId: string;
  position: [number, number, number];
  color?: string;
}> = ({ puzzleId, position, color = '#b84228' }) => {
  const solved = useGameStore((s) => s.solvedPuzzles.includes(puzzleId));
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[0.38, 0.28, 0.32]} />
        <meshStandardMaterial
          color={solved ? '#1e3326' : '#261a18'}
          emissive={solved ? '#288a48' : color}
          emissiveIntensity={solved ? 0.8 : 1.3}
          metalness={0.55}
          roughness={0.5}
        />
      </mesh>
    </group>
  );
};

/** Animated self-rocking wooden chair for Room 04: The Nursery */
const RockingChair: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const ref = useRef<THREE.Group>(null);
  const boost = useGameStore((s) => s.envState.rockingBoost);
  useFrame(({ clock }) => {
    if (useGameStore.getState().phase !== 'playing') return;
    if (ref.current) {
      const speed = boost ? 4.4 : 1.7;
      const amp = boost ? 0.24 : 0.11;
      ref.current.rotation.x = Math.sin(clock.getElapsedTime() * speed) * amp;
    }
  });
  return (
    <group ref={ref} position={position} rotation={[0, 0.45, 0]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.62, 0.07, 0.56]} />
        <meshStandardMaterial color="#3b291d" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.88, -0.25]}>
        <boxGeometry args={[0.6, 0.82, 0.07]} />
        <meshStandardMaterial color="#3b291d" roughness={0.85} />
      </mesh>
      {[-0.26, 0.26].map((rx, i) => (
        <mesh key={i} position={[rx, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.45, 0.025, 6, 16, Math.PI * 0.65]} />
          <meshStandardMaterial color="#2e1f15" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Room 11 — The Conjuring: MISS ME
 * Renders the hand-painted, dripping dark-red blood "MISS ME" message physically on the East wall
 * and triggers the one-time ./audio/freesound_community.mp3 scare at the exact frame the player's
 * flashlight illuminates and reveals the complete "MISS ME" message (NEVER on room entry or in darkness).
 */
const MISS_ME_WORLD_CENTER: [number, number, number] = [5.31, 2.11, -142.0];
const MISS_ME_WORLD_LEFT: [number, number, number] = [5.31, 2.11, -143.15];
const MISS_ME_WORLD_RIGHT: [number, number, number] = [5.31, 2.11, -140.85];
// SpotLight cone is angle=0.55 rad (~31.5 deg), penumbra=0.6.
// Center must sit inside the bright readable core (~18.3 deg) and both left ("MISS") & right ("ME")
// ends must sit inside the illuminated cone (~28.6 deg) so the complete message is visibly revealed.
const MISS_ME_CENTER_COS_THRESHOLD = Math.cos(0.32);
const MISS_ME_EDGE_COS_THRESHOLD = Math.cos(0.5);
const MISS_ME_CLOSE_EDGE_COS_THRESHOLD = Math.cos(0.68);

const MissMeBloodWall: React.FC = () => {
  const missMeTex = useMemo(() => textureGenerator.getBloodMissMeTexture(), []);
  const localWallPos: [number, number, number] = [5.31, 1.98, -128.0];
  const lookDirVec = useRef(new THREE.Vector3());
  const rightDirVec = useRef(new THREE.Vector3());
  const flashOriginVec = useRef(new THREE.Vector3());
  const beamDirVec = useRef(new THREE.Vector3());

  // Ensure freesound_community.mp3 is preloaded when Room 11 mounts (already active from Room 10)
  React.useEffect(() => {
    void audioSystem.preloadMissMeScare();
  }, []);

  useFrame(({ camera }) => {
    const state = useGameStore.getState();
    if (
      state.phase !== 'playing' ||
      state.currentLevel !== 11 ||
      !state.flashlightOn ||
      state.inspectedDocument ||
      state.activePuzzleId ||
      state.showJournal ||
      state.roomScaresCompleted.room_11 ||
      state.getScareEventState('room_10_miss_me_wall_audio') !== 'pending'
    ) {
      return;
    }

    // Do not trigger if the flashlight is dimmed/flickering out during a torch disturbance
    const torchMult = torchDisturbanceController.getIntensityMultiplier(
      performance.now(),
      state.settings.reducedFlashing
    );
    if (torchMult < 0.45) return;

    // Require player to be physically inside Room 11 (past doorway) and on the room-facing side of East wall
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;
    if (camZ > -135.2 || camZ < -147.8 || camX >= 4.95) return;

    // Compute exact flashlight SpotLight origin and normalized beam direction (matches PlayerController)
    lookDirVec.current.set(0, 0, -1).applyQuaternion(camera.quaternion);
    rightDirVec.current.set(1, 0, 0).applyQuaternion(camera.quaternion);
    flashOriginVec.current.set(
      camX + rightDirVec.current.x * 0.16,
      camY - 0.14,
      camZ + rightDirVec.current.z * 0.16
    );
    beamDirVec.current
      .set(
        camX + lookDirVec.current.x * 10 - flashOriginVec.current.x,
        camY + lookDirVec.current.y * 10 - flashOriginVec.current.y,
        camZ + lookDirVec.current.z * 10 - flashOriginVec.current.z
      )
      .normalize();

    const fx = flashOriginVec.current.x;
    const fy = flashOriginVec.current.y;
    const fz = flashOriginVec.current.z;
    const bx = beamDirVec.current.x;
    const by = beamDirVec.current.y;
    const bz = beamDirVec.current.z;

    // 1. Center of "MISS ME" within readable fog distance, facing angle, and bright beam core
    const cx = MISS_ME_WORLD_CENTER[0] - fx;
    const cy = MISS_ME_WORLD_CENTER[1] - fy;
    const cz = MISS_ME_WORLD_CENTER[2] - fz;
    const distCenter = Math.hypot(cx, cy, cz);
    if (distCenter > 9.0 || distCenter < 0.5) return;
    if (cx / distCenter < 0.25) return;

    const cosCenter = (cx * bx + cy * by + cz * bz) / distCenter;
    if (cosCenter < MISS_ME_CENTER_COS_THRESHOLD) return;

    // 2. Both left ("MISS") and right ("ME") edges illuminated so the complete message is visibly revealed
    const edgeThreshold =
      distCenter < 2.3 ? MISS_ME_CLOSE_EDGE_COS_THRESHOLD : MISS_ME_EDGE_COS_THRESHOLD;

    const lx = MISS_ME_WORLD_LEFT[0] - fx;
    const ly = MISS_ME_WORLD_LEFT[1] - fy;
    const lz = MISS_ME_WORLD_LEFT[2] - fz;
    const distLeft = Math.hypot(lx, ly, lz);
    const cosLeft = (lx * bx + ly * by + lz * bz) / distLeft;
    if (cosLeft < edgeThreshold) return;

    const rx = MISS_ME_WORLD_RIGHT[0] - fx;
    const ry = MISS_ME_WORLD_RIGHT[1] - fy;
    const rz = MISS_ME_WORLD_RIGHT[2] - fz;
    const distRight = Math.hypot(rx, ry, rz);
    const cosRight = (rx * bx + ry * by + rz * bz) / distRight;
    if (cosRight < edgeThreshold) return;

    // Exact moment the complete "MISS ME" message is illuminated by the flashlight
    horrorAudioManager.triggerRoom10MissMeScare(
      MISS_ME_WORLD_CENTER,
      'miss_me_flashlight_reveal'
    );
  });

  return (
    <mesh position={localWallPos} rotation={[0, -Math.PI / 2, 0]}>
      <planeGeometry args={[3.6, 1.8]} />
      <meshStandardMaterial
        map={missMeTex}
        transparent
        depthWrite={false}
        roughness={0.28}
        metalness={0.08}
      />
    </mesh>
  );
};

export const TenRoomsWorld: React.FC = () => {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const envState = useGameStore((s) => s.envState);
  const isLowQuality = graphicsQuality === 'low';

  // Room-based streaming: mount only current room + immediate neighbors (cuts GPU load & draw calls by ~70%)
  const isRoomActive = (id: number) => Math.abs(id - currentLevel) <= 1;

  const wallTex = useMemo(() => textureGenerator.getHospitalWall(20, 1), []);
  const floorTex = useMemo(() => textureGenerator.getHospitalFloor(6, 46), []);
  const ceilTex = useMemo(() => textureGenerator.getCeilingTiles(4, 40), []);
  const rustTex = useMemo(() => textureGenerator.getBasementRust(6, 2), []);

  const H = 3.9;
  const roomIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;

  return (
    <group>
      {/* Continuous 13-Room Floor, Ceiling & Outer Walls (z: +6 down to -184) */}
      <mesh position={[0, 0, -89]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[11.2, 191]} />
        <meshStandardMaterial map={floorTex} roughness={0.34} metalness={0.18} />
      </mesh>
      <mesh position={[0, H, -89]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11.2, 191]} />
        <meshStandardMaterial map={ceilTex} roughness={0.95} />
      </mesh>

      {/* Outer West & East Walls */}
      <mesh position={[-5.5, H / 2, -89]} receiveShadow>
        <boxGeometry args={[0.3, H, 191]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>
      <mesh position={[5.5, H / 2, -89]} receiveShadow>
        <boxGeometry args={[0.3, H, 191]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>
      {/* South Back Wall (z = +6) */}
      <mesh position={[0, H / 2, 6]}>
        <boxGeometry args={[11.4, H, 0.3]} />
        <meshStandardMaterial map={wallTex} roughness={0.88} />
      </mesh>

      {/* Dividing Walls, Doors, Unique Room Theme Shells & Overhead Lights for all 13 Rooms */}
      {roomIds.map((id) => {
        const m = ROOMS_METADATA[id];
        const theme = getRoomTheme(id);
        const doorZ = id === 12 ? -165.4 : id === 13 ? -183.4 : m.zEnd;
        const midZ = (m.zStart + m.zEnd) / 2;
        const doorVariant =
          id === 13 ? 'exit' : id === 6 || id === 7 || id === 8 || id === 10 ? 'steel' : 'wood';

        return (
          <group key={id}>
            {/* Streamed Per-Room Visual Theme Shell (unique walls, floor, ceiling & 3D architecture) */}
            {isRoomActive(id) && <RoomThemeShell roomId={id} isLowQuality={isLowQuality} />}

            {/* Dividing Wall Left, Right & Transom */}
            <mesh position={[-3.2, H / 2, doorZ]}>
              <boxGeometry args={[4.8, H, 0.3]} />
              <meshStandardMaterial
                map={id === 6 || id === 7 ? rustTex : wallTex}
                color={theme.palette.primary}
                roughness={theme.surfaces.wallRoughness}
              />
            </mesh>
            <mesh position={[3.2, H / 2, doorZ]}>
              <boxGeometry args={[4.8, H, 0.3]} />
              <meshStandardMaterial
                map={id === 6 || id === 7 ? rustTex : wallTex}
                color={theme.palette.primary}
                roughness={theme.surfaces.wallRoughness}
              />
            </mesh>
            <mesh position={[0, 3.3, doorZ]}>
              <boxGeometry args={[1.8, 1.2, 0.3]} />
              <meshStandardMaterial
                map={wallTex}
                color={theme.palette.primary}
                roughness={theme.surfaces.wallRoughness}
              />
            </mesh>

            {id !== 12 && (
              <HorrorDoor doorId={m.doorId} position={[0, 0, doorZ]} variant={doorVariant} />
            )}

            {/* Streamed Physically-Calibrated Atmospheric Room Lights (Room 08 Ring, Room 11 MISS ME & Room 13 Curse use custom lighting) */}
            {isRoomActive(id) && id !== 8 && id !== 11 && id !== 13 && (
              <>
                <FlickeringLight
                  position={[0, H - 0.1, isLowQuality ? midZ : midZ + 2.8]}
                  color={theme.lighting.fixtureColor}
                  intensity={isLowQuality ? theme.lighting.fixtureIntensity * 1.12 : theme.lighting.fixtureIntensity}
                  distance={theme.lighting.fixtureDistance}
                  decay={1.85}
                  flickerSpeed={0.8 + id * 0.12}
                />
                {!isLowQuality && (
                  <FlickeringLight
                    position={[0, H - 0.1, midZ - 2.8]}
                    color={theme.lighting.accentLightColor}
                    intensity={theme.lighting.accentLightIntensity}
                    distance={theme.lighting.fixtureDistance}
                    decay={1.85}
                    flickerSpeed={1.1 + id * 0.1}
                  />
                )}
              </>
            )}
            {(id === 1 || id === 5 || id === 6 || id === 11) && isRoomActive(id) && (
              <group position={[5.25, 2.5, doorZ + 1.2]}>
                <mesh>
                  <boxGeometry args={[0.14, 0.22, 0.14]} />
                  <meshStandardMaterial color="#3a0404" emissive="#c41212" emissiveIntensity={2.4} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* ==================== ROOM 01: THE RECEPTION (z: +6 to -8) ==================== */}
      {isRoomActive(1) && (
      <group>
        <mesh position={[-2.6, 0.55, 0.5]} castShadow receiveShadow>
          <boxGeometry args={[3.0, 1.1, 0.85]} />
          <meshStandardMaterial color="#2c221b" roughness={0.85} />
        </mesh>
        {/* Flickering Reception Monitor */}
        <mesh position={[-2.1, 1.32, 0.45]}>
          <boxGeometry args={[0.48, 0.38, 0.36]} />
          <meshStandardMaterial color="#1f2524" roughness={0.7} />
        </mesh>
        <mesh position={[-2.1, 1.32, 0.64]}>
          <planeGeometry args={[0.38, 0.28]} />
          <meshStandardMaterial
            color={envState.monitorStatic ? '#4cf2bd' : '#133d30'}
            emissive={envState.monitorStatic ? '#5ce0b8' : '#238c6a'}
            emissiveIntensity={envState.monitorStatic ? 2.0 : 0.95}
          />
        </mesh>
        {/* Subtle CRT desk glow so Room 01 arithmetic terminal & phone stay discoverable without flooding the desk */}
        <pointLight position={[-2.15, 1.42, 0.85]} color="#3da885" intensity={0.45} distance={2.6} decay={2} />
        {/* Old Rotary Telephone on Reception Desk (vibrates subtly while ringing!) */}
        <mesh
          position={[
            -3.1 + (envState.telephoneRinging ? 0.014 : 0),
            1.15 + (envState.telephoneRinging ? 0.012 : 0),
            0.55,
          ]}
          rotation={[0, envState.telephoneRinging ? 0.14 : 0, envState.telephoneRinging ? 0.06 : 0]}
        >
          <boxGeometry args={[0.26, 0.14, 0.22]} />
          <meshStandardMaterial
            color="#18181a"
            emissive={envState.telephoneRinging ? '#5a1212' : '#000000'}
            emissiveIntensity={envState.telephoneRinging ? 0.7 : 0}
            roughness={0.6}
          />
        </mesh>
        {/* Subtle chalk marking under east edge of desk (Optional Hint R01) */}
        <mesh position={[-1.25, 0.45, 0.94]}>
          <planeGeometry args={[0.32, 0.16]} />
          <meshStandardMaterial color="#6e6a60" roughness={0.95} />
        </mesh>
        <DocumentProp position={[3.2, 0.57, 1.8]} rotationY={-0.24} isPhoto />
        <PuzzlePedestal puzzleId="puzzle_room_01" position={[-3.6, 1.0, 0.5]} />
        <GatedKeyPickup itemId="key_room_01" puzzleId="puzzle_room_01" position={[-3.6, 1.32, 0.2]} />
        <Wheelchair position={[3.2, 0, 1.8]} rotationY={-2.1} />
        <WallWriting text="CHECK THE LEDGER" position={[5.3, 1.9, -2.5]} rotation={[0, -Math.PI / 2, 0]} />
      </group>
      )}

      {/* ==================== ROOM 02: THE PATIENT WARD (z: -8 to -22) ==================== */}
      {isRoomActive(2) && (
      <group>
        <HospitalBed position={[-3.6, 0, -11.5]} rotationY={0} />
        <HospitalBed position={[3.6, 0, -11.5]} rotationY={Math.PI} />
        <HospitalBed position={[-3.6, 0, -17.5]} rotationY={0} />
        <HospitalBed position={[3.6, 0, -17.5]} rotationY={Math.PI} />
        {/* Hanging Hospital Privacy Curtains (shift subtly during environmental scare) */}
        {[-14.5, -14.5].map((cz, i) => (
          <mesh
            key={i}
            position={[i === 0 ? -3.4 : 3.4, 2.0, cz]}
            rotation={[envState.curtainGust ? 0.14 : 0, 0, envState.curtainGust ? 0.08 : 0]}
          >
            <planeGeometry args={[2.6, 2.8]} />
            <meshStandardMaterial
              color="#7a847f"
              transparent
              opacity={0.55}
              side={THREE.DoubleSide}
              roughness={0.95}
            />
          </mesh>
        ))}
        {/* Stamped Metal Bed #2 Tag + Scratched Wall Inscription */}
        <mesh position={[3.4, 0.85, -11.5]}>
          <boxGeometry args={[0.24, 0.16, 0.03]} />
          <meshStandardMaterial color="#6e7778" metalness={0.8} roughness={0.35} />
        </mesh>
        <WallWriting text="2 -> 4 -> 1" position={[5.28, 1.65, -14.5]} rotation={[0, -Math.PI / 2, 0]} scale={[2.2, 0.85, 1]} />
        {/* Loose Metal Bed Frame Panel behind Bed 3 (Optional Hint R02) */}
        <mesh position={[-4.75, 0.55, -17.5]} rotation={[0, 0.2, 0.08]}>
          <boxGeometry args={[0.06, 0.36, 0.42]} />
          <meshStandardMaterial color="#3c3a37" metalness={0.65} roughness={0.65} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_02" position={[-3.4, 0.25, -11.5]} />
        <GatedKeyPickup itemId="key_room_02" puzzleId="puzzle_room_02" position={[-3.2, 0.92, -11.5]} />
        <BloodDecal position={[0.4, 0.015, -15.2]} scale={1.3} />
      </group>
      )}

      {/* ==================== ROOM 03: THE MIRROR ROOM (z: -22 to -36) ==================== */}
      {isRoomActive(3) && (
      <group>
        {[
          { pos: [-5.28, 1.75, -26.5], rot: [0, Math.PI / 2, 0], label: 'I' },
          { pos: [5.28, 1.75, -29.0], rot: [0, -Math.PI / 2, 0], label: 'II' },
          { pos: [-5.28, 1.75, -31.8], rot: [0, Math.PI / 2, 0], label: 'III' },
          { pos: [5.28, 1.75, -33.2], rot: [0, -Math.PI / 2, 0], label: 'IV' },
        ].map((mr, i) => (
          <group key={i} position={mr.pos as [number, number, number]} rotation={mr.rot as [number, number, number]}>
            <mesh>
              <boxGeometry args={[1.65, 2.25, 0.08]} />
              <meshStandardMaterial color="#1f1a16" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[1.45, 2.05]} />
              <meshStandardMaterial
                color={envState.mirrorDistortion ? '#4f2026' : '#7c9399'}
                metalness={0.94}
                roughness={envState.mirrorDistortion ? 0.35 : 0.12}
                emissive={envState.mirrorDistortion ? '#5e141a' : '#1a2c32'}
                emissiveIntensity={envState.mirrorDistortion ? 1.25 : 0.45}
              />
            </mesh>
          </group>
        ))}
        {/* Subtle loose backing behind Mirror III (Optional Hint R03) */}
        <mesh position={[-5.18, 1.2, -32.6]} rotation={[0, Math.PI / 2, 0.14]}>
          <boxGeometry args={[0.38, 0.44, 0.05]} />
          <meshStandardMaterial color="#2a241e" roughness={0.9} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_03" position={[4.8, 1.0, -29.0]} color="#4e8ea8" />
        <GatedKeyPickup itemId="key_room_03" puzzleId="puzzle_room_03" position={[4.5, 1.35, -29.0]} />
        <WallWriting text="READ IN REVERSE" position={[-5.25, 2.9, -29.0]} rotation={[0, Math.PI / 2, 0]} />
      </group>
      )}

      {/* ==================== ROOM 04: THE NURSERY (z: -36 to -50) ==================== */}
      {isRoomActive(4) && (
      <group>
        <RockingChair position={[-3.2, 0, -45.5]} />
        {/* Small Children's Cots */}
        {[-39.8, -46.2].map((cz, i) => (
          <mesh key={i} position={[3.6, 0.36, cz]}>
            <boxGeometry args={[1.5, 0.72, 0.85]} />
            <meshStandardMaterial color="#594f43" roughness={0.9} />
          </mesh>
        ))}
        {/* Toy Blocks */}
        <mesh position={[-1.2, 0.14, -41.2]}>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#6e3636" roughness={0.85} />
        </mesh>
        <mesh position={[-0.75, 0.14, -41.5]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#3b5369" roughness={0.85} />
        </mesh>
        {/* Framed Children's Crayon Drawings on West Wall */}
        <mesh position={[-5.3, 1.55, -42.0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[1.35, 0.72, 0.05]} />
          <meshStandardMaterial color="#2a231c" roughness={0.88} />
        </mesh>
        <mesh position={[-5.26, 1.55, -42.0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.22, 0.58]} />
          <meshStandardMaterial color="#b9ae98" roughness={0.92} />
        </mesh>
        {/* Hidden Toy Box Side Latch by South Cot (Optional Hint R04) */}
        <mesh position={[3.65, 0.55, -46.2]}>
          <boxGeometry args={[0.26, 0.18, 0.26]} />
          <meshStandardMaterial color="#4a3822" metalness={0.35} roughness={0.75} />
        </mesh>
        {/* Musical Toy Box */}
        <PuzzlePedestal puzzleId="puzzle_room_04" position={[2.8, 0.45, -43.0]} color="#b09246" />
        <GatedKeyPickup itemId="key_room_04" puzzleId="puzzle_room_04" position={[2.8, 0.95, -43.0]} />
      </group>
      )}

      {/* ==================== ROOM 05: THE OPERATING ROOM (z: -50 to -64) ==================== */}
      {isRoomActive(5) && (
      <group>
        {/* Central Stainless Operating Table */}
        <mesh position={[0, 0.45, -57]}>
          <cylinderGeometry args={[0.24, 0.34, 0.9, 12]} />
          <meshStandardMaterial color="#485254" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.94, -57]}>
          <boxGeometry args={[1.05, 0.12, 2.35]} />
          <meshStandardMaterial color="#727c7e" metalness={0.75} roughness={0.3} />
        </mesh>
        <BloodDecal position={[0, 1.01, -57]} scale={0.72} />
        {/* Glowing Surgical Telemetry / ECG Monitor */}
        <group position={[0.42, 1.25, -57.0]}>
          <mesh>
            <boxGeometry args={[0.44, 0.34, 0.3]} />
            <meshStandardMaterial color="#232b2a" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.02, 0.16]}>
            <planeGeometry args={[0.36, 0.24]} />
            <meshStandardMaterial color="#092c22" emissive="#22b886" emissiveIntensity={1.2} />
          </mesh>
        </group>
        {/* Surgical Lamp Overhead */}
        <mesh position={[0, 2.85, -57]}>
          <cylinderGeometry args={[0.52, 0.62, 0.14, 16]} />
          <meshStandardMaterial
            color="#3c4648"
            emissive={envState.surgicalLampBoost ? '#cceee6' : '#000000'}
            emissiveIntensity={envState.surgicalLampBoost ? 2.2 : 0}
            metalness={0.7}
            roughness={0.35}
          />
        </mesh>
        {/* Medical Cabinet on West Wall */}
        <mesh position={[-5.1, 1.25, -57]}>
          <boxGeometry args={[0.55, 2.2, 1.4]} />
          <meshStandardMaterial color="#3c4645" metalness={0.55} roughness={0.5} />
        </mesh>
        {/* Movable Surgical Equipment Panel on East Wall (Optional Hint R05) */}
        <mesh position={[5.28, 1.15, -60.5]}>
          <boxGeometry args={[0.08, 0.68, 0.56]} />
          <meshStandardMaterial color="#4b5658" metalness={0.75} roughness={0.42} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_05" position={[-4.75, 1.35, -57.0]} color="#3c9484" />
        <GatedKeyPickup itemId="key_room_05" puzzleId="puzzle_room_05" position={[-4.55, 1.3, -57.0]} />
      </group>
      )}

      {/* ==================== ROOM 06: THE BASEMENT (z: -64 to -78) ==================== */}
      {isRoomActive(6) && (
      <group>
        {/* Exposed Industrial Ceiling & Wall Pipes */}
        {[-5.15, 5.15].map((px, i) => (
          <mesh key={i} position={[px, 2.75, -71]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 13.5, 10]} />
            <meshStandardMaterial color="#382920" metalness={0.7} roughness={0.65} />
          </mesh>
        ))}
        {/* Open Ventilation Duct */}
        <mesh position={[0, 3.65, -71]}>
          <boxGeometry args={[1.4, 0.45, 2.0]} />
          <meshStandardMaterial color="#0b0e10" roughness={0.95} />
        </mesh>
        {/* High-Voltage Electrical Junction Panel on East Wall */}
        <mesh position={[5.22, 1.45, -70.0]}>
          <boxGeometry args={[0.18, 0.72, 0.56]} />
          <meshStandardMaterial color="#3c4448" metalness={0.65} roughness={0.55} />
        </mesh>
        {/* Removable Electrical Conduit Cover (Optional Hint R06) */}
        <mesh position={[5.24, 0.85, -75.2]} rotation={[0.1, 0, 0]}>
          <boxGeometry args={[0.14, 0.42, 0.36]} />
          <meshStandardMaterial color="#4a3525" metalness={0.65} roughness={0.7} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_06" position={[-4.8, 1.4, -71.5]} color="#3c98c4" />
        <GatedKeyPickup itemId="key_room_06" puzzleId="puzzle_room_06" position={[-4.45, 1.3, -71.5]} />
      </group>
      )}

      {/* ==================== ROOM 07: THE MORGUE (z: -78 to -92) ==================== */}
      {isRoomActive(7) && (
      <group>
        {/* Stainless Autopsy Table */}
        <mesh position={[0, 0.88, -85]}>
          <boxGeometry args={[1.05, 0.14, 2.25]} />
          <meshStandardMaterial color="#6e7c82" metalness={0.82} roughness={0.28} />
        </mesh>
        {/* Brushed Steel Engraved Toe-Tag Plate (replaces generic paper!) */}
        <mesh position={[0.35, 0.96, -85.0]} rotation={[0, 0.22, 0]}>
          <boxGeometry args={[0.28, 0.02, 0.18]} />
          <meshStandardMaterial color="#8c9ba1" metalness={0.88} roughness={0.26} />
        </mesh>
        {/* Subtle Underside Tray Latch under Autopsy Table (Optional Hint R07) */}
        <mesh position={[-0.48, 0.76, -85.8]}>
          <boxGeometry args={[0.18, 0.06, 0.26]} />
          <meshStandardMaterial color="#4e5c63" metalness={0.8} roughness={0.4} />
        </mesh>
        {/* Bank of 6 Refrigerated Stainless Body Drawers along East Wall */}
        {[0, 1, 2].map((col) =>
          [0, 1].map((row) => {
            const pulledOut =
              (col === 1 && row === 0) || (envState.morgueDrawerOpen && col === 0 && row === 1);
            return (
              <mesh
                key={`${col}-${row}`}
                position={[5.05 - (pulledOut ? 0.62 : 0), 0.72 + row * 0.95, -83.2 - col * 1.9]}
              >
                <boxGeometry args={[0.75, 0.78, 1.55]} />
                <meshStandardMaterial color="#4e5c63" metalness={0.75} roughness={0.35} />
              </mesh>
            );
          })
        )}
        <PuzzlePedestal puzzleId="puzzle_room_07" position={[4.55, 1.35, -85.5]} color="#4e8eb0" />
        <GatedKeyPickup itemId="key_room_07" puzzleId="puzzle_room_07" position={[4.35, 1.3, -85.5]} />
        {/* Room 07 Exclusive Morgue Tables, Motionless Bodies & One-Time Standing Body Setpiece */}
        <MorgueSetpiece />
      </group>
      )}

      {/* ==================== ROOM 08: THE RING (z: -92 to -106) ==================== */}
      {isRoomActive(8) && (
        <group>
          <RingTVSetpiece />
          <PuzzlePedestal puzzleId="puzzle_room_08_ring" position={[4.2, 1.25, -98.5]} color="#4c788a" />
          <GatedKeyPickup
            itemId="key_room_08_ring"
            puzzleId="puzzle_room_08_ring"
            position={[3.95, 1.48, -98.5]}
          />
        </group>
      )}

      {/* ==================== ROOM 09: THE CHAPEL (z: -106 to -120) ==================== */}
      {isRoomActive(9) && (
      <group position={[0, 0, -14]}>
        {/* Wooden Chapel Pews */}
        {[-95.5, -98.0, -100.2].map((pz, i) => (
          <group key={i}>
            <mesh position={[-3.1, 0.45, pz]}>
              <boxGeometry args={[2.8, 0.55, 0.62]} />
              <meshStandardMaterial color="#2f2017" roughness={0.9} />
            </mesh>
            <mesh position={[3.1, 0.45, pz]}>
              <boxGeometry args={[2.8, 0.55, 0.62]} />
              <meshStandardMaterial color="#2f2017" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* Carved Limestone Tablet on West Pew */}
        <mesh position={[-3.2, 0.82, -97.5]} rotation={[-0.18, 0.12, 0]}>
          <boxGeometry args={[0.42, 0.08, 0.34]} />
          <meshStandardMaterial color="#69635b" roughness={0.92} />
        </mesh>
        {/* Cracked Stone Altar + Warm Candles + Hidden Back-of-Altar Inscription */}
        <mesh position={[0, 0.55, -102.5]}>
          <boxGeometry args={[2.6, 1.1, 0.88]} />
          <meshStandardMaterial color="#4a4642" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.85, -102.98]}>
          <planeGeometry args={[0.9, 0.32]} />
          <meshStandardMaterial color="#6b5e50" roughness={0.95} />
        </mesh>
        {[-0.8, 0.8].map((cx, i) => (
          <group key={i} position={[cx, 1.24, -102.5]}>
            <mesh>
              <cylinderGeometry args={[0.04, 0.045, 0.26, 8]} />
              <meshStandardMaterial color="#d8cfb8" roughness={0.85} />
            </mesh>
            {!envState.candlesOut && (
              <mesh position={[0, 0.16, 0]}>
                <sphereGeometry args={[0.025, 6, 6]} />
                <meshStandardMaterial color="#ffdca0" emissive="#ff9933" emissiveIntensity={3.0} />
              </mesh>
            )}
          </group>
        ))}
        <PuzzlePedestal puzzleId="puzzle_room_08" position={[0, 1.24, -102.5]} color="#c48a42" />
        <GatedKeyPickup itemId="key_room_08" puzzleId="puzzle_room_08" position={[0, 1.48, -102.1]} />
      </group>
      )}

      {/* ==================== ROOM 10: THE ARCHIVE (z: -120 to -134) ==================== */}
      {isRoomActive(10) && (
      <group position={[0, 0, -14]}>
        {/* Towering Filing Cabinet & Shelf Rows */}
        {[
          [-3.4, -110.5],
          [3.4, -110.5],
          [-3.4, -115.5],
          [3.4, -115.5],
        ].map(([sx, sz], i) => (
          <mesh key={i} position={[sx, 1.35, sz]}>
            <boxGeometry args={[2.2, 2.7, 0.68]} />
            <meshStandardMaterial color="#2f2a22" roughness={0.88} metalness={0.25} />
          </mesh>
        ))}
        {/* Vintage Reel-to-Reel Tape Player on Front-West Shelf */}
        <group position={[-3.4, 1.15, -109.7]}>
          <mesh>
            <boxGeometry args={[0.52, 0.28, 0.36]} />
            <meshStandardMaterial color="#252422" metalness={0.45} roughness={0.65} />
          </mesh>
          <mesh position={[-0.12, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.03, 14]} />
            <meshStandardMaterial color="#6e685e" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0.12, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.03, 14]} />
            <meshStandardMaterial color="#6e685e" metalness={0.7} roughness={0.35} />
          </mesh>
        </group>
        {/* Concealed Compartment Behind Rear-West Cabinet (Optional Hint R09) */}
        <mesh position={[-4.85, 1.0, -116.3]}>
          <boxGeometry args={[0.24, 0.34, 0.24]} />
          <meshStandardMaterial color="#42392b" metalness={0.4} roughness={0.75} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_09" position={[3.4, 1.15, -115.0]} color="#b09658" />
        <GatedKeyPickup itemId="key_room_09" puzzleId="puzzle_room_09" position={[3.4, 1.42, -114.7]} />
      </group>
      )}

      {/* ==================== ROOM 11: THE CONJURING — MISS ME (z: -134 to -148) ==================== */}
      {isRoomActive(11) && (
        <group position={[0, 0, -14]}>
          {/* Hand-painted dark-red blood "MISS ME" message physically attached to East wall */}
          <MissMeBloodWall />

          {/* Dried blood pool & splatters beneath the MISS ME wall */}
          <BloodDecal position={[4.55, 0.015, -128.0]} scale={1.55} />
          <BloodDecal position={[4.25, 0.015, -126.4]} scale={0.75} />

          {/* Tilted Antique Abandoned Wooden Wardrobe along West Wall */}
          <group position={[-4.65, 1.15, -125.2]} rotation={[0, 0.14, 0.03]}>
            <mesh>
              <boxGeometry args={[0.85, 2.3, 1.75]} />
              <meshStandardMaterial color="#1f1712" roughness={0.92} />
            </mesh>
            {/* Half-open crooked wardrobe door */}
            <mesh position={[0.52, 0, 0.42]} rotation={[0, -0.58, 0]}>
              <boxGeometry args={[0.06, 2.18, 0.82]} />
              <meshStandardMaterial color="#19120e" roughness={0.92} />
            </mesh>
          </group>

          {/* Wardrobe Brass Lockbox & Physical Collectible Room 10 Key (revealed only after solving 426) */}
          <PuzzlePedestal puzzleId="puzzle_room_10_conjuring" position={[-4.25, 1.05, -125.2]} color="#9e2a2a" />
          <GatedKeyPickup
            itemId="key_room_10_conjuring"
            puzzleId="puzzle_room_10_conjuring"
            position={[-4.1, 1.32, -125.2]}
          />

          {/* Overturned Heavy Wooden Table & Broken Chair */}
          <group position={[-2.7, 0.48, -129.6]} rotation={[0.42, 0.35, 1.18]}>
            <mesh>
              <boxGeometry args={[1.45, 0.08, 0.88]} />
              <meshStandardMaterial color="#261c15" roughness={0.92} />
            </mesh>
            {[
              [-0.62, -0.4, -0.34],
              [0.62, -0.4, -0.34],
              [-0.62, -0.4, 0.34],
              [0.62, -0.4, 0.34],
            ].map(([lx, ly, lz], idx) => (
              <mesh key={idx} position={[lx, ly, lz]}>
                <boxGeometry args={[0.07, 0.78, 0.07]} />
                <meshStandardMaterial color="#1d1510" roughness={0.94} />
              </mesh>
            ))}
          </group>

          {/* Fallen Crooked Wooden Chair near South-East corner */}
          <group position={[2.6, 0.26, -123.5]} rotation={[1.38, -0.6, 0.25]}>
            <mesh>
              <boxGeometry args={[0.48, 0.06, 0.46]} />
              <meshStandardMaterial color="#241a13" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0.38, -0.21]}>
              <boxGeometry args={[0.46, 0.7, 0.06]} />
              <meshStandardMaterial color="#201711" roughness={0.92} />
            </mesh>
          </group>

          {/* Crooked Shattered Portrait Frame on West Wall (weathered brass frame for clear flashlight visibility) */}
          <group position={[-5.3, 1.9, -129.8]} rotation={[0, Math.PI / 2, -0.18]}>
            <mesh>
              <boxGeometry args={[0.92, 1.18, 0.05]} />
              <meshStandardMaterial color="#6e5736" metalness={0.55} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[0.76, 1.02]} />
              <meshStandardMaterial
                color="#26211c"
                emissive="#1a1510"
                emissiveIntensity={0.45}
                roughness={0.85}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* ==================== ROOM 12: THE FINAL CORRIDOR (z: -148 to -166) ==================== */}
      {isRoomActive(12) && (
      <group position={[0, 0, -14]}>
        <WallWriting text="409 • 1974 • ELENA" position={[-5.25, 2.0, -142.0]} rotation={[0, Math.PI / 2, 0]} scale={[3.4, 1.1, 1]} />
        <WallWriting text="IT FOLLOWS YOU" position={[5.25, 2.0, -145.5]} rotation={[0, -Math.PI / 2, 0]} scale={[3.4, 1.1, 1]} />
        {[-137, -141, -145, -149].map((bz, i) => (
          <BloodDecal key={i} position={[i % 2 === 0 ? -0.4 : 0.4, 0.015, bz]} scale={1.3} />
        ))}
        {/* Engraved Brass Testament Plaque on West Wall */}
        <mesh position={[-5.28, 1.55, -142.0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.92, 0.48, 0.05]} />
          <meshStandardMaterial color="#8a7240" metalness={0.82} roughness={0.36} />
        </mesh>
        {/* Secret Recessed Wall Panel on East Wall (Optional Hint R11) */}
        <mesh position={[5.28, 0.95, -138.2]}>
          <boxGeometry args={[0.08, 0.46, 0.46]} />
          <meshStandardMaterial color="#382222" metalness={0.6} roughness={0.6} />
        </mesh>
        <PuzzlePedestal puzzleId="puzzle_room_10" position={[3.6, 1.2, -147.5]} color="#cc2222" />
        <GatedKeyPickup itemId="key_room_10" puzzleId="puzzle_room_10" position={[3.35, 1.5, -147.5]} />
        {/* Subtle Cold Moonlight beyond the Final Corridor */}
        <pointLight position={[0, 2.2, -152.6]} color="#7a9eb0" intensity={1.1} distance={7} decay={1.85} />
      </group>
      )}

      {/* ==================== ELEVATOR + SECRET ROOM 13: THE CURSE (z: -165.4 to -184.0) ==================== */}
      {(isRoomActive(12) || isRoomActive(13)) && (
        <group>
          <ElevatorAndCurseSetpiece />
          <PuzzlePedestal puzzleId="puzzle_room_13_curse" position={[0, 1.25, -177.2]} color="#9e1c24" />
          <GatedKeyPickup
            itemId="key_room_13_curse"
            puzzleId="puzzle_room_13_curse"
            position={[0, 1.52, -176.7]}
          />
        </group>
      )}
    </group>
  );
};
