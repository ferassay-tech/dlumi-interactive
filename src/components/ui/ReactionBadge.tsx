import React from 'react';
import type { LumiFeedbackEvent, LumiTouchZone } from '../../types/lumi';
import { ZONE_LABELS } from '../character/InteractionZones';

interface ReactionBadgeProps {
  feedback: LumiFeedbackEvent | null;
  hoveredZone: LumiTouchZone | null;
  interactionCount: number;
}

/**
 * Floating playful micro-feedback pill reflecting live raycast hover zones & click reactions.
 */
export const ReactionBadge: React.FC<ReactionBadgeProps> = ({
  feedback,
  hoveredZone,
  interactionCount,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 px-4"
    >
      {hoveredZone && (
        <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-lumi-navy shadow-sm">
          <span className="h-2 w-2 rounded-full bg-lumi-accent" />
          <span>Tap to {ZONE_LABELS[hoveredZone].toLowerCase()}</span>
        </div>
      )}

      {feedback && (
        <div
          key={feedback.id}
          className="glass-pill flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium text-lumi-navy shadow-glass sm:text-sm"
        >
          <span className="text-base leading-none">{feedback.emoji}</span>
          <span className="font-semibold text-lumi-accentDeep">{feedback.label}</span>
          <span className="hidden text-lumi-navySoft sm:inline">· {feedback.message}</span>
          {interactionCount > 0 && (
            <span className="ml-1 rounded-full bg-lumi-accent/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-lumi-accentDeep">
              {interactionCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
