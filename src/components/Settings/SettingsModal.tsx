import React from 'react';
import { motion } from 'framer-motion';
import { Maximize, Play, RotateCcw, Settings, ShieldAlert, LogOut } from 'lucide-react';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { GraphicsQuality, HorrorIntensity, ScareFrequency } from '../../types/horror';
import { audioSystem } from '../../systems/AudioSystem';
import { jumpScareManager } from '../../systems/JumpScareManager';
import { horrorDirector } from '../../systems/HorrorDirector';
import { pointerLockManager } from '../../systems/PointerLockManager';

export const SettingsModal: React.FC = () => {
  const showSettings = useGameStore((s) => s.showSettings);
  const setShowSettings = useGameStore((s) => s.setShowSettings);
  const setPhase = useGameStore((s) => s.setPhase);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetGame = useGameStore((s) => s.resetGame);

  const syncAudio = (next: Partial<typeof settings>) => {
    updateSettings(next);
    const merged = { ...settings, ...next };
    audioSystem.setAudioConfig({
      masterVolume: merged.masterVolume,
      musicVolume: merged.musicVolume,
      envVolume: merged.envVolume,
      scareVolume: merged.scareVolume,
      spatialAudio: merged.spatialAudio,
      muted: merged.muted,
    });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      updateSettings({ fullscreen: true });
    } else {
      document.exitFullscreen?.().catch(() => {});
      updateSettings({ fullscreen: false });
    }
  };

  const handleResume = () => {
    setShowSettings(false);
    setPhase('playing');
    if (!settings.muted) {
      audioSystem.unlock();
      audioSystem.ensureRunning();
    }
    pointerLockManager.requestLock();
  };

  const handleRestart = () => {
    jumpScareManager.clearAll();
    horrorDirector.reset();
    playerRuntime.resetPosition = true;
    resetGame();
    pointerLockManager.requestLock();
  };

  const handleExitToTitle = () => {
    jumpScareManager.clearAll();
    audioSystem.stopAmbient();
    setShowSettings(false);
    setPhase('intro');
  };

  return (
    <div className="mobile-modal-backdrop fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mobile-modal-scroll-card w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#080808] border border-[#2a1515] p-6 sm:p-8 shadow-[0_0_80px_rgba(101,0,0,0.35)]"
      >
        <div className="flex items-center justify-between border-b border-[#252525] pb-4 mb-6">
          <div>
            <p className="font-cinzel text-[10px] tracking-[0.35em] text-[#A00000] uppercase">
              ST. JUDE PSYCHIATRIC HOSPITAL
            </p>
            <h2 className="font-creepster text-3xl sm:text-4xl tracking-[0.14em] text-[#C9C9C9]">
              {showSettings ? 'SETTINGS & ACCESSIBILITY' : 'PAUSED'}
            </h2>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-3 py-2 border border-[#2b2b2b] hover:border-[#650000] text-xs font-cinzel tracking-[0.2em] text-[#C9C9C9] flex items-center gap-2 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            {showSettings ? 'MENU' : 'SETTINGS'}
          </button>
        </div>

        {!showSettings ? (
          <div className="flex flex-col gap-3.5">
            <button
              onClick={handleResume}
              className="btn-blood w-full py-3.5 font-cinzel text-sm tracking-[0.28em] text-[#f0eaea] uppercase flex items-center justify-center gap-3 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              RESUME NIGHTMARE
            </button>

            <button
              onClick={() => setShowSettings(true)}
              className="w-full py-3 border border-[#282828] hover:border-[#650000] bg-[#0e0e0e] font-cinzel text-xs tracking-[0.26em] text-[#C9C9C9] uppercase flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              AUDIO, GRAPHICS &amp; HORROR INTENSITY
            </button>

            <button
              onClick={handleRestart}
              className="w-full py-3 border border-[#282828] hover:border-[#650000] bg-[#0e0e0e] font-cinzel text-xs tracking-[0.26em] text-[#C9C9C9] uppercase flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              RESTART FROM ENTRANCE
            </button>

            <button
              onClick={handleExitToTitle}
              className="w-full py-3 border border-[#282828] hover:border-[#A00000] bg-[#0e0e0e] font-cinzel text-xs tracking-[0.26em] text-[#888] hover:text-[#e0a0a0] uppercase flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              EXIT TO TITLE SCREEN
            </button>

            <div className="mt-4 pt-4 border-t border-[#1c1c1c] grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] tracking-[0.18em] text-[#666] uppercase font-inter">
              <span>W A S D — Move</span>
              <span>Mouse — Look</span>
              <span>Shift — Sprint</span>
              <span>F — Flashlight</span>
              <span>E — Interact</span>
              <span>ESC — Pause</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6 text-xs font-inter">
            {/* Horror Intensity */}
            <div>
              <label className="block font-cinzel text-[11px] tracking-[0.25em] text-[#A00000] uppercase mb-2">
                HORROR INTENSITY
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['normal', 'nightmare', 'extreme'] as HorrorIntensity[]).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => updateSettings({ horrorIntensity: lvl })}
                    className={`py-2.5 font-cinzel text-[11px] tracking-[0.2em] uppercase border transition-colors cursor-pointer ${
                      settings.horrorIntensity === lvl
                        ? 'bg-[#650000] border-[#A00000] text-white'
                        : 'bg-[#101010] border-[#252525] text-[#888] hover:border-[#444]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#666] mt-1.5">
                Extreme enables shorter cooldowns and unpredictable director jump scares.
              </p>
            </div>

            {/* Randomized Scare Director Settings */}
            <div className="space-y-3 border-t border-[#1e1e1e] pt-4">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-cinzel text-[11px] tracking-[0.22em] text-[#C9C9C9] uppercase">
                  Random Horror Events
                </span>
                <input
                  type="checkbox"
                  checked={settings.randomScaresEnabled}
                  onChange={(e) => updateSettings({ randomScaresEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>

              <div>
                <span className="block font-cinzel text-[10px] tracking-[0.2em] text-[#aaa] uppercase mb-1.5">
                  Scare Frequency
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'normal', 'high'] as ScareFrequency[]).map((freq) => (
                    <button
                      key={freq}
                      onClick={() => updateSettings({ scareFrequency: freq })}
                      className={`py-2 font-cinzel text-[10px] tracking-[0.2em] uppercase border cursor-pointer ${
                        settings.scareFrequency === freq
                          ? 'bg-[#650000] border-[#A00000] text-white'
                          : 'bg-[#101010] border-[#252525] text-[#888]'
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.18em] text-[#aaa] uppercase">Audio Scare Intensity</span>
                <span>{Math.round(settings.audioScareIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audioScareIntensity}
                onChange={(e) => updateSettings({ audioScareIntensity: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.18em] text-[#aaa] uppercase">Environmental Scare Intensity</span>
                <span>{Math.round(settings.envScareIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.envScareIntensity}
                onChange={(e) => updateSettings({ envScareIntensity: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.18em] text-[#aaa] uppercase">Cinematic Scare Intensity</span>
                <span>{Math.round(settings.cinematicScareIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.cinematicScareIntensity}
                onChange={(e) => updateSettings({ cinematicScareIntensity: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />
            </div>

            {/* Multi-Channel Audio Settings */}
            <div className="space-y-3 border-t border-[#1e1e1e] pt-4">
              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Master Volume</span>
                <span>{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => syncAudio({ masterVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Background Music</span>
                <span>{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => syncAudio({ musicVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Environmental Audio</span>
                <span>{Math.round(settings.envVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.envVolume}
                onChange={(e) => syncAudio({ envVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Jump-Scare Audio</span>
                <span>{Math.round(settings.scareVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.scareVolume}
                onChange={(e) => syncAudio({ scareVolume: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <label className="flex items-center justify-between cursor-pointer pt-1">
                <span className="text-[#aaa]">3D Spatial Audio (HRTF Positioning)</span>
                <input
                  type="checkbox"
                  checked={settings.spatialAudio}
                  onChange={(e) => syncAudio({ spatialAudio: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[#aaa]">Mute All Audio</span>
                <input
                  type="checkbox"
                  checked={settings.muted}
                  onChange={(e) => syncAudio({ muted: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>
            </div>

            {/* Controls & Flashlight */}
            <div className="space-y-3 border-t border-[#1e1e1e] pt-4">
              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Mouse Sensitivity</span>
                <span>{settings.mouseSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.2}
                step={0.1}
                value={settings.mouseSensitivity}
                onChange={(e) => updateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Flashlight Brightness</span>
                <span>{Math.round(settings.flashlightSensitivity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.1}
                value={settings.flashlightSensitivity}
                onChange={(e) =>
                  updateSettings({ flashlightSensitivity: parseFloat(e.target.value) })
                }
                className="w-full accent-[#A00000]"
              />

              <div className="flex justify-between items-center">
                <span className="font-cinzel tracking-[0.2em] text-[#aaa] uppercase">Camera Motion Intensity</span>
                <span>{Math.round(settings.motionIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.1}
                value={settings.motionIntensity}
                onChange={(e) => updateSettings({ motionIntensity: parseFloat(e.target.value) })}
                className="w-full accent-[#A00000]"
              />
            </div>

            {/* Graphics Quality */}
            <div className="border-t border-[#1e1e1e] pt-4">
              <label className="block font-cinzel text-[11px] tracking-[0.25em] text-[#aaa] uppercase mb-2">
                GRAPHICS QUALITY
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => updateSettings({ graphicsQuality: q })}
                    className={`py-2 font-cinzel text-[11px] tracking-[0.2em] uppercase border cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-[#2a2a2a] border-[#C9C9C9] text-white'
                        : 'bg-[#101010] border-[#252525] text-[#777]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Accessibility & Safety */}
            <div className="border-t border-[#1e1e1e] pt-4 space-y-2.5">
              <div className="flex items-center gap-2 font-cinzel text-[11px] tracking-[0.22em] text-[#C9C9C9] uppercase mb-2">
                <ShieldAlert className="w-4 h-4 text-[#A00000]" />
                ACCESSIBILITY &amp; SAFETY
              </div>

              <label className="flex items-center justify-between cursor-pointer py-1">
                <span className="text-[#aaa]">Reduced Flashing (disables intense light &amp; glitch strobing)</span>
                <input
                  type="checkbox"
                  checked={settings.reducedFlashing}
                  onChange={(e) => updateSettings({ reducedFlashing: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer py-1">
                <span className="text-[#aaa]">Reduced Motion (minimizes head-bob &amp; camera shake)</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer py-1">
                <span className="text-[#aaa]">On-Screen Mobile Touch Controls (Joystick &amp; Look Pad)</span>
                <input
                  type="checkbox"
                  checked={settings.forceMobileControls}
                  onChange={(e) => updateSettings({ forceMobileControls: e.target.checked })}
                  className="w-4 h-4 accent-[#A00000]"
                />
              </label>

              <button
                onClick={toggleFullscreen}
                className="mt-2 w-full py-2.5 border border-[#2a2a2a] hover:border-[#650000] font-cinzel text-[11px] tracking-[0.22em] text-[#C9C9C9] uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Maximize className="w-3.5 h-3.5" />
                {settings.fullscreen ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN'}
              </button>
            </div>
          </div>
        )}

        <footer className="mt-5 pt-3 border-t border-[#1b1717] text-center font-cinzel text-[10px] tracking-[0.22em] text-[#5c5652]">
          © 2026 Deepak Aruldoss. All Rights Reserved.
        </footer>
      </motion.div>
    </div>
  );
};
