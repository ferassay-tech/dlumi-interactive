import * as THREE from 'three';
import type { LumiRig } from './buildLumiRig';
import type { LumiAction, LumiMood } from '../../types/lumi';

export interface AnimationContext {
  time: number;
  dt: number;
  mood: LumiMood;
  action: LumiAction;
  actionElapsed: number;
  actionDuration: number;
  px: number;
  py: number;
  distance: number;
  pointerActive: boolean;
  hovering: boolean;
  scrollProgress: number;
  reducedMotion: boolean;
}

export interface CharacterAnimationState {
  // Blink scheduler
  blinkTimer: number;
  blinkProgress: number; // 0 = open, 1 = closed
  isBlinking: boolean;
  doubleBlinkQueued: boolean;

  // Ear twitch scheduler
  earTwitchTimer: number;
  earTwitchSide: -1 | 1;
  earTwitchProgress: number;

  // Smoothed pose channels
  headYaw: number;
  headPitch: number;
  headRoll: number;
  bodyYaw: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyY: number;
  bodyZ: number;
  lidUpperL: number;
  lidUpperR: number;
  lidLowerL: number;
  lidLowerR: number;
  blushOpacity: number;
  earLeftPitch: number;
  earLeftRoll: number;
  earRightPitch: number;
  earRightRoll: number;
  armLeftPitch: number;
  armLeftRoll: number;
  armLeftY: number;
  armRightPitch: number;
  armRightRoll: number;
  armRightY: number;
  pawLeftPitch: number;
  pawRightPitch: number;
  tailWagSpeed: number;
  tailWagAmp: number;
  tailLift: number;
  breathAmp: number;
  breathSpeed: number;
  happyArcMix: number;
  openMouth: boolean;
  pupilTarget: number;
  eyeTrackWeight: number;
}

export function createAnimationState(): CharacterAnimationState {
  return {
    blinkTimer: 2.6,
    blinkProgress: 0,
    isBlinking: false,
    doubleBlinkQueued: false,
    earTwitchTimer: 4.5,
    earTwitchSide: 1,
    earTwitchProgress: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    bodyYaw: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyY: 0,
    bodyZ: 0,
    lidUpperL: -1.18,
    lidUpperR: -1.18,
    lidLowerL: 0.96,
    lidLowerR: 0.96,
    blushOpacity: 0.42,
    earLeftPitch: 0.08,
    earLeftRoll: 0.36,
    earRightPitch: 0.08,
    earRightRoll: -0.36,
    armLeftPitch: 0,
    armLeftRoll: 0,
    armLeftY: 0,
    armRightPitch: 0,
    armRightRoll: 0,
    armRightY: 0,
    pawLeftPitch: 0,
    pawRightPitch: 0,
    tailWagSpeed: 1.4,
    tailWagAmp: 0.14,
    tailLift: 0,
    breathAmp: 0.022,
    breathSpeed: 1.8,
    happyArcMix: 0,
    openMouth: false,
    pupilTarget: 0.44,
    eyeTrackWeight: 1.0,
  };
}

const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const damp = (curr: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(curr, target, 1 - Math.exp(-lambda * dt));

/**
 * Computes and applies all 12+ natural procedural animations & tactile reactions smoothly onto Lumi's rig.
 * Zero React state updates happen here — runs directly in R3F's requestAnimationFrame loop.
 */
export function updateCharacterAnimations(
  rig: LumiRig,
  state: CharacterAnimationState,
  ctx: AnimationContext
) {
  const { time, dt, mood, action, actionElapsed, actionDuration, px, py, distance, pointerActive, hovering, reducedMotion } = ctx;
  const motionScale = reducedMotion ? 0.25 : 1.0;

  // --- 1. Natural Blinking State Machine ---
  state.blinkTimer -= dt;
  if (state.blinkTimer <= 0 && !state.isBlinking && mood !== 'sleepy' && action !== 'sleep') {
    state.isBlinking = true;
    state.blinkProgress = 0;
    state.doubleBlinkQueued = Math.random() < 0.24;
  }
  let blinkFactor = 0;
  if (state.isBlinking) {
    state.blinkProgress += dt * 5.6;
    if (state.blinkProgress >= 1) {
      state.isBlinking = false;
      state.blinkProgress = 0;
      if (state.doubleBlinkQueued) {
        state.doubleBlinkQueued = false;
        state.blinkTimer = 0.14;
      } else {
        state.blinkTimer = 2.4 + Math.random() * 3.8;
      }
    } else {
      // Smooth fast close & gentle reopen
      blinkFactor = Math.sin(state.blinkProgress * Math.PI);
      blinkFactor = Math.pow(blinkFactor, 0.72);
    }
  }

  // --- 2. Natural Random Ear Micro-Twitch ---
  state.earTwitchTimer -= dt;
  let earTwitchL = 0;
  let earTwitchR = 0;
  if (state.earTwitchTimer <= 0 && !reducedMotion) {
    state.earTwitchSide = Math.random() < 0.5 ? -1 : 1;
    state.earTwitchProgress = 1.0;
    state.earTwitchTimer = 3.2 + Math.random() * 5.0;
  }
  if (state.earTwitchProgress > 0) {
    state.earTwitchProgress = Math.max(0, state.earTwitchProgress - dt * 5.5);
    const twitch = Math.sin(state.earTwitchProgress * Math.PI * 3.0) * state.earTwitchProgress * 0.22;
    if (state.earTwitchSide < 0) earTwitchL = twitch;
    else earTwitchR = -twitch;
  }

  // --- 3. Normalized progress for active transient action ---
  const tNorm = actionDuration > 0 ? THREE.MathUtils.clamp(actionElapsed / actionDuration, 0, 1) : 0;
  const bell = Math.sin(tNorm * Math.PI); // 0 -> 1 -> 0 envelope

  // --- 4. Base targets from current mood + mouse tracking ---
  const attention = pointerActive ? THREE.MathUtils.clamp(1.15 - distance * 0.85, 0.15, 1.0) : 0.2;
  const hoverBoost = hovering ? 1.0 : 0.0;

  let tHeadYaw = (pointerActive ? px * 0.42 : Math.sin(time * 0.42) * 0.14) * motionScale;
  let tHeadPitch = (pointerActive ? -py * 0.25 : Math.sin(time * 0.33 + 1.2) * 0.05) * motionScale;
  let tHeadRoll = (pointerActive ? -px * 0.14 : Math.sin(time * 0.55) * 0.06) * motionScale;

  let tBodyYaw = (pointerActive ? px * 0.16 : Math.sin(time * 0.28) * 0.04) * motionScale;
  let tBodyPitch = (pointerActive ? -py * 0.04 + attention * 0.055 : 0) * motionScale;
  let tBodyRoll = (pointerActive ? -px * 0.05 : 0) * motionScale;
  let tBodyY = hoverBoost * 0.025 * motionScale;
  let tBodyZ = attention * 0.045 * motionScale;

  let tLidUpperL = -1.18;
  let tLidUpperR = -1.18;
  let tLidLowerL = 0.96;
  let tLidLowerR = 0.96;
  let tHappyArc = false;
  let tOpenMouth = false;
  let tBlush = 0.48 + hoverBoost * 0.18;

  let tEarLPitch = 0.08 + attention * 0.11;
  let tEarLRoll = 0.36 - hoverBoost * 0.08;
  let tEarRPitch = 0.08 + attention * 0.11;
  let tEarRRoll = -0.36 + hoverBoost * 0.08;

  let tArmLPitch = 0;
  let tArmLRoll = 0;
  let tArmLY = 0;
  let tArmRPitch = 0;
  let tArmRRoll = 0;
  let tArmRY = 0;
  let tPawLPitch = 0;
  let tPawRPitch = 0;

  let tTailSpeed = 1.45 + attention * 0.65;
  let tTailAmp = 0.14 + attention * 0.06;
  let tTailLift = attention * 0.08;
  let tBreathAmp = 0.022;
  let tBreathSpeed = 1.85;
  let tPupil = 0.50;
  let tEyeTrack = 1.0;

  // --- 5. Mood Layer ---
  if (mood === 'curious') {
    tHeadRoll += 0.24 * motionScale;
    tHeadPitch -= 0.06 * motionScale;
    tBodyPitch += 0.05 * motionScale;
    tEarLPitch = 0.24;
    tEarRPitch = 0.26;
    tEarLRoll = 0.22;
    tEarRRoll = -0.22;
    tPupil = 0.51;
    tTailSpeed = 2.0;
    tTailAmp = 0.19;
    tTailLift = 0.18;
    tLidUpperL = -0.92;
    tLidUpperR = -0.92;
  } else if (mood === 'playful') {
    const bounce = Math.abs(Math.sin(time * 4.2)) * 0.055 * motionScale;
    tBodyY += bounce;
    tHeadRoll += Math.sin(time * 3.1) * 0.11 * motionScale;
    tTailSpeed = 4.2;
    tTailAmp = 0.30;
    tTailLift = 0.24;
    tPupil = 0.52;
    tBlush = 0.62;
    tEarLPitch = 0.2;
    tEarRPitch = 0.22;
    tOpenMouth = true;
    tArmRPitch = -0.35 * (0.5 + 0.5 * Math.sin(time * 3.5));
    tArmRY = 0.05 * (0.5 + 0.5 * Math.sin(time * 3.5));
  } else if (mood === 'sleepy') {
    tBreathSpeed = 0.92;
    tBreathAmp = 0.036;
    tHeadPitch = 0.20;
    tHeadRoll = 0.11;
    tHeadYaw *= 0.22;
    tBodyPitch = 0.07;
    tBodyYaw *= 0.2;
    tBodyZ = 0;
    // Heavy relaxed half-closed eyelids (solid fur shells covering upper eye!)
    tLidUpperL = 0.22;
    tLidUpperR = 0.22;
    tLidLowerL = 0.18;
    tLidLowerR = 0.18;
    tEarLRoll = 0.56;
    tEarRRoll = -0.56;
    tEarLPitch = -0.06;
    tEarRPitch = -0.06;
    tTailSpeed = 0.55;
    tTailAmp = 0.05;
    tTailLift = -0.22;
    tEyeTrack = 0.18;
    tPupil = 0.38;
    tBlush = 0.42;
  } else if (mood === 'friendly') {
    tHeadRoll += Math.sin(time * 1.9) * 0.09 * motionScale;
    tBodyPitch += 0.055;
    // Warm happy gentle smile squint
    tLidUpperL = -0.45;
    tLidUpperR = -0.45;
    tLidLowerL = 0.18;
    tLidLowerR = 0.18;
    tBlush = 0.72;
    tTailSpeed = 2.6;
    tTailAmp = 0.24;
    tTailLift = 0.16;
    tPupil = 0.49;
  }

  // --- 6. Active One-Shot / Interactive Action Overrides ---
  if (action === 'happy' || action === 'petHead') {
    const hop = Math.abs(Math.sin(tNorm * Math.PI * 2.5)) * 0.11 * bell * motionScale;
    tBodyY += hop;
    tHeadPitch -= 0.12 * bell;
    tHeadRoll += Math.sin(actionElapsed * 7.5) * 0.16 * bell;
    tHappyArc = bell > 0.18;
    tOpenMouth = bell > 0.32;
    tBlush = 0.78;
    tTailSpeed = 5.4;
    tTailAmp = 0.34;
    tTailLift = 0.32;
    tEarLRoll = 0.48;
    tEarRRoll = -0.48;
    tEyeTrack = 0.15;
    // Slight cozy purr vibration on torso during petHead
    if (action === 'petHead' && !reducedMotion) {
      tBodyY += Math.sin(actionElapsed * 42) * 0.004 * bell;
    }
  } else if (action === 'boop') {
    // Adorable surprised nose recoil, quick squint, cheeky wiggle!
    const recoil = Math.sin(Math.min(1, tNorm * 3.0) * Math.PI);
    tBodyZ -= 0.12 * recoil;
    tHeadPitch -= 0.24 * recoil;
    tHeadRoll += Math.sin(actionElapsed * 14) * 0.15 * bell;
    tBodyY += Math.abs(Math.sin(tNorm * Math.PI * 2)) * 0.09 * bell;
    // Cute closed squint right after boop
    if (tNorm < 0.42) {
      tLidUpperL = 0.72;
      tLidUpperR = 0.72;
      tLidLowerL = -0.45;
      tLidLowerR = -0.45;
      tOpenMouth = true;
    } else {
      tHappyArc = bell > 0.2;
      tOpenMouth = true;
    }
    tBlush = 0.85;
    tEarLRoll = 0.56 * recoil + 0.3 * (1 - recoil);
    tEarRRoll = -0.56 * recoil - 0.3 * (1 - recoil);
    tTailSpeed = 6.2;
    tTailAmp = 0.36;
  } else if (action === 'pawWave') {
    // Raises right arm clearly outward & high revealing pink toe beans + crisp solid wink!
    const lift = Math.min(1, bell * 1.35);
    const wave = Math.sin(actionElapsed * 10.5) * 0.20 * lift;
    tArmRPitch = -1.92 * lift;
    tArmRRoll = -0.68 * lift + wave;
    tArmRY = 0.16 * lift;
    tPawRPitch = -0.36 * lift + Math.sin(actionElapsed * 10.5) * 0.14 * lift;
    tHeadRoll = 0.16 * lift;
    tHeadPitch = -0.05 * lift;
    // Crisp closed cheeky wink on left eye (upper & lower lids meet completely!)
    tLidUpperL = THREE.MathUtils.lerp(tLidUpperL, 0.86, lift);
    tLidLowerL = THREE.MathUtils.lerp(tLidLowerL, -0.72, lift);
    tOpenMouth = lift > 0.3;
    tBlush = 0.72;
    tTailSpeed = 4.6;
    tTailAmp = 0.30;
    tTailLift = 0.26;
  } else if (action === 'playful') {
    const lift = bell;
    tBodyY += Math.abs(Math.sin(actionElapsed * 6.8)) * 0.12 * lift * motionScale;
    tArmRPitch = -1.58 * lift;
    tArmRRoll = -0.52 * lift + Math.sin(actionElapsed * 12) * 0.20 * lift;
    tArmRY = 0.1 * lift;
    tPawRPitch = -0.28 * lift;
    tHeadRoll = -0.14 * lift + Math.sin(actionElapsed * 6) * 0.12 * lift;
    tLidUpperR = THREE.MathUtils.lerp(tLidUpperR, 0.86, lift);
    tLidLowerR = THREE.MathUtils.lerp(tLidLowerR, -0.72, lift);
    tOpenMouth = lift > 0.22;
    tBlush = 0.76;
    tTailSpeed = 6.0;
    tTailAmp = 0.38;
    tTailLift = 0.36;
  } else if (action === 'stretch' || action === 'bodyRoll') {
    const s = Math.sin(tNorm * Math.PI);
    const stretchCurve = Math.pow(s, 0.78);
    tBodyPitch = 0.28 * stretchCurve;
    tBodyY -= 0.06 * stretchCurve;
    tBodyZ += 0.10 * stretchCurve;
    tHeadPitch = -0.22 * stretchCurve;
    tHeadRoll = action === 'bodyRoll' ? Math.sin(actionElapsed * 5.2) * 0.26 * s : 0.08 * s;
    tBodyRoll = action === 'bodyRoll' ? Math.sin(actionElapsed * 5.2) * 0.18 * s : 0;
    tArmLPitch = -0.82 * stretchCurve;
    tArmRPitch = -0.82 * stretchCurve;
    tArmLY = -0.02 * stretchCurve;
    tArmRY = -0.02 * stretchCurve;
    tPawLPitch = 0.55 * stretchCurve;
    tPawRPitch = 0.55 * stretchCurve;
    tLidUpperL = THREE.MathUtils.lerp(tLidUpperL, 0.76, stretchCurve);
    tLidUpperR = THREE.MathUtils.lerp(tLidUpperR, 0.76, stretchCurve);
    tLidLowerL = THREE.MathUtils.lerp(tLidLowerL, -0.52, stretchCurve);
    tLidLowerR = THREE.MathUtils.lerp(tLidLowerR, -0.52, stretchCurve);
    tTailLift = 0.62 * stretchCurve;
    tTailSpeed = 2.8;
    tTailAmp = 0.26;
    tEyeTrack = 0.2;
  } else if (action === 'curious') {
    const c = bell;
    tHeadRoll = 0.34 * c;
    tHeadPitch = -0.10 * c;
    tBodyZ += 0.08 * c;
    tEarLPitch = 0.32;
    tEarRPitch = 0.32;
    tPupil = 0.54;
    tTailLift = 0.28;
    tTailSpeed = 2.6;
  } else if (action === 'headTilt') {
    const tilt = Math.sin(tNorm * Math.PI);
    tHeadRoll = 0.36 * tilt;
    tHeadPitch = -0.08 * tilt;
    tEarLRoll = 0.24;
    tEarRRoll = -0.24;
    tPupil = 0.5;
  } else if (action === 'lookAround') {
    tHeadYaw = Math.sin(tNorm * Math.PI * 2.0) * 0.55;
    tHeadPitch = Math.sin(tNorm * Math.PI * 1.5) * -0.12;
    tHeadRoll = Math.sin(tNorm * Math.PI * 2.0) * -0.14;
    tEyeTrack = 0.3;
  } else if (action === 'sleep') {
    tBreathSpeed = 0.88;
    tBreathAmp = 0.038;
    tHeadPitch = 0.24;
    tHeadRoll = 0.14;
    tHeadYaw = 0.06;
    tBodyPitch = 0.1;
    tBodyY -= 0.035;
    tLidUpperL = 0.78;
    tLidUpperR = 0.78;
    tLidLowerL = -0.58;
    tLidLowerR = -0.58;
    tEarLRoll = 0.62;
    tEarRRoll = -0.62;
    tTailSpeed = 0.45;
    tTailAmp = 0.035;
    tTailLift = -0.25;
    tEyeTrack = 0;
  }

  // Apply smooth full-close blink envelope on top of open eyelids
  if (!tHappyArc && blinkFactor > 0) {
    tLidUpperL = THREE.MathUtils.lerp(tLidUpperL, 0.86, blinkFactor);
    tLidUpperR = THREE.MathUtils.lerp(tLidUpperR, 0.86, blinkFactor);
    tLidLowerL = THREE.MathUtils.lerp(tLidLowerL, -0.72, blinkFactor);
    tLidLowerR = THREE.MathUtils.lerp(tLidLowerR, -0.72, blinkFactor);
  }

  // --- 7. Smooth exponential damping of every channel ---
  state.headYaw = damp(state.headYaw, tHeadYaw, 7.2, dt);
  state.headPitch = damp(state.headPitch, tHeadPitch, 7.2, dt);
  state.headRoll = damp(state.headRoll, tHeadRoll, 6.2, dt);

  state.bodyYaw = damp(state.bodyYaw, tBodyYaw, 4.8, dt);
  state.bodyPitch = damp(state.bodyPitch, tBodyPitch, 5.2, dt);
  state.bodyRoll = damp(state.bodyRoll, tBodyRoll, 5.2, dt);
  state.bodyY = damp(state.bodyY, tBodyY, 9.0, dt);
  state.bodyZ = damp(state.bodyZ, tBodyZ, 6.0, dt);

  state.lidUpperL = damp(state.lidUpperL, tLidUpperL, 18.0, dt);
  state.lidUpperR = damp(state.lidUpperR, tLidUpperR, 18.0, dt);
  state.lidLowerL = damp(state.lidLowerL, tLidLowerL, 16.0, dt);
  state.lidLowerR = damp(state.lidLowerR, tLidLowerR, 16.0, dt);
  state.blushOpacity = damp(state.blushOpacity, tBlush, 5.0, dt);

  state.earLeftPitch = damp(state.earLeftPitch, tEarLPitch, 9.0, dt);
  state.earLeftRoll = damp(state.earLeftRoll, tEarLRoll, 8.5, dt);
  state.earRightPitch = damp(state.earRightPitch, tEarRPitch, 9.0, dt);
  state.earRightRoll = damp(state.earRightRoll, tEarRRoll, 8.5, dt);

  state.armLeftPitch = damp(state.armLeftPitch, tArmLPitch, 9.5, dt);
  state.armLeftRoll = damp(state.armLeftRoll, tArmLRoll, 9.5, dt);
  state.armLeftY = damp(state.armLeftY, tArmLY, 9.5, dt);
  state.armRightPitch = damp(state.armRightPitch, tArmRPitch, 9.5, dt);
  state.armRightRoll = damp(state.armRightRoll, tArmRRoll, 9.5, dt);
  state.armRightY = damp(state.armRightY, tArmRY, 9.5, dt);
  state.pawLeftPitch = damp(state.pawLeftPitch, tPawLPitch, 10.0, dt);
  state.pawRightPitch = damp(state.pawRightPitch, tPawRPitch, 10.0, dt);

  state.tailWagSpeed = damp(state.tailWagSpeed, tTailSpeed, 4.0, dt);
  state.tailWagAmp = damp(state.tailWagAmp, tTailAmp, 4.0, dt);
  state.tailLift = damp(state.tailLift, tTailLift, 3.8, dt);
  state.breathAmp = damp(state.breathAmp, tBreathAmp, 2.5, dt);
  state.breathSpeed = damp(state.breathSpeed, tBreathSpeed, 2.5, dt);
  state.pupilTarget = tPupil;
  state.eyeTrackWeight = tEyeTrack;
  state.openMouth = tOpenMouth;

  // --- 8. Idle Breathing Rhythm ---
  const breath = Math.sin(time * state.breathSpeed);
  const breathPos = (breath * 0.5 + 0.5) * state.breathAmp * motionScale;

  // Apply torso breathing squash & stretch + posture
  rig.torsoGroup.scale.set(1 + breathPos * 0.72, 1 + breathPos * 0.45, 1 + breathPos * 0.9);
  rig.chestRuff.rotation.x = breath * 0.032 * motionScale;

  rig.bodyGroup.rotation.set(state.bodyPitch, state.bodyYaw, state.bodyRoll);
  rig.bodyGroup.position.set(0, state.bodyY + breathPos * 0.14, state.bodyZ);

  // Head follows neck with slight bob on breath
  rig.headGroup.position.set(0, 1.05 + breathPos * 0.35, 0.03);
  rig.headGroup.rotation.set(state.headPitch, state.headYaw, state.headRoll);

  // Eyelids & Happy Eye Arcs
  rig.eyelidUpperLeft.rotation.x = state.lidUpperL;
  rig.eyelidUpperRight.rotation.x = state.lidUpperR;
  rig.eyelidLowerLeft.rotation.x = state.lidLowerL;
  rig.eyelidLowerRight.rotation.x = state.lidLowerR;

  const showArc = tHappyArc;
  rig.happyArcLeft.visible = showArc;
  rig.happyArcRight.visible = showArc;
  rig.eyeBallLeft.visible = !showArc;
  rig.eyeBallRight.visible = !showArc;
  rig.eyelidUpperLeft.visible = !showArc;
  rig.eyelidUpperRight.visible = !showArc;
  rig.eyelidLowerLeft.visible = !showArc;
  rig.eyelidLowerRight.visible = !showArc;

  // Mouth joy toggle
  rig.openMouthMesh.visible = state.openMouth;

  // Cheek blush opacity
  rig.blushLeftMat.opacity = state.blushOpacity;
  rig.blushRightMat.opacity = state.blushOpacity;

  // Articulated ears with subtle independent micro-twitch
  rig.earLeft.rotation.set(state.earLeftPitch, -0.14, state.earLeftRoll + earTwitchL);
  rig.earRight.rotation.set(state.earRightPitch, 0.14, state.earRightRoll + earTwitchR);

  // Subtle whisker twitch when playful/happy/booped
  const wTwitch = (action === 'boop' || action === 'happy' || hovering ? 0.04 : 0.012) * Math.sin(time * 9.0) * motionScale;
  rig.whiskersLeft.rotation.z = wTwitch;
  rig.whiskersRight.rotation.z = -wTwitch;

  // Front arms & paws
  rig.armLeft.rotation.set(state.armLeftPitch, 0, state.armLeftRoll);
  rig.armLeft.position.y = 0.56 + state.armLeftY;
  rig.pawLeft.rotation.x = state.pawLeftPitch;

  rig.armRight.rotation.set(state.armRightPitch, 0, state.armRightRoll);
  rig.armRight.position.y = 0.56 + state.armRightY;
  rig.pawRight.rotation.x = state.pawRightPitch;

  // --- 9. Multi-Segment Traveling Wave Tail Animation ---
  const segCount = rig.tailSegments.length;
  for (let i = 0; i < segCount; i++) {
    const seg = rig.tailSegments[i];
    const base = seg.userData.baseRot as [number, number, number];
    const phase = time * state.tailWagSpeed - i * 0.55;
    const falloff = 0.45 + (i / segCount) * 0.95;
    const swayY = Math.sin(phase) * state.tailWagAmp * falloff * motionScale;
    const swayZ = Math.cos(phase * 0.72) * state.tailWagAmp * 0.48 * falloff * motionScale;
    const liftZ = state.tailLift * (0.28 + (i / segCount) * 0.35);

    seg.rotation.set(base[0], base[1] + swayY, base[2] + swayZ + liftZ);
  }

  // Soft unused helper guard
  void easeOutBack;
}
