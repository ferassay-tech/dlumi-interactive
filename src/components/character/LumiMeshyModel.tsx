import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type {
  LumiAction,
  LumiMood,
  LumiPointerState,
  LumiTouchZone,
} from '../../types/lumi';

const MESHY_MODEL_URL = '/models/lumi-meshy-single.glb';

export interface LumiMeshyModelProps {
  mood?: LumiMood;
  activeAction?: LumiAction;
  actionStartedAt?: number;
  actionDuration?: number;
  pointerRef?: React.MutableRefObject<LumiPointerState>;
  reducedMotion?: boolean;
  onZoneClick?: (zone: LumiTouchZone) => void;
  onZoneHover?: (zone: LumiTouchZone | null) => void;
  onStats?: (stats: { meshes: number; triangles: number; vertices: number }) => void;
}

/**
 * Maps a local-space raycast hit point on the single unrigged Meshy kitten mesh
 * (normalized bounds: X[-0.60..0.60], Y[0..1.92], Z[-0.64..0.64])
 * back to Lumi's 7 canonical interaction touch zones.
 */
function classifyVirtualZone(localPt: THREE.Vector3): LumiTouchZone {
  const { x, y, z } = localPt;
  // Back / tail zone
  if (z < -0.26 && y < 0.72) return 'tail';
  // Ears (upper left / right)
  if (y > 1.56 && Math.abs(x) > 0.16) return 'ear';
  // Nose center front
  if (y >= 1.05 && y <= 1.32 && Math.abs(x) <= 0.18 && z > 0.34) return 'nose';
  // Head
  if (y >= 0.96) return 'head';
  // Front paws
  if (y < 0.36 && z > 0.08) return x < 0 ? 'pawLeft' : 'pawRight';
  // Body / chest
  return 'body';
}

/**
 * Experimental isolated R3F component loading the extracted single front-facing
 * Meshy kitten (`public/models/lumi-meshy-single.glb`) via `useGLTF`.
 *
 * NOTE: The source GLB is a single static watertight mesh (no skeleton, no separate
 * eyes/eyelids, no morph targets). Whole-body squash/stretch, head-look lean, idle
 * breathing, bounce reactions, and virtual raycast touch zones are applied cleanly
 * on the root group without modifying the original procedural v2.1 rig.
 */
export const LumiMeshyModel: React.FC<LumiMeshyModelProps> = ({
  mood = 'neutral',
  activeAction = 'idle',
  actionStartedAt = 0,
  actionDuration = 0,
  pointerRef,
  reducedMotion = false,
  onZoneClick,
  onZoneHover,
  onStats,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(MESHY_MODEL_URL);

  // Clone scene & tune PBR materials cleanly so the original cached GLTF stays pure
  const { clonedScene, tunedMaterials, stats } = useMemo(() => {
    const clone = scene.clone(true);
    const mats: THREE.Material[] = [];
    let meshes = 0;
    let triangles = 0;
    let vertices = 0;

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        meshes++;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const geo = mesh.geometry;
        if (geo.attributes.position) vertices += geo.attributes.position.count;
        if (geo.index) triangles += geo.index.count / 3;
        else if (geo.attributes.position) triangles += geo.attributes.position.count / 3;

        const srcMat = mesh.material as THREE.MeshStandardMaterial;
        if (srcMat && srcMat.isMeshStandardMaterial) {
          const mat = srcMat.clone();
          // Soften specular glare so baked creamy white fur feels velvety matte plush
          mat.roughness = 0.88;
          mat.metalness = 0.0;
          mat.envMapIntensity = 0.58;
          mat.side = THREE.FrontSide;
          // Preserve crisp normal detail without harsh plastic sheen
          if (mat.normalScale) mat.normalScale.set(0.85, 0.85);
          mesh.material = mat;
          mats.push(mat);
        }
      }
    });

    return {
      clonedScene: clone,
      tunedMaterials: mats,
      stats: { meshes, triangles: Math.round(triangles), vertices },
    };
  }, [scene]);

  useEffect(() => {
    onStats?.(stats);
  }, [stats, onStats]);

  useEffect(() => {
    return () => {
      tunedMaterials.forEach((m) => m.dispose());
    };
  }, [tunedMaterials]);

  const animRef = useRef({
    yaw: 0,
    pitch: 0,
    roll: 0,
    posY: 0,
    scaleY: 1,
    scaleXZ: 1,
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!rootRef.current || !onZoneHover) return;
    e.stopPropagation();
    const localPt = rootRef.current.worldToLocal(e.point.clone());
    onZoneHover(classifyVirtualZone(localPt));
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    onZoneHover?.(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!rootRef.current || !onZoneClick) return;
    e.stopPropagation();
    const localPt = rootRef.current.worldToLocal(e.point.clone());
    onZoneClick(classifyVirtualZone(localPt));
  };

  useFrame((state, rawDelta) => {
    const g = rootRef.current;
    if (!g) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const mScale = reducedMotion ? 0.25 : 1.0;

    const p = pointerRef?.current;
    const px = p?.active ? p.sx : Math.sin(t * 0.45) * 0.14;
    const py = p?.active ? p.sy : 0;

    // Gentle whole-mesh approximations of Lumi's living states
    const breathSpeed = mood === 'sleepy' ? 0.9 : 1.85;
    const breathAmp = mood === 'sleepy' ? 0.032 : 0.018;
    const breath = (Math.sin(t * breathSpeed) * 0.5 + 0.5) * breathAmp * mScale;

    let tYaw = px * 0.24 * mScale;
    let tPitch = -py * 0.12 * mScale;
    let tRoll = -px * 0.08 * mScale;
    let tY = 0;
    let tScaleY = 1 + breath;
    let tScaleXZ = 1 + breath * 0.55;

    if (mood === 'curious') {
      tRoll += 0.13 * mScale;
      tPitch -= 0.05 * mScale;
    } else if (mood === 'playful') {
      tY += Math.abs(Math.sin(t * 4.4)) * 0.06 * mScale;
      tRoll += Math.sin(t * 3.0) * 0.08 * mScale;
    } else if (mood === 'sleepy') {
      tPitch = 0.08;
      tRoll = 0.07;
      tYaw *= 0.2;
      tScaleY = 0.96 + breath;
      tScaleXZ = 1.03 + breath * 0.4;
    } else if (mood === 'friendly') {
      tRoll += Math.sin(t * 2.0) * 0.06 * mScale;
      tPitch += 0.04;
    }

    // Transient click reactions (non-destructive squash/stretch bounce)
    const elapsed = (performance.now() - actionStartedAt) / 1000;
    if (activeAction !== 'idle' && actionDuration > 0 && elapsed < actionDuration) {
      const n = THREE.MathUtils.clamp(elapsed / actionDuration, 0, 1);
      const bell = Math.sin(n * Math.PI);
      if (activeAction === 'boop') {
        tY += Math.abs(Math.sin(n * Math.PI * 2)) * 0.09 * bell * mScale;
        tPitch -= 0.14 * bell;
        tRoll += Math.sin(elapsed * 14) * 0.1 * bell;
      } else if (activeAction === 'happy' || activeAction === 'petHead' || activeAction === 'pawWave' || activeAction === 'playful') {
        tY += Math.abs(Math.sin(n * Math.PI * 2.5)) * 0.12 * bell * mScale;
        tRoll += Math.sin(elapsed * 7.5) * 0.09 * bell;
      } else if (activeAction === 'stretch' || activeAction === 'bodyRoll') {
        tScaleY += 0.08 * bell;
        tScaleXZ -= 0.04 * bell;
        tPitch += 0.1 * bell;
      } else if (activeAction === 'curious') {
        tRoll += 0.18 * bell;
      }
    }

    const a = animRef.current;
    const damp = 1 - Math.exp(-dt * 7.5);
    a.yaw = THREE.MathUtils.lerp(a.yaw, tYaw, damp);
    a.pitch = THREE.MathUtils.lerp(a.pitch, tPitch, damp);
    a.roll = THREE.MathUtils.lerp(a.roll, tRoll, damp);
    a.posY = THREE.MathUtils.lerp(a.posY, tY, damp);
    a.scaleY = THREE.MathUtils.lerp(a.scaleY, tScaleY, damp);
    a.scaleXZ = THREE.MathUtils.lerp(a.scaleXZ, tScaleXZ, damp);

    g.rotation.set(a.pitch, a.yaw, a.roll);
    g.position.set(0, a.posY, 0);
    g.scale.set(a.scaleXZ, a.scaleY, a.scaleXZ);
  });

  return (
    <group
      ref={rootRef}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={clonedScene} />
    </group>
  );
};

useGLTF.preload(MESHY_MODEL_URL);
