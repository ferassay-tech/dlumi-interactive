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

const MESHY_MODEL_URL = '/models/lumi-meshy-single-opt.glb';

// Anatomical pivot points measured directly from `lumi-meshy-single.glb`
const HEAD_PIVOT = new THREE.Vector3(0.04, 0.90, 0.04);
const EAR_L_PIVOT = new THREE.Vector3(-0.32, 1.56, 0.14);
const EAR_R_PIVOT = new THREE.Vector3(0.35, 1.56, 0.10);
const TAIL_PIVOT = new THREE.Vector3(0.0, 0.28, -0.34);

/**
 * Forensic pixel-audited eye UV islands with EXACT 3D-metric Jacobian scale factors
 * (`worldUnitsPerUvR`, `worldUnitsPerUvU`) computed via least-squares fit from
 * `lumi-meshy-single.glb` vertex positions (`measure-pupil-jacobian.py`).
 *
 * Separating `coverRad` (socket/eyelid coverage) from `worldRadius = 0.112` (iris/pupil
 * drawn in true 3D world meters) guarantees 100.0% IDENTICAL apparent diameter, circular
 * aspect ratio (1.000:1.000), gaze shift, and pupil dilation across BOTH eyes — even
 * though their UV islands have different orientations and texel densities!
 */
const TARGET_IRIS_WORLD_RADIUS = 0.112;

const EYE_L_UV = {
  center: new THREE.Vector2(0.3323, 0.5447),
  // Socket/lid coverage UV radii (covers baked rim cleanly)
  coverRad: new THREE.Vector2(0.0176, 0.0168),
  right: new THREE.Vector2(-0.666, 0.746).normalize(),
  up: new THREE.Vector2(0.749, 0.663).normalize(),
  // Exact 3D world units per 1.0 UV unit along (right, up)
  worldScale: new THREE.Vector2(6.595, 6.620),
  // Warm cream cheek ring sampled right around Eye L (#E8DED4)
  lidHex: '#EAE0D6',
};

const EYE_R_UV = {
  center: new THREE.Vector2(0.2846, 0.6062),
  // Slightly wider cover UV radii ONLY for eyelid/gutter masking (does NOT enlarge pupil/iris!)
  coverRad: new THREE.Vector2(0.0212, 0.0204),
  right: new THREE.Vector2(-0.451, 0.893).normalize(),
  up: new THREE.Vector2(0.919, 0.395).normalize(),
  // Exact 3D world units per 1.0 UV unit along (right, up)
  worldScale: new THREE.Vector2(6.270, 6.617),
  // Slightly warmer shaded cream ring sampled around Eye R (#DFD4C9)
  lidHex: '#E5DBD0',
};

function classifyVirtualZone(localPt: THREE.Vector3): LumiTouchZone {
  const { x, y, z } = localPt;
  if (z < -0.26 && y < 0.72) return 'tail';
  if (y > 1.56 && Math.abs(x) > 0.16) return 'ear';
  if (y >= 1.05 && y <= 1.32 && Math.abs(x - 0.06) <= 0.18 && z > 0.34) return 'nose';
  if (y >= 0.96) return 'head';
  if (y < 0.36 && z > 0.08) return x < 0.04 ? 'pawLeft' : 'pawRight';
  return 'body';
}

export interface LumiMeshyHybridModelProps {
  mood?: LumiMood;
  activeAction?: LumiAction;
  actionStartedAt?: number;
  actionDuration?: number;
  pointerRef?: React.MutableRefObject<LumiPointerState>;
  reducedMotion?: boolean;
  /** Optional model URL override (defaults to `lumi-meshy-single.glb`). */
  modelUrl?: string;
  onZoneClick?: (zone: LumiTouchZone) => void;
  onZoneHover?: (zone: LumiTouchZone | null) => void;
  onStats?: (stats: { meshes: number; triangles: number; vertices: number }) => void;
}

interface HybridUniforms {
  uHeadMat: { value: THREE.Matrix4 };
  uEarLMat: { value: THREE.Matrix4 };
  uEarRMat: { value: THREE.Matrix4 };
  uTailMat: { value: THREE.Matrix4 };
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
 * PHASE 5 HYBRID MODEL (Repaired In-Surface Procedural Eye Shader + GPU Soft-Bone Skinning)
 *
 * Strictly isolated from `LumiModel.tsx` and `public/models/lumi.glb`.
 */
export const LumiMeshyHybridModel: React.FC<LumiMeshyHybridModelProps> = ({
  mood = 'neutral',
  activeAction = 'idle',
  actionStartedAt = 0,
  actionDuration = 0,
  pointerRef,
  reducedMotion = false,
  modelUrl = MESHY_MODEL_URL,
  onZoneClick,
  onZoneHover,
  onStats,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(modelUrl);

  const resources = useMemo(() => {
    const clone = scene.clone(true);
    let meshes = 0;
    let triangles = 0;
    let vertices = 0;

    const uniforms: HybridUniforms = {
      uHeadMat: { value: new THREE.Matrix4() },
      uEarLMat: { value: new THREE.Matrix4() },
      uEarRMat: { value: new THREE.Matrix4() },
      uTailMat: { value: new THREE.Matrix4() },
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

        // Soft anatomical GPU bone weights: (head, earL, earR, tail)
        const boneW = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);

          const head = THREE.MathUtils.smoothstep(y, 0.78, 1.06);
          const earHeight = THREE.MathUtils.smoothstep(y, 1.54, 1.82);
          const earL = earHeight * THREE.MathUtils.smoothstep(-x, 0.14, 0.34);
          const earR = earHeight * THREE.MathUtils.smoothstep(x, 0.14, 0.34);
          const tail =
            THREE.MathUtils.smoothstep(-z, 0.32, 0.56) *
            (1.0 - THREE.MathUtils.smoothstep(y, 0.52, 0.78));

          boneW[i * 4 + 0] = head;
          boneW[i * 4 + 1] = earL;
          boneW[i * 4 + 2] = earR;
          boneW[i * 4 + 3] = tail;
        }
        geo.setAttribute('aBoneW', new THREE.BufferAttribute(boneW, 4));
        mesh.geometry = geo;

        const srcMat = mesh.material as THREE.MeshStandardMaterial;
        if (srcMat && srcMat.isMeshStandardMaterial) {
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
            shader.uniforms.uTailMat = uniforms.uTailMat;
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

            // --- Vertex Shader: GPU soft-weight bone deformation ---
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                /* glsl */ `
                #include <common>
                attribute vec4 aBoneW;
                uniform mat4 uHeadMat;
                uniform mat4 uEarLMat;
                uniform mat4 uEarRMat;
                uniform mat4 uTailMat;
                uniform float uBreath;
                `
              )
              .replace(
                '#include <begin_vertex>',
                /* glsl */ `
                #include <begin_vertex>
                float torsoMask = smoothstep(0.14, 0.44, transformed.y) * (1.0 - smoothstep(0.76, 1.04, transformed.y));
                transformed.xz *= 1.0 + uBreath * torsoMask * 0.055;
                transformed.y += uBreath * smoothstep(0.20, 0.88, transformed.y) * 0.018;

                vec3 pTail = (uTailMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pTail, aBoneW.w);

                vec3 pEarL = (uEarLMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pEarL, aBoneW.y);
                vec3 pEarR = (uEarRMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pEarR, aBoneW.z);

                vec3 pHead = (uHeadMat * vec4(transformed, 1.0)).xyz;
                transformed = mix(transformed, pHead, aBoneW.x);
                `
              );

            // --- Fragment Shader: Clean procedural symmetrical eyes + matte eyelids ---
            // Returns vec4(finalRgb, lidCoverage [0..1])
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

                  // Outer socket/eyelid coverage mask (UV-space, covers all baked rim pixels cleanly!)
                  vec2 coverP = vec2(duR / coverRad.x, duU / coverRad.y);
                  float coverR = length(coverP);
                  if (coverR > 1.22) return vec4(baseTexCol, 0.0);
                  float socketMask = 1.0 - smoothstep(0.92, 1.16, coverR);

                  // TRUE 3D-METRIC normalized coordinates (EXACT 1.000:1.000 symmetry across BOTH eyes!)
                  float scaleY = 1.0 - widenMix * 0.08;
                  vec2 ep = vec2(
                    (duR * worldScale.x) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)},
                    (duU * worldScale.y) / ${TARGET_IRIS_WORLD_RADIUS.toFixed(4)} * scaleY
                  );
                  float er = length(ep);

                  // Subtle clamped gaze tracking in exact equal 3D meters on both eyes
                  vec2 lookShift = vec2(lookVec.x * 0.22, lookVec.y * 0.16);
                  vec2 p = ep - lookShift;
                  float pr = length(p);
                  float angle = atan(p.y, p.x);

                  // Matched Meshy/turnaround palette: deep navy -> vivid sapphire -> glowing sky-blue
                  vec3 limbalDark = vec3(0.014, 0.055, 0.16);
                  vec3 deepSapphire = vec3(0.025, 0.19, 0.50);
                  vec3 vividSky = vec3(0.10, 0.49, 0.86);
                  vec3 lowerAqua = vec3(0.32, 0.74, 0.96);

                  float fibers = sin(angle * 34.0) * 0.5 + 0.5;
                  vec3 irisCol = mix(vividSky, deepSapphire, smoothstep(uPupilSize * 0.9, 0.88, pr));
                  irisCol += (fibers - 0.5) * vec3(0.03, 0.08, 0.12);

                  // Glowing lower cerulean-aqua crescent bounce
                  float lowerArc = (1.0 - smoothstep(-0.70, 0.08, p.y))
                                 * smoothstep(uPupilSize + 0.02, uPupilSize + 0.14, pr)
                                 * (1.0 - smoothstep(0.60, 0.90, pr));
                  irisCol = mix(irisCol, lowerAqua, lowerArc * 0.85);

                  // Crisp dark limbal rim framing iris symmetrically in true 3D space
                  irisCol = mix(irisCol, limbalDark, smoothstep(0.68, 0.88, er) * 0.94);

                  // Deep velvety dark kitten pupil — EXACT identical 3D radius & dilation on BOTH eyes!
                  float pupilMask = 1.0 - smoothstep(uPupilSize - 0.03, uPupilSize + 0.03, pr);
                  vec3 eyeCol = mix(irisCol, vec3(0.010, 0.016, 0.042), pupilMask);

                  // Soft upper ambient lid depth shadow
                  eyeCol *= 1.0 - smoothstep(-0.02, 0.88, ep.y) * 0.36;

                  // Clean symmetrical primary catchlight (upper-left) + delicate secondary sparkle
                  vec2 c1 = vec2(-0.28, 0.30) + lookShift * 0.25;
                  float glint1 = 1.0 - smoothstep(0.14, 0.20, length(ep - c1));
                  vec2 c2 = vec2(0.28, -0.32) + lookShift * 0.15;
                  float glint2 = 1.0 - smoothstep(0.045, 0.09, length(ep - c2));
                  eyeCol = mix(eyeCol, vec3(0.98, 0.99, 1.0), clamp(glint1 * 0.96 + glint2 * 0.65, 0.0, 1.0));

                  // Outer rim padding between iris edge (er=0.92..1.0) and coverRad fades cleanly to cheek cream!
                  float irisOuterMask = 1.0 - smoothstep(0.90, 1.04, er);
                  vec3 eyeOrRim = mix(lidCol, eyeCol, irisOuterMask);

                  // Soft blend into surrounding fur across socket perimeter
                  vec3 col = mix(baseTexCol, eyeOrRim, socketMask);

                  // --- Smooth Curved Eyelids (100% solid close, ZERO black stripe & ZERO bottom sliver!) ---
                  float arch = -coverP.x * coverP.x * 0.18;
                  float upperEdge = 1.14 - upperClose * 2.02 + arch;
                  float lowerEdge = -1.14 + lowerClose * 1.02 - arch * 0.50;

                  float upperMask = smoothstep(upperEdge - 0.08, upperEdge + 0.05, coverP.y);
                  float lowerMask = 1.0 - smoothstep(lowerEdge - 0.05, lowerEdge + 0.08, coverP.y);
                  float lidMask = clamp(max(upperMask, lowerMask), 0.0, 1.0);

                  // Gentle warm-taupe crease ONLY on half-lidded Sleepy poses
                  float gentleEdge = smoothstep(0.28, 0.45, upperClose) * (1.0 - smoothstep(0.68, 0.86, upperClose));
                  float softCrease = exp(-pow((coverP.y - upperEdge) / 0.058, 2.0)) * gentleEdge * (1.0 - smoothstep(0.68, 0.96, abs(coverP.x)));

                  vec3 shadedLid = mix(lidCol, lidCol * 0.93, smoothstep(0.10, 0.90, coverP.y) * 0.30);
                  col = mix(col, shadedLid, lidMask * socketMask);
                  col = mix(col, mix(uLashColor, lidCol, 0.35), softCrease * (1.0 - happyMix) * socketMask * 0.55);

                  float totalLid = lidMask * socketMask;

                  // --- Expressive Happy Crescent '^' Smile Eyes (solid opaque lid, zero ghosting!) ---
                  if (happyMix > 0.02) {
                    float opaqueLid = smoothstep(0.02, 0.28, happyMix);
                    float arcReveal = smoothstep(0.22, 0.65, happyMix);
                    vec3 closedCol = mix(baseTexCol, shadedLid, socketMask);
                    float arcY = 0.08 - ep.x * ep.x * 0.52;
                    float arcDist = abs(ep.y - arcY);
                    float arcStroke = (1.0 - smoothstep(0.052, 0.108, arcDist))
                                    * (1.0 - smoothstep(0.62, 0.82, abs(ep.x)));
                    closedCol = mix(closedCol, uLashColor, arcStroke * socketMask * arcReveal * 0.90);
                    col = mix(col, closedCol, opaqueLid);
                    totalLid = max(totalLid, socketMask * opaqueLid);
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

                  // Track true 3D open-eye zone so ONLY the blue irises stay glossy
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
                // Open eyes keep glossy crystal sheen; closed eyelids become velvety matte cream!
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
                // Flatten underlying eyeball normal bumps across closed eyelids so NO circular
                // corneal catchlight ring shines through Sleepy, Blink, Wink, or Happy lids!
                normal = normalize(mix(normal, baseGeoNormal, gLidCoverage * 0.94));
                `
              );
          };
          mat.customProgramCacheKey = () => 'lumi-meshy-hybrid-v5.3';
          mesh.material = mat;
          mats.push(mat);
        }
      }
    });

    return {
      clonedScene: clone,
      uniforms,
      stats: { meshes, triangles: Math.round(triangles), vertices },
      dispose: () => {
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
    tMat1: new THREE.Matrix4(),
    tMat2: new THREE.Matrix4(),
    tMat3: new THREE.Matrix4(),
    euler: new THREE.Euler(),
    quat: new THREE.Quaternion(),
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
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const mScale = reducedMotion ? 0.25 : 1.0;
    const a = animRef.current;

    const p = pointerRef?.current;
    const ptrActive = p?.active ?? false;
    const px = ptrActive ? p!.sx : Math.sin(t * 0.42) * 0.16;
    const py = ptrActive ? p!.sy : Math.sin(t * 0.31) * 0.06;

    // 1. Natural randomized Blink + occasional Double-Blink scheduler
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

    // 2. Independent ear micro-twitch scheduler
    a.earTwitchTimer -= dt;
    if (a.earTwitchTimer <= 0 && !reducedMotion) {
      a.earTwitchSide = Math.random() < 0.5 ? -1 : 1;
      a.earTwitchAmt = 1.0;
      a.earTwitchTimer = 3.2 + Math.random() * 4.5;
    }
    a.earTwitchAmt = Math.max(0, a.earTwitchAmt - dt * 5.2);
    const twitchVal = Math.sin(a.earTwitchAmt * Math.PI * 3) * a.earTwitchAmt * 0.22;

    // 3. Base mood targets (clean, consistent across all 5 moods!)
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
    let tTailSpeed = 1.5;
    let tTailAmp = 0.14;
    let tBreathSpeed = 1.85;

    if (mood === 'curious') {
      tHeadRoll += 0.22 * mScale;
      tHeadPitch -= 0.06 * mScale;
      tEarL += 0.12;
      tEarR -= 0.12;
      tWiden = 0.9;
      tPupil = 0.55;
      tTailSpeed = 2.4;
      tTailAmp = 0.22;
    } else if (mood === 'playful') {
      tBodyY += Math.abs(Math.sin(t * 4.2)) * 0.045 * mScale;
      tHeadRoll += Math.sin(t * 3.0) * 0.12 * mScale;
      tWiden = 0.4;
      tPupil = 0.53;
      tTailSpeed = 4.6;
      tTailAmp = 0.30;
    } else if (mood === 'sleepy') {
      tBreathSpeed = 0.92;
      tHeadPitch = 0.14;
      tHeadRoll = 0.08;
      tHeadYaw *= 0.22;
      // Partially lowered eyelids with vivid blue irises clearly visible underneath!
      tUpperL = 0.54;
      tUpperR = 0.54;
      tLowerL = 0.12;
      tLowerR = 0.12;
      tPupil = 0.44;
      tEarL += 0.15;
      tEarR -= 0.15;
      tTailSpeed = 0.55;
      tTailAmp = 0.06;
    } else if (mood === 'friendly') {
      tHeadRoll += Math.sin(t * 2.0) * 0.08 * mScale;
      tHappy = 0.95; // Expressive joyful '^ ^' crescent smile eyes!
      tTailSpeed = 2.8;
      tTailAmp = 0.24;
    }

    // 4. Transient interactive action overrides (cleanly overrides mood during envelope!)
    const elapsed = (performance.now() - actionStartedAt) / 1000;
    if (activeAction !== 'idle' && actionDuration > 0 && elapsed < actionDuration) {
      const n = THREE.MathUtils.clamp(elapsed / actionDuration, 0, 1);
      const bell = Math.sin(n * Math.PI);
      if (activeAction === 'happy' || activeAction === 'petHead') {
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2.4)) * 0.08 * bell * mScale;
        tHeadRoll += Math.sin(elapsed * 7.5) * 0.14 * bell;
        tHappy = Math.max(tHappy, Math.min(1, bell * 1.55));
        tTailSpeed = 5.4;
        tTailAmp = 0.34;
      } else if (activeAction === 'boop') {
        const recoil = Math.sin(Math.min(1, n * 3) * Math.PI);
        tHeadPitch -= 0.18 * recoil;
        tHeadRoll += Math.sin(elapsed * 14) * 0.13 * bell;
        tBodyY += Math.abs(Math.sin(n * Math.PI * 2)) * 0.07 * bell * mScale;
        tUpperL = 1.05 * recoil;
        tUpperR = 1.05 * recoil;
        tLowerL = 0.55 * recoil;
        tLowerR = 0.55 * recoil;
        tHappy = 0;
        tTailSpeed = 6.0;
        tTailAmp = 0.36;
      } else if (activeAction === 'pawWave' || activeAction === 'playful') {
        // Explicit clean single-eye wink: LEFT eye closes cleanly, RIGHT eye stays WIDE open!
        const wink = Math.min(1, bell * 1.55);
        tBodyY += Math.abs(Math.sin(elapsed * 7.0)) * 0.08 * wink * mScale;
        tHeadRoll += 0.15 * wink;
        tHappy = 0;
        tUpperL = 1.08 * wink;
        tLowerL = 0.62 * wink;
        tUpperR = 0.0; // Force open eye crisp & sparkling during wink even from Sleepy mood!
        tLowerR = 0.0;
        tEarR -= 0.16 * wink;
        tTailSpeed = 5.8;
        tTailAmp = 0.36;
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
      } else if (activeAction === 'stretch' || activeAction === 'bodyRoll') {
        tHeadPitch += 0.14 * bell;
        tUpperL = 0.96 * bell;
        tUpperR = 0.96 * bell;
        tLowerL = 0.52 * bell;
        tLowerR = 0.52 * bell;
        tHappy = 0;
        tTailAmp = 0.32;
      } else if (activeAction === 'sleep') {
        tUpperL = 0.58;
        tUpperR = 0.58;
        tLowerL = 0.14;
        tLowerR = 0.14;
        tHappy = 0;
        tHeadPitch = 0.18;
      }
    }

    // Apply natural blink envelope only when eyes aren't in happy crescent mode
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
    buildPivotMat(
      resources.uniforms.uTailMat.value,
      TAIL_PIVOT,
      0,
      Math.sin(t * tTailSpeed) * tTailAmp * mScale,
      Math.cos(t * tTailSpeed * 0.7) * tTailAmp * 0.25 * mScale
    );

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
    </group>
  );
};

useGLTF.preload(MESHY_MODEL_URL);
