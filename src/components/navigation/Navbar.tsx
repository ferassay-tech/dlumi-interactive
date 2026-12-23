import React, { useState } from 'react';
import { Menu, Volume2, VolumeX, X, Sparkles } from 'lucide-react';
import type { LumiScrollState } from '../../types/lumi';

interface NavbarProps {
  activeSection: LumiScrollState['section'];
  soundEnabled: boolean;
  onToggleSound: () => void;
  reducedMotion: boolean;
  onToggleMotion: () => void;
}

const NAV_LINKS = [
  { id: 'hero', label: 'Home' },
  { id: 'interact', label: 'Interact' },
  { id: 'personality', label: 'Personality' },
  { id: 'discover', label: 'Discover' },
] as const;

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  soundEnabled,
  onToggleSound,
  reducedMotion,
  onToggleMotion,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const jumpTo = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6 md:px-8 md:pt-5">
      <nav
        className="glass-pill mx-auto flex max-w-6xl items-center justify-between rounded-full px-4 py-2.5 sm:px-5"
        aria-label="Primary navigation"
      >
        {/* Brand */}
        <button
          type="button"
          onClick={() => jumpTo('hero')}
          className="group flex items-center gap-2.5 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-lumi-accent"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-lumi-accent to-lumi-accentDeep text-white shadow-sm transition-transform duration-300 group-hover:scale-105">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="font-display text-base font-extrabold tracking-[0.14em] text-lumi-navy">
            LUMI
          </span>
        </button>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive =
              activeSection === item.id || (activeSection === 'footer' && item.id === 'discover');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpTo(item.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-lumi-navy text-white shadow-sm'
                    : 'text-lumi-navySoft hover:bg-white/75 hover:text-lumi-navy'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Right utility pills */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMotion}
            title={reducedMotion ? 'Enable full animations' : 'Reduce motion'}
            aria-pressed={reducedMotion}
            className={`hidden rounded-full px-3 py-1.5 text-xs font-semibold transition sm:inline-flex ${
              reducedMotion
                ? 'bg-lumi-accent/20 text-lumi-accentDeep'
                : 'bg-white/60 text-lumi-navySoft hover:bg-white hover:text-lumi-navy'
            }`}
          >
            {reducedMotion ? 'Calm Motion' : 'Motion On'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable playful sound effects'}
            aria-pressed={soundEnabled}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-lumi-navy transition hover:bg-white hover:text-lumi-accentDeep"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-lumi-navy md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu drawer */}
      {menuOpen && (
        <div className="glass-panel mx-auto mt-2.5 flex max-w-sm flex-col gap-1.5 rounded-3xl p-3 md:hidden">
          {NAV_LINKS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpTo(item.id)}
                className={`rounded-2xl px-4 py-2.5 text-left text-sm font-semibold transition ${
                  isActive
                    ? 'bg-lumi-navy text-white'
                    : 'text-lumi-navySoft hover:bg-white/70 hover:text-lumi-navy'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              onToggleMotion();
              setMenuOpen(false);
            }}
            className="mt-1 rounded-2xl bg-white/60 px-4 py-2.5 text-left text-xs font-semibold text-lumi-accentDeep"
          >
            {reducedMotion ? 'Motion: Calm (Tap to enable full)' : 'Motion: Full (Tap to reduce)'}
          </button>
        </div>
      )}
    </header>
  );
};
