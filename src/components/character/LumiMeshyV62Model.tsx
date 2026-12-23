import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { createLumiTextures } from './lumiTextures';
import type {
  LumiAction,
  LumiMood,
  LumiPointerState,
  LumiTouchZone,
} from '../../types/lumi';

const MESHY_V62_URL = '/models/lumi-meshy-v62.glb';

// Anatomical pivots matching sculpted watertight `lumi-meshy-v62.glb`
const HEAD_PIVOT = new THREE.Vector3(0.04, 0.90, 0.04);
const EAR_L_PIVOT = new THREE.Vector3(-0.32, 1.56, 0.14);
const EAR_R_PIVOT = new THREE.Vector3(0.35, 1.56, 0.10);
const PAW_L_PIVOT = new THREE.Vector3(-0.16, 0.56, 0.28);
const PAW_R_PIVOT = new THREE.Vector3(0.18, 0.56, 0.28);

/**
 * UNCHANGED Phase 5.3 eye UV constants & 3D-metric Jacobian scales.
 * Preserved verbatim so open-eye symmetry, tracking, blinking, winking,
 * sleepy, and curious behaviors remain 100.0% identical to v5.3.
 */
const TARGET_IRIS_WORLD_RADIUS = 0.112;

/**
 * RESTORED VERIFIED Phase 5.3 eye UV constants (from PrePhase8_Checkpoint).
 * Preserves the approved natural eye size, shape, depth, limbal rings, highlights,
 * and open/closed proportions verbatim — paired with live `screenCenterRef` gaze
 * centering so looking at Lumi keeps both pupils aligned straight toward the viewer.
 */
const EYE_L_UV = {
  center: new THREE.Vector2(0.3323, 0.5447),
  coverRad: new THREE.Vector2(0.0176, 0.0168),
  right: new THREE.Vector2(-0.666, 0.746).normalize(),
  up: new THREE.Vector2(0.749, 0.663).normalize(),
  worldScale: new THREE.Vector2(6.595, 6.620),
  lidHex: '#EAE0D6',
};

const EYE_R_UV = {
  center: new THREE.Vector2(0.2846, 0.6062),
  coverRad: new THREE.Vector2(0.0212, 0.0204),
  right: new THREE.Vector2(-0.451, 0.893).normalize(),
  up: new THREE.Vector2(0.919, 0.395).normalize(),
  worldScale: new THREE.Vector2(6.270, 6.617),
  lidHex: '#E5DBD0',
};

// Exact 3D glTF anatomical anchors measured from `lumi-meshy-v62e.glb`
const NOSE_POS = new THREE.Vector3(0.069, 1.206, 0.610);
const EYE_L_POS = new THREE.Vector3(-0.180, 1.320, 0.500);
const EYE_R_POS = new THREE.Vector3(0.300, 1.305, 0.455);

/**
 * Exact 13-zone raycast classifier in rest-pose local space (call after inverse-transforming
 * by `uHeadMat⁻¹` when hitting the head so tilted/turned poses still register accurately!).
 * Front paw & foreleg bounds match the measured Blender front-view silhouette (`audit-paw-zones.py`):
 *   - Left front paw/leg:  x ∈ [-0.50, +0.035], y < 0.44 (excluding upper chest tuft center)
 *   - Right front paw/leg: x ∈ [+0.035, +0.44], y < 0.44 (excluding upper chest tuft center)
 */
function classifyVirtualZone(localPt: THREE.Vector3): LumiTouchZone {
  const { x, y, z } = localPt;
  if (z < -0.24 && y < 0.72) return 'tail';
  if (y >= 0.94) {
    if (localPt.distanceTo(NOSE_POS) < 0.125) return 'nose';
    if (localPt.distanceTo(EYE_L_POS) < 0.140 && z > 0.36) return 'eyeLeft';
    if (localPt.distanceTo(EYE_R_POS) < 0.140 && z > 0.34) return 'eyeRight';
    if (y > 1.56 && x < -0.14) return 'earLeft';
    if (y > 1.56 && x > 0.16) return 'earRight';
    if (y >= 1.00 && y <= 1.30 && x < -0.20 && z > 0.08) return 'cheekLeft';
    if (y >= 1.00 && y <= 1.30 && x > 0.26 && z > 0.04) return 'cheekRight';
    return 'head';
  }
  // Entire front paws, toes & lower forelegs (symmetrical up to y < 0.52, protecting narrow center chest gap!)
  const inCenterChestGap = y > 0.30 && Math.abs(x - 0.04) < 0.035;
  if (y < 0.52 && z > 0.08 && !inCenterChestGap) {
    return x < 0.04 ? 'pawLeft' : 'pawRight';
  }
  // Side-visible resting paw toes at floor level
  if (y < 0.24 && z > -0.02 && (x < -0.28 || x > 0.28)) {
    return x < 0 ? 'pawLeft' : 'pawRight';
  }
  // Fluffy chest & upper belly front
  if (y >= 0.30 && y < 0.92 && z > 0.16 && Math.abs(x - 0.04) < 0.28) {
    return 'belly';
  }
  return 'body';
}

/**
 * Refined single seamless continuous tapering plush kitten tail for v6.2:
 * - Slightly sleeker plush root anchored flush inside the sculpted rounded lower back
 *   (zero abrupt step, zero pinhole, zero body penetration, zero marshmallow rings!).
 * - Graceful sweeping S-curve rising into a fluffy rounded tip that reads cleanly from
 *   Front, 3/4, Side, and Back views.
 */
function createRefinedPlushTailGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.22, -0.28),   // Root anchored cleanly inside sculpted back
    new THREE.Vector3(0.12, 0.19, -0.45),
    new THREE.Vector3(0.32, 0.17, -0.54),
    new THREE.Vector3(0.52, 0.22, -0.49),
    new THREE.Vector3(0.64, 0.38, -0.35),
    new THREE.Vector3(0.63, 0.57, -0.25),
  ]);

  const tubularSegs = 48;
  const radialSegs = 24;
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const tailT: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth plush root-to-tip taper (sleeker root blend, soft plump middle, rounded tip)
    const rootEase = 0.86 + 0.14 * THREE.MathUtils.smoothstep(t, 0.0, 0.22);
    const tipClose = t > 0.87 ? Math.sqrt(Math.max(0.0, 1.0 - Math.pow((t - 0.87) / 0.13, 2))) : 1.0;
    const r = Math.max(0.004, (0.098 + Math.sin(t * Math.PI * 0.82) * 0.036) * rootEase * tipClose);

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(t * 2.0, j / radialSegs);
      tailT.push(t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      // Outward CCW winding so normals & lighting face strictly outward
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aTailT', new THREE.Float32BufferAttribute(tailT, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface LumiMeshyV62ModelProps {
  mood?: LumiMood;
  activeAction?: LumiAction;
  actionStartedAt?: number;
  actionDuration?: number;
  pointerRef?: React.MutableRefObject<LumiPointerState>;
  screenCenterRef?: React.MutableRefObject<{ x: number; y: number }>;
  reducedMotion?: boolean;
  modelUrl?: string;
  onZoneClick?: (zone: LumiTouchZone) => void;
  onZoneHover?: (zone: LumiTouchZone | null) => void;
  onReady?: () => void;
  onStats?: (stats: { meshes: number; triangles: number; vertices: number }) => void;
}

interface V62Uniforms {
  uHeadMat: { value: THREE.Matrix4 };
  uEarLMat: { value: THREE.Matrix4 };
  uEarRMat: { value: THREE.Matrix4 };
  uPawLMat: { value: THREE.Matrix4 };
  uPawRMat: { value: THREE.Matrix4 };
  uPawLiftL: { value: number };
  uPawLiftR: { value: number };
  uBreath: { value: number };
  uLook: { value: THREE.Vector2 };
  uPupilSize: { value: number };
  uUpperL: { value: number };
  uUpperR: { value: number };
  uLowerL: { value: number };
  uLowerR: { value: number };
  uHappy: { value: number };
  uCuriousWiden: { value: number };
  uLidColorL: { value: THREE.Color };
  uLidColorR: { value: THREE.Color };
  uLashColor: { value: THREE.Color };
}

/**
 * PHASE 6.2 EXPERIMENTAL MODEL (`lumi-meshy-v62.glb` — `0.82 MB`):
 * - **Priority 1 (Rear Sculpt):** Watertight seam-welded convex back-hull projection +
 *   28-pass Taubin relaxation removing BOTH residual rear tail-stub bumps, smoothing the
 *   horizontal mid-lower-back contour ridge, and softening the rear head-to-neck crease.
 * - **Priority 1b (Tail Transition):** Refined plush continuous Catmull-Rom tail with
 *   sleeker root blend into the sculpted back & approved GPU traveling-wave animation.
 * - **Priority 2 (Front Paw):** Both original sculpted front kitten legs & toes preserved
 *   100% intact (true detached paw-wave + sculpted pink toe beans require Blender).
 * - **Priority 3 (Eye Polish):** Preserves v5.3 open-eye symmetry, pupil sizing, tracking,
 *   blinking, winking, and sleepy verbatim; ONLY widens the matte closed-lid mask under
 *   `happyMix > 0.02` so the thin viewer's-right lower-rim sliver during `Happy / Pat`
 *   is cleanly covered!
 */
export const LumiMeshyV62Model: React.FC<LumiMeshyV62ModelProps> = ({
  mood = 'neutral',
  activeAction = 'idle',
  actionStartedAt = 0,
  actionDuration = 0,
  pointerRef,
  screenCenterRef,
  reducedMotion = false,
  modelUrl = MESHY_V62_URL,
  onZoneClick,
  onZoneHover,
  onReady,
  onStats,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(modelUrl);

  const resources = useMemo(() => {
    const clone = scene.clone(true);
    const procTex = createLumiTextures();
    let meshes = 0;
    let triangles = 0;
    let vertices = 0;

    const uniforms: V62Uniforms = {
      uHeadMat: { value: new THREE.Matrix4() },
      uEarLMat: { value: new THREE.Matrix4() },
      uEarRMat: { value: new THREE.Matrix4() },
      uPawLMat: { value: new THREE.Matrix4() },
      uPawRMat: { value: new THREE.Matrix4() },
      uPawLiftL: { value: 0 },
      uPawLiftR: { value: 0 },
      uBreath: { value: 0 },
      uLook: { value: new THREE.Vector2(0, 0) },
      uPupilSize: { value: 0.50 },
      uUpperL: { value: 0 },
      uUpperR: { value: 0 },
      uLowerL: { value: 0 },
      uLowerR: { value: 0 },
      uHappy: { value: 0 },
      uCuriousWiden: { value: 0 },
      uLidColorL: { value: new THREE.Color(EYE_L_UV.lidHex) },
      uLidColorR: { value: new THREE.Color(EYE_R_UV.lidHex) },
      uLashColor: { value: new THREE.Color('#252B3B') },
    };

    const tailUniforms = {
      uTime: { value: 0 },
      uTailSpeed: { value: 1.45 },
      uTailAmp: { value: 0.10 },
      uTailLift: { value: 0.0 },
    };

    const mats: THREE.Material[] = [];
    const geos: THREE.BufferGeometry[] = [];

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        meshes++;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const geo = mesh.geometry.clone();
        geos.push(geo);
        const pos = geo.attributes.position;
        const count = pos.count;
        vertices += count;
        triangles += geo.index ? geo.index.count / 3 : count / 3;

        const boneW = new Float32Array(count * 4);
        const pawW = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const head = THREE.MathUtils.smoothstep(y, 0.78, 1.06);
          const earHeight = THREE.MathUtils.smoothstep(y, 1.54, 1.82);
          const earL = earHeight * THREE.MathUtils.smoothstep(-x, 0.14, 0.34);
          const earR = earHeight * THREE.MathUtils.smoothstep(x, 0.14, 0.34);
          boneW[i * 4 + 0] = head;
          boneW[i * 4 + 1] = earL;
          boneW[i * 4 + 2] = earR;
          boneW[i * 4 + 3] = 0;

          // Zero-overlap localized front-paw lift weights (verified via Blender v3 check)
          // Splits cleanly inside the empty inter-toe gap x ∈ [-0.035, +0.033] so chest,
          // belly, hind paws, and the opposite front paw stay strictly at 0.00!
          const pawYMask = 1.0 - THREE.MathUtils.smoothstep(y, 0.26, 0.56);
          const pawZMask = THREE.MathUtils.smoothstep(z, 0.20, 0.34);
          const pL =
            pawYMask *
            pawZMask *
            (1.0 - THREE.MathUtils.smoothstep(x, -0.005, 0.028)) *
            THREE.MathUtils.smoothstep(x, -0.42, -0.28);
          const pR =
            pawYMask *
            pawZMask *
            THREE.MathUtils.smoothstep(x, 0.038, 0.066) *
            (1.0 - THREE.MathUtils.smoothstep(x, 0.32, 0.46));
          pawW[i * 2 + 0] = pL;
          pawW[i * 2 + 1] = pR;
        }
        geo.setAttribute('aBoneW', new THREE.BufferAttribute(boneW, 4));
        geo.setAttribute('aPawW', new THREE.BufferAttribute(pawW, 2));
        mesh.geometry = geo;

        const srcMat = mesh.material as THREE.MeshStandardMaterial;
        if (srcMat && srcMat.isMeshStandardMaterial) {
          const mat = srcMat.clone();
          mat.roughness = 0.90;
          mat.metalness = 0.0;
          mat.envMapIntensity = 0.55;
          mat.side = THREE.FrontSide;
          if (mat.normalScale) mat.normalScale.set(0.80, 0.80);

          // Preserved v5.3 shader with ONLY the safe Happy/Pat lower-rim cover expansion
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uHeadMat = uniforms.uHeadMat;
            shader.uniforms.uEarLMat = uniforms.uEarLMat;
            shader.uniforms.uEarRMat = uniforms.uEarRMat;
            shader.uniforms.uPawLMat = uniforms.uPawLMat;
            shader.uniforms.uPawRMat = uniforms.uPawRMat;
            shader.uniforms.uPawLiftL = uniforms.uPawLiftL;
            shader.uniforms.uPawLiftR = uniforms.uPawLiftR;
            shader.uniforms.uBreath = uniforms.uBreath;
            shader.uniforms.uLook = uniforms.uLook;
            shader.uniforms.uPupilSize = uniforms.uPupilSize;
            shader.uniforms.uUpperL = uniforms.uUpperL;
            shader.uniforms.uUpperR = uniforms.uUpperR;
            shader.uniforms.uLowerL = uniforms.uLowerL;
            shader.uniforms.uLowerR = uniforms.uLowerR;
            shader.uniforms.uHappy = uniforms.uHappy;
            shader.uniforms.uCuriousWiden = uniforms.uCuriousWiden;
            shader.uniforms.uLidColorL = uniforms.uLidColorL;
            shader.uniforms.uLidColorR = uniforms.uLidColorR;
            shader.uniforms.uLashColor = uniforms.uLashColor;

            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                /* glsl */ `
                #include <common>
                attribute vec4 aBoneW;
                attribute vec2 aPawW;
                uniform mat4 uHeadMat;
                uniform mat4 uEarLMat;
                uniform mat4 uEarRMat;
                uniform mat4 uPawLMat;
                uniform mat4 uPawRMat;
                uniform float uPawLiftL;
                uniform float uPawLiftR;
                uniform float uBreath;
                varying vec3 vRestPos;
                `
              )
              .replace(
                '#include <beginnormal_vertex>',
                /* glsl */ `
                #include <beginnormal_vertex>
                if (aPawW.x > 0.001 && uPawLiftL > 0.001) {
                  objectNormal = normalize(mix(objectNormal, mat3(uPawLMat) * objectNormal, aPawW.x));
                }
                if (aPawW.y > 0.001 && uPawLiftR > 0.001) {
                  objectNormal = normalize(mix(objectNormal, mat3(uPawRMat) * objectNormal, aPawW.y));
                }
                `
              )
              .replace(
                '#include <begin_vertex>',
                /* glsl */ `
                #include <begin_vertex>
                vRestPos = position;
                float torsoMask = smoothstep(0.14, 0.44, transformed.y) * (1.0 - smoothstep(0.76, 1.04, transformed.y));
                transformed.xz *= 1.0 + uBreath * torsoMask * 0.055;
                transformed.y += uBreath * smoothstep(0.20, 0.88, transformed.y) * 0.018;

                // Localized independent front-paw rotational lift + subtle upward toe tuck
                float pawTuckBase = (1.0 - smoothstep(0.05, 0.44, position.y)) * 0.032;
                if (aPawW.x > 0.001 && uPawLiftL > 0.001) {
                  vec3 pPawL = (uPawLMat * vec4(transformed, 1.0)).xyz;
                  pPawL.y += pawTuckBase * uPawLiftL;
                  transformed = mix(transformed, pPawL, aPawW.x);
                }
                if (aPawW.y > 0.001 && uPawLiftR > 0.001) {
                  vec3 pPawR = (uPawRMat * vec4(transformed, 1.0)).xyz;
                  pPawR.y += pawTuckBase * uPawLiftR;
                  transformed = mix(transformed, pPawR, aPawW.y);
                }

                vec3 pEarL = (uEarLMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pEarL, aBoneW.y);
                vec3 pEarR = (uEarRMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pEarR, aBoneW.z);

                vec3 pHead = (uHeadMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pHead, aBoneW.x);
                `
              );

            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                /* glsl */ `
                #include <common>
                uniform vec2 uLook;
                uniform float uPupilSize;
                uniform float uUpperL;
                uniform float uUpperR;
                uniform float uLowerL;
                uniform float uLowerR;
                uniform float uHappy;
                uniform float uCuriousWiden;
                uniform vec3 uLidColorL;
                uniform vec3 uLidColorR;
                uniform vec3 uLashColor;
                varying vec3 vRestPos;

                vec4 drawCleanLumiEye(
                  vec2 uv,
                  vec2 c,
                  vec2 coverRad,
                  vec2 rAxis,
                  vec2 uAxis,
                  vec2 worldScale,
                  float upperClose,
                  float lowerClose,
                  float happyMix,
                  float widenMix,
                  vec2 lookVec,
                  vec3 lidCol,
                  vec3 baseTexCol
                ) {
                  vec2 d = uv - c;
                  float duR = dot(d, rAxis);
                  float duU = dot(d, uAxis);

                  vec2 coverP = vec2(duR / coverRad.x, duU / coverRad.y);
                  float coverR = length(coverP);
                  // Slight early-out padding only when happyMix is active
                  float maxR = happyMix > 0.02 ? 1.38 : 1.34;
                  if (coverR > maxR) return vec4(baseTexCol, 0.0);
                  float closedBoost = smoothstep(0.55, 1.0, max(upperClose, happyMix));
                  float socketMask = 1.0 - smoothstep(mix(0.92, 1.06, closedBoost), mix(1.16, 1.30, closedBoost), coverR);

                  float scaleY = 1.0 - widenMix * 0.08;
                  vec2 ep = vec2(
                    (duR * worldScale.x) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)},
                    (duU * worldScale.y) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)} * scaleY
                  );
                  float er = length(ep);

                  // Verified gentle gaze range (avoids extreme medial convergence while matching v5.3)
                  vec2 lookShift = vec2(lookVec.x * 0.20, lookVec.y * 0.14);
                  vec2 p = ep - lookShift;
                  float pr = length(p);
                  float angle = atan(p.y, p.x);

                  vec3 limbalDark = vec3(0.014, 0.055, 0.16);
                  vec3 deepSapphire = vec3(0.025, 0.19, 0.50);
                  vec3 vividSky = vec3(0.10, 0.49, 0.86);
                  vec3 lowerAqua = vec3(0.32, 0.74, 0.96);

                  float fibers = sin(angle * 34.0) * 0.5 + 0.5;
                  vec3 irisCol = mix(vividSky, deepSapphire, smoothstep(uPupilSize * 0.9, 0.88, pr));
                  irisCol += (fibers - 0.5) * vec3(0.03, 0.08, 0.12);

                  float lowerArc = (1.0 - smoothstep(-0.70, 0.08, p.y))
                                 * smoothstep(uPupilSize + 0.02, uPupilSize + 0.14, pr)
                                 * (1.0 - smoothstep(0.60, 0.90, pr));
                  irisCol = mix(irisCol, lowerAqua, lowerArc * 0.85);

                  irisCol = mix(irisCol, limbalDark, smoothstep(0.68, 0.88, er) * 0.94);

                  float pupilMask = 1.0 - smoothstep(uPupilSize - 0.03, uPupilSize + 0.03, pr);
                  vec3 eyeCol = mix(irisCol, vec3(0.010, 0.016, 0.042), pupilMask);

                  eyeCol *= 1.0 - smoothstep(-0.02, 0.88, ep.y) * 0.36;

                  vec2 c1 = vec2(-0.28, 0.30) + lookShift * 0.25;
                  float glint1 = 1.0 - smoothstep(0.14, 0.20, length(ep - c1));
                  vec2 c2 = vec2(0.28, -0.32) + lookShift * 0.15;
                  float glint2 = 1.0 - smoothstep(0.045, 0.09, length(ep - c2));
                  eyeCol = mix(eyeCol, vec3(0.98, 0.99, 1.0), clamp(glint1 * 0.96 + glint2 * 0.65, 0.0, 1.0));

                  float irisOuterMask = 1.0 - smoothstep(0.90, 1.04, er);
                  vec3 eyeOrRim = mix(lidCol, eyeCol, irisOuterMask);
                  vec3 col = mix(baseTexCol, eyeOrRim, socketMask);

                  float arch = -coverP.x * coverP.x * 0.16;
                  float upperEdge = 1.16 - upperClose * 2.12 + arch;
                  float lowerEdge = -1.16 + lowerClose * 1.10 - arch * 0.45;

                  float upperMask = smoothstep(upperEdge - 0.09, upperEdge + 0.05, coverP.y);
                  float lowerMask = 1.0 - smoothstep(lowerEdge - 0.06, lowerEdge + 0.09, coverP.y);
                  float lidMask = clamp(max(upperMask, lowerMask), 0.0, 1.0);

                  // Soft fur-tinted eyelid rim (removes the dark #252B3B horizontal mid-blink line!)
                  float gentleEdge = smoothstep(0.28, 0.45, upperClose) * (1.0 - smoothstep(0.68, 0.86, upperClose));
                  float softCrease = exp(-pow((coverP.y - upperEdge) / 0.068, 2.0)) * gentleEdge * (1.0 - smoothstep(0.68, 0.96, abs(coverP.x)));

                  vec3 shadedLid = mix(lidCol, lidCol * 0.94, smoothstep(0.10, 0.90, coverP.y) * 0.28);
                  col = mix(col, shadedLid, lidMask * socketMask);
                  col = mix(col, lidCol * 0.90, softCrease * (1.0 - happyMix) * socketMask * 0.40);

                  float totalLid = lidMask * socketMask;

                  if (happyMix > 0.02) {
                    float opaqueLid = smoothstep(0.02, 0.28, happyMix);
                    float arcReveal = smoothstep(0.22, 0.65, happyMix);
                    vec2 happyOffsetP = vec2(duR / (coverRad.x * 1.18), (duU + coverRad.y * 0.08) / (coverRad.y * 1.20));
                    float happySocketMask = 1.0 - smoothstep(0.92, 1.15, length(happyOffsetP));
                    vec3 closedCol = mix(baseTexCol, shadedLid, happySocketMask);
                    float arcY = 0.08 - ep.x * ep.x * 0.52;
                    float arcDist = abs(ep.y - arcY);
                    float arcStroke = (1.0 - smoothstep(0.052, 0.108, arcDist))
                                    * (1.0 - smoothstep(0.62, 0.82, abs(ep.x)));
                    closedCol = mix(closedCol, uLashColor, arcStroke * socketMask * arcReveal * 0.90);
                    col = mix(col, closedCol, opaqueLid);
                    totalLid = max(totalLid, happySocketMask * opaqueLid);
                  }

                  return vec4(col, totalLid);
                }
                `
              )
              .replace(
                '#include <map_fragment>',
                /* glsl */ `
                float gLidCoverage = 0.0;
                float gEyeCoverage = 0.0;
                #include <map_fragment>
                #ifdef USE_MAP
                  vec4 eyeResL = drawCleanLumiEye(
                    vMapUv,
                    vec2(${EYE_L_UV.center.x.toFixed(4)}, ${EYE_L_UV.center.y.toFixed(4)}),
                    vec2(${EYE_L_UV.coverRad.x.toFixed(4)}, ${EYE_L_UV.coverRad.y.toFixed(4)}),
                    vec2(${EYE_L_UV.right.x.toFixed(4)}, ${EYE_L_UV.right.y.toFixed(4)}),
                    vec2(${EYE_L_UV.up.x.toFixed(4)}, ${EYE_L_UV.up.y.toFixed(4)}),
                    vec2(${EYE_L_UV.worldScale.x.toFixed(3)}, ${EYE_L_UV.worldScale.y.toFixed(3)}),
                    uUpperL,
                    uLowerL,
                    uHappy,
                    uCuriousWiden,
                    uLook,
                    uLidColorL,
                    diffuseColor.rgb
                  );
                  vec4 eyeResR = drawCleanLumiEye(
                    vMapUv,
                    vec2(${EYE_R_UV.center.x.toFixed(4)}, ${EYE_R_UV.center.y.toFixed(4)}),
                    vec2(${EYE_R_UV.coverRad.x.toFixed(4)}, ${EYE_R_UV.coverRad.y.toFixed(4)}),
                    vec2(${EYE_R_UV.right.x.toFixed(4)}, ${EYE_R_UV.right.y.toFixed(4)}),
                    vec2(${EYE_R_UV.up.x.toFixed(4)}, ${EYE_R_UV.up.y.toFixed(4)}),
                    vec2(${EYE_R_UV.worldScale.x.toFixed(3)}, ${EYE_R_UV.worldScale.y.toFixed(3)}),
                    uUpperR,
                    uLowerR,
                    uHappy,
                    uCuriousWiden,
                    uLook,
                    uLidColorR,
                    eyeResL.rgb
                  );
                  diffuseColor.rgb = eyeResR.rgb;
                  gLidCoverage = max(eyeResL.a, eyeResR.a);

                  // Fix Meshy UV-seam sliver on viewer's-right lower eye rim: a 1-2px strip of baked blue
                  // eye pixels spilled onto the cheek UV island at uv=(0.94..0.98, 0.88..0.90).
                  // Activates smoothly ONLY as EYE_R nears full closure (Happy, Blink 75-100%, Wink R),
                  // so open eyes & Sleepy/50% mid-blink never show a lower-corner notch!
                  float closeR = max(uHappy, smoothstep(0.60, 0.90, max(uUpperR, uLowerR * 1.15)));
                  if (closeR > 0.02) {
                    float seamMaskX = smoothstep(0.18, 0.22, vRestPos.x) * (1.0 - smoothstep(0.36, 0.40, vRestPos.x));
                    float seamMaskY = smoothstep(1.198, 1.214, vRestPos.y) * (1.0 - smoothstep(1.266, 1.284, vRestPos.y));
                    float seamMaskZ = smoothstep(0.38, 0.42, vRestPos.z);
                    float seamUV = smoothstep(0.925, 0.942, vMapUv.x) * (1.0 - smoothstep(0.982, 0.995, vMapUv.x))
                                 * smoothstep(0.875, 0.882, vMapUv.y) * (1.0 - smoothstep(0.895, 0.904, vMapUv.y));
                    float seamFix = seamMaskX * seamMaskY * seamMaskZ * seamUV * smoothstep(0.02, 0.35, closeR);
                    diffuseColor.rgb = mix(diffuseColor.rgb, uLidColorR, seamFix);
                    gLidCoverage = max(gLidCoverage, seamFix);
                  }

                  vec2 dL = vMapUv - vec2(${EYE_L_UV.center.x.toFixed(4)}, ${EYE_L_UV.center.y.toFixed(4)});
                  float rL = length(vec2(dot(dL, vec2(${EYE_L_UV.right.x.toFixed(4)}, ${EYE_L_UV.right.y.toFixed(4)})) * ${EYE_L_UV.worldScale.x.toFixed(3)}, dot(dL, vec2(${EYE_L_UV.up.x.toFixed(4)}, ${EYE_L_UV.up.y.toFixed(4)})) * ${EYE_L_UV.worldScale.y.toFixed(3)})) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)};
                  vec2 dR = vMapUv - vec2(${EYE_R_UV.center.x.toFixed(4)}, ${EYE_R_UV.center.y.toFixed(4)});
                  float rR = length(vec2(dot(dR, vec2(${EYE_R_UV.right.x.toFixed(4)}, ${EYE_R_UV.right.y.toFixed(4)})) * ${EYE_R_UV.worldScale.x.toFixed(3)}, dot(dR, vec2(${EYE_R_UV.up.x.toFixed(4)}, ${EYE_R_UV.up.y.toFixed(4)})) * ${EYE_R_UV.worldScale.y.toFixed(3)})) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)};
                  gEyeCoverage = max(1.0 - smoothstep(0.85, 1.04, rL), 1.0 - smoothstep(0.85, 1.04, rR));
                #endif
                `
              )
              .replace(
                '#include <roughnessmap_fragment>',
                /* glsl */ `
                #include <roughnessmap_fragment>
                float openEyeAmt = clamp(gEyeCoverage * (1.0 - gLidCoverage), 0.0, 1.0);
                roughnessFactor = mix(roughnessFactor, 0.14, openEyeAmt * 0.72);
                roughnessFactor = mix(roughnessFactor, 0.96, gLidCoverage);
                `
              )
              .replace(
                '#include <metalnessmap_fragment>',
                /* glsl */ `
                #include <metalnessmap_fragment>
                metalnessFactor *= (1.0 - gLidCoverage);
                `
              )
              .replace(
                '#include <normal_fragment_maps>',
                /* glsl */ `
                vec3 baseGeoNormal = normal;
                #include <normal_fragment_maps>
                normal = normalize(mix(normal, baseGeoNormal, gLidCoverage * 0.94));
                `
              );
          };
          mat.customProgramCacheKey = () => 'lumi-meshy-v6.2e-p84-paw-lift';
          mesh.material = mat;
          mats.push(mat);
        }
      }
    });

    // Refined single seamless continuous plush tail (GPU traveling-wave bend)
    const tailGeo = createRefinedPlushTailGeometry();
    geos.push(tailGeo);

    const tailMat = new THREE.MeshPhysicalMaterial({
      color: '#EDE4DA',
      bumpMap: procTex.furBump,
      bumpScale: 0.014,
      roughnessMap: procTex.furRoughness,
      roughness: 0.91,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.70,
      sheenColor: new THREE.Color('#FFFFFF'),
      envMapIntensity: 0.56,
    });
    tailMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = tailUniforms.uTime;
      shader.uniforms.uTailSpeed = tailUniforms.uTailSpeed;
      shader.uniforms.uTailAmp = tailUniforms.uTailAmp;
      shader.uniforms.uTailLift = tailUniforms.uTailLift;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute float aTailT;
          uniform float uTime;
          uniform float uTailSpeed;
          uniform float uTailAmp;
          uniform float uTailLift;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          float bendW = aTailT * aTailT;
          float phase = uTime * uTailSpeed - aTailT * 2.6;
          transformed.x += sin(phase) * uTailAmp * bendW;
          transformed.z -= cos(phase * 0.65) * uTailAmp * 0.25 * bendW;
          transformed.y += uTailLift * bendW + sin(phase * 0.85) * uTailAmp * 0.16 * bendW;
          `
        );
    };
    tailMat.customProgramCacheKey = () => 'lumi-v6.2-smooth-tail';
    mats.push(tailMat);

    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.name = 'Lumi_V62_Smooth_Tail';
    tailMesh.castShadow = true;
    tailMesh.receiveShadow = true;
    tailMesh.userData.touchZone = 'tail';
    meshes++;
    triangles += tailGeo.index ? tailGeo.index.count / 3 : 0;

    return {
      clonedScene: clone,
      tailMesh,
      uniforms,
      tailUniforms,
      stats: { meshes, triangles: Math.round(triangles), vertices },
      dispose: () => {
        procTex.dispose();
        mats.forEach((m) => m.dispose());
        geos.forEach((g) => g.dispose());
      },
    };
  }, [scene]);

  useEffect(() => {
    onStats?.(resources.stats);
  }, [resources.stats, onStats]);

  useEffect(() => {
    onReady?.();
    return () => resources.dispose();
  }, [resources, onReady]);

  const animRef = useRef({
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    lookX: 0,
    lookY: 0,
    pupil: 0.50,
    upperL: 0,
    upperR: 0,
    lowerL: 0,
    lowerR: 0,
    happy: 0,
    widen: 0,
    blinkTimer: 2.6,
    blinkProg: 0,
    blinking: false,
    doubleBlink: false,
    earTwitchTimer: 3.6,
    earTwitchAmtL: 0,
    earTwitchAmtR: 0,
    earAlternate: 1 as -1 | 1,
    tailBoost: 0,
    pawLean: 0,
    pawHop: 0,
    pawSide: 0 as -1 | 0 | 1,
    pawPulse: 0,
    pawLiftL: 0,
    pawLiftR: 0,
    cheekTurn: 0,
    lastEyeClickAt: 0,
    bodyY: 0,
    bodyRollZ: 0,
    tailSpeed: 1.45,
    tailAmp: 0.085,
    tailLift: 0.0,
    invHeadMat: new THREE.Matrix4(),
    tmpPt: new THREE.Vector3(),
    tMat1: new THREE.Matrix4(),
    tMat2: new THREE.Matrix4(),
    tMat3: new THREE.Matrix4(),
    euler: new THREE.Euler(),
    quat: new THREE.Quaternion(),
  });

  /** Converts a world raycast hit point into rest-pose local space accounting for live head pose. */
  const resolveHitZone = (e: ThreeEvent<PointerEvent | MouseEvent>): LumiTouchZone => {
    const tagged = e.object.userData?.touchZone as LumiTouchZone | undefined;
    if (tagged) return tagged;
    if (!rootRef.current) return 'body';
    const localPt = animRef.current.tmpPt.copy(e.point);
    rootRef.current.worldToLocal(localPt);
    if (localPt.y >= 0.88) {
      animRef.current.invHeadMat.copy(resources.uniforms.uHeadMat.value).invert();
      localPt.applyMatrix4(animRef.current.invHeadMat);
    }
    return classifyVirtualZone(localPt);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!rootRef.current || !onZoneHover) return;
    e.stopPropagation();
    const zone = resolveHitZone(e);
    if (pointerRef?.current) {
      pointerRef.current.hoveringLumi = true;
      pointerRef.current.hoveredZone = zone;
    }
    onZoneHover(zone);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (pointerRef?.current) {
      pointerRef.current.hoveringLumi = false;
      pointerRef.current.hoveredZone = null;
    }
    onZoneHover?.(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!rootRef.current || !onZoneClick) return;
    e.stopPropagation();
    let zone = resolveHitZone(e);
    const a = animRef.current;
    const now = performance.now();

    // Smooth non-conflicting additive micro-impulses for crisp immediate tactile feedback!
    if (zone === 'eyeLeft' || zone === 'eyeRight') {
      const rapidDouble = now - a.lastEyeClickAt < 750;
      a.lastEyeClickAt = now;
      a.blinking = true;
      a.blinkProg = 0;
      a.doubleBlink = rapidDouble;
    } else if (zone === 'earLeft') {
      a.earTwitchAmtL = 1.0;
    } else if (zone === 'earRight') {
      a.earTwitchAmtR = 1.0;
    } else if (zone === 'ear') {
      a.earAlternate = a.earAlternate > 0 ? -1 : 1;
      if (a.earAlternate < 0) a.earTwitchAmtL = 1.0;
      else a.earTwitchAmtR = 1.0;
    } else if (zone === 'tail') {
      a.tailBoost = Math.min(1.2, a.tailBoost + 0.85);
    } else if (zone === 'cheekLeft') {
      a.cheekTurn = -1.0;
    } else if (zone === 'cheekRight') {
      a.cheekTurn = 1.0;
    } else if (zone === 'pawLeft') {
      a.pawLean = -1.0;
      a.pawHop = 1.0;
      a.pawSide = -1;
      a.pawPulse = 1.0;
      a.earTwitchAmtL = Math.max(a.earTwitchAmtL, 0.7);
      a.tailBoost = Math.min(1.2, a.tailBoost + 0.55);
    } else if (zone === 'pawRight') {
      a.pawLean = 1.0;
      a.pawHop = 1.0;
      a.pawSide = 1;
      a.pawPulse = 1.0;
      a.earTwitchAmtR = Math.max(a.earTwitchAmtR, 0.7);
      a.tailBoost = Math.min(1.2, a.tailBoost + 0.55);
    }

    onZoneClick(zone);
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const mScale = reducedMotion ? 0.25 : 1.0;
    const a = animRef.current;

    const p = pointerRef?.current;
    const ptrActive = p?.active ?? false;
    // Measure gaze RELATIVE to Lumi's live screen-space head center so looking at Lumi
    // returns a centered, symmetrical gaze directly back at the viewer (zero cross-eye!).
    const scX = screenCenterRef?.current.x ?? 0;
    const scY = screenCenterRef?.current.y ?? 0;
    const rawRelX = ptrActive ? THREE.MathUtils.clamp((p!.sx - scX) * 1.15, -1, 1) : Math.sin(t * 0.36) * 0.10;
    const rawRelY = ptrActive ? THREE.MathUtils.clamp((p!.sy - scY) * 1.10, -1, 1) : Math.sin(t * 0.27) * 0.04;
    const px = rawRelX;
    const py = rawRelY;

    // Natural blink + occasional double-blink
    a.blinkTimer -= dt;
    if (a.blinkTimer <= 0 && !a.blinking && mood !== 'sleepy') {
      a.blinking = true;
      a.blinkProg = 0;
      a.doubleBlink = Math.random() < 0.24;
    }
    let blinkFactor = 0;
    if (a.blinking) {
      a.blinkProg += dt * 5.8;
      if (a.blinkProg >= 1) {
        a.blinking = false;
        a.blinkProg = 0;
        if (a.doubleBlink) {
          a.doubleBlink = false;
          a.blinkTimer = 0.14;
        } else {
          a.blinkTimer = 2.8 + Math.random() * 3.8;
        }
      } else {
        blinkFactor = Math.pow(Math.sin(a.blinkProg * Math.PI), 0.72);
      }
    }

    // Independent left/right ear micro-twitch channels
    a.earTwitchTimer -= dt;
    if (a.earTwitchTimer <= 0 && !reducedMotion) {
      if (Math.random() < 0.5) a.earTwitchAmtL = Math.max(a.earTwitchAmtL, 0.85);
      else a.earTwitchAmtR = Math.max(a.earTwitchAmtR, 0.85);
      a.earTwitchTimer = 3.5 + Math.random() * 4.5;
    }
    a.earTwitchAmtL = Math.max(0, a.earTwitchAmtL - dt * 4.6);
    a.earTwitchAmtR = Math.max(0, a.earTwitchAmtR - dt * 4.6);
    a.tailBoost = Math.max(0, a.tailBoost - dt * 0.95);
    a.pawHop = Math.max(0, a.pawHop - dt * 1.45);
    a.pawPulse = Math.max(0, a.pawPulse - dt * 0.78);
    a.pawLean *= Math.exp(-dt * 2.8);
    a.cheekTurn *= Math.exp(-dt * 3.6);

    const twitchL = Math.sin(a.earTwitchAmtL * Math.PI * 3) * a.earTwitchAmtL * 0.24;
    const twitchR = -Math.sin(a.earTwitchAmtR * Math.PI * 3) * a.earTwitchAmtR * 0.24;

    let tHeadYaw = px * 0.28 * mScale;
    let tHeadPitch = -py * 0.16 * mScale;
    let tHeadRoll = -px * 0.08 * mScale;
    let tLookX = px;
    let tLookY = py;
    let tUpperL = 0;
    let tUpperR = 0;
    let tLowerL = 0;
    let tLowerR = 0;
    let tHappy = 0;
    let tWiden = 0;
    let tPupil = 0.50;
    // Localized paw lift drives the clicked front paw directly; keep the body grounded
    // with only a tiny subtle weight-shift onto the opposite supporting paw (no random jumping!).
    let tBodyY = 0;
    let tBodyRollZ = a.pawLean * 0.022 * mScale;
    let tPawLiftL = 0;
    let tPawLiftR = 0;
    let tEarL = twitchL;
    let tEarR = twitchR;
    let tTailSpeed = 1.45 + a.tailBoost * 4.2;
    let tTailAmp = 0.085 + a.tailBoost * 0.15;
    let tTailLift = a.tailBoost * 0.18;
    let tBreathSpeed = 1.85;

    // Smooth plateau lift + gentle mini pat-wave when tapping Left or Right front paw/foreleg
    if (a.pawPulse > 0.01 && a.pawSide !== 0) {
      const pProg = 1.0 - Math.min(1, a.pawPulse);
      const liftEnv = Math.pow(Math.sin(pProg * Math.PI), 0.52);
      const liftWave = liftEnv * (0.86 + 0.14 * Math.sin(pProg * Math.PI * 3.0)) * mScale;
      if (a.pawSide < 0) {
        tPawLiftL = Math.max(tPawLiftL, liftWave);
      } else {
        tPawLiftR = Math.max(tPawLiftR, liftWave);
      }
      const pw = Math.sin(Math.min(1, a.pawPulse) * Math.PI);
      tHeadRoll += a.pawSide * -0.14 * pw * mScale;
      tHeadYaw += a.pawSide * 0.12 * pw * mScale;
      tHeadPitch += 0.06 * pw * mScale;
      if (a.pawSide < 0) {
        tUpperL = Math.max(tUpperL, 1.05 * pw);
        tLowerL = Math.max(tLowerL, 0.58 * pw);
      } else {
        tUpperR = Math.max(tUpperR, 1.05 * pw);
        tLowerR = Math.max(tLowerR, 0.58 * pw);
      }
    }

    // Gentle cheek nuzzle turn when clicking a cheek
    if (Math.abs(a.cheekTurn) > 0.01) {
      tHeadYaw += a.cheekTurn * 0.22 * mScale;
      tHeadRoll += -a.cheekTurn * 0.14 * mScale;
      tLookX += a.cheekTurn * 0.25;
      tHappy = Math.max(tHappy, Math.abs(a.cheekTurn) * 0.35);
    }

    if (mood === 'curious') {
      tHeadRoll += 0.22 * mScale;
      tHeadPitch -= 0.06 * mScale;
      tEarL += 0.12;
      tEarR -= 0.12;
      tWiden = 0.9;
      tPupil = 0.55;
      tTailSpeed = Math.max(tTailSpeed, 2.6);
      tTailAmp = Math.max(tTailAmp, 0.14);
      tTailLift = Math.max(tTailLift, 0.18);
    } else if (mood === 'playful') {
      tBodyY += Math.abs(Math.sin(t * 4.2)) * 0.04 * mScale;
      tHeadRoll += Math.sin(t * 3.0) * 0.12 * mScale;
      tWiden = 0.4;
      tPupil = 0.53;
      tTailSpeed = Math.max(tTailSpeed, 4.6);
      tTailAmp = Math.max(tTailAmp, 0.22);
      tTailLift = Math.max(tTailLift, 0.14);
    } else if (mood === 'sleepy') {
      tBreathSpeed = 0.92;
      tHeadPitch = 0.14;
      tHeadRoll = 0.08;
      tHeadYaw *= 0.22;
      tLookX *= 0.2;
      tLookY *= 0.2;
      tUpperL = 0.54;
      tUpperR = 0.54;
      tLowerL = 0.12;
      tLowerR = 0.12;
      tPupil = 0.44;
      tEarL += 0.15;
      tEarR -= 0.15;
      tTailSpeed = 0.55 + a.tailBoost * 1.5;
      tTailAmp = 0.03 + a.tailBoost * 0.08;
      tTailLift = -0.14;
    } else if (mood === 'friendly') {
      tHeadRoll += Math.sin(t * 2.0) * 0.08 * mScale;
      tHappy = 0.95;
      tTailSpeed = Math.max(tTailSpeed, 2.9);
      tTailAmp = Math.max(tTailAmp, 0.17);
      tTailLift = Math.max(tTailLift, 0.12);
    }

    const elapsed = (performance.now() - actionStartedAt) / 1000;
    if (activeAction !== 'idle' && actionDuration > 0 && elapsed < actionDuration) {
      const n = THREE.MathUtils.clamp(elapsed / actionDuration, 0, 1);
      const bell = Math.sin(n * Math.PI);

      if (activeAction === 'happy' || activeAction === 'petHead') {
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2.4)) * 0.065 * bell * mScale;
        tHeadRoll += Math.sin(elapsed * 7.2) * 0.14 * bell;
        tHappy = Math.max(tHappy, Math.min(1, bell * 1.55));
        tTailSpeed = Math.max(tTailSpeed, 5.4);
        tTailAmp = Math.max(tTailAmp, 0.24);
        tTailLift = Math.max(tTailLift, 0.20);
      } else if (activeAction === 'boop') {
        const recoil = Math.sin(Math.min(1, n * 3) * Math.PI);
        tHeadPitch -= 0.18 * recoil;
        tHeadRoll += Math.sin(elapsed * 14) * 0.12 * bell;
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2)) * 0.055 * bell * mScale;
        tUpperL = Math.max(tUpperL, 1.05 * recoil);
        tUpperR = Math.max(tUpperR, 1.05 * recoil);
        tLowerL = Math.max(tLowerL, 0.55 * recoil);
        tLowerR = Math.max(tLowerR, 0.55 * recoil);
        tHappy = 0;
        tTailSpeed = Math.max(tTailSpeed, 6.0);
        tTailAmp = Math.max(tTailAmp, 0.25);
      } else if (activeAction === 'lookAround') {
        // Organic left -> up-right -> center gaze & head scan
        const sweep = Math.sin(n * Math.PI * 2.0) * bell;
        tHeadYaw += sweep * 0.36 * mScale;
        tHeadPitch += Math.cos(n * Math.PI * 2.0) * -0.10 * bell * mScale;
        tHeadRoll += sweep * -0.09 * mScale;
        tLookX = THREE.MathUtils.clamp(sweep * 0.85, -1, 1);
        tLookY = THREE.MathUtils.clamp(Math.sin(n * Math.PI * 3.0) * 0.35 * bell, -1, 1);
        tWiden = Math.max(tWiden, bell * 0.55);
        tEarL += 0.10 * bell;
        tEarR -= 0.10 * bell;
        tTailSpeed = Math.max(tTailSpeed, 2.5);
        tTailAmp = Math.max(tTailAmp, 0.14);
      } else if (activeAction === 'pawWave' || activeAction === 'playful') {
        const wink = Math.min(1, bell * 1.55);
        if (activeAction === 'playful') {
          tBodyY += Math.abs(Math.sin(elapsed * 6.5)) * 0.065 * wink * mScale;
        }
        // If `pawWave` was triggered from a UI button (pawSide === 0), lift the left front paw cleanly
        if (activeAction === 'pawWave' && a.pawSide === 0) {
          const waveLift = Math.pow(bell, 0.55) * (0.86 + 0.14 * Math.sin(n * Math.PI * 3.0)) * mScale;
          tPawLiftL = Math.max(tPawLiftL, waveLift);
        }
        tHeadRoll += (a.pawSide !== 0 ? a.pawSide * -0.10 : 0.14) * wink;
        tHappy = 0;
        if (a.pawSide === 0 || activeAction === 'playful') {
          tUpperL = Math.max(tUpperL, 1.08 * wink);
          tLowerL = Math.max(tLowerL, 0.62 * wink);
        }
        tEarR -= 0.16 * wink;
        tTailSpeed = Math.max(tTailSpeed, 5.6);
        tTailAmp = Math.max(tTailAmp, 0.24);
        tTailLift = Math.max(tTailLift, 0.18);
      } else if (activeAction === 'curious' || activeAction === 'headTilt') {
        tHeadRoll += 0.24 * bell;
        tHeadPitch -= 0.07 * bell;
        tWiden = Math.max(tWiden, bell);
        tPupil = 0.55;
        tHappy = 0;
        tEarL += 0.15 * bell;
        tEarR -= 0.15 * bell;
        tTailLift = Math.max(tTailLift, 0.20 * bell);
      } else if (activeAction === 'stretch' || activeAction === 'bodyRoll') {
        tHeadPitch += 0.13 * bell;
        tBodyY += bell * 0.03 * mScale;
        tUpperL = Math.max(tUpperL, 0.96 * bell);
        tUpperR = Math.max(tUpperR, 0.96 * bell);
        tLowerL = Math.max(tLowerL, 0.52 * bell);
        tLowerR = Math.max(tLowerR, 0.52 * bell);
        tHappy = 0;
        tTailAmp = Math.max(tTailAmp, 0.20);
        tTailLift = Math.max(tTailLift, 0.24 * bell);
      } else if (activeAction === 'sleep') {
        tUpperL = 0.58;
        tUpperR = 0.58;
        tLowerL = 0.14;
        tLowerR = 0.14;
        tHappy = 0;
        tHeadPitch = 0.18;
        tTailLift = -0.14;
      } else if (activeAction === 'blink') {
        const b = Math.pow(Math.sin(n * Math.PI), 0.72);
        tUpperL = Math.max(tUpperL, b * 1.15);
        tUpperR = Math.max(tUpperR, b * 1.15);
        tLowerL = Math.max(tLowerL, b * 0.72);
        tLowerR = Math.max(tLowerR, b * 0.72);
      } else if (activeAction === 'doubleBlink') {
        const db = Math.abs(Math.sin(n * Math.PI * 2));
        tUpperL = Math.max(tUpperL, db * 1.15);
        tUpperR = Math.max(tUpperR, db * 1.15);
        tLowerL = Math.max(tLowerL, db * 0.72);
        tLowerR = Math.max(tLowerR, db * 0.72);
      }
    }

    if (tHappy < 0.25 && blinkFactor > 0) {
      tUpperL = Math.max(tUpperL, blinkFactor * 1.15);
      tUpperR = Math.max(tUpperR, blinkFactor * 1.15);
      tLowerL = Math.max(tLowerL, blinkFactor * 0.72);
      tLowerR = Math.max(tLowerR, blinkFactor * 0.72);
    }

    const dFast = 1 - Math.exp(-dt * 20);
    const dSoft = 1 - Math.exp(-dt * 7.5);

    a.headYaw = THREE.MathUtils.lerp(a.headYaw, tHeadYaw, dSoft);
    a.headPitch = THREE.MathUtils.lerp(a.headPitch, tHeadPitch, dSoft);
    a.headRoll = THREE.MathUtils.lerp(a.headRoll, tHeadRoll, dSoft);
    a.lookX = THREE.MathUtils.lerp(a.lookX, THREE.MathUtils.clamp(tLookX, -1, 1), 1 - Math.exp(-dt * 12));
    a.lookY = THREE.MathUtils.lerp(a.lookY, THREE.MathUtils.clamp(tLookY, -1, 1), 1 - Math.exp(-dt * 12));
    a.pupil = THREE.MathUtils.lerp(a.pupil, tPupil, 1 - Math.exp(-dt * 6));
    a.upperL = THREE.MathUtils.lerp(a.upperL, tUpperL, dFast);
    a.upperR = THREE.MathUtils.lerp(a.upperR, tUpperR, dFast);
    a.lowerL = THREE.MathUtils.lerp(a.lowerL, tLowerL, dFast);
    a.lowerR = THREE.MathUtils.lerp(a.lowerR, tLowerR, dFast);
    a.happy = THREE.MathUtils.lerp(a.happy, tHappy, dFast);
    a.widen = THREE.MathUtils.lerp(a.widen, tWiden, dSoft);
    a.bodyY = THREE.MathUtils.lerp(a.bodyY, tBodyY, dSoft);
    a.bodyRollZ = THREE.MathUtils.lerp(a.bodyRollZ, tBodyRollZ, dSoft);
    a.pawLiftL = THREE.MathUtils.lerp(a.pawLiftL, tPawLiftL, 1 - Math.exp(-dt * 14));
    a.pawLiftR = THREE.MathUtils.lerp(a.pawLiftR, tPawLiftR, 1 - Math.exp(-dt * 14));

    a.tailSpeed = THREE.MathUtils.lerp(a.tailSpeed, tTailSpeed, 1 - Math.exp(-dt * 3.5));
    a.tailAmp = THREE.MathUtils.lerp(a.tailAmp, tTailAmp, 1 - Math.exp(-dt * 3.5));
    a.tailLift = THREE.MathUtils.lerp(a.tailLift, tTailLift, 1 - Math.exp(-dt * 3.5));

    const buildPivotMat = (out: THREE.Matrix4, pivot: THREE.Vector3, rx: number, ry: number, rz: number) => {
      a.euler.set(rx, ry, rz);
      a.quat.setFromEuler(a.euler);
      a.tMat1.makeTranslation(pivot.x, pivot.y, pivot.z);
      a.tMat2.makeRotationFromQuaternion(a.quat);
      a.tMat3.makeTranslation(-pivot.x, -pivot.y, -pivot.z);
      out.copy(a.tMat1).multiply(a.tMat2).multiply(a.tMat3);
    };

    buildPivotMat(resources.uniforms.uHeadMat.value, HEAD_PIVOT, a.headPitch, a.headYaw, a.headRoll);
    buildPivotMat(resources.uniforms.uEarLMat.value, EAR_L_PIVOT, 0, 0, tEarL * mScale);
    buildPivotMat(resources.uniforms.uEarRMat.value, EAR_R_PIVOT, 0, 0, tEarR * mScale);
    buildPivotMat(resources.uniforms.uPawLMat.value, PAW_L_PIVOT, -0.28 * a.pawLiftL, 0, 0);
    buildPivotMat(resources.uniforms.uPawRMat.value, PAW_R_PIVOT, -0.28 * a.pawLiftR, 0, 0);
    resources.uniforms.uPawLiftL.value = a.pawLiftL;
    resources.uniforms.uPawLiftR.value = a.pawLiftR;

    const breath = (Math.sin(t * tBreathSpeed) * 0.5 + 0.5) * (mood === 'sleepy' ? 1.5 : 1.0) * mScale;
    resources.uniforms.uBreath.value = breath;
    resources.uniforms.uLook.value.set(a.lookX, a.lookY);
    resources.uniforms.uPupilSize.value = a.pupil;
    resources.uniforms.uUpperL.value = a.upperL;
    resources.uniforms.uUpperR.value = a.upperR;
    resources.uniforms.uLowerL.value = a.lowerL;
    resources.uniforms.uLowerR.value = a.lowerR;
    resources.uniforms.uHappy.value = a.happy;
    resources.uniforms.uCuriousWiden.value = a.widen;

    resources.tailUniforms.uTime.value = t;
    resources.tailUniforms.uTailSpeed.value = a.tailSpeed;
    resources.tailUniforms.uTailAmp.value = a.tailAmp * mScale;
    resources.tailUniforms.uTailLift.value = a.tailLift * mScale;

    if (rootRef.current) {
      rootRef.current.position.y = a.bodyY;
      rootRef.current.rotation.z = a.bodyRollZ;
    }
  });

  return (
    <group
      ref={rootRef}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={resources.clonedScene} />
      <primitive object={resources.tailMesh} />
    </group>
  );
};

// Note: GLB preloading is driven centrally by LumiController.tsx for the active engine only,
// preventing unnecessary download of the inactive rollback model (`lumi-meshy-v62.glb`).
