import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { LumiAction, LumiMood, LumiScrollState, LumiTouchZone } from '../../types/lumi';
import { LumiModel } from '../character/LumiModel';
import { LumiMeshyHybridModel } from '../character/LumiMeshyHybridModel';
import { LumiMeshyV6Model } from '../character/LumiMeshyV6Model';
import { LumiMeshyV62Model } from '../character/LumiMeshyV62Model';
import { LumiMeshyV63Model } from '../character/LumiMeshyV63Model';
import { LumiMeshyV63FinalModel } from '../character/LumiMeshyV63FinalModel';
import { LumiMeshyV63DModel } from '../character/LumiMeshyV63DModel';
import { usePointerTracking } from '../../hooks/usePointerTracking';
import { createActionFeedback, createZoneFeedback } from '../character/InteractionZones';
import { MOOD_META } from '../../types/lumi';
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react';

interface ControlsHandle {
  target: THREE.Vector3;
  update: () => void;
}

type ViewMode = 'v62d-vs-v62e' | 'v62c-vs-v62d' | 'v62-vs-v62c' | 'v62c' | 'v63f-vs-v63d' | 'v63d' | 'v62-vs-v63d' | 'v62-vs-v63f' | 'v63f' | 'v62' | 'meshy' | 'procedural';

const MOODS: LumiMood[] = ['neutral', 'curious', 'playful', 'sleepy', 'friendly'];

function TurntableGroup({
  targetRotY,
  position,
  children,
}: {
  targetRotY: number;
  position: [number, number, number];
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, rawDelta) => {
    if (!ref.current) return;
    const dt = Math.min(rawDelta, 0.05);
    ref.current.rotation.y = THREE.MathUtils.lerp(
      ref.current.rotation.y,
      targetRotY,
      1 - Math.exp(-dt * 6)
    );
  });
  return (
    <group ref={ref} position={position}>
      {children}
    </group>
  );
}

function CameraPresetHelper({
  preset,
  controlsRef,
  focusX,
}: {
  preset: { id: number; pos: [number, number, number]; target: [number, number, number] } | null;
  controlsRef: React.RefObject<ControlsHandle | null>;
  focusX: number;
}) {
  const { camera } = useThree();
  useEffect(() => {
    if (!preset) return;
    camera.position.set(preset.pos[0] + focusX, preset.pos[1], preset.pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(preset.target[0] + focusX, preset.target[1], preset.target[2]);
      controlsRef.current.update();
    }
  }, [preset, camera, controlsRef, focusX]);
  return null;
}

/**
 * Development-only Phase 4 Hybrid comparison studio (`/?compare=meshy`).
 * Compares the untouched Procedural v2.1 rig against `LumiMeshyHybridModel`
 * (Meshy Cat #1 + real GPU soft-weight vertex skinning + aligned eye tracking & eyelids).
 */
export const MeshyComparePreview: React.FC = () => {
  const pointerRef = usePointerTracking();
  const controlsRef = useRef<ControlsHandle | null>(null);
  const scrollRef = useRef<LumiScrollState>({
    progress: 0,
    section: 'hero',
    heroExit: 0,
    interactMix: 0,
    personalityMix: 0,
    discoverMix: 0,
  });

  const [viewMode, setViewMode] = useState<ViewMode>('v63f-vs-v63d');
  const [holdWave, setHoldWave] = useState(false);
  const [mood, setMood] = useState<LumiMood>('neutral');
  const [activeAction, setActiveAction] = useState<LumiAction>('idle');
  const [actionStartedAt, setActionStartedAt] = useState(0);
  const [actionDuration, setActionDuration] = useState(0);
  const [turnY, setTurnY] = useState(0);
  const [camPreset, setCamPreset] = useState<{
    id: number;
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);
  const [lastMsg, setLastMsg] = useState('Move cursor to test live eye & head tracking on both models.');
  const [hoveredZone, setHoveredZone] = useState<{ side: string; zone: LumiTouchZone } | null>(null);
  const [meshyStats, setMeshyStats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [v6Stats, setV6Stats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [v62Stats, setV62Stats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [v63Stats, setV63Stats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [v63fStats, setV63fStats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [v63dStats, setV63dStats] = useState({ meshes: 0, triangles: 0, vertices: 0 });
  const [fps, setFps] = useState<number>(0);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerZone = useCallback((source: string, zone: LumiTouchZone) => {
    const { event, duration } = createZoneFeedback(zone);
    setActiveAction(event.action);
    setActionStartedAt(performance.now());
    setActionDuration(duration);
    setLastMsg(`[${source}] ${event.emoji} ${event.label} (${zone}) — ${event.message}`);
  }, []);

  const triggerAction = useCallback((action: LumiAction, label: string, emoji: string, message: string, dur = 2.4) => {
    const ev = createActionFeedback(action, label, emoji, message);
    setActiveAction(action);
    setActionStartedAt(performance.now());
    setActionDuration(dur);
    setLastMsg(`${ev.emoji} ${label} — ${message}`);
  }, []);

  const triggerMood = useCallback((m: LumiMood) => {
    setMood(m);
    const meta = MOOD_META[m];
    setActiveAction(meta.action);
    setActionStartedAt(performance.now());
    setActionDuration(m === 'sleepy' ? 6.0 : 2.2);
    setLastMsg(`Mood switched → ${meta.label}`);
  }, []);

  const glConfig = useMemo(
    () => ({
      antialias: true,
      alpha: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.04,
    }),
    []
  );

  const isDual = viewMode === 'v62d-vs-v62e' || viewMode === 'v62c-vs-v62d' || viewMode === 'v62-vs-v62c' || viewMode === 'v63f-vs-v63d' || viewMode === 'v62-vs-v63d' || viewMode === 'v62-vs-v63f';
  const showProc = viewMode === 'procedural';
  const showMeshy = viewMode === 'meshy';
  const showV6 = false;
  const showV62 = viewMode === 'v62-vs-v62c' || viewMode === 'v62-vs-v63d' || viewMode === 'v62-vs-v63f' || viewMode === 'v62';
  const showV62C = viewMode === 'v62c-vs-v62d' || viewMode === 'v62-vs-v62c' || viewMode === 'v62c';
  const showV62D = viewMode === 'v62d-vs-v62e' || viewMode === 'v62c-vs-v62d';
  const showV62E = viewMode === 'v62d-vs-v62e';
  const showV63 = false;
  const showV63F = viewMode === 'v63f-vs-v63d' || viewMode === 'v62-vs-v63f' || viewMode === 'v63f';
  const showV63D = viewMode === 'v63f-vs-v63d' || viewMode === 'v62-vs-v63d' || viewMode === 'v63d';
  const procX = 0;
  const meshyX = 0;
  const v6X = 0;
  const v62X = isDual ? -1.16 : 0;
  const v62cX = viewMode === 'v62c-vs-v62d' ? -1.16 : viewMode === 'v62-vs-v62c' ? 1.16 : 0;
  const v62dX = viewMode === 'v62d-vs-v62e' ? -1.16 : viewMode === 'v62c-vs-v62d' ? 1.16 : 0;
  const v62eX = viewMode === 'v62d-vs-v62e' ? 1.16 : 0;
  const v63X = 0;
  const v63fX = viewMode === 'v63f-vs-v63d' ? -1.16 : viewMode === 'v62-vs-v63f' ? 1.16 : 0;
  const v63dX = viewMode === 'v63f-vs-v63d' || viewMode === 'v62-vs-v63d' ? 1.16 : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-gradient-to-b from-[#d8eefb] via-[#c7e5f8] to-[#dff0fb] text-lumi-navy">
      {/* Top Dev Header */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="glass-pill pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold">
            <a
              href="/"
              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-lumi-navy hover:bg-lumi-navy hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              App
            </a>
            <span className="inline-flex items-center gap-1 text-lumi-accentDeep">
              <Sparkles className="h-3.5 w-3.5" />
              PHASE 6.3D FIX
            </span>
          </div>

          <div className="glass-pill pointer-events-auto flex flex-wrap items-center gap-1 rounded-full p-1">
            {([
              { id: 'v62d-vs-v62e', label: 'v6.2d vs v6.2e' },
              { id: 'v62c-vs-v62d', label: 'v6.2c vs v6.2d' },
              { id: 'v62-vs-v62c', label: 'v6.2 vs v6.2c' },
              { id: 'v63f-vs-v63d', label: 'v6.3F vs v6.3D' },
              { id: 'v62', label: 'Meshy v6.2' },
              { id: 'meshy', label: 'Meshy v5.3' },
              { id: 'procedural', label: 'Proc v2.1' },
            ] as Array<{ id: ViewMode; label: string }>).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setViewMode(item.id);
                  const dual = item.id === 'v62d-vs-v62e' || item.id === 'v62c-vs-v62d' || item.id === 'v62-vs-v62c' || item.id === 'v63f-vs-v63d' || item.id === 'v62-vs-v63d' || item.id === 'v62-vs-v63f';
                  setCamPreset({ id: Date.now(), pos: [0, 0.35, dual ? 5.2 : 4.2], target: [0, 0, 0] });
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === item.id ? 'bg-lumi-navy text-white' : 'text-lumi-navySoft hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <span className="mx-0.5 h-4 w-px bg-lumi-navy/15" />
            {[
              { label: 'Front', y: 0 },
              { label: '3/4', y: -0.62 },
              { label: 'Side', y: -Math.PI * 0.5 },
              { label: 'Back', y: Math.PI },
            ].map((ang) => (
              <button
                key={ang.label}
                type="button"
                onClick={() => {
                  setTurnY(ang.y);
                  setCamPreset({ id: Date.now(), pos: [0, 0.35, isDual ? 5.2 : 4.2], target: [0, 0, 0] });
                }}
                className="rounded-full px-2 py-1 text-[11px] font-semibold text-lumi-navySoft transition hover:bg-white hover:text-lumi-navy"
              >
                {ang.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setViewMode('v63d');
                setTurnY(0);
                setCamPreset({ id: Date.now(), pos: [0.1, 0.38, 2.05], target: [0.05, 0.34, 0.25] });
              }}
              className="rounded-full bg-lumi-accent/15 px-2.5 py-1 text-[11px] font-bold text-lumi-accentDeep hover:bg-lumi-accent hover:text-white"
            >
              Face Close-up
            </button>
            <button
              type="button"
              onClick={() => {
                setTurnY(0);
                setCamPreset({ id: Date.now(), pos: [0, 0.35, isDual ? 5.2 : 4.2], target: [0, 0, 0] });
              }}
              title="Reset view"
              className="flex h-6 w-6 items-center justify-center rounded-full text-lumi-navySoft hover:bg-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Non-overlapping column badges */}
        <div className="mx-auto flex w-full max-w-4xl justify-around px-2">
          {showProc && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              Procedural v2.1 · Shell Fur
            </div>
          )}
          {showMeshy && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              Meshy v5.3 (Rollback) · {meshyStats.triangles.toLocaleString()} tris
            </div>
          )}
          {showV6 && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              Meshy v6.1 (Before) · {v6Stats.triangles.toLocaleString()} tris
            </div>
          )}
          {showV62 && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              Meshy v6.2 (Before) · {v62Stats.triangles.toLocaleString()} tris
            </div>
          )}
          {showV63 && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              Meshy v6.3 (Rollback) · {v63Stats.triangles.toLocaleString()} tris
            </div>
          )}
          {showV63F && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-navy sm:text-[11px]">
              v6.3 Final (Before) · {v63fStats.triangles.toLocaleString()} tris
            </div>
          )}
          {showV63D && (
            <div className="glass-pill rounded-full px-3 py-1 text-[10px] font-bold text-lumi-accentDeep sm:text-[11px]">
              v6.3D (No Stump) · {v63dStats.triangles.toLocaleString()} tris
            </div>
          )}
        </div>
      </div>

      {/* 3D Canvas */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.35, 5.2], fov: 36, near: 0.1, far: 40 }}
        gl={glConfig}
        style={{ background: 'transparent' }}
      >
        <hemisphereLight args={['#F5FBFF', '#C4E1F7', 1.15]} />
        <directionalLight
          position={[3.6, 5.2, 4.4]}
          intensity={1.6}
          color="#FFF6EC"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <directionalLight position={[-4.2, 2.2, 2.4]} intensity={0.78} color="#9ED4F8" />
        <directionalLight position={[-1.4, 3.8, -4.5]} intensity={1.15} color="#FFFFFF" />
        <pointLight position={[0.4, -0.35, 2.2]} intensity={0.45} distance={7} color="#FFDCE8" />

        <Environment resolution={128} frames={1}>
          <Lightformer form="circle" intensity={2.5} position={[3, 4, 4]} scale={3.5} color="#FFFBF4" />
          <Lightformer form="ring" intensity={1.3} position={[-3, 2, 2]} scale={4} color="#CFEAFF" />
          <Lightformer form="rect" intensity={1.7} position={[0, 5, -3]} scale={[10, 4, 1]} color="#FFFFFF" />
        </Environment>

        <Suspense fallback={null}>
          {showProc && (
            <TurntableGroup targetRotY={turnY} position={[procX, -0.95, 0]}>
              <LumiModel
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                scrollRef={scrollRef}
                reducedMotion={false}
                onZoneClick={(z) => triggerZone('Procedural', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Procedural', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showMeshy && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[meshyX, -0.95, 0]}>
              <LumiMeshyHybridModel
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setMeshyStats}
                onZoneClick={(z) => triggerZone('Meshy v5.3', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v5.3', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV6 && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v6X, -0.95, 0]}>
              <LumiMeshyV6Model
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setV6Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.1', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.1', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV62 && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v62X, -0.95, 0]}>
              <LumiMeshyV62Model
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setV62Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.2', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.2', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV62C && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v62cX, -0.95, 0]}>
              <LumiMeshyV62Model
                modelUrl="/models/lumi-meshy-v62c.glb"
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setV62Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.2c', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.2c', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV62D && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v62dX, -0.95, 0]}>
              <LumiMeshyV62Model
                modelUrl="/models/lumi-meshy-v62d.glb"
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setV62Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.2d', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.2d', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV62E && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v62eX, -0.95, 0]}>
              <LumiMeshyV62Model
                modelUrl="/models/lumi-meshy-v62e.glb"
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                onStats={setV62Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.2e', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.2e', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV63 && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v63X, -0.95, 0]}>
              <LumiMeshyV63Model
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                forceWaveHold={holdWave}
                onStats={setV63Stats}
                onZoneClick={(z) => triggerZone('Meshy v6.3', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.3', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV63F && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v63fX, -0.95, 0]}>
              <LumiMeshyV63FinalModel
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                forceWaveHold={holdWave}
                onStats={setV63fStats}
                onZoneClick={(z) => triggerZone('Meshy v6.3 Final', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.3 Final', zone: z } : null)}
              />
            </TurntableGroup>
          )}

          {showV63D && (
            <TurntableGroup targetRotY={turnY - 0.14} position={[v63dX, -0.95, 0]}>
              <LumiMeshyV63DModel
                mood={mood}
                activeAction={activeAction}
                actionStartedAt={actionStartedAt}
                actionDuration={actionDuration}
                pointerRef={pointerRef}
                reducedMotion={false}
                forceWaveHold={holdWave}
                onStats={setV63dStats}
                onZoneClick={(z) => triggerZone('Meshy v6.3D', z)}
                onZoneHover={(z) => setHoveredZone(z ? { side: 'Meshy v6.3D', zone: z } : null)}
              />
            </TurntableGroup>
          )}
        </Suspense>

        <ContactShadows
          position={[0, -0.94, 0]}
          opacity={0.34}
          scale={7.2}
          blur={2.3}
          far={3.0}
          color="#5F8DB5"
          frames={1}
        />

        <OrbitControls ref={controlsRef as never} enablePan={false} minDistance={1.5} maxDistance={9.5} target={[0, 0, 0]} />
        <CameraPresetHelper preset={camPreset} controlsRef={controlsRef} focusX={0} />
      </Canvas>

      {/* Bottom Interactive Moods & Animations */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-3">
        <div className="glass-pill pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-full px-2.5 py-1.5">
          {MOODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => triggerMood(m)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                mood === m ? 'bg-lumi-accentDeep text-white' : 'text-lumi-navySoft hover:bg-white'
              }`}
            >
              {MOOD_META[m].label}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-lumi-navy/15" />
          <button
            type="button"
            onClick={() => triggerAction('boop', 'Blink', '😌', 'Smooth eyelid blink & reopen (no black stripe!).', 0.9)}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Blink
          </button>
          <button
            type="button"
            onClick={() => triggerAction('pawWave', 'Wink / Wave', '😉', 'Articulated Blender front paw wave showing 4 pink toe beans + palm pad!', 3.2)}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Wink / Wave
          </button>
          <button
            type="button"
            onClick={() => {
              setHoldWave((prev) => {
                const next = !prev;
                setLastMsg(next ? '🐾 Hold Wave ON — inspect 4 pink toe beans & central palm pad!' : '🐾 Hold Wave OFF — returning paw smoothly to seated rest.');
                return next;
              });
            }}
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              holdWave ? 'bg-[#F088A6] text-white' : 'bg-white/80 text-lumi-navy hover:bg-[#F4A6BA] hover:text-white'
            }`}
          >
            {holdWave ? 'Release Paw' : 'Hold Wave'}
          </button>
          <button
            type="button"
            onClick={() => triggerZone('Both', 'nose')}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Boop Nose
          </button>
          <button
            type="button"
            onClick={() => {
              setMood('friendly');
              triggerAction('happy', 'Happy / Pat', '😊', 'Crescent ^ ^ smile eyes over matte cream closed lids!', 3.2);
            }}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Happy / Pat
          </button>
          <button
            type="button"
            onClick={() => triggerAction('curious', 'Head Tilt', '🧐', 'Real GPU neck-pivot head tilt & ear perk!')}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Head Tilt
          </button>
          <button
            type="button"
            onClick={() => triggerAction('stretch', 'Stretch', '☁️', 'Cozy stretch & soft squint.', 2.6)}
            className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-lumi-navy hover:bg-lumi-navy hover:text-white"
          >
            Stretch
          </button>
        </div>

        <div className="glass-pill flex flex-wrap items-center justify-center gap-2.5 rounded-full px-3.5 py-1 text-[11px] font-medium text-lumi-navy">
          <span>{lastMsg}</span>
          {hoveredZone && (
            <span className="rounded-full bg-lumi-accent/15 px-2 py-0.5 font-semibold text-lumi-accentDeep">
              Hover: {hoveredZone.side} · {hoveredZone.zone}
            </span>
          )}
          <span className="rounded-full bg-lumi-navy/10 px-2 py-0.5 font-mono text-[10px] font-bold">
            {fps} FPS
          </span>
        </div>
      </div>
    </div>
  );
};

export default MeshyComparePreview;
