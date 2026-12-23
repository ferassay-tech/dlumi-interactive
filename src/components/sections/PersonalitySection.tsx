import React from 'react';
import { MOOD_META, type LumiMood } from '../../types/lumi';
import { Sparkles } from 'lucide-react';

interface PersonalitySectionProps {
  activeMood: LumiMood;
  onSelectMood: (mood: LumiMood) => void;
}

const PERSONALITY_CARDS: Array<{
  mood: Extract<LumiMood, 'curious' | 'playful' | 'sleepy' | 'friendly'>;
}> = [
  { mood: 'curious' },
  { mood: 'playful' },
  { mood: 'sleepy' },
  { mood: 'friendly' },
];

export const PersonalitySection: React.FC<PersonalitySectionProps> = ({
  activeMood,
  onSelectMood,
}) => {
  return (
    <section
      id="personality"
      className="relative flex min-h-[100svh] w-full items-center px-5 py-24 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-12">
        {/* Left editorial mood cards synced live with 3D Lumi */}
        <div className="reveal-up pointer-events-auto relative z-20 flex flex-col gap-5 md:col-span-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lumi-accentDeep">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Living Expressions</span>
            </div>

            <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-lumi-navy sm:text-4xl lg:text-5xl">
              Four moods.
              <br />
              <span className="text-lumi-accentDeep">Infinite charm.</span>
            </h2>

            <p className="max-w-lg text-base leading-relaxed text-lumi-navySoft sm:text-lg">
              Select a mood below to shift Lumi’s posture, eyelids, ears, breathing rhythm, and tail physics seamlessly in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {PERSONALITY_CARDS.map(({ mood }) => {
              const meta = MOOD_META[mood];
              const isSelected = activeMood === mood;
              return (
                <button
                  key={mood}
                  type="button"
                  onClick={() => onSelectMood(mood)}
                  className={`glass-panel glass-card-hover group flex flex-col items-start gap-4 rounded-4xl p-5 text-left ${
                    isSelected
                      ? 'ring-2 ring-lumi-accent ring-offset-2 ring-offset-[#EAF5FA]'
                      : ''
                  }`}
                >
                  <div className="flex w-full items-center gap-3.5">
                    {/* Original generated expression sheet quadrant portrait */}
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-white shadow-sm">
                      <img
                        src="/images/lumi-expressions.jpg"
                        alt={`Lumi ${meta.label} expression`}
                        className="h-[200%] w-[200%] max-w-none transition-transform duration-500 group-hover:scale-105"
                        style={{
                          transform:
                            mood === 'curious'
                              ? 'translate(0%, 0%)'
                              : mood === 'playful'
                              ? 'translate(-50%, 0%)'
                              : mood === 'sleepy'
                              ? 'translate(0%, -50%)'
                              : 'translate(-50%, -50%)',
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-extrabold text-lumi-navy">
                          {meta.label}
                        </h3>
                        <span
                          className={`h-2.5 w-2.5 rounded-full transition-transform ${
                            isSelected ? 'scale-125' : 'opacity-45 group-hover:opacity-90'
                          }`}
                          style={{ backgroundColor: meta.accent }}
                        />
                      </div>
                      <span
                        className="mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-lumi-navy"
                        style={{ backgroundColor: meta.badgeBg }}
                      >
                        {meta.trait}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-lumi-navySoft sm:text-[13px]">
                    {meta.description}
                  </p>

                  <span className="mt-auto text-xs font-bold text-lumi-accentDeep">
                    {isSelected ? 'Active right now ●' : 'Preview live →'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Open stage column for Lumi (desktop right) */}
        <div
          className="pointer-events-none h-[34svh] min-h-[220px] md:col-span-6 md:h-[68svh] lg:col-span-6"
          aria-hidden="true"
        />
      </div>
    </section>
  );
};
