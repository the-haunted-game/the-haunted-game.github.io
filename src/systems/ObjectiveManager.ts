import { ObjectiveState, RoomId } from '../types/horror';
import { ROOMS_METADATA } from '../data/roomsData';

export const OBJECTIVE_TEXT: Record<ObjectiveState, string> = {
  INVESTIGATION: 'Investigate the room and discover the hidden clues.',
  PUZZLE_SOLVING: 'Use the discovered clues to solve the mystery.',
  KEY_DISCOVERED: 'Collect the room key from the unlocked compartment.',
  NEXT_ROOM: 'Find the exit and unlock the next room.',
  ROOM_COMPLETED: 'Room completed. Proceed into the next room.',
};

export interface ObjectiveEvaluationInput {
  discoveredClueRoomIds: RoomId[];
  solvedPuzzles: string[];
  inventory: string[];
  openedDoors: Record<string, boolean>;
}

/**
 * Centralized ObjectiveManager for all 10 rooms.
 * Computes and advances each room strictly through:
 * INVESTIGATION -> PUZZLE_SOLVING -> KEY_DISCOVERED -> NEXT_ROOM -> ROOM_COMPLETED.
 * Ensures completed instructions and obsolete hints are immediately removed.
 */
class ObjectiveManagerImpl {
  public createInitialStates(): Record<RoomId, ObjectiveState> {
    return {
      1: 'INVESTIGATION',
      2: 'INVESTIGATION',
      3: 'INVESTIGATION',
      4: 'INVESTIGATION',
      5: 'INVESTIGATION',
      6: 'INVESTIGATION',
      7: 'INVESTIGATION',
      8: 'INVESTIGATION',
      9: 'INVESTIGATION',
      10: 'INVESTIGATION',
      11: 'INVESTIGATION',
    };
  }

  /** Deterministically derives the exact current ObjectiveState for any room from gameplay state */
  public evaluateRoomState(roomId: RoomId, input: ObjectiveEvaluationInput): ObjectiveState {
    const meta = ROOMS_METADATA[roomId];

    // STATE 5 — ROOM COMPLETED (exit door unlocked & opened)
    if (input.openedDoors[meta.doorId]) {
      return 'ROOM_COMPLETED';
    }

    // Room 10 (The Conjuring: MISS ME) is an atmospheric exploration room with no separate key lock
    if (!meta.puzzleId && !meta.keyId) {
      return 'INVESTIGATION';
    }

    // STATE 4 — NEXT ROOM (key has been collected -> remove all old puzzle/key hints)
    if (input.inventory.includes(meta.keyId)) {
      return 'NEXT_ROOM';
    }

    // STATE 3 — KEY DISCOVERED (puzzle solved, key ready to pick up)
    if (input.solvedPuzzles.includes(meta.puzzleId)) {
      return 'KEY_DISCOVERED';
    }

    // STATE 2 — PUZZLE SOLVING (at least one clue in this room discovered)
    if (input.discoveredClueRoomIds.includes(roomId)) {
      return 'PUZZLE_SOLVING';
    }

    // STATE 1 — INVESTIGATION
    return 'INVESTIGATION';
  }

  public getObjectiveText(roomId: RoomId, state: ObjectiveState): string {
    if (roomId === 10 && state !== 'ROOM_COMPLETED') {
      return 'Explore the dark room with your flashlight, then open the door ahead.';
    }
    if (roomId === 11 && state === 'NEXT_ROOM') {
      return 'Unlock the final exit door and escape.';
    }
    return OBJECTIVE_TEXT[state];
  }

  public getStepNumber(state: ObjectiveState): number {
    switch (state) {
      case 'INVESTIGATION':
        return 1;
      case 'PUZZLE_SOLVING':
        return 2;
      case 'KEY_DISCOVERED':
        return 3;
      case 'NEXT_ROOM':
        return 4;
      case 'ROOM_COMPLETED':
        return 5;
    }
  }
}

export const objectiveManager = new ObjectiveManagerImpl();
