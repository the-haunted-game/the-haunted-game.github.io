import { useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { audioSystem } from '../systems/AudioSystem';

export function useAudio() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const toggleMute = useCallback(() => {
    const nextMuted = !settings.muted;
    updateSettings({ muted: nextMuted });
    audioSystem.setAudioConfig({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      envVolume: settings.envVolume,
      scareVolume: settings.scareVolume,
      spatialAudio: settings.spatialAudio,
      muted: nextMuted,
    });
  }, [settings, updateSettings]);

  const setMasterVolume = useCallback(
    (vol: number) => {
      updateSettings({ masterVolume: vol });
      audioSystem.setAudioConfig({
        masterVolume: vol,
        musicVolume: settings.musicVolume,
        envVolume: settings.envVolume,
        scareVolume: settings.scareVolume,
        spatialAudio: settings.spatialAudio,
        muted: settings.muted,
      });
    },
    [settings, updateSettings]
  );

  return {
    muted: settings.muted,
    masterVolume: settings.masterVolume,
    toggleMute,
    setMasterVolume,
    audioSystem,
  };
}
