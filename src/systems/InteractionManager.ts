import * as THREE from 'three';
import { INTERACTIVE_OBJECTS, InteractiveObjectDef } from './InteractionSystem';
import { elevatorController } from './ElevatorController';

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
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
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
    // Permanently disable elevator return interaction once one-way descent completes (or during descent)
    if (
      obj.onSpecialTrigger === 'elevator_descent' &&
      (elevatorController.isOneWayLocked() || elevatorController.isPlayerLocked())
    ) {
      return false;
    }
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
   * Core ray-vs-interactive-objects intersection solver shared by BOTH
   * desktop center-crosshair raycasting AND mobile direct touch-to-interact!
   */
  private findClosestHitAlongRay(
    ray: THREE.Ray,
    origin: THREE.Vector3,
    state: InteractionQueryState,
    touchPadding = 0
  ): InteractiveObjectDef | null {
    let best: InteractiveObjectDef | null = null;
    let bestRayDist = Infinity;
    let bestPriority = -1;

    for (let i = 0; i < INTERACTIVE_OBJECTS.length; i++) {
      const obj = INTERACTIVE_OBJECTS[i];
      if (!this.isAvailable(obj, state)) continue;

      const hitRadius = this.getHitRadius(obj) + touchPadding;
      this.sphere.center.set(obj.position[0], obj.position[1], obj.position[2]);
      this.sphere.radius = hitRadius;

      const centerDist = origin.distanceTo(this.sphere.center);
      if (centerDist > obj.radius + hitRadius) continue;

      const hit = ray.intersectSphere(this.sphere, this.hitPoint);
      if (!hit) continue;

      const rayDist = origin.distanceTo(hit);
      if (rayDist > obj.radius + touchPadding) continue;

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

    return best;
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
    const best = this.findClosestHitAlongRay(this.ray, camera.position, state, 0);
    this.selectedTarget = best;
    return best;
  }

  /**
   * Mobile Touch-to-Interact: casts a Three.js ray from the exact screen tap coordinates
   * (clientX, clientY) and returns the closest valid interactive object directly tapped.
   */
  public raycastFromScreen(
    clientX: number,
    clientY: number,
    viewportWidth: number,
    viewportHeight: number,
    camera: THREE.Camera,
    state: InteractionQueryState
  ): InteractiveObjectDef | null {
    if (viewportWidth <= 0 || viewportHeight <= 0) return null;
    this.ndc.set((clientX / viewportWidth) * 2 - 1, -(clientY / viewportHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, camera);
    // Slight finger-friendly 0.08m padding while preserving exact object accuracy & priority
    return this.findClosestHitAlongRay(this.raycaster.ray, camera.position, state, 0.08);
  }

  public getSelectedTarget(): InteractiveObjectDef | null {
    return this.selectedTarget;
  }

  public clearTarget(): void {
    this.selectedTarget = null;
  }
}

export const interactionManager = new InteractionManagerImpl();
