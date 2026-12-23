import * as THREE from 'three';
import type { LumiRig } from './buildLumiRig';

export interface EyeTrackingInput {
  /** Smoothed pointer NDC x [-1..1] */
  px: number;
  /** Smoothed pointer NDC y [-1..1] */
  py: number;
  /** Cursor distance from Lumi center [0..1.5] */
  distance: number;
  /** Is pointer active (recently moved) */
  pointerActive: boolean;
  /** Is pointer hovering Lumi directly */
  hovering: boolean;
  /** Blend factor [0..1] (0 when sleeping/happy-squint) */
  trackWeight: number;
  /** Mood pupil modifier */
  pupilTarget: number;
  /** Elapsed time (s) */
  time: number;
  /** Frame delta (s) */
  dt: number;
  /** Reduced motion flag */
  reducedMotion: boolean;
}

export interface EyeTrackingState {
  currentYaw: number;
  currentPitch: number;
  currentPupil: number;
  saccadeX: number;
  saccadeY: number;
  nextSaccadeAt: number;
  idleLookX: number;
  idleLookY: number;
  nextIdleLookAt: number;
}

export function createEyeTrackingState(): EyeTrackingState {
  return {
    currentYaw: 0,
    currentPitch: 0,
    currentPupil: 0.50,
    saccadeX: 0,
    saccadeY: 0,
    nextSaccadeAt: 2.2,
    idleLookX: 0,
    idleLookY: 0,
    nextIdleLookAt: 3.5,
  };
}

/**
 * Smoothly updates both eyeballs, iris shader uniforms (pupil dilation & catchlight shift),
 * with natural feline angular limits and subtle saccades.
 */
export function updateEyeTracking(
  rig: LumiRig,
  state: EyeTrackingState,
  input: EyeTrackingInput
) {
  const { px, py, distance, pointerActive, hovering, trackWeight, pupilTarget, time, dt, reducedMotion } = input;

  // Periodic subtle idle glance drift when cursor isn't actively moving
  if (!pointerActive && time >= state.nextIdleLookAt && !reducedMotion) {
    state.idleLookX = (Math.random() - 0.5) * 0.72;
    state.idleLookY = (Math.random() - 0.45) * 0.36;
    state.nextIdleLookAt = time + 2.6 + Math.random() * 3.4;
  }

  // Tiny natural micro-saccade jitter so eyes feel truly alive
  if (time >= state.nextSaccadeAt && !reducedMotion) {
    state.saccadeX = (Math.random() - 0.5) * 0.032;
    state.saccadeY = (Math.random() - 0.5) * 0.022;
    state.nextSaccadeAt = time + 1.1 + Math.random() * 2.2;
  }

  // Blend cursor target vs gentle idle look-around target
  const sourceX = pointerActive ? px : state.idleLookX;
  const sourceY = pointerActive ? py : state.idleLookY;

  // Realistic eyeball rotation limits (radians)
  const maxYaw = 0.28;
  const maxPitch = 0.19;
  const targetYaw = THREE.MathUtils.clamp(sourceX * maxYaw + state.saccadeX, -maxYaw, maxYaw) * trackWeight;
  const targetPitch =
    THREE.MathUtils.clamp(-sourceY * maxPitch + state.saccadeY, -maxPitch, maxPitch) * trackWeight;

  // Smooth exponential damping
  const damp = reducedMotion ? 1 : 1 - Math.exp(-dt * 9.5);
  state.currentYaw = THREE.MathUtils.lerp(state.currentYaw, targetYaw, damp);
  state.currentPitch = THREE.MathUtils.lerp(state.currentPitch, targetPitch, damp);

  // Subtle stereo convergence when cursor is close
  const convergence = hovering ? 0.048 : THREE.MathUtils.clamp((1 - distance) * 0.032, 0, 0.032);

  rig.eyeBallLeft.rotation.set(state.currentPitch, state.currentYaw + convergence, 0);
  rig.eyeBallRight.rotation.set(state.currentPitch, state.currentYaw - convergence, 0);

  // Proximity pupil dilation: widens playfully when cursor approaches or hovers Lumi
  const proximityBoost = pointerActive ? THREE.MathUtils.clamp((1 - distance) * 0.085, 0, 0.085) : 0;
  const hoverBoost = hovering ? 0.055 : 0;
  const desiredPupil = THREE.MathUtils.clamp(pupilTarget + proximityBoost + hoverBoost, 0.30, 0.57);

  state.currentPupil = THREE.MathUtils.lerp(state.currentPupil, desiredPupil, 1 - Math.exp(-dt * 5.2));

  // Push live shader uniforms
  const u = rig.irisMaterial.uniforms;
  u.uTime.value = time;
  u.uPupilSize.value = state.currentPupil;
  u.uLookOffset.value.set(sourceX, sourceY);
}
