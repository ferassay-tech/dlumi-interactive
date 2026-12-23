import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { buildLumiRig } from './buildLumiRig';
import { createAnimationState, updateCharacterAnimations } from './CharacterAnimations';
import { createEyeTrackingState, updateEyeTracking } from './EyeTracking';
import { resolveTouchZone } from './InteractionZones';
import type { LumiAction, LumiMood, LumiPointerState, LumiScrollState, LumiTouchZone } from '../../types/lumi';

export interface LumiModelProps {
  mood: LumiMood;
  activeAction: LumiAction;
  actionStartedAt: number;
  actionDuration: number;
  pointerRef: React.MutableRefObject<LumiPointerState>;
  scrollRef: React.MutableRefObject<LumiScrollState>;
  reducedMotion: boolean;
  isHeroSection?: boolean;
  onZoneClick: (zone: LumiTouchZone) => void;
  onZoneHover: (zone: LumiTouchZone | null) => void;
  onReady?: () => void;
}

/**
 * Live interactive 3D Lumi mascot component.
 * Renders the sculpted multi-part character rig directly in Three.js with
 * real-time eye tracking, head/body follow, all 12+ animations, and raycast touch zones.
 */
export const LumiModel: React.FC<LumiModelProps> = ({
  mood,
  activeAction,
  actionStartedAt,
  actionDuration,
  pointerRef,
  scrollRef,
  reducedMotion,
  onZoneClick,
  onZoneHover,
  onReady,
}) => {
  const outerRef = useRef<THREE.Group>(null);
  const rig = useMemo(() => buildLumiRig({ headless: false }), []);
  const animStateRef = useRef(createAnimationState());
  const eyeStateRef = useRef(createEyeTrackingState());
  const entranceRef = useRef(0);
  const idleActionRef = useRef<{ action: LumiAction; until: number }>({
    action: 'idle',
    until: 0,
  });
  const nextAutoIdleRef = useRef(6.5);

  useEffect(() => {
    onReady?.();
    return () => {
      rig.dispose();
    };
  }, [rig, onReady]);

  // Update cursor style on hover
  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const zone = resolveTouchZone(e.object);
    pointerRef.current.hoveringLumi = true;
    if (pointerRef.current.hoveredZone !== zone) {
      pointerRef.current.hoveredZone = zone;
      onZoneHover(zone);
    }
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    pointerRef.current.hoveringLumi = false;
    pointerRef.current.hoveredZone = null;
    onZoneHover(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const zone = resolveTouchZone(e.object) ?? 'body';
    onZoneClick(zone);
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const time = state.clock.elapsedTime;
    const p = pointerRef.current;
    const sc = scrollRef.current;

    // Smoothly interpolate global pointer coords (prevents jerky eye/head snaps)
    const ptrSmooth = 1 - Math.exp(-dt * 8.5);
    p.sx = THREE.MathUtils.lerp(p.sx, p.x, ptrSmooth);
    p.sy = THREE.MathUtils.lerp(p.sy, p.y, ptrSmooth);

    // Track pointer inactivity (auto-idle look-around after 3.8s stillness)
    const idleMs = performance.now() - p.lastActiveAt;
    p.active = idleMs < 3800;

    // Gentle entrance scale-in pop on first load
    if (entranceRef.current < 1) {
      entranceRef.current = Math.min(1, entranceRef.current + dt * 1.15);
      const t = entranceRef.current;
      // Smooth springy ease-out-back
      const c1 = 1.45;
      const c3 = c1 + 1;
      const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      const scaleVal = reducedMotion ? 1 : Math.max(0.01, eased);
      rig.root.scale.setScalar(scaleVal);
      if (outerRef.current && !reducedMotion) {
        outerRef.current.position.y = (1 - eased) * -0.45;
      }
    }

    // Subtle organic autonomous idle behaviors when user isn't triggering an action
    let effectiveAction: LumiAction = activeAction;
    let effectiveElapsed = (performance.now() - actionStartedAt) / 1000;
    let effectiveDuration = actionDuration;

    const noManualAction = activeAction === 'idle' || effectiveElapsed >= actionDuration;
    if (noManualAction && mood !== 'sleepy' && !reducedMotion) {
      if (time < idleActionRef.current.until) {
        effectiveAction = idleActionRef.current.action;
        effectiveDuration = 2.4;
        effectiveElapsed = effectiveDuration - (idleActionRef.current.until - time);
      } else if (!p.active && time >= nextAutoIdleRef.current) {
        const pool: LumiAction[] = ['headTilt', 'lookAround', 'stretch', 'curious'];
        const nextAct = pool[Math.floor(Math.random() * pool.length)];
        const dur = nextAct === 'stretch' ? 2.6 : 2.1;
        idleActionRef.current = { action: nextAct, until: time + dur };
        nextAutoIdleRef.current = time + 7.5 + Math.random() * 6.0;
      } else {
        effectiveAction = 'idle';
        effectiveElapsed = 0;
        effectiveDuration = 0;
      }
    }

    // Update all 12+ character animations & posture
    updateCharacterAnimations(rig, animStateRef.current, {
      time,
      dt,
      mood,
      action: effectiveAction,
      actionElapsed: effectiveElapsed,
      actionDuration: effectiveDuration,
      px: p.sx,
      py: p.sy,
      distance: p.distance,
      pointerActive: p.active,
      hovering: p.hoveringLumi,
      scrollProgress: sc.progress,
      reducedMotion,
    });

    // Update live vivid blue eye tracking & pupil dilation
    updateEyeTracking(rig, eyeStateRef.current, {
      px: p.sx,
      py: p.sy,
      distance: p.distance,
      pointerActive: p.active,
      hovering: p.hoveringLumi,
      trackWeight: animStateRef.current.eyeTrackWeight,
      pupilTarget: animStateRef.current.pupilTarget,
      time,
      dt,
      reducedMotion,
    });
  });

  return (
    <group
      ref={outerRef}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={rig.root} />
    </group>
  );
};
