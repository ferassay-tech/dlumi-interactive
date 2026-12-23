import React from 'react';
import { Eye, Hand, MousePointer2, Sparkles, Heart, Compass, Wind, Moon, Smile } from 'lucide-react';
import type { LumiAction, LumiTouchZone } from '../../types/lumi';

interface InteractSectionProps {
  onTriggerZone: (zone: LumiTouchZone) => void;
  onTriggerAction: (action: LumiAction, label: string, emoji: string, message: string) => void;
  interactionCount: number;
  lastZone: LumiTouchZone | null;
}

const TOUCH_POINTS: Array<{
  zone: LumiTouchZone;
  title: string;
  hint: string;
  emoji: string;
}> = [
  { zone: 'eyeLeft', title: 'Blink Eyes', hint: 'Soft blink & double-blink', emoji: '👁️' },
  { zone: 'nose', title: 'Boop Nose', hint: 'Playful recoil & giggle', emoji: '💗' },
  { zone: 'ear', title: 'Tickle Ears', hint: 'Alternating ear twitch', emoji: '👀' },
  { zone: 'cheekLeft', title: 'Rub Cheeks', hint: 'Gentle affectionate nuzzle', emoji: '🌸' },
  { zone: 'head', title: 'Head Tilt', hint: 'Curious head tilt & purr', emoji: '✨' },
  { zone: 'belly', title: 'Stretch Belly', hint: 'Cozy plush stretch', emoji: '☁️' },
  { zone: 'pawRight', title: 'Tap Paw', hint: 'Playful paw bounce', emoji: '🐾' },
  { zone: 'tail', title: 'Swish Tail', hint: 'Lively stacked tail wag', emoji: '💫' },
];

const QUICK_ANIMATIONS: Array<{
  action: LumiAction;
  label: string;
  emoji: string;
  message: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { action: 'blink', label: 'Blink', emoji: '👁️', message: 'A gentle natural blink.', icon: Eye },
  { action: 'doubleBlink', label: 'Double Blink', emoji: '✨', message: 'Quick adorable double blink!', icon: Eye },
  { action: 'happy', label: 'Happy', emoji: '😊', message: 'Crescent eyes and joyful bounce!', icon: Smile },
  { action: 'curious', label: 'Curious', emoji: '🧐', message: 'Tilted head, wide sapphire eyes.', icon: Compass },
  { action: 'playful', label: 'Playful', emoji: '🎉', message: 'Cheeky wink and bouncy sway!', icon: Sparkles },
  { action: 'stretch', label: 'Stretch', emoji: '☁️', message: 'Long cozy kitten stretch.', icon: Wind },
  { action: 'lookAround', label: 'Look Around', emoji: '👀', message: 'Scanning her sky-blue world.', icon: Eye },
  { action: 'sleep', label: 'Rest', emoji: '🌙', message: 'Gentle slow breathing & nap time.', icon: Moon },
];

export const InteractSection: React.FC<InteractSectionProps> = ({
  onTriggerZone,
  onTriggerAction,
  interactionCount,
  lastZone,
}) => {
  return (
    <section
      id="interact"
      className="relative flex min-h-[100svh] w-full items-center px-5 py-24 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-12">
        {/* Open stage for Lumi (desktop left) */}
        <div
          className="pointer-events-none order-2 h-[34svh] min-h-[220px] md:order-1 md:col-span-6 md:h-[68svh] lg:col-span-6"
          aria-hidden="true"
        />

        {/* Right interactive guide card */}
        <div className="reveal-up pointer-events-auto order-1 relative z-20 flex flex-col gap-5 md:order-2 md:col-span-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lumi-accentDeep">
              <MousePointer2 className="h-3.5 w-3.5" />
              <span>Touch &amp; Gaze Engine</span>
            </div>

            <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-lumi-navy sm:text-4xl lg:text-5xl">
              Move your cursor.
              <br />
              <span className="text-lumi-accentDeep">Lumi is watching.</span>
            </h2>

            <p className="max-w-lg text-base leading-relaxed text-lumi-navySoft sm:text-lg">
              Give Lumi a little attention. Click to discover Lumi’s personality — every ear twitch, pupil dilation, and tail swish reacts in real time.
            </p>
          </div>

          {/* Raycast interaction cues */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass-panel rounded-3xl p-4">
              <Eye className="mb-2 h-5 w-5 text-lumi-accentDeep" />
              <p className="font-display text-sm font-bold text-lumi-navy">Eye &amp; Head Follow</p>
              <p className="mt-1 text-xs leading-relaxed text-lumi-navySoft">
                Smooth damped gaze with natural proximity pupil dilation.
              </p>
            </div>
            <div className="glass-panel rounded-3xl p-4">
              <Hand className="mb-2 h-5 w-5 text-lumi-accentDeep" />
              <p className="font-display text-sm font-bold text-lumi-navy">13 Touch Zones</p>
              <p className="mt-1 text-xs leading-relaxed text-lumi-navySoft">
                Eyes, ears, nose, cheeks, head, belly, body, paws &amp; tail react individually.
              </p>
            </div>
            <div className="glass-panel rounded-3xl p-4">
              <Heart className="mb-2 h-5 w-5 text-[#E5799A]" />
              <p className="font-display text-sm font-bold text-lumi-navy">
                {interactionCount} {interactionCount === 1 ? 'Interaction' : 'Interactions'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lumi-navySoft">
                Tap Lumi directly or choose a playful trigger below.
              </p>
            </div>
          </div>

          {/* Clickable touchpoint pills */}
          <div className="glass-panel rounded-4xl p-5 sm:p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-lumi-navySoft">
                Interactive Touchpoints
              </span>
              <span className="text-xs text-lumi-navySoft/75">Tap to trigger</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {TOUCH_POINTS.map((tp) => {
                const active = lastZone === tp.zone;
                return (
                  <button
                    key={tp.zone}
                    type="button"
                    onClick={() => onTriggerZone(tp.zone)}
                    className={`group flex flex-col items-start gap-1 rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ${
                      active
                        ? 'border-lumi-accent bg-white shadow-md'
                        : 'border-white/75 bg-white/55 hover:-translate-y-0.5 hover:border-lumi-accent/55 hover:bg-white/90'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-base leading-none">{tp.emoji}</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-lumi-accent/50 transition group-hover:bg-lumi-accent" />
                    </div>
                    <span className="font-display text-sm font-bold text-lumi-navy">
                      {tp.title}
                    </span>
                    <span className="text-[11px] leading-snug text-lumi-navySoft">
                      {tp.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Animation launcher strip */}
            <div className="mt-5 border-t border-lumi-navy/10 pt-4">
              <span className="mb-2.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-lumi-navySoft">
                Play Any Animation
              </span>
              <div className="flex flex-wrap gap-2">
                {QUICK_ANIMATIONS.map((anim) => {
                  const Icon = anim.icon;
                  return (
                    <button
                      key={anim.action}
                      type="button"
                      onClick={() =>
                        onTriggerAction(anim.action, anim.label, anim.emoji, anim.message)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-lumi-navy transition hover:border-lumi-accent hover:bg-lumi-navy hover:text-white"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{anim.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
