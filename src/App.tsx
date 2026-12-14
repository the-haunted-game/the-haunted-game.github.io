import React, { Component, ErrorInfo, ReactNode } from 'react';
import { useGameStore } from './store/gameStore';
import { IntroScreen } from './components/Intro/IntroScreen';
import { LoadingScreen } from './components/LoadingScreen/LoadingScreen';
import { AsylumWorld } from './scenes/AsylumWorld';
import { HorrorOverlay } from './components/HorrorEffects/HorrorOverlay';
import { GameHUD } from './components/GameUI/GameHUD';
import { SettingsModal } from './components/Settings/SettingsModal';
import { EndingScreen } from './components/GameUI/EndingScreen';
import { ModalKeyboardController } from './components/Interactions/ModalKeyboardController';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class HorrorErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'WebGL rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('THE HAUNTED runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#030303] text-[#C9C9C9] flex flex-col items-center justify-center p-6 text-center">
          <h1 className="font-creepster text-5xl text-[#A00000] mb-4">THE HAUNTED</h1>
          <p className="font-cinzel text-sm tracking-[0.2em] text-[#999] max-w-md mb-6">
            The 3D WebGL environment encountered an error ({this.state.message}). Ensure hardware acceleration is enabled in your browser.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="btn-blood px-6 py-3 font-cinzel text-xs tracking-[0.25em] uppercase cursor-pointer"
          >
            RELOAD EXPERIENCE
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const phase = useGameStore((s) => s.phase);

  return (
    <HorrorErrorBoundary>
      <main className="relative w-screen h-screen overflow-hidden bg-[#030303]">
        {/* Centralized Modal Enter/Esc Keyboard Controller */}
        <ModalKeyboardController />

        {/* Always-mounted 3D WebGL Canvas so Pointer Lock attaches synchronously on ENTER THE NIGHT */}
        <AsylumWorld />

        {/* Full-screen Horror Visual Effects */}
        {(phase === 'playing' || phase === 'paused') && <HorrorOverlay />}

        {/* Minimal Immersive HUD + Document Inspector + Mobile Controls */}
        {phase === 'playing' && <GameHUD />}

        {/* Intro Experience */}
        {phase === 'intro' && <IntroScreen />}

        {/* Loading Screen with Progress */}
        {phase === 'loading' && <LoadingScreen />}

        {/* Pause & Settings Panel */}
        {phase === 'paused' && <SettingsModal />}

        {/* Final Cinematic Ending Screen */}
        {phase === 'ending' && <EndingScreen />}
      </main>
    </HorrorErrorBoundary>
  );
};

export default App;
