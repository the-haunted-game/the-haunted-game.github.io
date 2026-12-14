import * as THREE from 'three';
import { INTERACTIVE_OBJECTS, InteractiveObjectDef } from './InteractionSystem';

interface InteractionQueryState {
  flashlightOn: boolean;
  inventory: string[];
  solvedPuzzles: string[];
  openedDoors: Record<string, boolean>;
}

/**
 * Centralized InteractionManager using exact camera-center THREE.Ray raycasting.
 * Single source of truth for BOTH the displayed bottom interaction prompt AND the E-key handler.
 *
 * Priority rules:
 * 1. Casts a ray strictly from the center of the camera along its exact look direction.
 * 2. Intersects against each visible/available object's 3D hit bounding sphere within interaction range.
 * 3. Selects the closest ray intersection along the crosshair ray (ignoring objects behind it).
 * 4. If two hit volumes overlap within 0.18m along the ray, higher priority wins (key > puzzle > door > document).
 * 5. If no valid object is under the crosshair, selectedTarget is null and pressing E does nothing.
 */
class InteractionManagerImpl {
  private selectedTarget: InteractiveObjectDef | null = null;
  private readonly ray = new THREE.Ray();
  private readonly lookDir = new THREE.Vector3();
  private readonly sphere = new THREE.Sphere();
  private readonly hitPoint = new THREE.Vector3();

  private getHitRadius(obj: InteractiveObjectDef): number {
    if (obj.kind === 'door') return 0.92;
    if (obj.kind === 'key') return 0.34;
    if (obj.kind === 'puzzle') return 0.42;
    // Documents / environmental storytelling props
    if (obj.document?.category === 'optional_hint') return 0.42;
    return 0.44;
  }

  private getPriority(obj: InteractiveObjectDef): number {
    if (obj.kind === 'key') return 4;
    if (obj.kind === 'puzzle') return 3;
    if (obj.kind === 'door') return 2;
    return 1;
  }

  public isAvailable(obj: InteractiveObjectDef, state: InteractionQueryState): boolean {
    if (obj.requiresFlashlight && !state.flashlightOn) return false;
    if (obj.kind === 'key') {
      if (obj.keyItemId && state.inventory.includes(obj.keyItemId)) return false;
      if (obj.requiredPuzzle && !state.solvedPuzzles.includes(obj.requiredPuzzle)) return false;
    }
    if (obj.kind === 'puzzle' && obj.puzzleId && state.solvedPuzzles.includes(obj.puzzleId)) {
      return false;
    }
    return true;
  }

  /**
   * Updates and returns the exact interactive object currently under the center crosshair.
   */
  public updateTarget(
    camera: THREE.Camera,
    state: InteractionQueryState
  ): InteractiveObjectDef | null {
    this.lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    this.ray.set(camera.position, this.lookDir);

    let best: InteractiveObjectDef | null = null;
    let bestRayDist = Infinity;
    let bestPriority = -1;

    for (let i = 0; i < INTERACTIVE_OBJECTS.length; i++) {
      const obj = INTERACTIVE_OBJECTS[i];
      if (!this.isAvailable(obj, state)) continue;

      const hitRadius = this.getHitRadius(obj);
      this.sphere.center.set(obj.position[0], obj.position[1], obj.position[2]);
      this.sphere.radius = hitRadius;

      // Quick distance pre-check
      const centerDist = camera.position.distanceTo(this.sphere.center);
      if (centerDist > obj.radius + hitRadius) continue;

      const hit = this.ray.intersectSphere(this.sphere, this.hitPoint);
      if (!hit) continue;

      const rayDist = camera.position.distanceTo(hit);
      if (rayDist > obj.radius) continue;

      const prio = this.getPriority(obj);
      const isCloser = rayDist < bestRayDist - 0.18;
      const isTieWithHigherPriority =
        Math.abs(rayDist - bestRayDist) <= 0.18 && prio > bestPriority;

      if (isCloser || isTieWithHigherPriority) {
        best = obj;
        bestRayDist = rayDist;
        bestPriority = prio;
      }
    }

    this.selectedTarget = best;
    return best;
  }

  public getSelectedTarget(): InteractiveObjectDef | null {
    return this.selectedTarget;
  }

  public clearTarget(): void {
    this.selectedTarget = null;
  }
}

export const interactionManager = new InteractionManagerImpl();
