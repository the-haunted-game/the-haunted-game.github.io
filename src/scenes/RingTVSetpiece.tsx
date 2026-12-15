import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ringTVController } from '../systems/RingTVController';

/**
 * Room 08 — THE RING (z: -92 to -106):
 * Realistic abandoned hospital television observation room.
 * - Prominent old CRT television on a dark wood/steel AV cabinet facing the player (+Z).
 * - Displays ./clip/the_ring.mp4 directly inside the CRT screen preserving its exact 720x1280 (9:16) aspect ratio.
 * - Shows a brief CRT power-on static/flicker transition before playback and switches completely OFF when finished.
 * - ZERO ghosts, Samara character, or humanoid entities.
 */
export const RingTVSetpiece: React.FC = () => {
  const videoMeshRef = useRef<THREE.Mesh>(null);
  const staticMeshRef = useRef<THREE.Mesh>(null);
  const staticMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const crtLightRef = useRef<THREE.PointLight>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const videoTexture = useMemo(() => {
    const videoEl = ringTVController.getVideoElement();
    if (!videoEl) return null;
    const tex = new THREE.VideoTexture(videoEl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }, []);

  const staticTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255);
        img.data[i] = Math.min(255, v * 0.85);
        img.data[i + 1] = Math.min(255, v * 0.95);
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      videoTexture?.dispose();
      staticTexture.dispose();
    };
  }, [videoTexture, staticTexture]);

  useFrame(() => {
    const now = performance.now();
    const vis = ringTVController.getVisualState(now);

    if (videoMeshRef.current) {
      videoMeshRef.current.visible = vis.videoPlaying && Boolean(videoTexture);
      if (vis.videoPlaying && videoTexture) {
        videoTexture.needsUpdate = true;
      }
    }

    if (staticMeshRef.current && staticMatRef.current) {
      staticMeshRef.current.visible = vis.isStaticFlicker;
      if (vis.isStaticFlicker) {
        staticTexture.offset.set(Math.random(), Math.random());
        staticMatRef.current.opacity = Math.sin(now * 0.08) > 0 ? 0.92 : 0.45;
      }
    }

    if (crtLightRef.current) {
      crtLightRef.current.intensity = vis.crtGlowIntensity;
    }

    if (ledMatRef.current) {
      if (vis.tvOn) {
        ledMatRef.current.color.set('#5ef29a');
        ledMatRef.current.emissive.set('#28d870');
        ledMatRef.current.emissiveIntensity = 1.6;
      } else {
        ledMatRef.current.color.set('#6e1a1a');
        ledMatRef.current.emissive.set('#440808');
        ledMatRef.current.emissiveIntensity = 0.6;
      }
    }
  });

  return (
    <group>
      {/* Prominent Old CRT Television & Wood/Steel AV Cabinet facing player (+Z) */}
      <group position={[0, 0, -100.8]}>
        {/* Sturdy Vintage TV Cabinet */}
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 0.88, 0.86]} />
          <meshStandardMaterial color="#231c17" roughness={0.86} />
        </mesh>
        {/* Cabinet Lower Shelf Recess */}
        <mesh position={[0, 0.42, 0.44]}>
          <planeGeometry args={[1.85, 0.56]} />
          <meshStandardMaterial color="#120e0b" roughness={0.95} />
        </mesh>
        {/* VCR Deck inside Cabinet Shelf */}
        <mesh position={[-0.35, 0.34, 0.16]} castShadow>
          <boxGeometry args={[0.76, 0.14, 0.52]} />
          <meshStandardMaterial color="#191b1d" metalness={0.35} roughness={0.65} />
        </mesh>
        {/* VCR Slot & Faint Clock LED */}
        <mesh position={[-0.35, 0.35, 0.43]}>
          <planeGeometry args={[0.32, 0.04]} />
          <meshStandardMaterial color="#080808" />
        </mesh>
        <mesh position={[-0.08, 0.35, 0.43]}>
          <planeGeometry args={[0.12, 0.035]} />
          <meshStandardMaterial color="#66d4a8" emissive="#2a8c68" emissiveIntensity={0.8} />
        </mesh>

        {/* Unmarked VHS Cassette resting on Cabinet top right (Essential Clue r8r_vhs_tape) */}
        <group position={[0.85, 0.91, 0.25]} rotation={[0, -0.25, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.045, 0.15]} />
            <meshStandardMaterial color="#161618" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.14, 0.07]} />
            <meshStandardMaterial color="#bdb5a4" roughness={0.9} />
          </mesh>
        </group>

        {/* Heavy Vintage CRT Television Casing */}
        <mesh position={[0, 1.72, -0.04]} castShadow receiveShadow>
          <boxGeometry args={[1.92, 1.66, 0.78]} />
          <meshStandardMaterial color="#1c1d1f" roughness={0.78} metalness={0.18} />
        </mesh>
        {/* Rear CRT Cathode Tube Housing */}
        <mesh position={[0, 1.72, -0.52]} castShadow>
          <boxGeometry args={[1.25, 1.15, 0.38]} />
          <meshStandardMaterial color="#151618" roughness={0.85} />
        </mesh>

        {/* Dark Recessed CRT Screen Glass Backing */}
        <mesh position={[0, 1.74, 0.36]}>
          <planeGeometry args={[1.56, 1.48]} />
          <meshStandardMaterial color="#090c0e" roughness={0.28} metalness={0.35} />
        </mesh>

        {/* CRT Power-On Static / Flicker Layer */}
        <mesh ref={staticMeshRef} position={[0, 1.74, 0.366]} visible={false}>
          <planeGeometry args={[1.52, 1.44]} />
          <meshBasicMaterial
            ref={staticMatRef}
            map={staticTexture}
            transparent
            opacity={0.85}
            toneMapped={false}
          />
        </mesh>

        {/* Exact 9:16 (720x1280) Video Screen Plane mapped to ./clip/the_ring.mp4 */}
        <mesh ref={videoMeshRef} position={[0, 1.74, 0.37]} visible={false}>
          <planeGeometry args={[0.81, 1.44]} />
          {videoTexture ? (
            <meshBasicMaterial map={videoTexture} toneMapped={false} />
          ) : (
            <meshBasicMaterial color="#0a0e10" />
          )}
        </mesh>

        {/* Rotary Channel Dials & Power Indicator LED on Right Bezel */}
        <mesh position={[0.86, 2.18, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.04, 12]} />
          <meshStandardMaterial color="#3c3a38" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0.86, 2.02, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.04, 12]} />
          <meshStandardMaterial color="#3c3a38" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0.86, 1.05, 0.36]}>
          <sphereGeometry args={[0.018, 8, 8]} />
          <meshStandardMaterial ref={ledMatRef} color="#6e1a1a" emissive="#440808" emissiveIntensity={0.6} />
        </mesh>

        {/* Rabbit-Ear Metal TV Antennas on Top */}
        <mesh position={[-0.24, 2.82, -0.05]} rotation={[0, 0, 0.38]}>
          <cylinderGeometry args={[0.008, 0.01, 0.68, 6]} />
          <meshStandardMaterial color="#7a8086" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0.24, 2.82, -0.05]} rotation={[0, 0, -0.38]}>
          <cylinderGeometry args={[0.008, 0.01, 0.68, 6]} />
          <meshStandardMaterial color="#7a8086" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Dynamic Cold CRT Illumination Light (only active while TV is ON) */}
        <pointLight
          ref={crtLightRef}
          position={[0, 1.75, 1.25]}
          color="#a8d8ee"
          intensity={0}
          distance={7.5}
          decay={2}
        />
      </group>

      {/* Old Hospital Observation Armchair facing the Television */}
      <group position={[-1.4, 0, -96.2]} rotation={[0, 0.32, 0]}>
        <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82, 0.16, 0.76]} />
          <meshStandardMaterial color="#2a2420" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.78, 0.34]} castShadow>
          <boxGeometry args={[0.82, 0.72, 0.14]} />
          <meshStandardMaterial color="#251f1c" roughness={0.92} />
        </mesh>
        <mesh position={[-0.36, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.34, 0.76]} />
          <meshStandardMaterial color="#201b18" roughness={0.92} />
        </mesh>
        <mesh position={[0.36, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.34, 0.76]} />
          <meshStandardMaterial color="#201b18" roughness={0.92} />
        </mesh>
      </group>

      {/* West Wall Observation Broadcast Clipboard Log (Essential Clue r8r_broadcast_note) */}
      <group position={[-5.25, 1.55, -97.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.56, 0.72, 0.04]} />
          <meshStandardMaterial color="#4a3a28" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[0.46, 0.62]} />
          <meshStandardMaterial color="#c4bca8" roughness={0.92} />
        </mesh>
      </group>

      {/* East Wall Locked VHS Storage Cabinet */}
      <group position={[4.35, 0, -98.5]}>
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 1.7, 1.35]} />
          <meshStandardMaterial color="#24272a" metalness={0.45} roughness={0.68} />
        </mesh>
      </group>
    </group>
  );
};
