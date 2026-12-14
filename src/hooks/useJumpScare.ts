import { useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { ALL_50_SCARES, jumpScareManager } from '../systems/JumpScareManager';

export function useJumpScare() {
  const activeScare = useGameStore((s) => s.activeScare);
  const triggeredScares = useGameStore((s) => s.triggeredScares);

  const trigger = useCallback((id: string, bypassCooldown = false) => {
    return jumpScareManager.triggerById(id, { bypassCooldown });
  }, []);

  return {
    activeScare,
    triggeredScares,
    totalScares: Object.keys(ALL_50_SCARES).length,
    trigger,
  };
}
