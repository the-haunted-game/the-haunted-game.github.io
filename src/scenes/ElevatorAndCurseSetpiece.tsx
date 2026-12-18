import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ELEVATOR_CABIN_CENTER, elevatorController } from '../systems/ElevatorController';

/**
 * Room 12 Exit -> Underground Elevator Cabin (z: -165.4 to -168.3)
 * + Secret Room 13 — THE CURSE (z: -168.3 to -184.0).
 *
 * - Elevator cabin moves & vibrates as one unified local group during the 12s descent.
 * - North sliding steel doors open directly into Room 13 — THE CURSE with zero black screen.
 * - Dynamic crimson LED floor indicator ticks abnormally (01 -> B1 -> B4 -> ?? -> ERR -> -13).
 * - ZERO visible ghosts or humanoid entities.
 */
export const ElevatorAndCurseSetpiece: React.FC = () => {
  const cabinRef = useRef<THREE.Group>(null);
  const southLeftDoorRef = useRef<THREE.Mesh>(null);
  const southRightDoorRef = useRef<THREE.Mesh>(null);
  const northLeftDoorRef = useRef<THREE.Mesh>(null);
  const northRightDoorRef = useRef<THREE.Mesh>(null);
  const cabinLightRef = useRef<THREE.PointLight>(null);
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lastFloorLabelRef = useRef<string>('');

  // Dynamic CanvasTexture for the abnormal red LED floor indicator inside the elevator
  const { floorTex, drawFloor } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const draw = (label: string) => {
      if (!ctx) return;
      ctx.fillStyle = '#090606';
      ctx.fillRect(0, 0, 256, 96);
      ctx.strokeStyle = '#3a1a1a';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 88);
      ctx.fillStyle = label === 'ERR' || label === '-13' ? '#ff2424' : '#e05a3a';
      ctx.font = 'bold 54px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 128, 50);
      tex.needsUpdate = true;
    };
    draw('01');
    return { floorTex: tex, drawFloor: draw };
  }, []);

  // Subterranean ritual circle texture for Room 13 floor
  const ritualTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(135, 14, 18, 0.78)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 256, 220, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 256, 178, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle geometric ritual lines
      for (let i = 0; i < 6; i++) {
        const a1 = (i * Math.PI) / 3;
        const a2 = ((i + 2) * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(256 + Math.cos(a1) * 178, 256 + Math.sin(a1) * 178);
        ctx.lineTo(256 + Math.cos(a2) * 178, 256 + Math.sin(a2) * 178);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      floorTex.dispose();
      ritualTex.dispose();
    };
  }, [floorTex, ritualTex]);

  useFrame(() => {
    const frame = elevatorController.updateFrame(performance.now());

    if (cabinRef.current) {
      cabinRef.current.position.set(
        ELEVATOR_CABIN_CENTER[0] + frame.cabinOffset[0],
        ELEVATOR_CABIN_CENTER[1] + frame.cabinOffset[1],
        ELEVATOR_CABIN_CENTER[2] + frame.cabinOffset[2]
      );
    }

    // Twin sliding steel doors (South facing Room 12, North facing Room 13)
    const southSlide = frame.southDoorOpen * 0.78;
    if (southLeftDoorRef.current) southLeftDoorRef.current.position.x = -0.425 - southSlide;
    if (southRightDoorRef.current) southRightDoorRef.current.position.x = 0.425 + southSlide;

    const northSlide = frame.northDoorOpen * 0.78;
    if (northLeftDoorRef.current) northLeftDoorRef.current.position.x = -0.425 - northSlide;
    if (northRightDoorRef.current) northRightDoorRef.current.position.x = 0.425 + northSlide;

    if (cabinLightRef.current) {
      // Physically calibrated PBR interior cabin light so floor, walls, handrails & doors are clearly visible
      cabinLightRef.current.intensity = frame.lightIntensity * 9.5;
    }
    if (bulbMatRef.current) {
      bulbMatRef.current.emissiveIntensity = frame.lightIntensity * 1.65;
    }

    if (frame.floorLabel !== lastFloorLabelRef.current) {
      lastFloorLabelRef.current = frame.floorLabel;
      drawFloor(frame.floorLabel);
    }
  });

  return (
    <group>
      {/* ==================== OLD HOSPITAL ELEVATOR CABIN (z: -165.4 to -168.3) ==================== */}
      {/* Fixed Exterior Steel Frame on Room 12 side (z = -165.32) + Room 13 side (z = -168.32) */}
      <mesh position={[0, 2.75, -165.28]}>
        <boxGeometry args={[2.0, 0.32, 0.14]} />
        <meshStandardMaterial color="#2a2d2f" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* Glowing "ELEVATOR" Call Button Box on Room 12 right jamb */}
      <mesh position={[1.18, 1.32, -165.22]}>
        <boxGeometry args={[0.16, 0.28, 0.06]} />
        <meshStandardMaterial color="#26282a" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[1.18, 1.36, -165.18]}>
        <sphereGeometry args={[0.024, 8, 8]} />
        <meshStandardMaterial color="#ff5533" emissive="#cc2211" emissiveIntensity={2.0} />
      </mesh>

      {/* Dividing wall flanges separating Elevator Vestibule from Room 13 */}
      <mesh position={[-3.55, 1.95, -168.3]}>
        <boxGeometry args={[4.1, 3.9, 0.3]} />
        <meshStandardMaterial color="#1f1718" roughness={0.92} />
      </mesh>
      <mesh position={[3.55, 1.95, -168.3]}>
        <boxGeometry args={[4.1, 3.9, 0.3]} />
        <meshStandardMaterial color="#1f1718" roughness={0.92} />
      </mesh>
      <mesh position={[0, 3.3, -168.3]}>
        <boxGeometry args={[3.0, 1.2, 0.3]} />
        <meshStandardMaterial color="#1f1718" roughness={0.92} />
      </mesh>

      {/* Moving / Vibrating Enclosed Elevator Cabin Group (zero gaps on all 6 faces) */}
      <group ref={cabinRef} position={[0, 0, -166.9]}>
        {/* Solid Steel Floor Slab (weathered matte dark steel so floor is clearly visible beneath player) */}
        <mesh position={[0, -0.02, 0]} receiveShadow>
          <boxGeometry args={[2.78, 0.08, 2.94]} />
          <meshStandardMaterial color="#2a2d30" metalness={0.32} roughness={0.76} />
        </mesh>
        {/* Subtle Steel Floor Threshold & Ribbed Safety Strips (clear 3D floor perspective) */}
        {[-1.24, -0.45, 0.45, 1.24].map((fz, i) => (
          <mesh key={`floor_rib_${i}`} position={[0, 0.025, fz]}>
            <boxGeometry args={[2.56, 0.012, 0.08]} />
            <meshStandardMaterial color="#1b1d1f" metalness={0.5} roughness={0.65} />
          </mesh>
        ))}

        {/* Solid Steel Ceiling Slab + Recessed Ceiling Frame */}
        <mesh position={[0, 2.92, 0]}>
          <boxGeometry args={[2.78, 0.08, 2.94]} />
          <meshStandardMaterial color="#1e2022" metalness={0.35} roughness={0.78} />
        </mesh>

        {/* Solid West & East Rusted Steel Cabin Interior Walls (overlap floor, ceiling & front/rear jambs) */}
        <mesh position={[-1.33, 1.44, 0]}>
          <boxGeometry args={[0.1, 2.96, 2.94]} />
          <meshStandardMaterial color="#302d2a" metalness={0.35} roughness={0.74} />
        </mesh>
        <mesh position={[1.33, 1.44, 0]}>
          <boxGeometry args={[0.1, 2.96, 2.94]} />
          <meshStandardMaterial color="#302d2a" metalness={0.35} roughness={0.74} />
        </mesh>

        {/* Vertical Interior Cabin Wall Panel Ribs & Kickplates (unmistakable 3D elevator depth) */}
        {[-1, 1].map((side) => (
          <group key={`wall_detail_${side}`}>
            {/* Lower Steel Kickplate */}
            <mesh position={[side * 1.27, 0.24, 0]}>
              <boxGeometry args={[0.025, 0.44, 2.68]} />
              <meshStandardMaterial color="#212325" metalness={0.48} roughness={0.68} />
            </mesh>
            {/* Vertical Panel Dividers */}
            {[-0.88, 0, 0.88].map((rz, idx) => (
              <mesh key={idx} position={[side * 1.27, 1.44, rz]}>
                <boxGeometry args={[0.03, 2.86, 0.05]} />
                <meshStandardMaterial color="#1c1a18" metalness={0.5} roughness={0.65} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Solid North Face Left/Right Return Jambs & Top Transom Header (seals left/right/top gaps around doors) */}
        <mesh position={[-1.08, 1.44, -1.42]}>
          <boxGeometry args={[0.58, 2.96, 0.1]} />
          <meshStandardMaterial color="#272524" metalness={0.38} roughness={0.72} />
        </mesh>
        <mesh position={[1.08, 1.44, -1.42]}>
          <boxGeometry args={[0.58, 2.96, 0.1]} />
          <meshStandardMaterial color="#272524" metalness={0.38} roughness={0.72} />
        </mesh>
        <mesh position={[0, 2.77, -1.42]}>
          <boxGeometry args={[2.76, 0.3, 0.1]} />
          <meshStandardMaterial color="#242322" metalness={0.4} roughness={0.7} />
        </mesh>

        {/* Solid South Face Left/Right Return Jambs & Top Transom Header (seals Room 12 side completely) */}
        <mesh position={[-1.08, 1.44, 1.42]}>
          <boxGeometry args={[0.58, 2.96, 0.1]} />
          <meshStandardMaterial color="#272524" metalness={0.38} roughness={0.72} />
        </mesh>
        <mesh position={[1.08, 1.44, 1.42]}>
          <boxGeometry args={[0.58, 2.96, 0.1]} />
          <meshStandardMaterial color="#272524" metalness={0.38} roughness={0.72} />
        </mesh>
        <mesh position={[0, 2.77, 1.42]}>
          <boxGeometry args={[2.76, 0.3, 0.1]} />
          <meshStandardMaterial color="#242322" metalness={0.4} roughness={0.7} />
        </mesh>

        {/* Metallic Handrails on Both Cabin Walls */}
        <mesh position={[-1.2, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 2.2, 8]} />
          <meshStandardMaterial color="#6e6a64" metalness={0.75} roughness={0.38} />
        </mesh>
        <mesh position={[1.2, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 2.2, 8]} />
          <meshStandardMaterial color="#6e6a64" metalness={0.75} roughness={0.38} />
        </mesh>

        {/* Interior Elevator Floor Button Panel (East Wall) */}
        <mesh position={[1.26, 1.32, -0.82]}>
          <boxGeometry args={[0.05, 0.56, 0.24]} />
          <meshStandardMaterial color="#1a1c1e" metalness={0.55} roughness={0.52} />
        </mesh>
        {[-0.14, -0.05, 0.04, 0.13].map((by, i) => (
          <mesh key={i} position={[1.23, 1.32 + by, -0.82]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshStandardMaterial
              color={i === 0 ? '#ff3322' : '#8a7a60'}
              emissive={i === 0 ? '#cc1100' : '#4a3a20'}
              emissiveIntensity={i === 0 ? 1.8 : 0.7}
            />
          </mesh>
        ))}

        {/* Abnormal LED Floor Indicator Display mounted cleanly in front of North Transom Header */}
        <mesh position={[0, 2.74, -1.31]}>
          <boxGeometry args={[0.68, 0.26, 0.05]} />
          <meshStandardMaterial color="#151618" metalness={0.6} roughness={0.5} />
        </mesh>
        <mesh position={[0, 2.74, -1.28]}>
          <planeGeometry args={[0.62, 0.21]} />
          <meshBasicMaterial map={floorTex} toneMapped={false} />
        </mesh>

        {/* Flickering Ceiling Cage Bulb */}
        <mesh position={[0, 2.8, 0]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial
            ref={bulbMatRef}
            color="#ffe4b8"
            emissive="#ffaa55"
            emissiveIntensity={1.6}
          />
        </mesh>
        <pointLight
          ref={cabinLightRef}
          position={[0, 2.55, 0]}
          color="#ffd2a0"
          intensity={9.5}
          distance={7.5}
          decay={1.65}
        />

        {/* Twin Sliding Steel Doors — South Face (Room 12 side, matte weathered steel with dark center rubber seam) */}
        <mesh ref={southLeftDoorRef} position={[-0.425, 1.33, 1.36]}>
          <boxGeometry args={[0.86, 2.68, 0.07]} />
          <meshStandardMaterial color="#2c2f32" metalness={0.34} roughness={0.74} />
          <mesh position={[0.42, 0, -0.04]}>
            <boxGeometry args={[0.03, 2.66, 0.02]} />
            <meshStandardMaterial color="#111214" roughness={0.92} />
          </mesh>
        </mesh>
        <mesh ref={southRightDoorRef} position={[0.425, 1.33, 1.36]}>
          <boxGeometry args={[0.86, 2.68, 0.07]} />
          <meshStandardMaterial color="#2c2f32" metalness={0.34} roughness={0.74} />
          <mesh position={[-0.42, 0, -0.04]}>
            <boxGeometry args={[0.03, 2.66, 0.02]} />
            <meshStandardMaterial color="#111214" roughness={0.92} />
          </mesh>
        </mesh>

        {/* Twin Sliding Steel Doors — North Face (opens into Room 13, matte weathered steel with dark center rubber seam) */}
        <mesh ref={northLeftDoorRef} position={[-0.425, 1.33, -1.36]}>
          <boxGeometry args={[0.86, 2.68, 0.07]} />
          <meshStandardMaterial color="#2c2f32" metalness={0.34} roughness={0.74} />
          <mesh position={[0.42, 0, 0.04]}>
            <boxGeometry args={[0.03, 2.66, 0.02]} />
            <meshStandardMaterial color="#111214" roughness={0.92} />
          </mesh>
        </mesh>
        <mesh ref={northRightDoorRef} position={[0.425, 1.33, -1.36]}>
          <boxGeometry args={[0.86, 2.68, 0.07]} />
          <meshStandardMaterial color="#2c2f32" metalness={0.34} roughness={0.74} />
          <mesh position={[-0.42, 0, 0.04]}>
            <boxGeometry args={[0.03, 2.66, 0.02]} />
            <meshStandardMaterial color="#111214" roughness={0.92} />
          </mesh>
        </mesh>
      </group>

      {/* ==================== SECRET ROOM 13: THE CURSE (z: -168.3 to -184.0) ==================== */}
      <group>
        {/* Ritual Crimson Circle on the Subterranean Stone Floor */}
        <mesh position={[0, 0.02, -177.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6.4, 6.4]} />
          <meshStandardMaterial map={ritualTex} transparent depthWrite={false} roughness={0.6} />
        </mesh>

        {/* Central Subterranean Curse Altar */}
        <mesh position={[0, 0.58, -177.2]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 1.16, 1.05]} />
          <meshStandardMaterial color="#1f1819" roughness={0.92} />
        </mesh>

        {/* Flickering Crimson Ritual Candles around the Altar */}
        {[
          [-1.25, -176.2],
          [1.25, -176.2],
          [-1.25, -178.2],
          [1.25, -178.2],
        ].map(([cx, cz], i) => (
          <group key={i} position={[cx, 0.16, cz]}>
            <mesh>
              <cylinderGeometry args={[0.045, 0.055, 0.32, 8]} />
              <meshStandardMaterial color="#b8a898" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <sphereGeometry args={[0.03, 6, 6]} />
              <meshStandardMaterial color="#ff9955" emissive="#ff4411" emissiveIntensity={3.2} />
            </mesh>
          </group>
        ))}

        {/* Carved Obsidian Curse Tablet on West Pedestal (r13_curse_tablet) */}
        <group position={[-2.8, 0, -174.5]}>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[0.65, 1.1, 0.55]} />
            <meshStandardMaterial color="#1e1b1c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.16, 0]} rotation={[-0.35, 0.25, 0]}>
            <boxGeometry args={[0.48, 0.06, 0.38]} />
            <meshStandardMaterial color="#342c2e" metalness={0.35} roughness={0.55} />
          </mesh>
        </group>

        {/* Hanging Rusted Chains from Ceiling */}
        {[
          [-3.8, -171.5],
          [3.8, -171.5],
          [-3.8, -180.5],
          [3.8, -180.5],
        ].map(([hx, hz], i) => (
          <mesh key={i} position={[hx, 2.75, hz]}>
            <cylinderGeometry args={[0.025, 0.025, 2.2, 6]} />
            <meshStandardMaterial color="#2b2626" metalness={0.8} roughness={0.5} />
          </mesh>
        ))}

        {/* Atmospheric Subterranean Crimson Glow illuminating Room 13 directly beyond the Elevator Doors */}
        <pointLight position={[0, 2.3, -174.5]} color="#b8242c" intensity={2.6} distance={13} decay={2} />
        <pointLight position={[0, 1.9, -181.5]} color="#881822" intensity={1.8} distance={9} decay={2} />
      </group>
    </group>
  );
};
