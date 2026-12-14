import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useGameStore, playerRuntime } from '../../store/gameStore';
import { ROOMS_METADATA } from '../../data/roomsData';
import { mobileInputController } from '../../systems/MobileInputController';

const STATUS_STEPS = [
  { pct: 18, text: 'UNLOCKING ST. JUDE ASYLUM GATES...' },
  { pct: 42, text: 'GENERATING DECAYED CORRIDORS & VOLUMETRIC FOG...' },
  { pct: 68, text: 'AWAKENING ENTITIES IN THE DARK...' },
  { pct: 90, text: 'CALIBRATING SPATIAL AUDIO...' },
  { pct: 100, text: 'DO NOT TURN AROUND.' },
];

export const LoadingScreen: React.FC = () => {
  const progress = useGameStore((s) => s.loadingProgress);
  const status = useGameStore((s) => s.loadingStatus);
  const setLoading = useGameStore((s) => s.setLoading);
  const setPhase = useGameStore((s) => s.setPhase);

  useEffect(() => {
    let idx = 0;
    setLoading(8, 'INITIALIZING NIGHTMARE...');
    const interval = setInterval(() => {
      if (idx < STATUS_STEPS.length) {
        setLoading(STATUS_STEPS[idx].pct, STATUS_STEPS[idx].text);
        idx++;
      } else {
        clearInterval(interval);
        playerRuntime.resetPosition = true;
        mobileInputController.resetAll();
        useGameStore.setState({
          levelBanner: {
            name: ROOMS_METADATA[1].name,
            subtitle: ROOMS_METADATA[1].subtitle,
          },
        });
        setPhase('playing');
      }
    }, 340);

    return () => clearInterval(interval);
  }, [setLoading, setPhase]);

  return (
    <div className="fixed inset-0 z-50 bg-[#030303] flex flex-col items-center justify-center px-6">
      <div className="horror-grain absolute inset-0 opacity-60 pointer-events-none" />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="relative z-10 w-full max-w-md flex flex-col items-center text-center"
      >
        <h2 className="font-creepster text-4xl tracking-[0.2em] text-[#A00000] text-glow-red mb-8">
          THE HAUNTED
        </h2>

        <div className="w-full h-1 bg-[#181818] overflow-hidden mb-4">
          <motion.div
            className="h-full bg-gradient-to-r from-[#650000] via-[#A00000] to-[#ff2a2a]"
            initial={{ width: '0%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <p className="font-cinzel text-[11px] tracking-[0.3em] text-[#8a8a8a] uppercase">
          {status}
        </p>
      </motion.div>
    </div>
  );
};
