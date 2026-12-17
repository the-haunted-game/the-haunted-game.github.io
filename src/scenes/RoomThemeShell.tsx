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

/**
 * Streamed Per-Room Visual Theme Shell & Unique Architectural Identity:
 * Renders each room's unique procedural wall/floor/ceiling materials and distinct
 * architectural framing/props so all 13 rooms look like completely different environments.
 * Mounted ONLY for active rooms (current ± 1) for mobile & desktop 60 FPS performance.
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

  const { palette, surfaces } = theme;
  const wallX = 5.34; // Cleanly inside outer wall (5.5) and behind Room 11 MISS ME wall (5.31)

  const pillarOffsets = useMemo(() => {
    const count = isLowQuality ? 2 : 3;
    const arr: number[] = [];
    for (let i = 0; i < count; i++) {
      const frac = (i + 1) / (count + 1);
      arr.push(zStart - length * frac);
    }
    return arr;
  }, [zStart, length, isLowQuality]);

  return (
    <group>
      {/* Unique Per-Room Floor */}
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

      {/* Subtle Room Baseboard & Crown Trim (gives distinct architectural framing per room) */}
      {[-1, 1].map((side) => (
        <group key={`trim_${side}`}>
          <mesh position={[side * (wallX - 0.03), 0.1, midZ]}>
            <boxGeometry args={[0.06, 0.2, length - 0.2]} />
            <meshStandardMaterial color={palette.trim} roughness={0.7} metalness={0.2} />
          </mesh>
          <mesh position={[side * (wallX - 0.03), H - 0.09, midZ]}>
            <boxGeometry args={[0.06, 0.16, length - 0.2]} />
            <meshStandardMaterial color={palette.trim} roughness={0.75} metalness={0.18} />
          </mesh>
        </group>
      ))}

      {/* ==================== UNIQUE PER-ROOM ARCHITECTURE & DECORATIONS ==================== */}

      {/* ROOM 01: Steel Blue Intake Pilasters & Overhead Light Trough */}
      {roomId === 1 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.22, H / 2, pz]}>
                <boxGeometry args={[0.2, H, 0.24]} />
                <meshStandardMaterial color="#273947" roughness={0.55} metalness={0.45} />
              </mesh>
              <mesh position={[5.22, H / 2, pz]}>
                <boxGeometry args={[0.2, H, 0.24]} />
                <meshStandardMaterial color="#273947" roughness={0.55} metalness={0.45} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[0, H - 0.12, midZ]}>
            <boxGeometry args={[0.36, 0.06, length * 0.65]} />
            <meshStandardMaterial
              color="#7aa6c2"
              emissive="#4a80a3"
              emissiveIntensity={0.85}
              roughness={0.3}
            />
          </mesh>
        </group>
      )}

      {/* ROOM 02: Clinical Cyan Ward Ceiling Curtain Tracks & Medical Wall Rails */}
      {roomId === 2 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <mesh key={i} position={[0, H - 0.35, pz]}>
              <boxGeometry args={[10.4, 0.05, 0.06]} />
              <meshStandardMaterial color="#6e9fa1" metalness={0.7} roughness={0.3} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 5.28, 1.38, midZ]}>
              <boxGeometry args={[0.05, 0.08, length - 0.6]} />
              <meshStandardMaterial
                color="#70c2c4"
                emissive="#2d6e70"
                emissiveIntensity={0.45}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* ROOM 03: Sickly Green Mirror Hall Pilasters & Reflective Floor Runner */}
      {roomId === 3 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.24, H / 2, pz]}>
                <boxGeometry args={[0.16, H, 0.18]} />
                <meshStandardMaterial color="#384a2d" roughness={0.65} metalness={0.25} />
              </mesh>
              <mesh position={[5.24, H / 2, pz]}>
                <boxGeometry args={[0.16, H, 0.18]} />
                <meshStandardMaterial color="#384a2d" roughness={0.65} metalness={0.25} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[0, 0.012, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.6, length - 1.0]} />
            <meshStandardMaterial color="#253620" roughness={0.18} metalness={0.55} />
          </mesh>
        </group>
      )}

      {/* ROOM 04: Faded Purple & Dusty Pink Nursery Chair-Rail & Hanging Crib Mobile */}
      {roomId === 4 && (
        <group>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 5.29, 1.22, midZ]}>
              <boxGeometry args={[0.05, 0.09, length - 0.4]} />
              <meshStandardMaterial color="#7a5376" roughness={0.75} />
            </mesh>
          ))}
          {/* Hanging nursery mobile near ceiling */}
          <group position={[0, H - 0.55, midZ + 0.5]} rotation={[0.08, 0.4, -0.06]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.55, 6]} />
              <meshStandardMaterial color="#8f6b8a" />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.45, 0.018, 6, 18]} />
              <meshStandardMaterial color="#b583a8" roughness={0.6} />
            </mesh>
          </group>
        </group>
      )}

      {/* ROOM 05: Crimson Surgical Theater Gantry Beams & Biohazard Rim Strips */}
      {roomId === 5 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <mesh key={i} position={[0, H - 0.2, pz]}>
              <boxGeometry args={[10.5, 0.24, 0.22]} />
              <meshStandardMaterial color="#261316" metalness={0.65} roughness={0.4} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 5.29, 2.75, midZ]}>
              <boxGeometry args={[0.04, 0.06, length - 0.8]} />
              <meshStandardMaterial
                color="#cc3333"
                emissive="#a81818"
                emissiveIntensity={1.1}
                roughness={0.3}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* ROOM 06: Rusted Orange Boiler I-Beams & Hanging Industrial Chains */}
      {roomId === 6 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <group key={i}>
              <mesh position={[0, H - 0.22, pz]}>
                <boxGeometry args={[10.5, 0.28, 0.26]} />
                <meshStandardMaterial color="#4a2815" metalness={0.6} roughness={0.78} />
              </mesh>
              <mesh position={[-4.6, H - 0.95, pz]}>
                <cylinderGeometry args={[0.028, 0.028, 1.35, 6]} />
                <meshStandardMaterial color="#5c361c" metalness={0.75} roughness={0.65} />
              </mesh>
              <mesh position={[4.6, H - 0.85, pz]}>
                <cylinderGeometry args={[0.028, 0.028, 1.15, 6]} />
                <meshStandardMaterial color="#5c361c" metalness={0.75} roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ROOM 07: Cryogenic Ice Morgue Ceiling Cooling Ducts & Frosted Strip Trim */}
      {roomId === 7 && (
        <group>
          <mesh position={[-2.6, H - 0.22, midZ]}>
            <boxGeometry args={[0.55, 0.34, length - 0.4]} />
            <meshStandardMaterial color="#2c4352" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[2.6, H - 0.22, midZ]}>
            <boxGeometry args={[0.55, 0.34, length - 0.4]} />
            <meshStandardMaterial color="#2c4352" metalness={0.75} roughness={0.35} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 5.29, 0.42, midZ]}>
              <boxGeometry args={[0.04, 0.05, length - 0.8]} />
              <meshStandardMaterial
                color="#8cd3fa"
                emissive="#3b88b8"
                emissiveIntensity={0.8}
                roughness={0.25}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* ROOM 08: Indigo Broadcast Ward Framing (preserves Ring TV darkness) */}
      {roomId === 8 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.25, H / 2, pz]}>
                <boxGeometry args={[0.14, H, 0.16]} />
                <meshStandardMaterial color="#1f253b" roughness={0.7} metalness={0.25} />
              </mesh>
              <mesh position={[5.25, H / 2, pz]}>
                <boxGeometry args={[0.14, H, 0.16]} />
                <meshStandardMaterial color="#1f253b" roughness={0.7} metalness={0.25} />
              </mesh>
            </React.Fragment>
          ))}
        </group>
      )}

      {/* ROOM 09: Crimson & Gold Chapel Gothic Columns & Stained-Glass Alcove Glows */}
      {roomId === 9 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.18, H / 2, pz]}>
                <boxGeometry args={[0.24, H, 0.26]} />
                <meshStandardMaterial color="#3d1d1a" roughness={0.72} metalness={0.18} />
              </mesh>
              <mesh position={[5.18, H / 2, pz]}>
                <boxGeometry args={[0.24, H, 0.26]} />
                <meshStandardMaterial color="#3d1d1a" roughness={0.72} metalness={0.18} />
              </mesh>
              {/* Crimson & Gold stained-glass window slits high on walls */}
              <mesh position={[-5.3, 2.55, pz + 1.4]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[0.68, 1.45]} />
                <meshStandardMaterial
                  color="#9e1e1e"
                  emissive="#b82418"
                  emissiveIntensity={0.85}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[5.3, 2.55, pz + 1.4]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[0.68, 1.45]} />
                <meshStandardMaterial
                  color="#9e1e1e"
                  emissive="#b82418"
                  emissiveIntensity={0.85}
                  roughness={0.25}
                />
              </mesh>
            </React.Fragment>
          ))}
          {/* Burnished gold nave runner */}
          <mesh position={[0, 0.012, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.45, length - 0.8]} />
            <meshStandardMaterial color="#4a1614" roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* ROOM 10: Emerald & Sepia Archive Timber Pilasters & Crown Beams */}
      {roomId === 10 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <group key={i}>
              <mesh position={[0, H - 0.16, pz]}>
                <boxGeometry args={[10.5, 0.2, 0.22]} />
                <meshStandardMaterial color="#2e2418" roughness={0.8} />
              </mesh>
              <mesh position={[-5.24, H / 2, pz]}>
                <boxGeometry args={[0.18, H, 0.22]} />
                <meshStandardMaterial color="#362a1c" roughness={0.78} />
              </mesh>
              <mesh position={[5.24, H / 2, pz]}>
                <boxGeometry args={[0.18, H, 0.22]} />
                <meshStandardMaterial color="#362a1c" roughness={0.78} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ROOM 11: Decayed Ochre Chamber Rotting Ceiling Joists (keeps East MISS ME wall clear) */}
      {roomId === 11 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <mesh key={i} position={[0, H - 0.14, pz]} rotation={[0, 0, (i % 2 === 0 ? 1 : -1) * 0.02]}>
              <boxGeometry args={[10.4, 0.16, 0.18]} />
              <meshStandardMaterial color="#2b2316" roughness={0.94} />
            </mesh>
          ))}
        </group>
      )}

      {/* ROOM 12: Surreal Violet Void Floating Doorway Frames & Glowing Corridor Guides */}
      {roomId === 12 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <group key={i}>
              {/* Surreal tilted dark floating door frames along upper side walls */}
              <mesh position={[-4.55, 2.35, pz]} rotation={[0.08, 0.35, (i % 2 === 0 ? 1 : -1) * 0.14]}>
                <boxGeometry args={[0.08, 1.85, 0.95]} />
                <meshStandardMaterial
                  color="#12091c"
                  emissive="#4c1f8c"
                  emissiveIntensity={0.55}
                  roughness={0.35}
                />
              </mesh>
              <mesh position={[4.55, 2.45, pz]} rotation={[-0.08, -0.35, (i % 2 === 0 ? -1 : 1) * 0.14]}>
                <boxGeometry args={[0.08, 1.85, 0.95]} />
                <meshStandardMaterial
                  color="#12091c"
                  emissive="#4c1f8c"
                  emissiveIntensity={0.55}
                  roughness={0.35}
                />
              </mesh>
            </group>
          ))}
          {/* Subtle violet-indigo floor rails guiding toward the sealed elevator */}
          {[-1.3, 1.3].map((rx) => (
            <mesh key={rx} position={[rx, 0.013, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.08, length - 1.2]} />
              <meshStandardMaterial
                color="#b37dff"
                emissive="#7e3fe0"
                emissiveIntensity={1.15}
                roughness={0.2}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* ROOM 13: Crimson Abyssal Exit Monolith Ribs & Glowing Ritual Floor Seams */}
      {roomId === 13 && (
        <group>
          {pillarOffsets.map((pz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-5.12, H / 2, pz]} rotation={[0, 0, -0.06]}>
                <boxGeometry args={[0.34, H, 0.38]} />
                <meshStandardMaterial color="#1d1215" roughness={0.86} metalness={0.2} />
              </mesh>
              <mesh position={[5.12, H / 2, pz]} rotation={[0, 0, 0.06]}>
                <boxGeometry args={[0.34, H, 0.38]} />
                <meshStandardMaterial color="#1d1215" roughness={0.86} metalness={0.2} />
              </mesh>
            </React.Fragment>
          ))}
          {[-2.2, 2.2].map((rx) => (
            <mesh key={rx} position={[rx, 0.013, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.09, length - 1.6]} />
              <meshStandardMaterial
                color="#ff3b4a"
                emissive="#d91628"
                emissiveIntensity={1.25}
                roughness={0.25}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
