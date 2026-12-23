import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { LumiModel } from './LumiModel';
import { LumiMeshyV62Model } from './LumiMeshyV62Model';
import { CharacterFallbackBoundary } from './CharacterFallbackBoundary';
import { FloatingElements } from '../effects/FloatingElements';
import { SceneErrorBoundary } from '../effects/ErrorBoundary';
import {
  LUMI_ENGINE_MODEL_URLS,
  resolveDevFallbackTestUrl,
  resolveLumiCharacterEngine,
  type LumiActiveEngine,
  type LumiCharacterEngine,
} from '../../config/lumiCharacter';
import { MOOD_META, type LumiAction, type LumiMood, type LumiPointerState, type LumiScrollState, type LumiTouchZone } from '../../types/lumi';

interface MeshyHeroStageProps {
  mood: LumiMood;
  activeAction: LumiAction;
  actionStartedAt: number;
  actionDuration: number;
  pointerRef: React.MutableRefObject<LumiPointerState>;
  reducedMotion: boolean;
  modelUrl?: string;
  onZoneClick: (zone: LumiTouchZone) => void;
  onZoneHover: (zone: LumiTouchZone | null) => void;
  onReady: () => void;
}

/**
 * Wraps the verified Meshy v6.2 model with the exact same pointer smoothing,
 * inactivity idle look-around gate, and springy entrance pop-in used by the
 * procedural v2.1 Hero (`LumiModel.tsx`) — keeping `LumiMeshyV62Model.tsx` clean.
 */
const MeshyHeroStage: React.FC<MeshyHeroStageProps> = ({
  mood,
  activeAction,
  actionStartedAt,
  actionDuration,
  pointerRef,
  reducedMotion,
  modelUrl,
  onZoneClick,
  onZoneHover,
  onReady,
}) => {
  const entranceGroupRef = useRef<THREE.Group>(null);
  const entranceRef = useRef(0);
  const screenCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const headWorldPt = useRef(new THREE.Vector3());
  const { camera } = useThree();

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = pointerRef.current;

    // Smooth global pointer coords & inactivity tracking (matches LumiModel.tsx)
    const ptrSmooth = 1 - Math.exp(-dt * 8.5);
    p.sx = THREE.MathUtils.lerp(p.sx, p.x, ptrSmooth);
    p.sy = THREE.MathUtils.lerp(p.sy, p.y, ptrSmooth);
    p.active = performance.now() - p.lastActiveAt < 3800;

    // Project Lumi's live head center into NDC so eye/head tracking stays centered on her face
    // across Hero (right), Interact (left), Personality (right), Tablet, and Mobile (center)!
    const eg = entranceGroupRef.current;
    if (eg) {
      headWorldPt.current.set(0.04, 1.31, 0.45);
      eg.localToWorld(headWorldPt.current);
      headWorldPt.current.project(camera);
      screenCenterRef.current.x = headWorldPt.current.x;
      screenCenterRef.current.y = headWorldPt.current.y;
    }

    // Gentle springy ease-out-back entrance pop on first load
    if (eg && entranceRef.current < 1) {
      entranceRef.current = Math.min(1, entranceRef.current + dt * 1.15);
      const t = entranceRef.current;
      const c1 = 1.45;
      const c3 = c1 + 1;
      const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      const scaleVal = reducedMotion ? 1 : Math.max(0.01, eased);
      eg.scale.setScalar(scaleVal);
      eg.position.y = reducedMotion ? 0 : (1 - eased) * -0.45;
    }
  });

  return (
    <group ref={entranceGroupRef}>
      <LumiMeshyV62Model
        mood={mood}
        activeAction={activeAction}
        actionStartedAt={actionStartedAt}
        actionDuration={actionDuration}
        pointerRef={pointerRef}
        screenCenterRef={screenCenterRef}
        reducedMotion={reducedMotion}
        modelUrl={modelUrl}
        onZoneClick={onZoneClick}
        onZoneHover={onZoneHover}
        onReady={onReady}
      />
    </group>
  );
};

/**
 * Lightweight, rotation-locked studio contact shadow rendered once into a 512x512
 * radial AO canvas texture mapped directly in Lumi's local XZ ground plane (`y = -0.002`).
 * Replaces `<ContactShadows frames={1} />` which baked `FloatingElements` orbs/halo
 * on frame 1 during entrance pop-in, leaving detached smudges on rear/3-4 orbits and
 * slicing paw bottoms at `y = 0.01`.
 *
 * Zero extra full-scene render passes per frame, zero flickering, 100% locked across 0-360 deg.
 */
const LumiGroundShadow: React.FC = () => {
  const texture = useMemo(() => {
    const TEX = 512;
    const SIZE = 2.4;
    const HALF = SIZE / 2;
    const canvas = document.createElement('canvas');
    canvas.width = TEX;
    canvas.height = TEX;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, TEX, TEX);

      // PlaneGeometry rotated -PI/2 around +X maps (x, z) -> (x, -y_plane), so:
      //   cx increases with +X (viewer-right / tail curl side)
      //   cy increases with +Z (front paws at bottom, rump & tail at top)
      const cx = (wx: number) => ((wx + HALF) / SIZE) * TEX;
      const cy = (wz: number) => ((wz + HALF) / SIZE) * TEX;
      const rr = (r: number) => (r / SIZE) * TEX;

      const drawEllipseAO = (
        wx: number,
        wz: number,
        rx: number,
        rz: number,
        alpha: number,
        innerStop = 0.22
      ) => {
        ctx.save();
        ctx.translate(cx(wx), cy(wz));
        ctx.scale(rr(rx), rr(rz));
        const grad = ctx.createRadialGradient(0, 0, innerStop * 0.2, 0, 0, 1);
        grad.addColorStop(0.0, `rgba(56, 94, 128, ${alpha})`);
        grad.addColorStop(0.45, `rgba(74, 112, 146, ${alpha * 0.56})`);
        grad.addColorStop(0.78, `rgba(94, 132, 166, ${alpha * 0.16})`);
        grad.addColorStop(1.0, 'rgba(94, 132, 166, 0.0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // 1. Broad airy studio grounding pool under Lumi's seated mass
      drawEllipseAO(0.01, -0.02, 0.88, 0.84, 0.14);
      // 2. Main seated body, haunches & rounded rump contact AO
      drawEllipseAO(0.0, -0.10, 0.52, 0.50, 0.36, 0.35);
      // 3. Soft tucked hind-paw contact shadows (left & right haunches)
      drawEllipseAO(-0.30, 0.02, 0.24, 0.26, 0.27);
      drawEllipseAO(0.30, 0.02, 0.24, 0.26, 0.27);
      // 4. Snug front-paw contact AO pools (left & right toes)
      drawEllipseAO(-0.17, 0.34, 0.22, 0.20, 0.34);
      drawEllipseAO(0.19, 0.34, 0.22, 0.20, 0.34);
      // 5. Soft fading ground shadow following Lumi's plush tail curve (local +X, -Z)
      drawEllipseAO(0.12, -0.44, 0.22, 0.18, 0.25);
      drawEllipseAO(0.33, -0.52, 0.22, 0.18, 0.19);
      drawEllipseAO(0.52, -0.46, 0.18, 0.16, 0.12);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[2.4, 2.4]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
};

interface StageContentProps {
  mood: LumiMood;
  activeAction: LumiAction;
  actionStartedAt: number;
  actionDuration: number;
  pointerRef: React.MutableRefObject<LumiPointerState>;
  scrollRef: React.MutableRefObject<LumiScrollState>;
  reducedMotion: boolean;
  isMobile: boolean;
  turnOffset: number;
  engine: LumiCharacterEngine;
  devFallbackTestUrl?: string;
  onFallback: () => void;
  onZoneClick: (zone: LumiTouchZone) => void;
  onZoneHover: (zone: LumiTouchZone | null) => void;
  onReady: () => void;
}

/**
 * Coordinates studio lighting, adaptive camera rig, scroll-driven character stage positioning,
 * and smooth 360° turntable offset so Lumi shines beautifully from every section and screen size.
 */
const StageContent: React.FC<StageContentProps> = ({
  mood,
  activeAction,
  actionStartedAt,
  actionDuration,
  pointerRef,
  scrollRef,
  reducedMotion,
  isMobile,
  turnOffset,
  engine,
  devFallbackTestUrl,
  onFallback,
  onZoneClick,
  onZoneHover,
  onReady,
}) => {
  const stageGroupRef = useRef<THREE.Group>(null);
  const { size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const compact = isMobile || aspect < 0.9;

  // Target transforms smoothly damped inside useFrame
  const currPos = useRef(new THREE.Vector3(compact ? 0 : 1.15, compact ? -0.96 : -1.06, 0));
  const currScale = useRef(compact ? 0.54 : 1.04);
  const currRotY = useRef(-0.20);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const sc = scrollRef.current;
    const g = stageGroupRef.current;
    if (!g) return;

    // Choreographed placements computed against exact FOV=36° camera frustum (halfH=1.61 @ z=0):
    //   Desktop Hero: majestic right-of-center framing, ears safely below sticky glass navbar
    //   Desktop Interact: shifted cleanly left so right-hand touchpoint card never touches her paw
    //   Desktop Personality: shifted cleanly right of the 2x2 mood cards so her whole face is clear
    //   Mobile Hero (390x844): scale 0.56 at y=-1.48 keeps top 59% of viewport 100% open for text/CTAs!
    let targetX = compact ? 0 : 1.16;
    let targetY = compact ? -0.96 : -1.06;
    let targetZ = compact ? 0.0 : 0.0;
    let targetScale = compact ? 0.54 : 1.04;
    let targetRotY = compact ? 0.0 : -0.20;

    if (sc.heroExit > 0) {
      const m = sc.heroExit;
      targetX = THREE.MathUtils.lerp(targetX, compact ? 0 : -1.48, m);
      targetY = THREE.MathUtils.lerp(targetY, compact ? -1.62 : -1.04, m);
      targetScale = THREE.MathUtils.lerp(targetScale, compact ? 0.44 : 0.94, m);
      targetRotY = THREE.MathUtils.lerp(targetRotY, compact ? 0.0 : 0.24, m);
    }

    if (sc.personalityMix > 0) {
      const m = sc.personalityMix;
      targetX = THREE.MathUtils.lerp(targetX, compact ? 0 : 1.78, m);
      targetY = THREE.MathUtils.lerp(targetY, compact ? -1.62 : -1.04, m);
      targetScale = THREE.MathUtils.lerp(targetScale, compact ? 0.44 : 0.88, m);
      targetRotY = THREE.MathUtils.lerp(targetRotY, compact ? 0.0 : -0.24, m);
    }

    if (sc.discoverMix > 0) {
      const m = sc.discoverMix;
      targetX = THREE.MathUtils.lerp(targetX, compact ? 0 : 2.55, m);
      targetY = THREE.MathUtils.lerp(targetY, compact ? -2.4 : -1.45, m);
      targetZ = THREE.MathUtils.lerp(targetZ, -2.5, m);
      targetScale = THREE.MathUtils.lerp(targetScale, compact ? 0.30 : 0.52, m);
      targetRotY = THREE.MathUtils.lerp(targetRotY, -0.45, m);
    }

    // Subtle pointer parallax on the stage root
    const ptrParallaxX = reducedMotion ? 0 : pointerRef.current.sx * (compact ? 0.04 : 0.12);
    const ptrParallaxY = reducedMotion ? 0 : pointerRef.current.sy * (compact ? 0.02 : 0.05);

    const lambda = reducedMotion ? 10 : 4.2;
    currPos.current.x = THREE.MathUtils.lerp(currPos.current.x, targetX + ptrParallaxX, 1 - Math.exp(-lambda * dt));
    currPos.current.y = THREE.MathUtils.lerp(currPos.current.y, targetY + ptrParallaxY, 1 - Math.exp(-lambda * dt));
    currPos.current.z = THREE.MathUtils.lerp(currPos.current.z, targetZ, 1 - Math.exp(-lambda * dt));
    currScale.current = THREE.MathUtils.lerp(currScale.current, targetScale, 1 - Math.exp(-lambda * dt));
    currRotY.current = THREE.MathUtils.lerp(currRotY.current, targetRotY + turnOffset, 1 - Math.exp(-lambda * dt));

    g.position.copy(currPos.current);
    g.scale.setScalar(currScale.current);
    g.rotation.y = currRotY.current;
  });

  const moodAccent = MOOD_META[mood]?.accent ?? '#5BA9E8';

  return (
    <>
      {/* Clean soft studio lighting tuned for creamy white plush fur & blue eye sparkle */}
      <hemisphereLight args={['#F5FBFF', '#C4E1F7', 1.15]} />
      <directionalLight
        position={[3.6, 5.2, 4.4]}
        intensity={1.6}
        color="#FFF6EC"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
        shadow-radius={4}
      />
      {/* Richer cool sky-blue fill light to sculpt plush cheeks & chest */}
      <directionalLight position={[-4.2, 2.2, 2.4]} intensity={0.78} color="#9ED4F8" />
      {/* Soft luminous rim backlight */}
      <directionalLight position={[-1.4, 3.8, -4.5]} intensity={1.15} color="#FFFFFF" />
      {/* Subtle pink bounce from below-front for warmth on chin & toe beans */}
      <pointLight position={[0.4, -0.35, 2.2]} intensity={0.48} distance={6} color="#FFDCE8" />

      {/* Lightweight procedural HDR studio softbox reflections (zero external .hdr network requests!) */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="circle" intensity={2.6} position={[3, 4, 4]} scale={3.5} color="#FFFBF4" />
        <Lightformer form="ring" intensity={1.3} position={[-3, 2, 2]} scale={4} color="#CFEAFF" />
        <Lightformer form="rect" intensity={1.8} position={[0, 5, -3]} scale={[10, 4, 1]} color="#FFFFFF" />
        <Lightformer form="circle" intensity={0.8} position={[0, -3, 2]} scale={5} color="#EAF5FA" />
      </Environment>

      {/* Main choreographed Lumi character + ambient stage */}
      <group ref={stageGroupRef} position={[compact ? 0 : 1.16, compact ? -0.96 : -1.06, 0]}>
        {engine !== 'procedural-v21' ? (
          <CharacterFallbackBoundary
            onFallback={onFallback}
            fallback={
              <LumiModel
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                scrollRef={scrollRef}
                reducedMotion={reducedMotion}
                onZoneClick={onZoneClick}
                onZoneHover={onZoneHover}
                onReady={onReady}
              />
            }
          >
            <Suspense fallback={null}>
              <MeshyHeroStage
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={reducedMotion}
                modelUrl={devFallbackTestUrl ?? LUMI_ENGINE_MODEL_URLS[engine]}
                onZoneClick={onZoneClick}
                onZoneHover={onZoneHover}
                onReady={onReady}
              />
            </Suspense>
          </CharacterFallbackBoundary>
        ) : (
          <LumiModel
            mood={mood}
            activeAction={activeAction}
            actionStartedAt={actionStartedAt}
            actionDuration={actionDuration}
            pointerRef={pointerRef}
            scrollRef={scrollRef}
            reducedMotion={reducedMotion}
            onZoneClick={onZoneClick}
            onZoneHover={onZoneHover}
            onReady={onReady}
          />
        )}

        {/* Rotation-locked soft plush contact shadow aligned directly under Lumi's paws, rump & tail */}
        <LumiGroundShadow />

        {/* Subtle glowing circular sky pedestal shadow disc */}
        <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.38, 48]} />
          <meshStandardMaterial
            color="#FFFFFF"
            transparent
            opacity={0.34}
            roughness={0.4}
            metalness={0.0}
          />
        </mesh>

        {/* Dreamy floating frosted orbs & sparkle dust */}
        <FloatingElements reducedMotion={reducedMotion} isMobile={isMobile} moodAccent={moodAccent} />
      </group>
    </>
  );
};

export interface LumiControllerProps {
  mood: LumiMood;
  activeAction: LumiAction;
  actionStartedAt: number;
  actionDuration: number;
  pointerRef: React.MutableRefObject<LumiPointerState>;
  scrollRef: React.MutableRefObject<LumiScrollState>;
  reducedMotion: boolean;
  turnOffset: number;
  onZoneClick: (zone: LumiTouchZone) => void;
  onZoneHover: (zone: LumiTouchZone | null) => void;
  onReady: () => void;
}

/**
 * Full-viewport adaptive WebGL stage hosting Lumi.
 * Automatically adjusts DPR, shadow resolution, and particle density for mobile & laptop GPUs.
 */
export const LumiController: React.FC<LumiControllerProps> = (props) => {
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const requestedEngine = useMemo(() => resolveLumiCharacterEngine(), []);
  const devFallbackTestUrl = useMemo(() => resolveDevFallbackTestUrl(), []);
  const [fellBack, setFellBack] = useState(false);

  const effectiveEngine: LumiCharacterEngine = fellBack
    ? 'procedural-v21'
    : requestedEngine;
  const activeEngineLabel: LumiActiveEngine = fellBack
    ? 'procedural-v21-fallback'
    : effectiveEngine;

  const handleFallback = useCallback(() => {
    setFellBack(true);
  }, []);

  // Preload strictly the selected Meshy GLB (avoids wasting 0.82 MB fetching inactive rollback model)
  useEffect(() => {
    if (requestedEngine !== 'procedural-v21' && !devFallbackTestUrl) {
      useGLTF.preload(LUMI_ENGINE_MODEL_URLS[requestedEngine]);
    }
  }, [requestedEngine, devFallbackTestUrl]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const contextLostCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    return () => {
      contextLostCleanupRef.current?.();
    };
  }, []);

  const glConfig = useMemo(
    () => ({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.04,
    }),
    []
  );

  return (
    <SceneErrorBoundary>
      <div className="h-full w-full" data-lumi-engine={activeEngineLabel}>
        <Canvas
          shadows
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ position: [0, 0.42, 4.95], fov: 36, near: 0.1, far: 40 }}
          gl={glConfig}
          style={{ background: 'transparent' }}
          onCreated={({ gl }) => {
            const canvasEl = gl.domElement;
            canvasEl.setAttribute('aria-label', 'Interactive 3D character Lumi');
            const onContextLost = (e: Event) => {
              e.preventDefault();
              console.warn('[LUMI] WebGL context lost — switching to procedural v2.1 fallback on restore.');
              setFellBack(true);
            };
            canvasEl.addEventListener('webglcontextlost', onContextLost, false);
            contextLostCleanupRef.current?.();
            contextLostCleanupRef.current = () => {
              canvasEl.removeEventListener('webglcontextlost', onContextLost, false);
            };
          }}
        >
          <Suspense fallback={null}>
            <StageContent
              {...props}
              isMobile={isMobile}
              engine={effectiveEngine}
              devFallbackTestUrl={devFallbackTestUrl}
              onFallback={handleFallback}
            />
          </Suspense>
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
};
