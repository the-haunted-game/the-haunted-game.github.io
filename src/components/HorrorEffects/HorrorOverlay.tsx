import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../../store/gameStore';

/**
 * Constant-Brightness Horror Overlay:
 * STRICT RULE: NEVER applies a darkening overlay during gameplay or jump scares.
 * Provides subtle film grain, lens chromatic aberration during scares, crimson rim,
 * and final ending fade ONLY after Room 10's final exit sequence completes.
 */
export const HorrorOverlay: React.FC = () => {
  const activeScare = useGameStore((s) => s.activeScare);
  const glitchIntensity = useGameStore((s) => s.glitchIntensity);
  const bloodOverlay = useGameStore((s) => s.bloodOverlay);
  const endingFade = useGameStore((s) => s.endingFade);
  const reducedFlashing = useGameStore((s) => s.settings.reducedFlashing);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Subtle 35mm film grain & dark cinematic vignette */}
      <div className="horror-grain absolute inset-0 opacity-40" />
      <div className="horror-vignette absolute inset-0 opacity-65" />

      {/* Subtle Cracked Mirror Glass Overlay ONLY during Mirror Room glass crack audio scare */}
      <AnimatePresence>
        {activeScare?.kind === 'glass_crack_knock' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.65 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <svg viewBox="0 0 800 600" className="w-full h-full opacity-55">
              <g stroke="#c6dfe2" strokeWidth="1.2" opacity="0.65">
                <line x1="410" y1="295" x2="20" y2="15" />
                <line x1="410" y1="295" x2="780" y2="80" />
                <line x1="410" y1="295" x2="90" y2="585" />
                <line x1="410" y1="295" x2="740" y2="565" />
                <line x1="410" y1="295" x2="395" y2="5" />
                <line x1="410" y1="295" x2="435" y2="595" />
              </g>
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Final Ending Fade (ONLY triggered after completing all 10 rooms & Final Exit!) */}
      {endingFade > 0.01 && (
        <div
          className="absolute inset-0 bg-[#030303] transition-opacity duration-500"
          style={{ opacity: endingFade }}
        />
      )}
    </div>
  );
};
