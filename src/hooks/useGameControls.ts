import { useGameStore } from '../store/gameStore';

export function useGameControls() {
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const setPhase = useGameStore((s) => s.setPhase);

  return {
    flashlightOn,
    pointerLocked,
    toggleFlashlight,
    pauseGame: () => setPhase('paused'),
    resumeGame: () => setPhase('playing'),
  };
}
