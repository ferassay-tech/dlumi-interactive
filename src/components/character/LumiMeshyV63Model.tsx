import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createLumiTextures } from './lumiTextures';
import type {
  LumiAction,
  LumiMood,
  LumiPointerState,
  LumiTouchZone,
} from '../../types/lumi';

const MESHY_V63_URL = '/models/lumi-meshy-v63-blender.glb';

// Anatomical pivots matching Blender-sculpted `lumi-meshy-v63-blender.glb`
const HEAD_PIVOT = new THREE.Vector3(0.04, 0.90, 0.04);
const EAR_L_PIVOT = new THREE.Vector3(-0.32, 1.56, 0.14);
const EAR_R_PIVOT = new THREE.Vector3(0.35, 1.56, 0.10);

/**
 * UNCHANGED Phase 5.3 eye UV constants & 3D-metric Jacobian scales.
 * Preserved verbatim so eye symmetry, tracking, blinking, winking,
 * sleepy, curious, and Happy/Pat behaviors remain 100.0% identical.
 */
const TARGET_IRIS_WORLD_RADIUS = 0.112;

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

function classifyVirtualZone(localPt: THREE.Vector3): LumiTouchZone {
  const { x, y, z } = localPt;
  if (z < -0.26 && y < 0.72) return 'tail';
  if (y > 1.56 && Math.abs(x) > 0.16) return 'ear';
  if (y >= 1.05 && y <= 1.32 && Math.abs(x - 0.06) <= 0.18 && z > 0.34) return 'nose';
  if (y >= 0.96) return 'head';
  if (y < 0.44 && z > 0.08) return x < 0.02 ? 'pawLeft' : 'pawRight';
  return 'body';
}

/**
 * Approved Phase 6.2 continuous seamless tapering plush kitten tail.
 * Anchored cleanly into the new Blender-sculpted smooth rear shell with
 * GPU traveling-wave animations across all 5 moods.
 */
function createRefinedPlushTailGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.22, -0.28),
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

export interface LumiMeshyV63ModelProps {
  mood?: LumiMood;
  activeAction?: LumiAction;
  actionStartedAt?: number;
  actionDuration?: number;
  pointerRef?: React.MutableRefObject<LumiPointerState>;
  reducedMotion?: boolean;
  forceWaveHold?: boolean;
  onZoneClick?: (zone: LumiTouchZone) => void;
  onZoneHover?: (zone: LumiTouchZone | null) => void;
  onStats?: (stats: { meshes: number; triangles: number; vertices: number }) => void;
}

interface V63Uniforms {
  uHeadMat: { value: THREE.Matrix4 };
  uEarLMat: { value: THREE.Matrix4 };
  uEarRMat: { value: THREE.Matrix4 };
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

interface BoneRest {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
}

/**
 * PHASE 6.3 BLENDER-SCULPTED & RIGGED MODEL (`lumi-meshy-v63-blender.glb`):
 * - Clean watertight single-surface Blender rear shell (zero folded tris, zero haunch
 *   creases, zero tail-root flap, softened rear head-to-neck curve!).
 * - Truly separated articulated waving front arm (`Lumi_Arm_L`) with closed shoulder/chest
 *   caps, natural resting right paw (`arm_R`), and 4 soft pink toe beans + 1 central palm
 *   pad sculpted on BOTH front paws!
 * - Real GLB-compatible `Lumi_Rig` armature (`root -> spine -> shoulder_L -> elbow_L -> wrist_L`)
 *   driven smoothly for natural paw waving displaying the pink toe beans toward the camera!
 * - Preserves the exact verified v5.3 eye system + Happy/Pat UV-seam lower-rim fix +
 *   approved v6.2 continuous GPU traveling-wave tail animations.
 */
export const LumiMeshyV63Model: React.FC<LumiMeshyV63ModelProps> = ({
  mood = 'neutral',
  activeAction = 'idle',
  actionStartedAt = 0,
  actionDuration = 0,
  pointerRef,
  reducedMotion = false,
  forceWaveHold = false,
  onZoneClick,
  onZoneHover,
  onStats,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(MESHY_V63_URL);

  const resources = useMemo(() => {
    const clone = cloneSkinned(scene) as THREE.Group;
    const procTex = createLumiTextures();
    let meshes = 0;
    let triangles = 0;
    let vertices = 0;

    const uniforms: V63Uniforms = {
      uHeadMat: { value: new THREE.Matrix4() },
      uEarLMat: { value: new THREE.Matrix4() },
      uEarRMat: { value: new THREE.Matrix4() },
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
      uTailAmp: { value: 0.09 },
      uTailLift: { value: 0.0 },
    };

    const boneMap: Record<string, BoneRest> = {};
    const mats: THREE.Material[] = [];
    const geos: THREE.BufferGeometry[] = [];

    const makeBodyShaderMat = (srcMat: THREE.MeshStandardMaterial) => {
      const mat = srcMat.clone();
      mat.roughness = 0.90;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.55;
      mat.side = THREE.FrontSide;
      if (mat.normalScale) mat.normalScale.set(0.80, 0.80);

      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uHeadMat = uniforms.uHeadMat;
        shader.uniforms.uEarLMat = uniforms.uEarLMat;
        shader.uniforms.uEarRMat = uniforms.uEarRMat;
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
            uniform mat4 uHeadMat;
            uniform mat4 uEarLMat;
            uniform mat4 uEarRMat;
            uniform float uBreath;
            varying vec3 vRestPos;
            `
          )
          .replace(
            '#include <begin_vertex>',
            /* glsl */ `
            #include <begin_vertex>
            vRestPos = position;
            float torsoMask = smoothstep(0.14, 0.44, transformed.y) * (1.0 - smoothstep(0.76, 1.04, transformed.y));
            transformed.xz *= 1.0 + uBreath * torsoMask * 0.050;
            transformed.y += uBreath * smoothstep(0.20, 0.88, transformed.y) * 0.016;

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
              float maxR = happyMix > 0.02 ? 1.38 : 1.22;
              if (coverR > maxR) return vec4(baseTexCol, 0.0);
              float socketMask = 1.0 - smoothstep(0.92, 1.16, coverR);

              float scaleY = 1.0 - widenMix * 0.08;
              vec2 ep = vec2(
                (duR * worldScale.x) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)},
                (duU * worldScale.y) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)} * scaleY
              );
              float er = length(ep);

              vec2 lookShift = vec2(lookVec.x * 0.22, lookVec.y * 0.16);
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

              float arch = -coverP.x * coverP.x * 0.18;
              float upperEdge = 1.14 - upperClose * 2.02 + arch;
              float lowerEdge = -1.14 + lowerClose * 1.02 - arch * 0.50;

              float upperMask = smoothstep(upperEdge - 0.08, upperEdge + 0.05, coverP.y);
              float lowerMask = 1.0 - smoothstep(lowerEdge - 0.05, lowerEdge + 0.08, coverP.y);
              float lidMask = clamp(max(upperMask, lowerMask), 0.0, 1.0);

              float gentleEdge = smoothstep(0.28, 0.45, upperClose) * (1.0 - smoothstep(0.68, 0.86, upperClose));
              float softCrease = exp(-pow((coverP.y - upperEdge) / 0.058, 2.0)) * gentleEdge * (1.0 - smoothstep(0.68, 0.96, abs(coverP.x)));

              vec3 shadedLid = mix(lidCol, lidCol * 0.93, smoothstep(0.10, 0.90, coverP.y) * 0.30);
              col = mix(col, shadedLid, lidMask * socketMask);
              col = mix(col, mix(uLashColor, lidCol, 0.35), softCrease * (1.0 - happyMix) * socketMask * 0.55);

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

              // Preserved Phase 6.2 UV-seam lower-rim fix strictly during Happy/Pat
              if (uHappy > 0.02) {
                float seamMaskX = smoothstep(0.19, 0.23, vRestPos.x) * (1.0 - smoothstep(0.35, 0.39, vRestPos.x));
                float seamMaskY = smoothstep(1.205, 1.218, vRestPos.y) * (1.0 - smoothstep(1.262, 1.280, vRestPos.y));
                float seamMaskZ = smoothstep(0.39, 0.43, vRestPos.z);
                float seamUV = smoothstep(0.93, 0.945, vMapUv.x) * (1.0 - smoothstep(0.980, 0.992, vMapUv.x))
                             * smoothstep(0.878, 0.883, vMapUv.y) * (1.0 - smoothstep(0.892, 0.900, vMapUv.y));
                float seamFix = seamMaskX * seamMaskY * seamMaskZ * seamUV * smoothstep(0.02, 0.28, uHappy);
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
      mat.customProgramCacheKey = () => 'lumi-meshy-v6.3-blender-eye';
      return mat;
    };

    // Matching velvety plush fur material for clean Blender rear shell, chest/shoulder caps & tail!
    const plushFurMat = new THREE.MeshPhysicalMaterial({
      color: '#E3DBD1',
      bumpMap: procTex.furBump,
      bumpScale: 0.012,
      roughnessMap: procTex.furRoughness,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFFFFF'),
      envMapIntensity: 0.54,
    });
    mats.push(plushFurMat);

    // Soft rose-pink kitten toe-bean cushion material
    const toeBeanMat = new THREE.MeshPhysicalMaterial({
      color: '#F4A6BA',
      roughness: 0.52,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#FFE0EA'),
      envMapIntensity: 0.55,
    });
    mats.push(toeBeanMat);

    clone.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const bone = obj as THREE.Bone;
        boneMap[bone.name] = { bone, restQuat: bone.quaternion.clone() };
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        meshes++;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }

        const geo = mesh.geometry;
        const pos = geo.attributes.position;
        const count = pos.count;
        vertices += count;
        triangles += geo.index ? geo.index.count / 3 : count / 3;

        // Add subtle bone tags for touch zone identification
        const nm = mesh.name || '';
        if (nm.includes('Arm_L') || nm.includes('ArmL')) {
          mesh.userData.touchZone = 'pawRight';
        } else if (nm.includes('Paw_R') || nm.includes('PawR')) {
          mesh.userData.touchZone = 'pawLeft';
        } else if (nm.includes('Rear')) {
          mesh.userData.touchZone = 'body';
        }

        const srcMat = mesh.material as THREE.MeshStandardMaterial;
        if (srcMat && srcMat.isMeshStandardMaterial) {
          const matName = srcMat.name || '';
          if (matName.includes('ToeBeans')) {
            mesh.material = toeBeanMat;
          } else if (matName.includes('CleanFur')) {
            mesh.material = plushFurMat;
          } else if (srcMat.map) {
            // Original diffuse-textured mesh (`Lumi_Body` and `Lumi_Arm_L` fur sleeve)
            const isHeadBody = nm.includes('Body') && !nm.includes('Arm');
            if (isHeadBody) {
              const boneW = new Float32Array(count * 4);
              for (let i = 0; i < count; i++) {
                const x = pos.getX(i);
                const y = pos.getY(i);
                const head = THREE.MathUtils.smoothstep(y, 0.78, 1.06);
                const earHeight = THREE.MathUtils.smoothstep(y, 1.54, 1.82);
                const earL = earHeight * THREE.MathUtils.smoothstep(-x, 0.14, 0.34);
                const earR = earHeight * THREE.MathUtils.smoothstep(x, 0.14, 0.34);
                boneW[i * 4 + 0] = head;
                boneW[i * 4 + 1] = earL;
                boneW[i * 4 + 2] = earR;
                boneW[i * 4 + 3] = 0;
              }
              geo.setAttribute('aBoneW', new THREE.BufferAttribute(boneW, 4));
              const bodyMat = makeBodyShaderMat(srcMat);
              mesh.material = bodyMat;
              mats.push(bodyMat);
            } else {
              // Textured front-arm sleeve (`Lumi_Arm_L`): preserve exact original fur look!
              const armMat = srcMat.clone();
              armMat.roughness = 0.90;
              armMat.metalness = 0.0;
              armMat.envMapIntensity = 0.55;
              armMat.side = THREE.FrontSide;
              if (armMat.normalScale) armMat.normalScale.set(0.80, 0.80);
              mesh.material = armMat;
              mats.push(armMat);
            }
          }
        }
      }
    });

    // Attach approved continuous GPU traveling-wave plush tail anchored into sculpted rear shell!
    const tailGeo = createRefinedPlushTailGeometry();
    geos.push(tailGeo);

    const tailMat = plushFurMat.clone();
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
    tailMat.customProgramCacheKey = () => 'lumi-v6.3-smooth-tail';
    mats.push(tailMat);

    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.name = 'Lumi_V63_Smooth_Tail';
    tailMesh.castShadow = true;
    tailMesh.receiveShadow = true;
    tailMesh.userData.touchZone = 'tail';
    meshes++;
    triangles += tailGeo.index ? tailGeo.index.count / 3 : 0;

    return {
      clonedScene: clone,
      tailMesh,
      boneMap,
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
    return () => resources.dispose();
  }, [resources]);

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
    blinkTimer: 2.4,
    blinkProg: 0,
    blinking: false,
    doubleBlink: false,
    earTwitchTimer: 3.4,
    earTwitchSide: 1 as -1 | 1,
    earTwitchAmt: 0,
    bodyY: 0,
    tailSpeed: 1.45,
    tailAmp: 0.085,
    tailLift: 0.0,
    // Articulated front-paw wave rig targets (in radians relative to rest pose)
    waveMix: 0,
    shX: 0,
    shY: 0,
    shZ: 0,
    elX: 0,
    wrX: 0,
    wrZ: 0,
    tMat1: new THREE.Matrix4(),
    tMat2: new THREE.Matrix4(),
    tMat3: new THREE.Matrix4(),
    euler: new THREE.Euler(),
    quat: new THREE.Quaternion(),
    deltaQuat: new THREE.Quaternion(),
    deltaEuler: new THREE.Euler(),
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!rootRef.current || !onZoneHover) return;
    e.stopPropagation();
    const tagged = e.object.userData?.touchZone as LumiTouchZone | undefined;
    onZoneHover(tagged ?? classifyVirtualZone(rootRef.current.worldToLocal(e.point.clone())));
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    onZoneHover?.(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!rootRef.current || !onZoneClick) return;
    e.stopPropagation();
    const tagged = e.object.userData?.touchZone as LumiTouchZone | undefined;
    onZoneClick(tagged ?? classifyVirtualZone(rootRef.current.worldToLocal(e.point.clone())));
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const mScale = reducedMotion ? 0.25 : 1.0;
    const a = animRef.current;

    const p = pointerRef?.current;
    const ptrActive = p?.active ?? false;
    const px = ptrActive ? p!.sx : Math.sin(t * 0.42) * 0.16;
    const py = ptrActive ? p!.sy : Math.sin(t * 0.31) * 0.06;

    // Natural blink + occasional double-blink
    a.blinkTimer -= dt;
    if (a.blinkTimer <= 0 && !a.blinking && mood !== 'sleepy') {
      a.blinking = true;
      a.blinkProg = 0;
      a.doubleBlink = Math.random() < 0.28;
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
          a.blinkTimer = 2.6 + Math.random() * 3.6;
        }
      } else {
        blinkFactor = Math.pow(Math.sin(a.blinkProg * Math.PI), 0.72);
      }
    }

    // Independent ear micro-twitch
    a.earTwitchTimer -= dt;
    if (a.earTwitchTimer <= 0 && !reducedMotion) {
      a.earTwitchSide = Math.random() < 0.5 ? -1 : 1;
      a.earTwitchAmt = 1.0;
      a.earTwitchTimer = 3.2 + Math.random() * 4.5;
    }
    a.earTwitchAmt = Math.max(0, a.earTwitchAmt - dt * 5.2);
    const twitchVal = Math.sin(a.earTwitchAmt * Math.PI * 3) * a.earTwitchAmt * 0.22;

    let tHeadYaw = px * 0.32 * mScale;
    let tHeadPitch = -py * 0.18 * mScale;
    let tHeadRoll = -px * 0.10 * mScale;
    let tUpperL = 0;
    let tUpperR = 0;
    let tLowerL = 0;
    let tLowerR = 0;
    let tHappy = 0;
    let tWiden = 0;
    let tPupil = 0.50;
    let tBodyY = 0;
    let tEarL = a.earTwitchSide < 0 ? twitchVal : 0;
    let tEarR = a.earTwitchSide > 0 ? -twitchVal : 0;
    let tTailSpeed = 1.45;
    let tTailAmp = 0.085;
    let tTailLift = 0.0;
    let tBreathSpeed = 1.85;

    // Articulated paw-wave targets (0 = natural seated rest on floor)
    let tWaveMix = forceWaveHold ? 1.0 : 0.0;
    let waveBeat = forceWaveHold ? Math.sin(t * 4.8) : 0.0;

    if (mood === 'curious') {
      tHeadRoll += 0.22 * mScale;
      tHeadPitch -= 0.06 * mScale;
      tEarL += 0.12;
      tEarR -= 0.12;
      tWiden = 0.9;
      tPupil = 0.55;
      tTailSpeed = 2.6;
      tTailAmp = 0.14;
      tTailLift = 0.18;
    } else if (mood === 'playful') {
      tBodyY += Math.abs(Math.sin(t * 4.2)) * 0.035 * mScale;
      tHeadRoll += Math.sin(t * 3.0) * 0.12 * mScale;
      tWiden = 0.4;
      tPupil = 0.53;
      tTailSpeed = 4.6;
      tTailAmp = 0.22;
      tTailLift = 0.14;
    } else if (mood === 'sleepy') {
      tBreathSpeed = 0.92;
      tHeadPitch = 0.14;
      tHeadRoll = 0.08;
      tHeadYaw *= 0.22;
      tUpperL = 0.54;
      tUpperR = 0.54;
      tLowerL = 0.12;
      tLowerR = 0.12;
      tPupil = 0.44;
      tEarL += 0.15;
      tEarR -= 0.15;
      tTailSpeed = 0.55;
      tTailAmp = 0.03;
      tTailLift = -0.14;
    } else if (mood === 'friendly') {
      tHeadRoll += Math.sin(t * 2.0) * 0.08 * mScale;
      tHappy = 0.95;
      tTailSpeed = 2.9;
      tTailAmp = 0.17;
      tTailLift = 0.12;
    }

    const elapsed = (performance.now() - actionStartedAt) / 1000;
    if (activeAction !== 'idle' && actionDuration > 0 && elapsed < actionDuration) {
      const n = THREE.MathUtils.clamp(elapsed / actionDuration, 0, 1);
      const bell = Math.sin(n * Math.PI);

      if (activeAction === 'happy' || activeAction === 'petHead') {
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2.4)) * 0.06 * bell * mScale;
        tHeadRoll += Math.sin(elapsed * 7.5) * 0.14 * bell;
        tHappy = Math.max(tHappy, Math.min(1, bell * 1.55));
        tTailSpeed = 5.4;
        tTailAmp = 0.24;
        tTailLift = 0.20;
      } else if (activeAction === 'boop') {
        const recoil = Math.sin(Math.min(1, n * 3) * Math.PI);
        tHeadPitch -= 0.18 * recoil;
        tHeadRoll += Math.sin(elapsed * 14) * 0.13 * bell;
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2)) * 0.05 * bell * mScale;
        tUpperL = 1.05 * recoil;
        tUpperR = 1.05 * recoil;
        tLowerL = 0.55 * recoil;
        tLowerR = 0.55 * recoil;
        tHappy = 0;
        tTailSpeed = 6.0;
        tTailAmp = 0.25;
      } else if (activeAction === 'pawWave' || activeAction === 'playful') {
        // Real articulated waving front arm + cute wink + tail wag!
        const liftCurve = THREE.MathUtils.smoothstep(n, 0.0, 0.20) * (1.0 - THREE.MathUtils.smoothstep(n, 0.78, 1.0));
        tWaveMix = Math.max(tWaveMix, liftCurve);
        waveBeat = Math.sin(elapsed * 6.5);
        tBodyY += Math.abs(Math.sin(elapsed * 5.2)) * 0.04 * liftCurve * mScale;
        tHeadRoll += 0.14 * bell;
        tHappy = 0;
        tUpperL = 1.08 * Math.min(1, bell * 1.5);
        tLowerL = 0.62 * Math.min(1, bell * 1.5);
        tUpperR = 0;
        tLowerR = 0;
        tEarR -= 0.16 * bell;
        tTailSpeed = 5.6;
        tTailAmp = 0.24;
        tTailLift = 0.18;
      } else if (activeAction === 'curious' || activeAction === 'headTilt') {
        tHeadRoll += 0.28 * bell;
        tHeadPitch -= 0.08 * bell;
        tWiden = Math.max(tWiden, bell);
        tPupil = 0.56;
        tHappy = 0;
        tUpperL = 0;
        tUpperR = 0;
        tEarL += 0.16 * bell;
        tEarR -= 0.16 * bell;
        tTailLift = 0.22 * bell;
      } else if (activeAction === 'stretch' || activeAction === 'bodyRoll') {
        tHeadPitch += 0.14 * bell;
        tUpperL = 0.96 * bell;
        tUpperR = 0.96 * bell;
        tLowerL = 0.52 * bell;
        tLowerR = 0.52 * bell;
        tHappy = 0;
        tTailAmp = 0.20;
        tTailLift = 0.24 * bell;
      } else if (activeAction === 'sleep') {
        tUpperL = 0.58;
        tUpperR = 0.58;
        tLowerL = 0.14;
        tLowerR = 0.14;
        tHappy = 0;
        tHeadPitch = 0.18;
        tTailLift = -0.14;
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
    const dWave = 1 - Math.exp(-dt * 10);

    a.headYaw = THREE.MathUtils.lerp(a.headYaw, tHeadYaw, dSoft);
    a.headPitch = THREE.MathUtils.lerp(a.headPitch, tHeadPitch, dSoft);
    a.headRoll = THREE.MathUtils.lerp(a.headRoll, tHeadRoll, dSoft);
    a.lookX = THREE.MathUtils.lerp(a.lookX, THREE.MathUtils.clamp(px, -1, 1), 1 - Math.exp(-dt * 12));
    a.lookY = THREE.MathUtils.lerp(a.lookY, THREE.MathUtils.clamp(py, -1, 1), 1 - Math.exp(-dt * 12));
    a.pupil = THREE.MathUtils.lerp(a.pupil, tPupil, 1 - Math.exp(-dt * 6));
    a.upperL = THREE.MathUtils.lerp(a.upperL, tUpperL, dFast);
    a.upperR = THREE.MathUtils.lerp(a.upperR, tUpperR, dFast);
    a.lowerL = THREE.MathUtils.lerp(a.lowerL, tLowerL, dFast);
    a.lowerR = THREE.MathUtils.lerp(a.lowerR, tLowerR, dFast);
    a.happy = THREE.MathUtils.lerp(a.happy, tHappy, dFast);
    a.widen = THREE.MathUtils.lerp(a.widen, tWiden, dSoft);
    a.bodyY = THREE.MathUtils.lerp(a.bodyY, tBodyY, dSoft);

    a.tailSpeed = THREE.MathUtils.lerp(a.tailSpeed, tTailSpeed, 1 - Math.exp(-dt * 3.5));
    a.tailAmp = THREE.MathUtils.lerp(a.tailAmp, tTailAmp, 1 - Math.exp(-dt * 3.5));
    a.tailLift = THREE.MathUtils.lerp(a.tailLift, tTailLift, 1 - Math.exp(-dt * 3.5));

    // Smooth real articulated waving front-arm bone rotations (glTF +Y up, +Z forward):
    //   Negative X on shoulder_L lifts arm UP & FORWARD toward camera so paw underside faces viewer!
    //   Positive X on wrist_L curls paw backward slightly so ALL 4 pink toe beans + palm pad display clearly!
    a.waveMix = THREE.MathUtils.lerp(a.waveMix, tWaveMix * mScale, dWave);
    const tShX = -1.62 * a.waveMix;
    const tShY = 0.22 * a.waveMix;
    const tShZ = (-0.18 + waveBeat * 0.20) * a.waveMix;
    const tElX = -0.32 * a.waveMix;
    const tWrX = 0.34 * a.waveMix;
    const tWrZ = waveBeat * 0.28 * a.waveMix;

    a.shX = THREE.MathUtils.lerp(a.shX, tShX, dWave);
    a.shY = THREE.MathUtils.lerp(a.shY, tShY, dWave);
    a.shZ = THREE.MathUtils.lerp(a.shZ, tShZ, dWave);
    a.elX = THREE.MathUtils.lerp(a.elX, tElX, dWave);
    a.wrX = THREE.MathUtils.lerp(a.wrX, tWrX, dWave);
    a.wrZ = THREE.MathUtils.lerp(a.wrZ, tWrZ, dWave);

    const applyBoneDelta = (name: string, rx: number, ry: number, rz: number) => {
      const entry = resources.boneMap[name];
      if (!entry) return;
      a.deltaEuler.set(rx, ry, rz, 'XYZ');
      a.deltaQuat.setFromEuler(a.deltaEuler);
      entry.bone.quaternion.copy(entry.restQuat).multiply(a.deltaQuat);
    };
    applyBoneDelta('shoulder_L', a.shX, a.shY, a.shZ);
    applyBoneDelta('elbow_L', a.elX, 0, 0);
    applyBoneDelta('wrist_L', a.wrX, 0, a.wrZ);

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

    if (rootRef.current) rootRef.current.position.y = a.bodyY;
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

useGLTF.preload(MESHY_V63_URL);
