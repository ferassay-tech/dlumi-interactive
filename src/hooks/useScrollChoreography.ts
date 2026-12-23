import { useEffect, useRef, useState } from 'react';
import type { LumiScrollState } from '../types/lumi';

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * Tracks scroll choreography smoothly into a shared ref (zero per-frame React re-renders!)
 * plus exposes only the discrete active section label for navigation highlighting.
 */
export function useScrollChoreography() {
  const scrollRef = useRef<LumiScrollState>({
    progress: 0,
    section: 'hero',
    heroExit: 0,
    interactMix: 0,
    personalityMix: 0,
    discoverMix: 0,
  });

  const [activeSection, setActiveSection] = useState<LumiScrollState['section']>('hero');

  useEffect(() => {
    let rafId = 0;

    const compute = () => {
      const vh = Math.max(1, window.innerHeight);
      const scrollY = window.scrollY;
      const docHeight = Math.max(vh + 1, document.documentElement.scrollHeight - vh);
      const progress = Math.max(0, Math.min(1, scrollY / docHeight));

      // Section centers relative to viewport height
      const getMix = (id: string, fade = 0.55) => {
        const el = document.getElementById(id);
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - vh * 0.5) / vh;
        return 1 - smoothstep(0.18, fade + 0.35, dist);
      };

      const heroEl = document.getElementById('hero');
      let heroExit = 0;
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        heroExit = smoothstep(0.12, 0.78, -rect.top / vh);
      }

      const interactMix = getMix('interact', 0.45);
      const personalityMix = getMix('personality', 0.5);
      const discoverMix = Math.max(
        getMix('discover', 0.55),
        smoothstep(0.72, 0.92, progress)
      );

      let section: LumiScrollState['section'] = 'hero';
      if (discoverMix > 0.45) section = 'discover';
      else if (personalityMix > 0.45) section = 'personality';
      else if (interactMix > 0.42) section = 'interact';
      if (progress > 0.94) section = 'footer';

      const s = scrollRef.current;
      s.progress = progress;
      s.section = section;
      s.heroExit = heroExit;
      s.interactMix = interactMix;
      s.personalityMix = personalityMix;
      s.discoverMix = discoverMix;

      setActiveSection((prev) => (prev === section ? prev : section));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(compute);
    };

    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return { scrollRef, activeSection };
}
