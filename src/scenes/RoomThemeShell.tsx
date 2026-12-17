import React, { useMemo } from 'react';
import { getRoomTheme } from '../data/roomThemes';
import { ROOMS_METADATA } from '../data/roomsData';
import { textureGenerator } from '../systems/TextureGenerator';
import { RoomId } from '../types/horror';

const H = 3.9;

interface RoomThemeShellProps {
  roomId: RoomId;
  isLowQuality: boolean;
}

/** Realistic weathered hospital waiting chair (low-poly, mobile-friendly) */
const WaitingChair: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Seat */}
    <mesh position={[0, 0.45, 0]}>
      <boxGeometry args={[0.52, 0.06, 0.48]} />
      <meshStandardMaterial color="#3c4738" roughness={0.88} />
    </mesh>
    {/* Backrest */}
    <mesh position={[0, 0.78, -0.21]}>
      <boxGeometry args={[0.5, 0.52, 0.06]} />
      <meshStandardMaterial color="#364032" roughness={0.9} />
    </mesh>
    {/* Metal Legs */}
    {[
      [-0.22, 0.22, -0.2],
      [0.22, 0.22, -0.2],
      [-0.22, 0.22, 0.2],
      [0.22, 0.22, 0.2],
    ].map(([lx, ly, lz], i) => (
      <mesh key={i} position={[lx, ly, lz]}>
        <boxGeometry args={[0.04, 0.44, 0.04]} />
        <meshStandardMaterial color="#2a302c" metalness={0.65} roughness={0.45} />
      </mesh>
    ))}
  </group>
);

/** Realistic stainless hospital IV drip stand with hanging saline bag */
const IVDripStand: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Base */}
    <mesh position={[0, 0.04, 0]}>
      <cylinderGeometry args={[0.22, 0.25, 0.06, 8]} />
      <meshStandardMaterial color="#4c5c5e" metalness={0.78} roughness={0.35} />
    </mesh>
    {/* Vertical stainless pole */}
    <mesh position={[0, 1.05, 0]}>
      <cylinderGeometry args={[0.018, 0.022, 2.02, 8]} />
      <meshStandardMaterial color="#8fa3a6" metalness={0.85} roughness={0.25} />
    </mesh>
    {/* Crossbar hook */}
    <mesh position={[0, 2.04, 0]}>
      <boxGeometry args={[0.34, 0.025, 0.025]} />
      <meshStandardMaterial color="#8fa3a6" metalness={0.85} roughness={0.25} />
    </mesh>
    {/* Translucent IV Saline Bag */}
    <mesh position={[0.12, 1.84, 0]}>
      <boxGeometry args={[0.11, 0.22, 0.05]} />
      <meshStandardMaterial color="#7ea0a3" transparent opacity={0.55} roughness={0.35} />
    </mesh>
  </group>
);

/** Wheeled stainless bedside medical cart */
const MedicalCart: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Lower & Upper Shelves */}
    <mesh position={[0, 0.24, 0]}>
      <boxGeometry args={[0.48, 0.04, 0.68]} />
      <meshStandardMaterial color="#5c6e70" metalness={0.75} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.84, 0]}>
      <boxGeometry args={[0.5, 0.04, 0.7]} />
      <meshStandardMaterial color="#6e8285" metalness={0.78} roughness={0.32} />
    </mesh>
    {/* Corner posts */}
    {[
      [-0.22, 0.44, -0.31],
      [0.22, 0.44, -0.31],
      [-0.22, 0.44, 0.31],
      [0.22, 0.44, 0.31],
    ].map(([px, py, pz], i) => (
      <mesh key={i} position={[px, py, pz]}>
        <boxGeometry args={[0.03, 0.84, 0.03]} />
        <meshStandardMaterial color="#4c5c5e" metalness={0.8} roughness={0.3} />
      </mesh>
    ))}
    {/* Medicine bottles on top tray */}
    <mesh position={[-0.08, 0.94, -0.1]}>
      <cylinderGeometry args={[0.035, 0.035, 0.14, 8]} />
      <meshStandardMaterial color="#3c7a7e" roughness={0.3} />
    </mesh>
    <mesh position={[0.08, 0.92, 0.08]}>
      <cylinderGeometry args={[0.03, 0.03, 0.1, 8]} />
      <meshStandardMaterial color="#9eb8ba" roughness={0.35} />
    </mesh>
  </group>
);

/**
 * Streamed Per-Room Visual Theme Shell & Unique 3D Architecture:
 * Renders each room's unique weathered walls, floor, ceiling, and genuinely distinct
 * 3D architecture, furniture, and storytelling props (no artificial neon stripes).
 */
export const RoomThemeShell: React.FC<RoomThemeShellProps> = ({ roomId, isLowQuality }) => {
  const theme = useMemo(() => getRoomTheme(roomId), [roomId]);
  const meta = ROOMS_METADATA[roomId];

  const zStart = meta.zStart;
  const zEnd = roomId === 12 ? -165.4 : roomId === 13 ? -183.4 : meta.zEnd;
  const length = Math.abs(zStart - zEnd);
  const midZ = (zStart + zEnd) / 2;

  const repeatZ = Math.max(2, Math.round(length / 4.2));
  const wallTex = useMemo(() => textureGenerator.getThemedWallTexture(roomId, repeatZ, 1), [roomId, repeatZ]);
  const floorTex = useMemo(() => textureGenerator.getThemedFloorTexture(roomId, 3, repeatZ), [roomId, repeatZ]);
  const ceilTex = useMemo(() => textureGenerator.getThemedCeilingTexture(roomId, 3, repeatZ), [roomId, repeatZ]);
  const receptionSignTex = useMemo(
    () => (roomId === 1 ? textureGenerator.getReceptionSignTexture() : null),
    [roomId]
  );

  const { palette, surfaces } = theme;
  const wallX = 5.34; // Inside outer structural wall (5.5), behind Room 11 MISS ME wall (5.31)

  return (
    <group>
      {/* Unique Per-Room Weathered Floor */}
      <mesh position={[0, 0.006, midZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10.75, length - 0.06]} />
        <meshStandardMaterial
          map={floorTex}
          roughness={surfaces.floorRoughness}
          metalness={surfaces.floorMetalness}
        />
      </mesh>

      {/* Unique Per-Room Ceiling */}
      <mesh position={[0, H - 0.008, midZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.75, length - 0.06]} />
        <meshStandardMaterial map={ceilTex} roughness={0.92} />
      </mesh>

      {/* Unique Per-Room West & East Walls */}
      <mesh position={[-wallX, H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[length - 0.06, H]} />
        <meshStandardMaterial
          map={wallTex}
          roughness={surfaces.wallRoughness}
          metalness={surfaces.wallMetalness}
        />
      </mesh>
      <mesh position={[wallX, H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[length - 0.06, H]} />
        <meshStandardMaterial
          map={wallTex}
          roughness={surfaces.wallRoughness}
          metalness={surfaces.wallMetalness}
        />
      </mesh>

      {/* Matte Architectural Baseboard & Crown Trim */}
      {[-1, 1].map((side) => (
        <group key={`trim_${side}`}>
          <mesh position={[side * (wallX - 0.03), 0.1, midZ]}>
            <boxGeometry args={[0.06, 0.2, length - 0.2]} />
            <meshStandardMaterial color={palette.trim} roughness={0.78} metalness={0.14} />
          </mesh>
          <mesh position={[side * (wallX - 0.03), H - 0.08, midZ]}>
            <boxGeometry args={[0.06, 0.16, length - 0.2]} />
            <meshStandardMaterial color={palette.trim} roughness={0.82} metalness={0.12} />
          </mesh>
        </group>
      ))}

      {/* ==================== ROOM 01: THE RECEPTION (Sickly Green & Faded Yellow) ==================== */}
      {roomId === 1 && (
        <group>
          {/* South Entrance Structural Pilasters */}
          <mesh position={[-4.95, H / 2, 5.45]}>
            <boxGeometry args={[0.38, H, 0.38]} />
            <meshStandardMaterial color="#343f35" roughness={0.72} metalness={0.22} />
          </mesh>
          <mesh position={[4.95, H / 2, 5.45]}>
            <boxGeometry args={[0.38, H, 0.38]} />
            <meshStandardMaterial color="#343f35" roughness={0.72} metalness={0.22} />
          </mesh>

          {/* Weathered Framed "RECEPTION" Institutional Sign above Reception Desk */}
          {receptionSignTex && (
            <group position={[-5.26, 2.55, 0.5]} rotation={[0, Math.PI / 2, 0]}>
              <mesh>
                <boxGeometry args={[2.3, 0.58, 0.08]} />
                <meshStandardMaterial color="#20261e" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0, 0.045]}>
                <planeGeometry args={[2.16, 0.46]} />
                <meshStandardMaterial map={receptionSignTex} roughness={0.75} />
              </mesh>
            </group>
          )}

          {/* Institutional Cork Intake Notice Board on West Wall */}
          <group position={[-5.28, 1.72, -3.8]} rotation={[0, Math.PI / 2, 0]}>
            <mesh>
              <boxGeometry args={[1.5, 0.96, 0.06]} />
              <meshStandardMaterial color="#2b2319" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0, 0.035]}>
              <planeGeometry args={[1.36, 0.82]} />
              <meshStandardMaterial color="#594d39" roughness={0.95} />
            </mesh>
            {/* Pinned intake notices */}
            {[
              [-0.36, 0.14, 0.06],
              [0.12, 0.08, -0.05],
              [0.38, -0.14, 0.09],
            ].map(([nx, ny, rot], i) => (
              <mesh key={i} position={[nx, ny, 0.042]} rotation={[0, 0, rot]}>
                <planeGeometry args={[0.26, 0.32]} />
                <meshStandardMaterial color="#b5ad96" roughness={0.94} />
              </mesh>
            ))}
          </group>

          {/* Stacked Vintage Intake Ledger Binders on Reception Desk */}
          <mesh position={[-1.42, 1.15, 0.36]} rotation={[0, 0.18, 0]}>
            <boxGeometry args={[0.34, 0.08, 0.26]} />
            <meshStandardMaterial color="#4a3d2b" roughness={0.88} />
          </mesh>
          <mesh position={[-1.45, 1.22, 0.34]} rotation={[0, -0.12, 0]}>
            <boxGeometry args={[0.3, 0.06, 0.24]} />
            <meshStandardMaterial color="#384a36" roughness={0.88} />
          </mesh>

          {/* Row of Weathered Waiting-Room Chairs along East Wall (clear of wheelchair & wall text) */}
          <WaitingChair position={[4.75, 0, -0.25]} rotationY={-Math.PI / 2} />
          <WaitingChair position={[4.75, 0, -1.25]} rotationY={-Math.PI / 2 + 0.08} />
          <WaitingChair position={[4.75, 0, -4.55]} rotationY={-Math.PI / 2 - 0.14} />

          {/* Overhead Reception Ceiling Crossbeams */}
          {[-0.5, -4.8].map((bz, i) => (
            <mesh key={i} position={[0, H - 0.14, bz]}>
              <boxGeometry args={[10.5, 0.18, 0.22]} />
              <meshStandardMaterial color="#2a3328" roughness={0.86} />
            </mesh>
          ))}
        </group>
      )}

      {/* ==================== ROOM 02: THE PATIENT WARD (Clinical Cyan & Cold White) ==================== */}
      {roomId === 2 && (
        <group>
          {/* Overhead Brushed-Steel Curtain Suspension Tracks & Rods */}
          {[-14.5].map((cz) => (
            <group key={cz}>
              <mesh position={[-3.4, 3.42, cz]}>
                <boxGeometry args={[2.7, 0.04, 0.05]} />
                <meshStandardMaterial color="#7d9ca0" metalness={0.8} roughness={0.28} />
              </mesh>
              <mesh position={[3.4, 3.42, cz]}>
                <boxGeometry args={[2.7, 0.04, 0.05]} />
                <meshStandardMaterial color="#7d9ca0" metalness={0.8} roughness={0.28} />
              </mesh>
              {[-4.4, -2.4, 2.4, 4.4].map((rx, idx) => (
                <mesh key={idx} position={[rx, 3.66, cz]}>
                  <cylinderGeometry args={[0.015, 0.015, 0.48, 6]} />
                  <meshStandardMaterial color="#6e8c90" metalness={0.8} roughness={0.3} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Realistic Bedside Medical Headwall Units behind Beds (weathered matte panels) */}
          {[
            [-5.26, -11.5],
            [5.26, -11.5],
            [-5.26, -17.5],
            [5.26, -17.5],
          ].map(([hx, hz], i) => (
            <mesh key={i} position={[hx, 1.48, hz]}>
              <boxGeometry args={[0.12, 0.34, 1.4]} />
              <meshStandardMaterial color="#314245" metalness={0.35} roughness={0.68} />
            </mesh>
          ))}

          {/* Stainless IV Drip Stands beside Beds */}
          <IVDripStand position={[-4.68, 0, -10.0]} />
          <IVDripStand position={[4.68, 0, -16.0]} />

          {/* Wheeled Stainless Bedside Medical Carts */}
          {!isLowQuality && <MedicalCart position={[-4.75, 0, -13.1]} />}
          <MedicalCart position={[4.75, 0, -13.1]} />
        </group>
      )}

      {/* ==================== ROOM 03: THE MIRROR ROOM (Cold Steel Blue & Silver Slate) ==================== */}
      {roomId === 3 && (
        <group>
          {/* Tall Carved Slate Pilasters & Overhead Coffered Ceiling Beams framing the Mirrors */}
          {[-24.6, -27.8, -30.5, -34.6].map((pz, i) => (
            <group key={i}>
              <mesh position={[-5.18, H / 2, pz]}>
                <boxGeometry args={[0.26, H, 0.28]} />
                <meshStandardMaterial color="#2b3a47" roughness={0.62} metalness={0.32} />
              </mesh>
              <mesh position={[5.18, H / 2, pz]}>
                <boxGeometry args={[0.26, H, 0.28]} />
                <meshStandardMaterial color="#2b3a47" roughness={0.62} metalness={0.32} />
              </mesh>
              <mesh position={[0, H - 0.16, pz]}>
                <boxGeometry args={[10.4, 0.24, 0.26]} />
                <meshStandardMaterial color="#23303b" roughness={0.68} metalness={0.28} />
              </mesh>
            </group>
          ))}

          {/* Ornate Dark-Slate Console Tables against Side Walls (clear of mirrors & puzzle) */}
          {[
            [-4.85, -23.9],
            [4.85, -25.4],
          ].map(([tx, tz], i) => (
            <group key={i} position={[tx, 0, tz]}>
              <mesh position={[0, 0.82, 0]}>
                <boxGeometry args={[0.62, 0.08, 1.35]} />
                <meshStandardMaterial color="#2a3642" roughness={0.55} metalness={0.3} />
              </mesh>
              {[
                [-0.25, 0.4, -0.58],
                [0.25, 0.4, -0.58],
                [-0.25, 0.4, 0.58],
                [0.25, 0.4, 0.58],
              ].map(([lx, ly, lz], j) => (
                <mesh key={j} position={[lx, ly, lz]}>
                  <boxGeometry args={[0.06, 0.8, 0.06]} />
                  <meshStandardMaterial color="#1f2933" roughness={0.65} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Scattered Broken Mirror Glass Shards on Wet Slate Floor */}
          {[
            [-4.35, -26.4, 0.4, 0.34],
            [-4.1, -26.8, -0.6, 0.22],
            [4.3, -29.3, 0.9, 0.32],
            [-4.25, -31.6, 0.2, 0.28],
            [4.2, -33.0, -0.4, 0.3],
          ].map(([sx, sz, rot, sc], i) => (
            <mesh key={i} position={[sx, 0.016, sz]} rotation={[-Math.PI / 2, 0, rot]}>
              <circleGeometry args={[sc, 3]} />
              <meshStandardMaterial color="#9cb8cc" metalness={0.92} roughness={0.12} />
            </mesh>
          ))}
        </group>
      )}

      {/* ==================== ROOM 04: THE NURSERY (Faded Purple & Dusty Pink) ==================== */}
      {roomId === 4 && (
        <group>
          {/* Painted Pastel-Plum Chair Rail Molding */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 5.29, 1.18, midZ]}>
              <boxGeometry args={[0.05, 0.09, length - 0.4]} />
              <meshStandardMaterial color="#704c6c" roughness={0.82} />
            </mesh>
          ))}

          {/* Crooked Hanging Nursery Crib Mobile */}
          <group position={[0, H - 0.54, -42.5]} rotation={[0.08, 0.35, -0.07]}>
            <mesh position={[0, 0.27, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.54, 6]} />
              <meshStandardMaterial color="#9c7896" roughness={0.65} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.46, 0.018, 6, 18]} />
              <meshStandardMaterial color="#b888ad" roughness={0.65} />
            </mesh>
            {[0, 1, 2, 3].map((idx) => {
              const a = (idx * Math.PI) / 2;
              return (
                <group key={idx} position={[Math.cos(a) * 0.44, -0.22, Math.sin(a) * 0.44]}>
                  <mesh position={[0, 0.11, 0]}>
                    <cylinderGeometry args={[0.005, 0.005, 0.22, 4]} />
                    <meshStandardMaterial color="#a890a4" />
                  </mesh>
                  <mesh rotation={[0.3, idx * 0.7, 0.2]}>
                    <octahedronGeometry args={[0.055, 0]} />
                    <meshStandardMaterial color={idx % 2 === 0 ? '#d99bc4' : '#9672a8'} roughness={0.7} />
                  </mesh>
                </group>
              );
            })}
          </group>

          {/* Vintage Wooden Nursery Toy Shelf along West Wall (clear of rocking chair & drawings) */}
          <group position={[-4.95, 0, -38.6]}>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[0.52, 1.44, 1.3]} />
              <meshStandardMaterial color="#4a3846" roughness={0.88} />
            </mesh>
            {/* Stacked pastel wooden blocks on shelf */}
            <mesh position={[0.14, 1.54, -0.24]} rotation={[0, 0.25, 0]}>
              <boxGeometry args={[0.2, 0.2, 0.2]} />
              <meshStandardMaterial color="#b8769b" roughness={0.82} />
            </mesh>
            <mesh position={[0.14, 1.54, 0.12]} rotation={[0, -0.18, 0]}>
              <boxGeometry args={[0.2, 0.2, 0.2]} />
              <meshStandardMaterial color="#766396" roughness={0.82} />
            </mesh>
            <mesh position={[0.14, 1.74, -0.06]} rotation={[0, 0.4, 0]}>
              <boxGeometry args={[0.18, 0.18, 0.18]} />
              <meshStandardMaterial color="#c4a678" roughness={0.85} />
            </mesh>
          </group>

          {/* Tilted Faded Nursery Wall Picture Frames on East Wall */}
          {[
            [-38.2, 1.85, 0.12],
            [-48.0, 1.72, -0.16],
          ].map(([fz, fy, tilt], i) => (
            <group key={i} position={[5.29, fy, fz]} rotation={[0, -Math.PI / 2, tilt]}>
              <mesh>
                <boxGeometry args={[0.68, 0.56, 0.04]} />
                <meshStandardMaterial color="#473344" roughness={0.84} />
              </mesh>
              <mesh position={[0, 0, 0.025]}>
                <planeGeometry args={[0.56, 0.44]} />
                <meshStandardMaterial color="#8f7887" roughness={0.92} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ==================== ROOM 05: THE OPERATING ROOM (Experimental Blood Red & Black) ==================== */}
      {roomId === 5 && (
        <group>
          {/* Overhead Dark-Steel Surgical Gantry Beams & Wall Stanchions */}
          {[-53.2, -57.0, -60.8].map((bz, i) => (
            <group key={i}>
              <mesh position={[0, H - 0.18, bz]}>
                <boxGeometry args={[10.5, 0.22, 0.22]} />
                <meshStandardMaterial color="#2a1a1d" metalness={0.68} roughness={0.42} />
              </mesh>
              <mesh position={[-5.22, H / 2, bz]}>
                <boxGeometry args={[0.18, H, 0.2]} />
                <meshStandardMaterial color="#26171a" metalness={0.62} roughness={0.48} />
              </mesh>
              <mesh position={[5.22, H / 2, bz]}>
                <boxGeometry args={[0.18, H, 0.2]} />
                <meshStandardMaterial color="#26171a" metalness={0.62} roughness={0.48} />
              </mesh>
            </group>
          ))}

          {/* Experimental Red Glass Specimen Containment Cylinders in Corners */}
          {[
            [-4.45, -52.4],
            [4.45, -53.2],
          ].map(([cx, cz], i) => (
            <group key={i} position={[cx, 0, cz]}>
              {/* Steel Pedestal Base & Top Cap */}
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.42, 0.48, 0.64, 12]} />
                <meshStandardMaterial color="#2c2426" metalness={0.75} roughness={0.4} />
              </mesh>
              <mesh position={[0, 2.08, 0]}>
                <cylinderGeometry args={[0.44, 0.44, 0.18, 12]} />
                <meshStandardMaterial color="#2c2426" metalness={0.75} roughness={0.4} />
              </mesh>
              {/* Translucent Crimson Containment Tank */}
              <mesh position={[0, 1.32, 0]}>
                <cylinderGeometry args={[0.36, 0.36, 1.36, 12]} />
                <meshStandardMaterial
                  color="#4d1014"
                  emissive="#300609"
                  emissiveIntensity={0.25}
                  transparent
                  opacity={0.76}
                  roughness={0.26}
                  metalness={0.15}
                />
              </mesh>
              {/* Inner Suspended Specimen Silhouette */}
              <mesh position={[0, 1.32, 0]} rotation={[0.1, i * 1.2, 0.12]}>
                <capsuleGeometry args={[0.11, 0.42, 4, 8]} />
                <meshStandardMaterial color="#1f0a0c" roughness={0.85} />
              </mesh>
            </group>
          ))}

          {/* Stainless Mayo Surgical Instrument Stand beside Operating Table */}
          <group position={[1.95, 0, -55.2]}>
            <mesh position={[0, 0.48, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.96, 8]} />
              <meshStandardMaterial color="#7a8587" metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.98, 0]}>
              <boxGeometry args={[0.58, 0.04, 0.42]} />
              <meshStandardMaterial color="#8c9699" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}

      {/* ==================== ROOM 06: THE BASEMENT (Gritty Rust Orange & Dark Brown) ==================== */}
      {roomId === 6 && (
        <group>
          {/* Heavy Rusted Overhead I-Beams & Hanging Industrial Iron Chains */}
          {[-66.8, -71.0, -75.2].map((bz, i) => (
            <group key={i}>
              <mesh position={[0, H - 0.2, bz]}>
                <boxGeometry args={[10.5, 0.26, 0.26]} />
                <meshStandardMaterial color="#59321b" metalness={0.6} roughness={0.78} />
              </mesh>
              <mesh position={[-5.2, H / 2, bz]}>
                <boxGeometry args={[0.24, H, 0.26]} />
                <meshStandardMaterial color="#4a2916" metalness={0.58} roughness={0.82} />
              </mesh>
              <mesh position={[5.2, H / 2, bz]}>
                <boxGeometry args={[0.24, H, 0.26]} />
                <meshStandardMaterial color="#4a2916" metalness={0.58} roughness={0.82} />
              </mesh>
              {/* Hanging Iron Chains near outer walls */}
              <mesh position={[-4.55, H - 0.9, bz]}>
                <cylinderGeometry args={[0.026, 0.026, 1.25, 6]} />
                <meshStandardMaterial color="#693d20" metalness={0.78} roughness={0.62} />
              </mesh>
              <mesh position={[4.55, H - 0.8, bz]}>
                <cylinderGeometry args={[0.026, 0.026, 1.05, 6]} />
                <meshStandardMaterial color="#693d20" metalness={0.78} roughness={0.62} />
              </mesh>
            </group>
          ))}

          {/* Corroded Cylindrical Boiler Tank in North-West Corner */}
          <group position={[-4.35, 0, -75.6]}>
            <mesh position={[0, 1.25, 0]}>
              <cylinderGeometry args={[0.68, 0.72, 2.5, 12]} />
              <meshStandardMaterial color="#5c351e" metalness={0.62} roughness={0.76} />
            </mesh>
            <mesh position={[0, 2.55, 0]}>
              <sphereGeometry args={[0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#4f2c18" metalness={0.65} roughness={0.75} />
            </mesh>
          </group>

          {/* Stacked Wooden Utility Crates in South-East Corner */}
          <mesh position={[4.35, 0.42, -66.1]} rotation={[0, 0.14, 0]}>
            <boxGeometry args={[0.92, 0.84, 0.92]} />
            <meshStandardMaterial color="#4d3522" roughness={0.9} />
          </mesh>
          {!isLowQuality && (
            <mesh position={[4.4, 1.12, -66.15]} rotation={[0, -0.22, 0]}>
              <boxGeometry args={[0.64, 0.56, 0.64]} />
              <meshStandardMaterial color="#593d26" roughness={0.9} />
            </mesh>
          )}
        </group>
      )}

      {/* ==================== ROOM 07: THE MORGUE (Lifeless Ice Blue & Cold Charcoal) ==================== */}
      {roomId === 7 && (
        <group>
          {/* Twin Frosted Stainless Overhead Refrigeration Ducts */}
          <mesh position={[-2.75, H - 0.22, midZ]}>
            <boxGeometry args={[0.56, 0.34, length - 0.5]} />
            <meshStandardMaterial color="#3b576b" metalness={0.76} roughness={0.34} />
          </mesh>
          <mesh position={[2.75, H - 0.22, midZ]}>
            <boxGeometry args={[0.56, 0.34, length - 0.5]} />
            <meshStandardMaterial color="#3b576b" metalness={0.76} roughness={0.34} />
          </mesh>

          {/* Brushed Cold-Steel Vertical Wall Ribs along West Wall */}
          {[-80.5, -84.0, -87.5, -90.2].map((rz, i) => (
            <mesh key={i} position={[-5.25, H / 2, rz]}>
              <boxGeometry args={[0.16, H, 0.18]} />
              <meshStandardMaterial color="#304859" metalness={0.7} roughness={0.38} />
            </mesh>
          ))}

          {/* Stainless Morgue Wash Sink Cabinet in South-West Corner */}
          <group position={[-4.65, 0, -79.8]}>
            <mesh position={[0, 0.46, 0]}>
              <boxGeometry args={[0.78, 0.92, 1.25]} />
              <meshStandardMaterial color="#4d6575" metalness={0.75} roughness={0.34} />
            </mesh>
            <mesh position={[0, 0.94, 0]}>
              <boxGeometry args={[0.82, 0.06, 1.28]} />
              <meshStandardMaterial color="#7d98ab" metalness={0.86} roughness={0.22} />
            </mesh>
          </group>
        </group>
      )}

      {/* ==================== ROOM 08: THE RING (Nostalgic Indigo & Cold VHS Grey) ==================== */}
      {roomId === 8 && (
        <group>
          {/* Concrete Observation Room Pilasters */}
          {[-94.8, -99.0, -103.2].map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.24, H / 2, pz]}>
                <boxGeometry args={[0.18, H, 0.2]} />
                <meshStandardMaterial color="#272e47" roughness={0.74} metalness={0.22} />
              </mesh>
              <mesh position={[5.24, H / 2, pz]}>
                <boxGeometry args={[0.18, H, 0.2]} />
                <meshStandardMaterial color="#272e47" roughness={0.74} metalness={0.22} />
              </mesh>
            </React.Fragment>
          ))}

          {/* Dusty VHS Archive Shelving Rack in South-West Corner (clear of RingTVSetpiece) */}
          <group position={[-4.75, 0, -94.0]}>
            <mesh position={[0, 1.05, 0]}>
              <boxGeometry args={[0.56, 2.1, 1.35]} />
              <meshStandardMaterial color="#26293b" roughness={0.85} />
            </mesh>
            {[0.55, 1.05, 1.55].map((sy, idx) => (
              <mesh key={idx} position={[0.22, sy, 0]}>
                <boxGeometry args={[0.14, 0.16, 1.05]} />
                <meshStandardMaterial color="#161822" roughness={0.75} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* ==================== ROOM 09: THE CHAPEL (Sacrilegious Deep Red & Antique Gold) ==================== */}
      {roomId === 9 && (
        <group>
          {/* Gothic Stone Columns, Vaulted Timber Beams & Deep-Red Stained-Glass Alcove Windows */}
          {[-108.8, -113.0, -117.2].map((pz, i) => (
            <group key={i}>
              <mesh position={[-5.15, H / 2, pz]}>
                <boxGeometry args={[0.28, H, 0.3]} />
                <meshStandardMaterial color="#472421" roughness={0.76} />
              </mesh>
              <mesh position={[5.15, H / 2, pz]}>
                <boxGeometry args={[0.28, H, 0.3]} />
                <meshStandardMaterial color="#472421" roughness={0.76} />
              </mesh>
              <mesh position={[0, H - 0.18, pz]}>
                <boxGeometry args={[10.4, 0.24, 0.24]} />
                <meshStandardMaterial color="#331a15" roughness={0.86} />
              </mesh>
              {/* Wrought-Iron Wall Candle Sconces on Columns */}
              {[-4.96, 4.96].map((sx, j) => (
                <group key={j} position={[sx, 1.95, pz]}>
                  <mesh>
                    <cylinderGeometry args={[0.03, 0.035, 0.2, 6]} />
                    <meshStandardMaterial color="#dfd4b8" roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0.14, 0]}>
                    <sphereGeometry args={[0.024, 6, 6]} />
                    <meshStandardMaterial color="#f5cf95" emissive="#e08428" emissiveIntensity={1.55} />
                  </mesh>
                </group>
              ))}
            </group>
          ))}

          {/* Deep-Red Arched Stained-Glass Windows high on Side Walls */}
          {[-110.9, -115.1].map((wz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.3, 2.48, wz]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[0.82, 1.5]} />
                <meshStandardMaterial
                  color="#631515"
                  emissive="#5c130e"
                  emissiveIntensity={0.32}
                  roughness={0.35}
                />
              </mesh>
              <mesh position={[5.3, 2.48, wz]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[0.82, 1.5]} />
                <meshStandardMaterial
                  color="#631515"
                  emissive="#5c130e"
                  emissiveIntensity={0.32}
                  roughness={0.35}
                />
              </mesh>
            </React.Fragment>
          ))}

          {/* Crimson Woven Sanctuary Aisle Runner */}
          <mesh position={[0, 0.012, -111.4]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.5, 8.6]} />
            <meshStandardMaterial color="#5c1b18" roughness={0.88} />
          </mesh>

          {/* Tall Weathered Wooden Cross above the North Sanctuary Wall */}
          <group position={[0, 2.65, -119.62]}>
            <mesh>
              <boxGeometry args={[0.16, 1.55, 0.1]} />
              <meshStandardMaterial color="#3b2116" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.28, 0]}>
              <boxGeometry args={[0.92, 0.16, 0.1]} />
              <meshStandardMaterial color="#3b2116" roughness={0.85} />
            </mesh>
          </group>
        </group>
      )}

      {/* ==================== ROOM 10: THE ARCHIVE (Forgotten Dark Green & Antique Sepia) ==================== */}
      {roomId === 10 && (
        <group>
          {/* Tall Dark-Oak Library Pilasters & Coffered Ceiling Beams */}
          {[-122.4, -127.0, -131.6].map((bz, i) => (
            <group key={i}>
              <mesh position={[0, H - 0.16, bz]}>
                <boxGeometry args={[10.5, 0.2, 0.22]} />
                <meshStandardMaterial color="#3b2e1f" roughness={0.82} />
              </mesh>
              <mesh position={[-5.22, H / 2, bz]}>
                <boxGeometry args={[0.2, H, 0.22]} />
                <meshStandardMaterial color="#403222" roughness={0.8} />
              </mesh>
              <mesh position={[5.22, H / 2, bz]}>
                <boxGeometry args={[0.2, H, 0.22]} />
                <meshStandardMaterial color="#403222" roughness={0.8} />
              </mesh>
            </group>
          ))}

          {/* Floor-to-Ceiling Antique Wall Bookcases with Colored Book Rows */}
          {[
            [-5.02, -124.7],
            [5.02, -124.7],
            [-5.02, -129.3],
            [5.02, -129.3],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 1.48, 0]}>
                <boxGeometry args={[0.48, 2.96, 2.2]} />
                <meshStandardMaterial color="#382b1d" roughness={0.86} />
              </mesh>
              {/* Rows of antique sepia/emerald/burgundy books */}
              {[0.65, 1.25, 1.85, 2.45].map((by, r) => (
                <mesh key={r} position={[bx < 0 ? 0.18 : -0.18, by, 0]}>
                  <boxGeometry args={[0.18, 0.28, 1.95]} />
                  <meshStandardMaterial
                    color={r % 3 === 0 ? '#5c462b' : r % 3 === 1 ? '#2f4a36' : '#572824'}
                    roughness={0.88}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* ==================== ROOM 11: THE CONJURING: MISS ME (Decayed Ochre Chamber) ==================== */}
      {roomId === 11 && (
        <group>
          {/* Exposed Crooked Rotting Ceiling Joists (East MISS ME wall kept completely clear) */}
          {[-136.5, -139.8, -143.2, -146.2].map((jz, i) => (
            <mesh key={i} position={[0, H - 0.14, jz]} rotation={[0, 0, (i % 2 === 0 ? 1 : -1) * 0.022]}>
              <boxGeometry args={[10.4, 0.16, 0.18]} />
              <meshStandardMaterial color="#382e1e" roughness={0.94} />
            </mesh>
          ))}
          {/* Crooked Empty Picture Frames on West Wall */}
          {[
            [-136.4, 1.85, 0.16],
            [-146.0, 1.78, -0.14],
          ].map(([fz, fy, rot], i) => (
            <mesh key={i} position={[-5.29, fy, fz]} rotation={[0, Math.PI / 2, rot]}>
              <boxGeometry args={[0.72, 0.92, 0.04]} />
              <meshStandardMaterial color="#403322" roughness={0.9} />
            </mesh>
          ))}
        </group>
      )}

      {/* ==================== ROOM 12: THE FINAL CORRIDOR (Surreal Violet Void) ==================== */}
      {roomId === 12 && (
        <group>
          {/* Surreal Floating Tilted Obsidian Doorway Frames Suspended along Upper Side Walls */}
          {[
            [-4.35, 2.55, -151.5, 0.12, 0.32, 0.16],
            [4.35, 2.6, -153.2, -0.1, -0.34, -0.14],
            [-4.4, 2.48, -157.8, 0.08, 0.28, -0.18],
            [4.4, 2.52, -160.0, -0.12, -0.3, 0.15],
          ].map(([dx, dy, dz, rx, ry, rz], i) => (
            <group key={i} position={[dx, dy, dz]} rotation={[rx, ry, rz]}>
              {/* Dark Obsidian Door Frame Outline */}
              <mesh position={[0, 0.85, 0]}>
                <boxGeometry args={[0.1, 0.12, 1.05]} />
                <meshStandardMaterial color="#211433" roughness={0.45} metalness={0.4} />
              </mesh>
              <mesh position={[0, -0.85, 0]}>
                <boxGeometry args={[0.1, 0.12, 1.05]} />
                <meshStandardMaterial color="#211433" roughness={0.45} metalness={0.4} />
              </mesh>
              <mesh position={[0, 0, -0.48]}>
                <boxGeometry args={[0.1, 1.8, 0.12]} />
                <meshStandardMaterial color="#211433" roughness={0.45} metalness={0.4} />
              </mesh>
              <mesh position={[0, 0, 0.48]}>
                <boxGeometry args={[0.1, 1.8, 0.12]} />
                <meshStandardMaterial color="#211433" roughness={0.45} metalness={0.4} />
              </mesh>
              {/* Faint Void Interior Pane */}
              <mesh rotation={[0, dx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                <planeGeometry args={[0.84, 1.58]} />
                <meshStandardMaterial
                  color="#120a1f"
                  emissive="#32165c"
                  emissiveIntensity={0.22}
                  roughness={0.4}
                />
              </mesh>
            </group>
          ))}

          {/* Floating Obsidian Geometric Shards near Upper Corridor Corners */}
          {!isLowQuality &&
            [
              [-3.6, 3.25, -155.0],
              [3.7, 3.2, -156.8],
              [-3.5, 3.15, -162.2],
            ].map(([sx, sy, sz], i) => (
              <mesh key={i} position={[sx, sy, sz]} rotation={[0.4 + i, 0.7 * i, 0.3]}>
                <octahedronGeometry args={[0.22, 0]} />
                <meshStandardMaterial color="#301c4d" metalness={0.65} roughness={0.28} />
              </mesh>
            ))}
        </group>
      )}

      {/* ==================== ROOM 13: THE CURSE (Subterranean Crimson & Dark Basalt Grey) ==================== */}
      {roomId === 13 && (
        <group>
          {/* Heavy Angled Volcanic Basalt Monolith Pillars lining the Subterranean Chamber */}
          {[-170.5, -174.5, -178.5, -181.5].map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.06, H / 2, pz]} rotation={[0, 0, -0.05]}>
                <boxGeometry args={[0.38, H, 0.42]} />
                <meshStandardMaterial color="#261a1e" roughness={0.86} metalness={0.22} />
              </mesh>
              <mesh position={[5.06, H / 2, pz]} rotation={[0, 0, 0.05]}>
                <boxGeometry args={[0.38, H, 0.42]} />
                <meshStandardMaterial color="#261a1e" roughness={0.86} metalness={0.22} />
              </mesh>
            </React.Fragment>
          ))}

          {/* Dark-Iron Subterranean Ritual Braziers with Crimson Ember Beds (zero extra lights) */}
          {[
            [-4.45, -172.5],
            [4.45, -172.5],
            [-4.45, -179.5],
            [4.45, -179.5],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.22, 0.32, 0.84, 8]} />
                <meshStandardMaterial color="#21181a" metalness={0.7} roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.88, 0]}>
                <cylinderGeometry args={[0.32, 0.22, 0.14, 8]} />
                <meshStandardMaterial color="#1a1214" metalness={0.75} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.96, 0]}>
                <sphereGeometry args={[0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial
                  color="#8f1a24"
                  emissive="#9c1420"
                  emissiveIntensity={0.75}
                  roughness={0.5}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
};
