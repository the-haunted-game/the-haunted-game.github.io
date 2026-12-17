import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../../store/gameStore';
import { collisionSystem } from '../../systems/CollisionSystem';
import { interactionManager } from '../../systems/InteractionManager';
import { InteractiveObjectDef } from '../../systems/InteractionSystem';
import { ROOMS_METADATA } from '../../data/roomsData';
import { audioSystem } from '../../systems/AudioSystem';
import { horrorAudioManager } from '../../systems/HorrorAudioManager';
import { horrorDirector } from '../../systems/HorrorDirector';
import { torchDisturbanceController } from '../../systems/TorchDisturbanceController';
import { ringTVController } from '../../systems/RingTVController';
import { elevatorController } from '../../systems/ElevatorController';
import { jumpScareManager } from '../../systems/JumpScareManager';
import { pointerLockManager } from '../../systems/PointerLockManager';
import { detectTouchDevice, isMobileDevice, mobileInputController } from '../../systems/MobileInputController';
import { RoomId } from '../../types/horror';

const WALK_SPEED = 3.2;
const RUN_SPEED = 5.4;
const EYE_HEIGHT = 1.65;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

export const PlayerController: React.FC = () => {
  const { camera, gl, scene } = useThree();

  const keys = useRef<Record<string, boolean>>({});
  const eKeyHeld = useRef(false);
  const fKeyHeld = useRef(false);
  const jKeyHeld = useRef(false);
  const flashlightRef = useRef<THREE.SpotLight>(null);
  const flashTargetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const fillLightRef = useRef<THREE.PointLight>(null);

  const stepTimer = useRef(0);
  const hudSyncTimer = useRef(0);
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const targetPosVec = useRef(new THREE.Vector3());
  const lookDirVec = useRef(new THREE.Vector3());
  const rightOffsetVec = useRef(new THREE.Vector3());
  const smoothLookVel = useRef({ yaw: 0, pitch: 0 });
  const currentVel = useRef({ x: 0, z: 0 });
  const isTouchDeviceRef = useRef(detectTouchDevice());
  const isMobileRef = useRef(isMobileDevice());

  useEffect(() => {
    scene.add(flashTargetRef.current);
    mobileInputController.setStartupFlag('cameraReady', Boolean(camera));
    mobileInputController.setStartupFlag('playerControllerReady', true);
    return () => {
      scene.remove(flashTargetRef.current);
      mobileInputController.setStartupFlag('cameraReady', false);
      mobileInputController.setStartupFlag('playerControllerReady', false);
    };
  }, [scene, camera]);

  const lastInteractAt = useRef(0);

  const executeObjectInteraction = (obj: InteractiveObjectDef) => {
    const now = performance.now();
    if (now - lastInteractAt.current < 240) return; // Prevent double interactions
    lastInteractAt.current = now;

    const state = useGameStore.getState();

    if (obj.kind === 'puzzle' && obj.puzzleId) {
      if (state.isPuzzleSolved(obj.puzzleId)) {
        state.showSubtitle('Mechanism already unlocked. Collect the key inside.', undefined, 3000);
        return;
      }
      audioSystem.playPickup();
      state.openPuzzle(obj.puzzleId);
      return;
    }

    if (obj.kind === 'key' && obj.keyItemId) {
      if (obj.requiredPuzzle && !state.isPuzzleSolved(obj.requiredPuzzle)) {
        state.showSubtitle('Solve the room puzzle first to access this compartment.', undefined, 3000);
        return;
      }
      if (!state.hasItem(obj.keyItemId)) {
        state.addItem(obj.keyItemId);
        interactionManager.clearTarget();
        audioSystem.playPickup();

        // Single authoritative entry point: play possessed-laugh.mp3 ONCE only after key_room_01 is collected
        if (obj.keyItemId === 'key_room_01') {
          horrorAudioManager.triggerRoom01DrawerPossessedLaugh(
            'PlayerController.executeObjectInteraction',
            'key_room_01_collected'
          );
        }
      }
      return;
    }

    if (obj.kind === 'document' && obj.document) {
      if (obj.document.medium === 'telephone' || obj.document.medium === 'audio_tape') {
        audioSystem.playRadioTransmission(obj.position, 'env');
      } else {
        audioSystem.playPickup();
      }
      audioSystem.playHeartbeat(0.32);
      state.openDocument(obj.document);
      if (obj.onSpecialTrigger === 'haunted_photo') {
        void audioSystem.preloadNotAlonePolaroid();
        setTimeout(() => {
          const cur = useGameStore.getState();
          if (cur.inspectedDocument?.id === 'r1_haunted_photo' && !cur.inspectedDocument.hauntedRevealed) {
            cur.revealHauntedPhoto();
            // Trigger ./audio/not-alone.mp3 at the exact moment "YOU ARE NOT ALONE" first becomes visible (one-time)
            horrorAudioManager.triggerRoom01NotAlonePolaroidAudio('polaroid_text_reveal');
            cur.showSubtitle('The writing on the photograph just appeared...', undefined, 4200);
          }
        }, 2600);
      }
      return;
    }

    if (obj.kind === 'door' && obj.doorId) {
      if (obj.requiredKey && !state.hasItem(obj.requiredKey)) {
        audioSystem.playMetalImpact(obj.position);
        if (obj.doorId === 'door_room_10_conjuring') {
          state.showSubtitle('The door is locked. I need a key.', undefined, 3400);
          return;
        }
        setTimeout(() => {
          audioSystem.playKnocking([obj.position[0], 1.5, obj.position[2] - 1.2]);
        }, 420);
        const roomMeta = ROOMS_METADATA[obj.roomId];
        state.showSubtitle(
          `Locked — something knocked from the other side. Find the ${roomMeta.keyName}.`,
          undefined,
          3800
        );
        return;
      }

      if (obj.onSpecialTrigger === 'elevator_descent') {
        if (elevatorController.canStartDescent()) {
          elevatorController.startDescent();
        }
        // Permanent one-way transition: never reopen or return to Room 12 after completion
        return;
      }

      const nextOpen = !state.openedDoors[obj.doorId];
      state.setDoorOpen(obj.doorId, nextOpen);
      audioSystem.playDoorCreak(obj.position);

      if (obj.onSpecialTrigger === 'true_exit' && nextOpen) {
        audioSystem.playHeavyDoorOpen();
        jumpScareManager.triggerFinalEndingScare();
      }
    }
  };

  const triggerInteraction = () => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;

    if (state.inspectedDocument) {
      state.closeDocument();
      pointerLockManager.requestLock();
      return;
    }
    if (state.activePuzzleId || state.showJournal) return;

    const obj = interactionManager.updateTarget(camera, {
      flashlightOn: state.flashlightOn,
      inventory: state.inventory,
      solvedPuzzles: state.solvedPuzzles,
      openedDoors: state.openedDoors,
    });
    if (!obj) return;
    executeObjectInteraction(obj);
  };

  useEffect(() => {
    const onInteract = () => triggerInteraction();
    const onTapInteract = (e: Event) => {
      const detail = (e as CustomEvent<{ clientX: number; clientY: number }>).detail;
      const state = useGameStore.getState();
      if (
        !detail ||
        state.phase !== 'playing' ||
        state.inspectedDocument ||
        state.activePuzzleId ||
        state.showJournal
      ) {
        return;
      }
      const tappedObj = interactionManager.raycastFromScreen(
        detail.clientX,
        detail.clientY,
        window.innerWidth,
        window.innerHeight,
        camera,
        {
          flashlightOn: state.flashlightOn,
          inventory: state.inventory,
          solvedPuzzles: state.solvedPuzzles,
          openedDoors: state.openedDoors,
        }
      );
      if (tappedObj) {
        executeObjectInteraction(tappedObj);
      }
    };

    window.addEventListener('the-haunted-interact', onInteract);
    window.addEventListener('the-haunted-tap-interact', onTapInteract);
    return () => {
      window.removeEventListener('the-haunted-interact', onInteract);
      window.removeEventListener('the-haunted-tap-interact', onTapInteract);
    };
  }, [camera]);

  useEffect(() => {
    // Attach centralized PointerLockManager once for this WebGL canvas
    const detachPointerLock = pointerLockManager.attach(gl.domElement, () => {
      // Clear held keys on window blur so movement never gets stuck
      keys.current = {};
      eKeyHeld.current = false;
      fKeyHeld.current = false;
      jKeyHeld.current = false;
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      keys.current[code] = true;
      const state = useGameStore.getState();

      if (code === 'Escape') {
        // Active modals are already closed in capture phase by ModalKeyboardController
        if (state.inspectedDocument || state.activePuzzleId || state.showJournal) {
          return;
        }
        if (state.phase === 'playing') {
          pointerLockManager.releaseLock();
          state.setPhase('paused');
        } else if (state.phase === 'paused') {
          state.setShowSettings(false);
          state.setPhase('playing');
        }
        return;
      }

      if (state.phase !== 'playing') return;

      if (code === 'KeyJ' && !e.repeat && !jKeyHeld.current && !state.activePuzzleId && !state.inspectedDocument) {
        jKeyHeld.current = true;
        const next = !state.showJournal;
        if (next) pointerLockManager.releaseLock();
        state.setShowJournal(next);
        return;
      }

      if (code === 'KeyF' && !e.repeat && !fKeyHeld.current && !state.activePuzzleId && !state.showJournal) {
        fKeyHeld.current = true;
        state.toggleFlashlight();
        audioSystem.playFlashlightClick();
        return;
      }

      if (code === 'KeyE' && !e.repeat && !eKeyHeld.current && !state.activePuzzleId && !state.showJournal) {
        eKeyHeld.current = true;
        triggerInteraction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
      if (e.code === 'KeyE') eKeyHeld.current = false;
      if (e.code === 'KeyF') fKeyHeld.current = false;
      if (e.code === 'KeyJ') jKeyHeld.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      const state = useGameStore.getState();
      if (
        state.phase !== 'playing' ||
        state.inspectedDocument ||
        state.activePuzzleId ||
        state.showJournal
      ) {
        return;
      }
      if (!pointerLockManager.isLocked()) return;

      const sens = 0.0021 * state.settings.mouseSensitivity;
      playerRuntime.rotation.yaw -= e.movementX * sens;
      playerRuntime.rotation.pitch = Math.max(
        -Math.PI / 2.25,
        Math.min(Math.PI / 2.25, playerRuntime.rotation.pitch - e.movementY * sens)
      );
    };

    const onCanvasClick = () => {
      // Never request desktop Pointer Lock on touch/mobile devices
      if (isTouchDeviceRef.current) return;
      const state = useGameStore.getState();
      if (
        state.phase === 'playing' &&
        !state.inspectedDocument &&
        !state.activePuzzleId &&
        !state.showJournal &&
        !state.showSettings
      ) {
        pointerLockManager.requestLock();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    gl.domElement.addEventListener('click', onCanvasClick);

    return () => {
      detachPointerLock();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      gl.domElement.removeEventListener('click', onCanvasClick);
    };
  }, [gl]);

  useFrame((rootState, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    const t = rootState.clock.getElapsedTime();

    if (playerRuntime.resetPosition) {
      playerRuntime.position = { x: 0, y: EYE_HEIGHT, z: 4.2 };
      playerRuntime.rotation = { yaw: 0, pitch: 0 };
      smoothLookVel.current = { yaw: 0, pitch: 0 };
      currentVel.current = { x: 0, z: 0 };
      playerRuntime.resetPosition = false;
    }

    if (state.phase !== 'playing') return;

    const modalOpen = Boolean(
      state.inspectedDocument || state.activePuzzleId || state.showJournal
    );

    // Smooth touch camera rotation from centralized MobileInputController (no Pointer Lock needed)
    if (!modalOpen) {
      const lookSens = 0.0055 * state.settings.mouseSensitivity;
      const { dx: camDx, dy: camDy } = mobileInputController.consumeCameraDeltas();
      if (camDx !== 0 || camDy !== 0) {
        // Swipe right (+dx) -> turn right (-yaw); Swipe up (-dy) -> look up (+pitch)
        smoothLookVel.current.yaw -= camDx * lookSens;
        smoothLookVel.current.pitch -= camDy * lookSens;
      }

      if (Math.abs(smoothLookVel.current.yaw) > 0.0001 || Math.abs(smoothLookVel.current.pitch) > 0.0001) {
        const lookAlpha = 1 - Math.exp(-26 * delta);
        const stepYaw = smoothLookVel.current.yaw * lookAlpha;
        const stepPitch = smoothLookVel.current.pitch * lookAlpha;
        playerRuntime.rotation.yaw += stepYaw;
        playerRuntime.rotation.pitch = Math.max(
          -Math.PI / 2.25,
          Math.min(Math.PI / 2.25, playerRuntime.rotation.pitch + stepPitch)
        );
        smoothLookVel.current.yaw -= stepYaw;
        smoothLookVel.current.pitch -= stepPitch;
      }
    } else {
      smoothLookVel.current.yaw = 0;
      smoothLookVel.current.pitch = 0;
      mobileInputController.consumeCameraDeltas();
    }

    // Lock normal movement & interactions while descending in the Room 12 -> Room 13 elevator
    if (elevatorController.isPlayerLocked()) {
      const elevFrame = elevatorController.updateFrame(performance.now());
      euler.current.set(
        playerRuntime.rotation.pitch,
        playerRuntime.rotation.yaw,
        elevFrame.cameraOffset[2],
        'YXZ'
      );
      camera.quaternion.setFromEuler(euler.current);
      camera.position.set(
        playerRuntime.position.x + elevFrame.cameraOffset[0],
        EYE_HEIGHT + elevFrame.cameraOffset[1],
        playerRuntime.position.z
      );
      if (state.interactionPrompt !== null) {
        state.setInteractionPrompt(null);
      }
      if (flashlightRef.current) {
        camera.getWorldDirection(lookDirVec.current);
        rightVec.current.crossVectors(lookDirVec.current, WORLD_UP).normalize();
        rightOffsetVec.current.copy(rightVec.current).multiplyScalar(0.16);
        flashlightRef.current.position.set(
          camera.position.x + rightOffsetVec.current.x,
          camera.position.y - 0.14,
          camera.position.z + rightOffsetVec.current.z
        );
        targetPosVec.current.copy(camera.position).addScaledVector(lookDirVec.current, 10);
        flashTargetRef.current.position.copy(targetPosVec.current);
        flashTargetRef.current.updateMatrixWorld();
        flashlightRef.current.target = flashTargetRef.current;
        const baseIntensity = isMobileRef.current ? 38.0 : 19.0;
        flashlightRef.current.intensity = state.flashlightOn
          ? baseIntensity * state.settings.flashlightSensitivity
          : 0;
      }
      return;
    }

    let moveForward = 0;
    let moveRight = 0;
    if (!modalOpen) {
      if (keys.current['KeyW'] || keys.current['ArrowUp']) moveForward += 1;
      if (keys.current['KeyS'] || keys.current['ArrowDown']) moveForward -= 1;
      if (keys.current['KeyD'] || keys.current['ArrowRight']) moveRight += 1;
      if (keys.current['KeyA'] || keys.current['ArrowLeft']) moveRight -= 1;

      moveForward += mobileInputController.movement.moveForward;
      moveRight += mobileInputController.movement.moveRight;
    }

    const inputMag = Math.hypot(moveForward, moveRight);
    const moving = inputMag > 0.05;
    const running =
      moving &&
      (keys.current['ShiftLeft'] || keys.current['ShiftRight'] || mobileInputController.movement.running);

    const speed = running ? RUN_SPEED : WALK_SPEED;

    // Apply camera orientation FIRST so world-space horizontal forward/right match exact view direction
    euler.current.set(playerRuntime.rotation.pitch, playerRuntime.rotation.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler.current);

    camera.getWorldDirection(forwardVec.current);
    forwardVec.current.y = 0;
    if (forwardVec.current.lengthSq() > 0.0001) {
      forwardVec.current.normalize();
    } else {
      forwardVec.current.set(-Math.sin(playerRuntime.rotation.yaw), 0, -Math.cos(playerRuntime.rotation.yaw));
    }
    rightVec.current.crossVectors(forwardVec.current, WORLD_UP).normalize();

    let dx = forwardVec.current.x * moveForward + rightVec.current.x * moveRight;
    let dz = forwardVec.current.z * moveForward + rightVec.current.z * moveRight;
    const len = Math.hypot(dx, dz);
    if (len > 1) {
      dx /= len;
      dz /= len;
    }

    // Frame-rate-independent smooth acceleration & crisp stop on release
    const targetVx = moving ? dx * speed : 0;
    const targetVz = moving ? dz * speed : 0;
    const accelAlpha = 1 - Math.exp(-(moving ? 16 : 26) * delta);
    currentVel.current.x += (targetVx - currentVel.current.x) * accelAlpha;
    currentVel.current.z += (targetVz - currentVel.current.z) * accelAlpha;

    if (!moving && Math.hypot(currentVel.current.x, currentVel.current.z) < 0.02) {
      currentVel.current.x = 0;
      currentVel.current.z = 0;
    }

    mobileInputController.recordFinalWorldMovement(currentVel.current.x, currentVel.current.z);

    const resolved = collisionSystem.resolveMovement(
      playerRuntime.position.x,
      playerRuntime.position.z,
      playerRuntime.position.x + currentVel.current.x * delta,
      playerRuntime.position.z + currentVel.current.z * delta,
      state.openedDoors
    );

    playerRuntime.position.x = resolved.x;
    playerRuntime.position.z = resolved.z;

    const motionMult = state.settings.reducedMotion ? 0.15 : state.settings.motionIntensity;
    const breathBob = Math.sin(t * 1.8) * 0.014 * motionMult;
    const walkBob = moving
      ? Math.sin(t * (running ? 12.2 : 8.0)) * (running ? 0.05 : 0.03) * motionMult
      : 0;

    const shake = state.cameraShake * (state.settings.reducedMotion ? 0.2 : 1);
    const shakeX = shake > 0 ? (Math.random() - 0.5) * 0.12 * shake : 0;
    const shakeY = shake > 0 ? (Math.random() - 0.5) * 0.12 * shake : 0;

    camera.position.set(
      playerRuntime.position.x + shakeX,
      EYE_HEIGHT + breathBob + walkBob + shakeY,
      playerRuntime.position.z
    );

    euler.current.set(
      playerRuntime.rotation.pitch + shakeY * 0.35,
      playerRuntime.rotation.yaw + shakeX * 0.35,
      0,
      'YXZ'
    );
    camera.quaternion.setFromEuler(euler.current);

    lookDirVec.current.set(0, 0, -1).applyQuaternion(camera.quaternion);
    playerRuntime.lookDirection.x = lookDirVec.current.x;
    playerRuntime.lookDirection.y = lookDirVec.current.y;
    playerRuntime.lookDirection.z = lookDirVec.current.z;

    audioSystem.updateListener(
      [camera.position.x, camera.position.y, camera.position.z],
      [lookDirVec.current.x, lookDirVec.current.y, lookDirVec.current.z]
    );

    if (moving) {
      playerRuntime.lastMoveAt = Date.now();
      stepTimer.current += delta;
      const stepInterval = running ? 0.34 : 0.54;
      if (stepTimer.current >= stepInterval) {
        stepTimer.current = 0;
        audioSystem.playFootstep(running, state.currentLevel === 6 || state.currentLevel === 7);
      }
    } else {
      stepTimer.current = 0.35;
    }

    // Crisp primary exploration flashlight (zero per-frame allocations)
    if (flashlightRef.current) {
      rightOffsetVec.current.copy(rightVec.current).multiplyScalar(0.16);
      flashlightRef.current.position.set(
        camera.position.x + rightOffsetVec.current.x,
        camera.position.y - 0.14,
        camera.position.z + rightOffsetVec.current.z
      );
      targetPosVec.current.copy(camera.position).addScaledVector(lookDirVec.current, 10);
      flashTargetRef.current.position.copy(targetPosVec.current);
      flashTargetRef.current.updateMatrixWorld();
      flashlightRef.current.target = flashTargetRef.current;

      const nowPerf = performance.now();
      const torchMult =
        torchDisturbanceController.getIntensityMultiplier(nowPerf, state.settings.reducedFlashing) *
        ringTVController.getPostFlickerMultiplier(nowPerf, state.settings.reducedFlashing);
      const isMobile = isMobileRef.current;
      flashlightRef.current.intensity = state.flashlightOn
        ? (isMobile ? 38.0 : 19.0) * state.settings.flashlightSensitivity * torchMult
        : 0;
      if (fillLightRef.current) {
        fillLightRef.current.position.copy(camera.position);
        const darkRoomFill = ringTVController.isDarkeningRoom() ? 0.04 : 0.18;
        const fillBoost = isMobile ? 1.15 : 0.47;
        fillLightRef.current.intensity = state.flashlightOn
          ? darkRoomFill + fillBoost * torchMult
          : darkRoomFill;
      }
    }

    // Throttled HUD, room detection, interaction scanner & HorrorDirector tick (5.5Hz mobile / 10Hz desktop)
    hudSyncTimer.current += delta;
    const syncInterval = isTouchDeviceRef.current ? 0.18 : 0.1;
    if (hudSyncTimer.current >= syncInterval) {
      hudSyncTimer.current = 0;

      if (state.isRunning !== running) state.setIsRunning(running);

      // Detect which of the 13 rooms the player is in by Z coordinate (with 0.35m doorway hysteresis to prevent seam jitter)
      const pz = playerRuntime.position.z;
      let detectedRoom: RoomId = state.currentLevel;
      if (elevatorController.isOneWayLocked()) {
        // Permanent one-way transition: once in Room 13, progression can never revert to Room 12
        detectedRoom = 13;
      } else {
        const curMeta = ROOMS_METADATA[state.currentLevel];
        const DOOR_HYSTERESIS = 0.35;
        const stillInsideCurrent =
          curMeta && pz <= curMeta.zStart + DOOR_HYSTERESIS && pz >= curMeta.zEnd - DOOR_HYSTERESIS;
        if (!stillInsideCurrent) {
          for (const r of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as RoomId[]) {
            const meta = ROOMS_METADATA[r];
            if (pz <= meta.zStart && pz >= meta.zEnd) {
              detectedRoom = r;
              break;
            }
          }
        }
      }
      if (detectedRoom !== state.currentLevel) {
        state.setCurrentLevel(detectedRoom);
      }

      // Exact center-of-camera raycasting via centralized InteractionManager
      const best = interactionManager.updateTarget(camera, {
        flashlightOn: state.flashlightOn,
        inventory: state.inventory,
        solvedPuzzles: state.solvedPuzzles,
        openedDoors: state.openedDoors,
      });

      if (best) {
        const locked = Boolean(best.requiredKey && !state.hasItem(best.requiredKey));
        const actionText =
          best.kind === 'door' && best.doorId && state.openedDoors[best.doorId]
            ? 'Close'
            : best.actionText;

        if (
          state.interactionPrompt?.id !== best.id ||
          state.interactionPrompt?.actionText !== actionText ||
          state.interactionPrompt?.locked !== locked
        ) {
          state.setInteractionPrompt({
            id: best.id,
            label: best.label,
            actionText,
            locked,
            requiredKey: best.requiredKey,
          });
        }
      } else if (state.interactionPrompt !== null) {
        state.setInteractionPrompt(null);
      }

      horrorDirector.tick(Date.now());
    }
  });

  const isMobile = isMobileRef.current;
  const castShadow = useGameStore((s) => !isMobile && s.settings.graphicsQuality !== 'low');

  return (
    <>
      <spotLight
        ref={flashlightRef}
        color={isMobile ? '#f2f7f2' : '#eef4ee'}
        intensity={isMobile ? 38.0 : 15.5}
        distance={isMobile ? 32 : 28}
        angle={isMobile ? 0.62 : 0.55}
        penumbra={isMobile ? 0.52 : 0.6}
        decay={isMobile ? 1.12 : 1.45}
        castShadow={castShadow}
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <pointLight
        ref={fillLightRef}
        color="#8ba09e"
        intensity={0.85}
        distance={isMobile ? 8.0 : 6.5}
        decay={isMobile ? 1.6 : 2}
      />
    </>
  );
};
