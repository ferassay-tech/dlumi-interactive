import React from 'react';
import { ArrowDownRight, Play, RotateCcw, RotateCw, Sparkles } from 'lucide-react';

interface HeroSectionProps {
  onPlayClick: () => void;
  onExploreClick: () => void;
  onRotate: (delta: number) => void;
  onResetRotation: () => void;
  reducedMotion: boolean;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onPlayClick,
  onExploreClick,
  onRotate,
  onResetRotation,
}) => {
  return (
    <section
      id="hero"
      className="relative flex min-h-[100svh] w-full flex-col justify-between px-5 pb-6 pt-20 sm:px-8 md:justify-center md:px-12 md:py-28 lg:px-16"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-4 md:grid-cols-12 md:gap-8">
        {/* Left editorial typography column */}
        <div className="hero-stagger pointer-events-auto relative z-20 flex flex-col items-start gap-3.5 md:col-span-6 md:gap-6 lg:col-span-5">
          <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lumi-accentDeep">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive 3D Mascot</span>
          </div>

          <div className="space-y-2 md:space-y-4">
            <h1 className="font-display text-[clamp(2.65rem,7.2vw,5.75rem)] font-extrabold leading-[0.94] tracking-[-0.035em] text-lumi-navy">
              MEET{' '}
              <span className="bg-gradient-to-br from-[#142D42] via-[#2C7DC4] to-[#5BA9E8] bg-clip-text text-transparent">
                LUMI.
              </span>
            </h1>

            <p className="max-w-md text-base font-medium leading-relaxed text-lumi-navySoft sm:text-xl">
              A little curiosity. A whole lot of personality.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5 md:gap-3 md:pt-1">
            <button
              type="button"
              onClick={onPlayClick}
              className="group inline-flex items-center gap-2 rounded-full bg-lumi-navy px-5 py-2.5 text-xs font-bold tracking-[0.06em] text-white shadow-glass transition-all duration-300 hover:-translate-y-0.5 hover:bg-lumi-accentDeep hover:shadow-glow active:translate-y-0 md:gap-2.5 md:px-6 md:py-3.5 md:text-sm"
            >
              <Play className="h-3.5 w-3.5 fill-current transition-transform duration-300 group-hover:scale-110 md:h-4 md:w-4" />
              <span>PLAY WITH LUMI</span>
            </button>

            <button
              type="button"
              onClick={onExploreClick}
              className="glass-pill group inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold tracking-[0.05em] text-lumi-navy transition-all duration-300 hover:-translate-y-0.5 hover:bg-white md:px-6 md:py-3.5 md:text-sm"
            >
              <span>EXPLORE THE WORLD</span>
              <ArrowDownRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5 md:h-4 md:w-4" />
            </button>
          </div>

          {/* Subtle interactive 360° turntable controls */}
          <div className="flex flex-wrap items-center gap-2 pt-1 md:pt-3">
            <span className="mr-1 text-xs font-medium text-lumi-navySoft/80">
              Orbit view:
            </span>
            <button
              type="button"
              onClick={() => onRotate(-0.55)}
              aria-label="Rotate Lumi left"
              className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-lumi-navy transition hover:bg-white hover:text-lumi-accentDeep"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRotate(0.55)}
              aria-label="Rotate Lumi right"
              className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-lumi-navy transition hover:bg-white hover:text-lumi-accentDeep"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetRotation}
              className="glass-pill rounded-full px-3 py-1.5 text-[11px] font-semibold text-lumi-navySoft transition hover:bg-white hover:text-lumi-navy"
            >
              Front
            </button>
            <span className="hidden pl-2 text-xs text-lumi-navySoft/75 lg:inline">
              · Move cursor or click Lumi directly
            </span>
          </div>
        </div>

        {/* Open transparent stage column for Lumi 3D canvas */}
        <div
          className="pointer-events-none h-[46svh] min-h-[340px] md:col-span-6 md:h-[70svh] lg:col-span-7"
          aria-hidden="true"
        />
      </div>

      {/* Subtle scroll cue */}
      <div className="pointer-events-none relative z-10 hidden items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-lumi-navySoft/65 md:flex">
        <span className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-lumi-accent" />
        <span>Scroll to explore</span>
      </div>
    </section>
  );
};
