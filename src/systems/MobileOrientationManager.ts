import { isMobileDevice } from './MobileInputController';

export type MobileOrientation = 'landscape' | 'portrait';

export interface MobileOrientationSnapshot {
  isMobile: boolean;
  preferredOrientation: MobileOrientation;
  actualOrientation: MobileOrientation;
  lockSupported: boolean;
  showRotateHint: boolean;
}

type OrientationListener = () => void;

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any' | 'natural') => Promise<void>;
  unlock?: () => void;
};

function readViewportOrientation(): MobileOrientation {
  if (typeof window === 'undefined') return 'landscape';
  const w = window.visualViewport?.width ?? window.innerWidth;
  const h = window.visualViewport?.height ?? window.innerHeight;
  return w >= h ? 'landscape' : 'portrait';
}

function detectOrientationLockSupport(): boolean {
  if (typeof screen === 'undefined') return false;
  const orient = screen.orientation as LockableScreenOrientation | undefined;
  return Boolean(orient && typeof orient.lock === 'function');
}

/**
 * Mobile-Only Screen Orientation Manager:
 * - Completely inert on desktop devices (zero listeners, zero DOM/API calls).
 * - Defaults mobile gameplay to Landscape, attempting Screen Orientation API lock.
 * - Falls back gracefully to a non-blocking rotate instruction when locking is unavailable/denied.
 * - Tracks live physical device rotations so UI & 3D viewport adapt without reloading or losing state.
 */
class MobileOrientationManagerImpl {
  private readonly mobile: boolean;
  private preferredOrientation: MobileOrientation = 'landscape';
  private actualOrientation: MobileOrientation = 'landscape';
  private lockSupported = false;
  private showRotateHint = false;
  private listeners = new Set<OrientationListener>();
  private snapshot: MobileOrientationSnapshot;
  private initialized = false;
  private settleTimer: number | null = null;

  constructor() {
    this.mobile = isMobileDevice();
    this.actualOrientation = readViewportOrientation();
    this.lockSupported = this.mobile && detectOrientationLockSupport();
    this.snapshot = this.buildSnapshot();
    if (this.mobile && typeof window !== 'undefined') {
      this.attachListeners();
    }
  }

  private buildSnapshot(): MobileOrientationSnapshot {
    return {
      isMobile: this.mobile,
      preferredOrientation: this.preferredOrientation,
      actualOrientation: this.actualOrientation,
      lockSupported: this.lockSupported,
      showRotateHint: this.showRotateHint,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  private attachListeners(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    const onChange = () => {
      this.syncFromViewport();
      // Mobile browsers sometimes settle innerWidth/innerHeight ~120ms after orientationchange
      if (this.settleTimer !== null) window.clearTimeout(this.settleTimer);
      this.settleTimer = window.setTimeout(() => {
        this.settleTimer = null;
        this.syncFromViewport();
      }, 140);
    };

    window.addEventListener('resize', onChange, { passive: true });
    window.addEventListener('orientationchange', onChange, { passive: true });
    window.visualViewport?.addEventListener('resize', onChange, { passive: true });
    try {
      screen.orientation?.addEventListener?.('change', onChange);
    } catch {
      // Ignore browsers without screen.orientation EventTarget support
    }
  }

  public syncFromViewport(): void {
    if (!this.mobile) return;
    const next = readViewportOrientation();
    const changed = next !== this.actualOrientation;
    if (!changed) return;

    this.actualOrientation = next;
    // Clear rotate instruction once the device reaches the requested orientation
    if (this.showRotateHint && this.actualOrientation === this.preferredOrientation) {
      this.showRotateHint = false;
    } else if (!this.showRotateHint) {
      // Player physically rotated their device manually; follow their manual orientation
      this.preferredOrientation = next;
    }
    this.emit();
  }

  public getSnapshot = (): MobileOrientationSnapshot => this.snapshot;

  public subscribe = (listener: OrientationListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Attempts to switch and lock to the target orientation on mobile devices.
   * Never blocks gameplay if locking is unsupported or denied.
   */
  public async requestOrientation(
    target: MobileOrientation,
    options?: { tryFullscreen?: boolean }
  ): Promise<boolean> {
    if (!this.mobile || typeof window === 'undefined') return false;

    this.preferredOrientation = target;
    this.actualOrientation = readViewportOrientation();

    // If the device is already in the target orientation, still try to lock silently if supported
    const orient =
      typeof screen !== 'undefined'
        ? (screen.orientation as LockableScreenOrientation | undefined)
        : undefined;

    if (orient && typeof orient.lock === 'function') {
      try {
        // Android Chrome often requires fullscreen before screen.orientation.lock() succeeds
        if (options?.tryFullscreen && !document.fullscreenElement) {
          const docEl = document.documentElement as HTMLElement & {
            webkitRequestFullscreen?: () => Promise<void> | void;
          };
          if (typeof docEl.requestFullscreen === 'function') {
            await docEl.requestFullscreen().catch(() => {});
          } else if (typeof docEl.webkitRequestFullscreen === 'function') {
            try {
              await docEl.webkitRequestFullscreen();
            } catch {
              // Ignore
            }
          }
        }
        await orient.lock(target);
        this.actualOrientation = readViewportOrientation();
        this.showRotateHint = false;
        this.emit();
        return true;
      } catch {
        // Fallback: orientation lock denied or unsupported in this browser/context
      }
    }

    this.actualOrientation = readViewportOrientation();
    this.showRotateHint = this.actualOrientation !== target;
    this.emit();
    return false;
  }

  /**
   * Toggles between Landscape and Portrait from the in-game mobile orientation button.
   */
  public toggleOrientation(): Promise<boolean> {
    if (!this.mobile) return Promise.resolve(false);
    // If a rotate hint is already asking for the opposite orientation, toggle back to current actual orientation
    const target: MobileOrientation = this.showRotateHint
      ? this.actualOrientation
      : this.actualOrientation === 'landscape'
        ? 'portrait'
        : 'landscape';
    return this.requestOrientation(target, { tryFullscreen: true });
  }

  public dismissRotateHint(): void {
    if (!this.mobile || !this.showRotateHint) return;
    this.showRotateHint = false;
    this.emit();
  }
}

export const mobileOrientationManager = new MobileOrientationManagerImpl();
