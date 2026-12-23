import React from 'react';

interface LoadingScreenProps {
  visible: boolean;
}

/**
 * Graceful airy sky-blue entrance veil shown briefly until Lumi's 3D rig initializes.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({ visible }) => {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#EAF5FA] transition-all duration-700 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div className="relative flex flex-col items-center gap-6">
        {/* Soft glowing concentric rings */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 animate-pulseSoft rounded-full bg-gradient-to-tr from-[#CDEBFA] to-white shadow-glass" />
          <svg
            viewBox="0 0 64 64"
            className="relative h-14 w-14 text-lumi-accentDeep"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M17 26 L20 11 L30 20 Q32 19 34 20 L44 11 L47 26 C52 30 53 38 49 45 C45 52 39 54 32 54 C25 54 19 52 15 45 C11 38 12 30 17 26 Z"
              fill="#FFFFFF"
              stroke="#5BA9E8"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="25" cy="34" r="3.6" fill="#2D8FEA" />
            <circle cx="39" cy="34" r="3.6" fill="#2D8FEA" />
            <circle cx="24" cy="32.7" r="1.2" fill="#FFFFFF" />
            <circle cx="38" cy="32.7" r="1.2" fill="#FFFFFF" />
            <path d="M29 40.5 Q32 43.5 35 40.5" stroke="#F29EB2" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <span className="font-display text-lg font-extrabold tracking-[0.2em] text-lumi-navy">
            LUMI
          </span>
          <span className="text-xs font-medium tracking-wide text-lumi-navySoft/80">
            Waking up your 3D companion...
          </span>
        </div>

        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/80 shadow-inner">
          <div className="animate-progress-sheen h-full w-1/2 rounded-full bg-gradient-to-r from-[#8CD0F9] via-[#5BA9E8] to-[#2C7DC4]" />
        </div>
      </div>
    </div>
  );
};
