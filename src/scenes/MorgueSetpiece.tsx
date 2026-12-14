import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../store/gameStore';
import { audioSystem } from '../systems/AudioSystem';
import { horrorAudioManager } from '../systems/HorrorAudioManager';

/** Procedural creased white mortuary linen sheet texture */
function createSheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4d8da';
  ctx.fillRect(0, 0, 512, 512);

  // Organic diagonal cloth folds & shadows
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 18 + Math.random() * 55;
    const h = 80 + Math.random() * 220;
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, 'rgba(30, 42, 52, 0)');
    grad.addColorStop(0.5, 'rgba(30, 42, 52, 0.14)');
    grad.addColorStop(1, 'rgba(30, 42, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Realistic pale mortuary skin & face texture (no cartoon/glowing features) */
function createCorpseFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 240, 28, 256, 256, 270);
  grad.addColorStop(0, '#b2babf');
  grad.addColorStop(0.6, '#8b959c');
  grad.addColorStop(1, '#545d64');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic post-mortem mottling
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = `rgba(38, 46, 54, ${0.03 + Math.random() * 0.055})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawHollow = (cx: number, cy: number, rx: number, ry: number, a: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, `rgba(18, 22, 28, ${a})`);
    g.addColorStop(1, 'rgba(18, 22, 28, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Hollowed cheekbones & deep shadowed eye sockets
  drawHollow(174, 298, 42, 30, 0.42);
  drawHollow(338, 298, 42, 30, 0.42);
  drawHollow(212, 222, 34, 23, 0.85);
  drawHollow(300, 222, 34, 23, 0.85);

  // Dead sunken eyes (realistic grey sclera + dark pupil, zero glow)
  [212, 300].forEach((ex) => {
    ctx.fillStyle = '#8b9296';
    ctx.beginPath();
    ctx.ellipse(ex, 222, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14171a';
    ctx.beginPath();
    ctx.arc(ex, 222, 4.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Shadowed nostrils & parted dry pale lips
  drawHollow(244, 288, 8, 5, 0.58);
  drawHollow(268, 288, 8, 5, 0.58);
  ctx.fillStyle = '#2d2930';
  ctx.beginPath();
  ctx.moveTo(222, 338);
  ctx.quadraticCurveTo(256, 326, 290, 338);
  ctx.quadraticCurveTo(256, 352, 222, 338);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistically contoured draped cloth sheet mesh that hugs a lying human body
 * (head mound, chest rise, waist dip, knee rise, and draped side skirts touching the table).
 */
function createDrapedSheetGeometry(
  width: number,
  length: number,
  mode: 'full' | 'upper' | 'lower'
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 24, 32);
  geo.rotateX(-Math.PI / 2); // lay flat in XZ plane, Y is height above table
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (width / 2); // -1..1 across table width
    const nz = z / (length / 2); // -1 (head end) .. +1 (foot end)

    // Cross-section dome profile: high over center body, smoothly draping down to table at edges
    const cross = Math.max(0, 1 - Math.pow(nx * 1.12, 2));
    const smoothCross = Math.pow(cross, 0.72);

    // Longitudinal anatomical contour
    let bodyHeight = 0.22;
    if (mode === 'full') {
      const headBump = Math.exp(-Math.pow((nz + 0.78) * 5.2, 2)) * 0.23;
      const chestBump = Math.exp(-Math.pow((nz + 0.28) * 2.8, 2)) * 0.26;
      const hipBump = Math.exp(-Math.pow((nz - 0.12) * 3.0, 2)) * 0.21;
      const kneeBump = Math.exp(-Math.pow((nz - 0.52) * 3.2, 2)) * 0.17;
      bodyHeight = Math.max(headBump, chestBump, hipBump, kneeBump, 0.06);
    } else if (mode === 'upper') {
      const headBump = Math.exp(-Math.pow((nz + 0.58) * 3.8, 2)) * 0.24;
      const chestBump = Math.exp(-Math.pow((nz - 0.15) * 2.2, 2)) * 0.27;
      bodyHeight = Math.max(headBump, chestBump, 0.08);
    } else {
      const hipBump = Math.exp(-Math.pow((nz + 0.45) * 2.4, 2)) * 0.22;
      const kneeBump = Math.exp(-Math.pow((nz - 0.25) * 2.6, 2)) * 0.17;
      bodyHeight = Math.max(hipBump, kneeBump, 0.06);
    }

    // Subtle organic cloth wrinkles
    const wrinkle =
      Math.sin(x * 19 + z * 9) * 0.009 + Math.cos(z * 16 - x * 11) * 0.007;

    const y = bodyHeight * smoothCross + wrinkle * smoothCross + 0.012;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sleek Stainless Steel Morgue Examination Table (top surface sits strictly at y = 0.94) */
const ExaminationTable: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Four slender stainless steel legs with rubber feet */}
    {[
      [-0.44, 0.44, -0.96],
      [0.44, 0.44, -0.96],
      [-0.44, 0.44, 0.96],
      [0.44, 0.44, 0.96],
    ].map(([lx, ly, lz], idx) => (
      <mesh key={idx} position={[lx, ly, lz]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 0.88, 10]} />
        <meshStandardMaterial color="#4e5a60" metalness={0.85} roughness={0.28} />
      </mesh>
    ))}
    {/* Lower support crossbars */}
    <mesh position={[0, 0.22, -0.96]}>
      <boxGeometry args={[0.9, 0.03, 0.03]} />
      <meshStandardMaterial color="#465258" metalness={0.82} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.22, 0.96]}>
      <boxGeometry args={[0.9, 0.03, 0.03]} />
      <meshStandardMaterial color="#465258" metalness={0.82} roughness={0.3} />
    </mesh>
    {/* Stainless examination top (y = 0.88..0.94) */}
    <mesh position={[0, 0.91, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.06, 0.06, 2.26]} />
      <meshStandardMaterial color="#78878e" metalness={0.86} roughness={0.22} />
    </mesh>
    {/* Raised drainage perimeter lip */}
    <mesh position={[0, 0.95, -1.11]}>
      <boxGeometry args={[1.06, 0.03, 0.04]} />
      <meshStandardMaterial color="#68767d" metalness={0.88} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.95, 1.11]}>
      <boxGeometry args={[1.06, 0.03, 0.04]} />
      <meshStandardMaterial color="#68767d" metalness={0.88} roughness={0.25} />
    </mesh>
  </group>
);

/** Permanently motionless corpse lying flat on examination table under draped white sheet with bare feet visible */
const MotionlessCoveredBody: React.FC<{
  position: [number, number, number];
  sheetTex: THREE.CanvasTexture;
  fullSheetGeo: THREE.BufferGeometry;
}> = ({ position, sheetTex, fullSheetGeo }) => (
  <group position={position}>
    {/* Draped white mortuary sheet resting flush on table top (y = 0) */}
    <mesh geometry={fullSheetGeo} position={[0, 0, -0.08]} castShadow receiveShadow>
      <meshStandardMaterial map={sheetTex} roughness={0.9} side={THREE.DoubleSide} />
    </mesh>
    {/* Two pale bare feet protruding naturally from bottom hem of sheet (like reference image) */}
    <group position={[-0.12, 0.06, 0.82]} rotation={[0.25, -0.14, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.085, 0.16, 0.065]} />
        <meshStandardMaterial color="#9fa6ab" roughness={0.82} />
      </mesh>
    </group>
    <group position={[0.12, 0.06, 0.82]} rotation={[0.25, 0.14, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.085, 0.16, 0.065]} />
        <meshStandardMaterial color="#9fa6ab" roughness={0.82} />
      </mesh>
    </group>
  </group>
);

/**
 * Room 07 — The Morgue:
 * Features grounded stainless examination tables, permanently motionless sheet-covered bodies,
 * and ONE realistic human corpse lying completely flat on the West Table [-3.2, 0, -85.5]
 * that triggers by proximity (~2.2m) to violently sit upright, stare at the player, and collapse back.
 */
export const MorgueSetpiece: React.FC = () => {
  const morgueCorpseActive = useGameStore((s) => s.morgueCorpseActive);
  const triggerMorgueCorpseEvent = useGameStore((s) => s.triggerMorgueCorpseEvent);
  const finishMorgueCorpseEvent = useGameStore((s) => s.finishMorgueCorpseEvent);

  const sheetTex = useMemo(() => createSheetTexture(), []);
  const faceTex = useMemo(() => createCorpseFaceTexture(), []);
  const fullSheetGeo = useMemo(() => createDrapedSheetGeometry(0.92, 1.78, 'full'), []);
  const upperSheetGeo = useMemo(() => createDrapedSheetGeometry(0.92, 0.96, 'upper'), []);
  const lowerSheetGeo = useMemo(() => createDrapedSheetGeometry(0.92, 0.92, 'lower'), []);

  // Anatomically proportioned sculpted human head
  const headGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.108, 24, 24);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      v.y *= 1.24;
      v.x *= 0.86;
      if (v.y < -0.02) {
        const t = Math.min(1, (-v.y - 0.02) / 0.12);
        v.x *= 1 - t * 0.34;
      }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      sheetTex.dispose();
      faceTex.dispose();
      fullSheetGeo.dispose();
      upperSheetGeo.dispose();
      lowerSheetGeo.dispose();
      headGeo.dispose();
    };
  }, [sheetTex, faceTex, fullSheetGeo, upperSheetGeo, lowerSheetGeo, headGeo]);

  // Grounded skeletal joint refs for the ONE sitting corpse on West Table [-3.2, 0.94, -85.5]
  const spinePivotRef = useRef<THREE.Group>(null);
  const neckRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const upperSheetRef = useRef<THREE.Group>(null);

  const animStartRef = useRef<number | null>(null);
  const cuesRef = useRef({
    synchronizedStart: false,
    collapseImpact: false,
    done: false,
  });

  // Ensure robotic_jumpscare.mp3 is preloaded as soon as Room 07 mounts
  useEffect(() => {
    void audioSystem.preloadRoboticJumpscare();
  }, []);

  const TABLE_X = -3.2;
  const TABLE_Z = -85.5;
  const TABLE_TOP_Y = 0.94;
  const TABLE_AUDIO_POS: [number, number, number] = [TABLE_X, 1.05, TABLE_Z];

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();

    // Proximity trigger (~2.15m from examination table) strictly inside Room 07, once only via centralized registry!
    if (
      state.phase === 'playing' &&
      state.currentLevel === 7 &&
      !state.morgueCorpseTriggered &&
      !state.roomScaresCompleted.room_07 &&
      state.getScareEventState('room_07_corpse_sit') === 'pending' &&
      !state.inspectedDocument &&
      !state.activePuzzleId &&
      !state.showJournal
    ) {
      const dist = Math.hypot(
        playerRuntime.position.x - TABLE_X,
        playerRuntime.position.z - TABLE_Z
      );
      if (dist <= 2.15) {
        triggerMorgueCorpseEvent();
      }
    }

    if (!spinePivotRef.current || !neckRef.current || !upperSheetRef.current) return;

    if (!morgueCorpseActive) {
      animStartRef.current = null;
      return;
    }

    const now = performance.now();
    if (animStartRef.current === null) {
      animStartRef.current = now;
      cuesRef.current = {
        synchronizedStart: false,
        collapseImpact: false,
        done: false,
      };
    }

    const elapsed = (now - animStartRef.current) / 1000;
    const cues = cuesRef.current;

    // SYNCHRONIZED START (t = 0.0s): Start robotic_jumpscare.mp3 AND sudden sit-up animation TOGETHER with ZERO delay!
    if (!cues.synchronizedStart) {
      cues.synchronizedStart = true;
      audioSystem.silenceForTension(2600);
      horrorAudioManager.playEvent('ROOM_07_MORGUE_IMPACT', TABLE_AUDIO_POS);
      if (!state.settings.reducedMotion) {
        state.setCameraShake(0.62 * state.settings.motionIntensity);
        setTimeout(() => useGameStore.getState().setCameraShake(0), 460);
      }
    }

    // PHASE 1 (0.0s – 0.45s): Corpse suddenly sits upright from flat supine; sheet slides off upper body!
    if (elapsed < 0.45) {
      // Fast, natural ease-out sit-up: pelvis/spine pivots from -PI/2 (flat on back) to +0.12 (seated upright)
      const p = 1 - Math.pow(1 - elapsed / 0.45, 3);
      spinePivotRef.current.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2, 0.12, p);

      // Arms lift & brace naturally with upper body
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(0, -0.35, p);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(0, -0.35, p);
      }

      // Upper sheet slides down off head & chest onto the lap!
      upperSheetRef.current.position.set(
        0,
        THREE.MathUtils.lerp(0, -0.02, p),
        THREE.MathUtils.lerp(-0.46, 0.12, p)
      );
      upperSheetRef.current.scale.set(1, THREE.MathUtils.lerp(1, 0.52, p), THREE.MathUtils.lerp(1, 0.62, p));
    }

    // PHASE 2 (0.45s – 2.15s): THE STARE — holds upright seated position, head turns smoothly to face player!
    if (elapsed >= 0.45 && elapsed < 2.15) {
      spinePivotRef.current.rotation.x = 0.12;
      const dx = playerRuntime.position.x - TABLE_X;
      const dz = playerRuntime.position.z - TABLE_Z;
      const targetYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.25, 1.25);
      neckRef.current.rotation.y = THREE.MathUtils.lerp(neckRef.current.rotation.y, targetYaw, delta * 5.5);
      neckRef.current.rotation.z = THREE.MathUtils.lerp(neckRef.current.rotation.z, 0.1, delta * 4);
    }

    // PHASE 3 (2.15s – 2.75s): Return backward onto examination table (WITHOUT replaying jumpscare audio!)
    if (elapsed >= 2.15 && elapsed < 2.75) {
      const p = Math.pow((elapsed - 2.15) / 0.6, 2); // accelerating gravity fall
      spinePivotRef.current.rotation.x = THREE.MathUtils.lerp(0.12, -Math.PI / 2, p);
      neckRef.current.rotation.y = THREE.MathUtils.lerp(neckRef.current.rotation.y, 0, p);
      neckRef.current.rotation.z = THREE.MathUtils.lerp(neckRef.current.rotation.z, 0, p);
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(-0.35, 0, p);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(-0.35, 0, p);
      }
      // Sheet settles back naturally over the body
      upperSheetRef.current.position.set(0, 0, THREE.MathUtils.lerp(0.12, -0.46, p));
      upperSheetRef.current.scale.set(1, THREE.MathUtils.lerp(0.52, 1, p), THREE.MathUtils.lerp(0.62, 1, p));

      if (elapsed >= 2.62 && !cues.collapseImpact) {
        cues.collapseImpact = true;
        audioSystem.playBodyTableImpact(TABLE_AUDIO_POS);
        if (!state.settings.reducedMotion) {
          state.setCameraShake(0.32 * state.settings.motionIntensity);
          setTimeout(() => useGameStore.getState().setCameraShake(0), 260);
        }
      }
    }

    // Complete & return permanently to motionless flat supine state
    if (elapsed >= 2.8 && !cues.done) {
      cues.done = true;
      spinePivotRef.current.rotation.set(-Math.PI / 2, 0, 0);
      neckRef.current.rotation.set(0, 0, 0);
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.set(0, 0, 0);
        rightArmRef.current.rotation.set(0, 0, 0);
      }
      upperSheetRef.current.position.set(0, 0, -0.46);
      upperSheetRef.current.scale.set(1, 1, 1);
      finishMorgueCorpseEvent();
    }
  });

  const skinColor = '#a0a8ad';
  const gownColor = '#9aa09a';

  return (
    <group>
      {/* Two West Stainless Examination Tables */}
      <ExaminationTable position={[TABLE_X, 0, TABLE_Z]} />
      <ExaminationTable position={[-3.2, 0, -81.2]} />

      {/* Permanently Motionless Covered Body #1 (South-West Table) */}
      <MotionlessCoveredBody
        position={[-3.2, TABLE_TOP_Y, -81.2]}
        sheetTex={sheetTex}
        fullSheetGeo={fullSheetGeo}
      />

      {/* Medical Equipment: Stainless IV Stand & Rolling Surgical Tray */}
      <mesh position={[-1.95, 1.05, -81.8]}>
        <cylinderGeometry args={[0.018, 0.018, 2.1, 8]} />
        <meshStandardMaterial color="#758085" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[-4.5, 0.85, -83.4]}>
        <boxGeometry args={[0.55, 0.05, 0.4]} />
        <meshStandardMaterial color="#6e7c82" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Cold Blue-White Overhead Mortuary Light Illuminating the West Table */}
      <pointLight position={[TABLE_X, 3.1, TABLE_Z]} color="#9bc2d6" intensity={2.3} distance={8} decay={1.8} />

      {/* ========================================================================
          THE ONE GROUNDED MORGUE CORPSE (Lying flush on West Table top y = 0.94)
          Starts 100% horizontal & motionless; sits upright on proximity (~2.2m)
         ======================================================================== */}
      <group position={[TABLE_X, TABLE_TOP_Y, TABLE_Z]}>
        {/* Flat Mortuary Pillow supporting the head */}
        <mesh position={[0, 0.03, -0.82]}>
          <boxGeometry args={[0.38, 0.06, 0.28]} />
          <meshStandardMaterial color="#b6bab8" roughness={0.95} />
        </mesh>

        {/* Stationary Lower Sheet draped naturally over hips & legs */}
        <mesh geometry={lowerSheetGeo} position={[0, 0, 0.36]} castShadow receiveShadow>
          <meshStandardMaterial map={sheetTex} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>

        {/* Animated Upper Sheet covering head & chest — slides down onto lap when corpse sits up! */}
        <group ref={upperSheetRef} position={[0, 0, -0.46]}>
          <mesh geometry={upperSheetGeo} castShadow receiveShadow>
            <meshStandardMaterial map={sheetTex} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* Pale Bare Feet protruding from the bottom of the sheet (flush on steel table!) */}
        <group position={[-0.12, 0.06, 0.86]} rotation={[0.25, -0.14, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.085, 0.16, 0.065]} />
            <meshStandardMaterial color={skinColor} roughness={0.82} />
          </mesh>
        </group>
        <group position={[0.12, 0.06, 0.86]} rotation={[0.25, 0.14, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.085, 0.16, 0.065]} />
            <meshStandardMaterial color={skinColor} roughness={0.82} />
          </mesh>
        </group>

        {/* Pelvis / Spine Pivot anchored FLUSH at y = 0.09 on top of the table (NEVER floats!) */}
        <group ref={spinePivotRef} position={[0, 0.09, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          {/* Realistic Human Torso in Soiled Hospital Mortuary Gown */}
          <mesh position={[0, 0.31, 0]} scale={[1.08, 1.0, 0.65]} castShadow>
            <cylinderGeometry args={[0.18, 0.15, 0.6, 18]} />
            <meshStandardMaterial color={gownColor} roughness={0.92} />
          </mesh>

          {/* Natural Shoulders */}
          <mesh position={[0, 0.57, 0]} scale={[1.15, 0.55, 0.68]} castShadow>
            <sphereGeometry args={[0.18, 16, 12]} />
            <meshStandardMaterial color={gownColor} roughness={0.92} />
          </mesh>

          {/* Neck + Sculpted Realistic Pale Head */}
          <group ref={neckRef} position={[0, 0.66, 0.01]}>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.042, 0.05, 0.11, 12]} />
              <meshStandardMaterial color={skinColor} roughness={0.78} />
            </mesh>
            <mesh geometry={headGeo} position={[0, 0.16, 0.01]} rotation={[0, -Math.PI / 2, 0]} castShadow>
              <meshStandardMaterial map={faceTex} roughness={0.72} metalness={0.04} />
            </mesh>
          </group>

          {/* Left Arm resting naturally beside body */}
          <group ref={leftArmRef} position={[-0.22, 0.55, 0]}>
            <mesh position={[0, -0.26, 0]} castShadow>
              <capsuleGeometry args={[0.036, 0.44, 6, 10]} />
              <meshStandardMaterial color={skinColor} roughness={0.8} />
            </mesh>
          </group>

          {/* Right Arm resting naturally beside body */}
          <group ref={rightArmRef} position={[0.22, 0.55, 0]}>
            <mesh position={[0, -0.26, 0]} castShadow>
              <capsuleGeometry args={[0.036, 0.44, 6, 10]} />
              <meshStandardMaterial color={skinColor} roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
