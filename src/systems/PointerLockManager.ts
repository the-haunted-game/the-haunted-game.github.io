import { useGameStore } from '../store/gameStore';
import { detectTouchDevice } from './MobileInputController';

/**
 * Centralized PointerLockManager:
 * - Single source of truth for Pointer Lock state across Three.js canvas & React UI
 * - Handles pointerlockchange, pointerlockerror, window blur, and focus events
 * - Prevents duplicate lock requests and uncaught SecurityError rejections
 * - Blurs focused UI buttons before locking so keyboard input stays on gameplay
 */
class PointerLockManagerImpl {
  private canvas: HTMLCanvasElement | null = null;
  private pendingLock = false;
  private onBlurCallback: (() => void) | null = null;

  private handlePointerLockChange = () => {
    this.pendingLock = false;
    const locked = this.isLocked();
    useGameStore.getState().setPointerLocked(locked);
    if (locked && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
  };

  private handlePointerLockError = () => {
    this.pendingLock = false;
    useGameStore.getState().setPointerLocked(this.isLocked());
  };

  private handleWindowBlur = () => {
    this.pendingLock = false;
    this.onBlurCallback?.();
    if (!this.isLocked()) {
      useGameStore.getState().setPointerLocked(false);
    }
  };

  private handleWindowFocus = () => {
    useGameStore.getState().setPointerLocked(this.isLocked());
  };

  /** Attach to the Three.js WebGL canvas once on mount; returns cleanup function */
  public attach(canvas: HTMLCanvasElement, onBlur?: () => void): () => void {
    this.canvas = canvas;
    this.onBlurCallback = onBlur ?? null;
    this.pendingLock = false;

    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('focus', this.handleWindowFocus);

    useGameStore.getState().setPointerLocked(this.isLocked());

    return () => {
      document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
      document.removeEventListener('pointerlockerror', this.handlePointerLockError);
      window.removeEventListener('blur', this.handleWindowBlur);
      window.removeEventListener('focus', this.handleWindowFocus);
      if (this.canvas === canvas) {
        this.canvas = null;
        this.onBlurCallback = null;
      }
      this.pendingLock = false;
    };
  }

  public isLocked(): boolean {
    if (!document.pointerLockElement) return false;
    return (
      (this.canvas !== null && document.pointerLockElement === this.canvas) ||
      document.pointerLockElement === document.body
    );
  }

  public getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  /**
   * Requests pointer lock from a valid browser user gesture (e.g. ENTER THE NIGHT click,
   * canvas click, Resume button click, Close modal click, or solving a puzzle via click).
   * Pass `allowDuringStart = true` when called synchronously from the Start / Play Again click.
   */
  public requestLock(allowDuringStart = false): void {
    // CRITICAL: Never invoke desktop Pointer Lock on mobile/touch browsers
    if (detectTouchDevice()) return;

    const target = this.canvas ?? document.body;
    if (!target) return;
    if (this.isLocked() || this.pendingLock) return;

    const state = useGameStore.getState();
    if (!allowDuringStart) {
      if (state.phase !== 'playing') return;
      if (state.activePuzzleId || state.showJournal || state.showSettings) return;
    }

    // Ensure no button steals keyboard focus
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }

    this.pendingLock = true;
    try {
      const result = target.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            this.pendingLock = false;
            useGameStore.getState().setPointerLocked(this.isLocked());
          })
          .catch(() => {
            this.pendingLock = false;
          });
      }
    } catch {
      this.pendingLock = false;
    }
  }

  /** Releases pointer lock ONLY when genuinely needed (e.g. Puzzle, Journal, Pause, Ending) */
  public releaseLock(): void {
    this.pendingLock = false;
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore if already unlocked
      }
    }
  }
}

export const pointerLockManager = new PointerLockManagerImpl();
