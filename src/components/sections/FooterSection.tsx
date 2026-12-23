import React from 'react';
import { Sparkles, ArrowUp } from 'lucide-react';

export const FooterSection: React.FC = () => {
  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative z-20 px-5 pb-12 pt-8 sm:px-8 md:px-12 lg:px-16">
      <div className="glass-panel mx-auto flex max-w-6xl flex-col gap-8 rounded-5xl p-8 sm:p-10 md:flex-row md:items-center md:justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-lumi-accent to-lumi-accentDeep text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-[0.14em] text-lumi-navy">
              LUMI
            </span>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-lumi-navySoft">
            An original interactive 3D mascot experience crafted with React, Three.js, React Three Fiber, custom GLSL shaders, and GSAP.
          </p>
          <p className="text-xs text-lumi-navySoft/75">
            © 2026 LUMI Interactive. All original character assets &amp; source code included.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm font-semibold text-lumi-navySoft">
            <a href="#hero" className="transition hover:text-lumi-navy">
              Home
            </a>
            <a href="#interact" className="transition hover:text-lumi-navy">
              Interact
            </a>
            <a href="#personality" className="transition hover:text-lumi-navy">
              Personality
            </a>
            <a href="#discover" className="transition hover:text-lumi-navy">
              Discover
            </a>
            <a
              href="/models/lumi.glb"
              download="lumi.glb"
              className="text-lumi-accentDeep transition hover:text-lumi-navy"
            >
              lumi.glb
            </a>
          </nav>

          <button
            type="button"
            onClick={scrollTop}
            aria-label="Back to top"
            className="glass-pill flex h-10 w-10 items-center justify-center rounded-full text-lumi-navy transition hover:-translate-y-0.5 hover:bg-lumi-navy hover:text-white"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
};
