import React, { useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import { pointerLockManager } from '../../systems/PointerLockManager';

/**
 * Centralized Modal Keyboard Handler (mounted once in App.tsx):
 * - Captures Enter and Escape in capture phase before gameplay or button handlers run.
 * - Enter: closes active inspection/document/journal modal and synchronously restores
 *   pointer lock (Enter keydown is a valid browser user gesture -> mouse look resumes immediately!).
 * - Escape: closes active document, journal, or puzzle modal without triggering pause.
 *   When NO modal is open, Escape passes through cleanly to the pause handler.
 */
export const ModalKeyboardController: React.FC = () => {
  const keyConsumedRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || keyConsumedRef.current) return;

      const state = useGameStore.getState();
      if (state.phase !== 'playing') return;

      const hasDocument = Boolean(state.inspectedDocument);
      const hasJournal = state.showJournal;
      const hasPuzzle = Boolean(state.activePuzzleId);
      const anyModalOpen = hasDocument || hasJournal || hasPuzzle;

      if (!anyModalOpen) return;

      if (e.code === 'Enter' || e.key === 'Enter') {
        if (hasDocument) {
          keyConsumedRef.current = true;
          e.preventDefault();
          e.stopImmediatePropagation();
          state.closeDocument();
          pointerLockManager.requestLock();
          return;
        }
        if (hasJournal) {
          keyConsumedRef.current = true;
          e.preventDefault();
          e.stopImmediatePropagation();
          state.setShowJournal(false);
          pointerLockManager.requestLock();
          return;
        }
        if (hasPuzzle) {
          keyConsumedRef.current = true;
          e.preventDefault();
          e.stopImmediatePropagation();
          state.closePuzzle();
          pointerLockManager.requestLock();
          return;
        }
      }

      if (e.code === 'Escape' || e.key === 'Escape') {
        keyConsumedRef.current = true;
        e.preventDefault();
        e.stopImmediatePropagation();

        if (hasDocument) {
          state.closeDocument();
        } else if (hasPuzzle) {
          state.closePuzzle();
        } else if (hasJournal) {
          state.setShowJournal(false);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.code === 'Enter' ||
        e.key === 'Enter' ||
        e.code === 'Escape' ||
        e.key === 'Escape'
      ) {
        keyConsumedRef.current = false;
      }
    };

    // Capture phase ensures modal closing happens first and prevents double actions
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, []);

  return null;
};
