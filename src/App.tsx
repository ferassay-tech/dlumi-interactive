import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LumiController } from './components/character/LumiController';
import { createActionFeedback, createZoneFeedback } from './components/character/InteractionZones';
import { Navbar } from './components/navigation/Navbar';
import { HeroSection } from './components/sections/HeroSection';
import { InteractSection } from './components/sections/InteractSection';
import { PersonalitySection } from './components/sections/PersonalitySection';
import { DiscoverSection } from './components/sections/DiscoverSection';
import { FooterSection } from './components/sections/FooterSection';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { ReactionBadge } from './components/ui/ReactionBadge';
import { usePointerTracking } from './hooks/usePointerTracking';
import { useScrollChoreography } from './hooks/useScrollChoreography';
import { useReducedMotion } from './hooks/useReducedMotion';
import { lumiAudio } from './utils/audioChime';
import {
  MOOD_META,
  type LumiAction,
  type LumiFeedbackEvent,
  type LumiMood,
  type LumiTouchZone,
} from './types/lumi';

gsap.registerPlugin(ScrollTrigger);

// Development-only lazy gate for the experimental side-by-side Meshy preview (`/?compare=meshy`).
// Never rendered in production builds or when `?compare=meshy` is absent.
const MeshyComparePreview = import.meta.env.DEV
  ? React.lazy(() => import('./components/experimental/MeshyComparePreview'))
  : null;

export function App() {
  const isCompareMode =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('compare') === 'meshy';

  if (isCompareMode && MeshyComparePreview) {
    return (
      <React.Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-[#EAF5FA] text-sm font-semibold text-lumi-navy">
            Loading Meshy comparison preview...
          </div>
        }
      >
        <MeshyComparePreview />
      </React.Suspense>
    );
  }

  return <LumiMainApp />;
}

function LumiMainApp() {
  const pointerRef = usePointerTracking();
  const { scrollRef, activeSection } = useScrollChoreography();
  const [reducedMotion, setReducedMotion] = useReducedMotion();

  const [sceneReady, setSceneReady] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [mood, setMood] = useState<LumiMood>('neutral');
  const [activeAction, setActiveAction] = useState<LumiAction>('idle');
  const [actionStartedAt, setActionStartedAt] = useState<number>(0);
  const [actionDuration, setActionDuration] = useState<number>(0);
  const [hoveredZone, setHoveredZone] = useState<LumiTouchZone | null>(null);
  const [lastZone, setLastZone] = useState<LumiTouchZone | null>(null);
  const [interactionCount, setInteractionCount] = useState<number>(0);
  const [feedback, setFeedback] = useState<LumiFeedbackEvent | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [turnOffset, setTurnOffset] = useState<number>(0);

  const feedbackTimerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  // Graceful loading veil dismissal (never sticks forever even on slow GPUs)
  useEffect(() => {
    const minTimer = window.setTimeout(() => {
      if (sceneReady) setShowLoader(false);
    }, 520);
    const maxTimer = window.setTimeout(() => {
      setShowLoader(false);
    }, 2600);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [sceneReady]);

  // GSAP entrance & scroll-triggered reveal animations
  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger > *', {
        y: 24,
        opacity: 0,
        duration: 0.85,
        stagger: 0.08,
        ease: 'power3.out',
        delay: 0.35,
        clearProps: 'transform,opacity',
      });

      gsap.utils.toArray<HTMLElement>('.reveal-up').forEach((el) => {
        gsap.from(el, {
          y: 34,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const showToast = useCallback((ev: LumiFeedbackEvent) => {
    setFeedback(ev);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 3200);
  }, []);

  const triggerZone = useCallback(
    (zone: LumiTouchZone) => {
      const { event, duration } = createZoneFeedback(zone);
      setActiveAction(event.action);
      setActionStartedAt(performance.now());
      setActionDuration(duration);
      setLastZone(zone);
      setInteractionCount((c) => c + 1);
      showToast(event);
    },
    [showToast]
  );

  const triggerAction = useCallback(
    (action: LumiAction, label: string, emoji: string, message: string) => {
      const ev = createActionFeedback(action, label, emoji, message);
      setActiveAction(action);
      setActionStartedAt(performance.now());
      setActionDuration(
        action === 'sleep'
          ? 5.5
          : action === 'stretch'
          ? 2.8
          : action === 'lookAround'
          ? 2.6
          : action === 'doubleBlink'
          ? 0.78
          : action === 'blink'
          ? 0.45
          : 2.2
      );
      setInteractionCount((c) => c + 1);
      showToast(ev);
    },
    [showToast]
  );

  const handleSelectMood = useCallback(
    (nextMood: LumiMood) => {
      setMood(nextMood);
      const meta = MOOD_META[nextMood];
      setActiveAction(meta.action);
      setActionStartedAt(performance.now());
      setActionDuration(nextMood === 'sleepy' ? 6.0 : 2.2);
      setInteractionCount((c) => c + 1);
      showToast(
        createActionFeedback(
          meta.action,
          `${meta.label} Mood`,
          nextMood === 'playful'
            ? '🎀'
            : nextMood === 'sleepy'
            ? '🌙'
            : nextMood === 'friendly'
            ? '💙'
            : '✨',
          meta.tagline
        )
      );
    },
    [showToast]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      lumiAudio.setEnabled(next);
      if (next) lumiAudio.playChirp('happy');
      return next;
    });
  }, []);

  const handlePlayClick = useCallback(() => {
    const el = document.getElementById('interact');
    el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    triggerZone('pawRight');
  }, [reducedMotion, triggerZone]);

  const handleExploreClick = useCallback(() => {
    const el = document.getElementById('discover');
    el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  return (
    <div ref={rootRef} className="relative min-h-screen w-full overflow-x-clip">
      {/* Loading entrance veil */}
      <LoadingScreen visible={showLoader} />

      {/* Atmospheric layered sky background */}
      <div className="hero-radial-backdrop pointer-events-none fixed inset-0 -z-20" aria-hidden="true" />

      {/* Subtle ambient frosted CSS orbs */}
      <div
        aria-hidden="true"
        className="ambient-orb animate-floatSlow fixed -left-24 top-28 -z-10 h-72 w-72 opacity-60 sm:h-96 sm:w-96"
      />
      <div
        aria-hidden="true"
        className="ambient-orb animate-floatMed fixed -right-16 bottom-24 -z-10 h-60 w-60 opacity-55 sm:h-80 sm:w-80"
      />

      {/* Persistent full-viewport interactive 3D Lumi stage */}
      <div
        className={`fixed inset-0 z-10 transition-opacity duration-700 ${
          activeSection === 'discover' || activeSection === 'footer'
            ? 'pointer-events-none opacity-0'
            : 'pointer-events-auto opacity-100'
        }`}
      >
        <LumiController
          mood={mood}
          activeAction={activeAction}
          actionStartedAt={actionStartedAt}
          actionDuration={actionDuration}
          pointerRef={pointerRef}
          scrollRef={scrollRef}
          reducedMotion={reducedMotion}
          turnOffset={turnOffset}
          onZoneClick={triggerZone}
          onZoneHover={setHoveredZone}
          onReady={handleSceneReady}
        />
      </div>

      {/* Top minimal floating glass navigation */}
      <Navbar
        activeSection={activeSection}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        reducedMotion={reducedMotion}
        onToggleMotion={() => setReducedMotion(!reducedMotion)}
      />

      {/* Scrollable storytelling website sections */}
      <main className="pointer-events-none relative z-20">
        <HeroSection
          onPlayClick={handlePlayClick}
          onExploreClick={handleExploreClick}
          onRotate={(delta) => setTurnOffset((t) => t + delta)}
          onResetRotation={() => setTurnOffset(0)}
          reducedMotion={reducedMotion}
        />

        <InteractSection
          onTriggerZone={triggerZone}
          onTriggerAction={triggerAction}
          interactionCount={interactionCount}
          lastZone={lastZone}
        />

        <PersonalitySection activeMood={mood} onSelectMood={handleSelectMood} />

        <div className="pointer-events-auto">
          <DiscoverSection />
          <FooterSection />
        </div>
      </main>

      {/* Live raycast hover & click micro-feedback pill */}
      <ReactionBadge
        feedback={feedback}
        hoveredZone={hoveredZone}
        interactionCount={interactionCount}
      />
    </div>
  );
}

export default App;
