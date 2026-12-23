export type LumiMood = 'neutral' | 'curious' | 'playful' | 'sleepy' | 'friendly';

export type LumiAction =
  | 'idle'
  | 'sit'
  | 'lookAround'
  | 'headTilt'
  | 'stretch'
  | 'happy'
  | 'curious'
  | 'playful'
  | 'sleep'
  | 'boop'
  | 'pawWave'
  | 'petHead'
  | 'bodyRoll'
  | 'blink'
  | 'doubleBlink'
  | 'cheekTurn';

export type LumiTouchZone =
  | 'eyeLeft'
  | 'eyeRight'
  | 'earLeft'
  | 'earRight'
  | 'cheekLeft'
  | 'cheekRight'
  | 'head'
  | 'nose'
  | 'belly'
  | 'body'
  | 'pawLeft'
  | 'pawRight'
  | 'ear'
  | 'tail';

export interface LumiFeedbackEvent {
  id: number;
  zone?: LumiTouchZone;
  action: LumiAction;
  label: string;
  emoji: string;
  message: string;
}

export interface LumiScrollState {
  /** Normalized full-page scroll progress [0..1] */
  progress: number;
  /** Active named section */
  section: 'hero' | 'interact' | 'personality' | 'discover' | 'footer';
  /** Normalized hero exit [0..1] */
  heroExit: number;
  /** Normalized interact section focus [0..1] */
  interactMix: number;
  /** Normalized personality section focus [0..1] */
  personalityMix: number;
  /** Normalized discover section focus [0..1] */
  discoverMix: number;
}

export interface LumiPointerState {
  /** Normalized device coords [-1..1] */
  x: number;
  y: number;
  /** Smoothed NDC coords */
  sx: number;
  sy: number;
  /** Distance from character center [0..1+] */
  distance: number;
  /** Whether pointer has interacted recently */
  active: boolean;
  /** Last activity timestamp (ms) */
  lastActiveAt: number;
  /** Is pointer hovering directly over Lumi */
  hoveringLumi: boolean;
  /** Currently hovered touch zone */
  hoveredZone: LumiTouchZone | null;
  /** Touch/pointer is currently pressed */
  isDown: boolean;
}

export interface LumiControllerState {
  mood: LumiMood;
  activeAction: LumiAction;
  actionStartedAt: number;
  actionDuration: number;
  reducedMotion: boolean;
  autoIdle: boolean;
  soundHintEnabled: boolean;
  lastZone: LumiTouchZone | null;
  interactionCount: number;
  purrIntensity: number;
}

export const MOOD_META: Record<
  LumiMood,
  {
    label: string;
    tagline: string;
    description: string;
    accent: string;
    badgeBg: string;
    action: LumiAction;
    trait: string;
  }
> = {
  curious: {
    label: 'Curious',
    tagline: 'Head tilted. Eyes wide open.',
    description:
      'Every movement catches Lumi’s gaze. Ears swivel forward, pupils widen slightly, and her head tilts with inquisitive charm.',
    accent: '#4A9EE6',
    badgeBg: 'rgba(91, 169, 232, 0.14)',
    action: 'curious',
    trait: 'Attentive Gaze',
  },
  playful: {
    label: 'Playful',
    tagline: 'Ready to pounce & say hi.',
    description:
      'A buoyant bounce, a cheeky wink, playful paw lean, and a briskly swishing plush tail invite you to play.',
    accent: '#F07FA0',
    badgeBg: 'rgba(243, 180, 196, 0.24)',
    action: 'playful',
    trait: 'Mischievous Energy',
  },
  sleepy: {
    label: 'Sleepy',
    tagline: 'Soft purrs and slow breaths.',
    description:
      'Eyelids drift heavy, breathing deepens into a cozy rhythm, ears relax gently outward, and her tail curls snugly around her paws.',
    accent: '#6E8BB5',
    badgeBg: 'rgba(110, 139, 181, 0.15)',
    action: 'sleep',
    trait: 'Cloud-Soft Calm',
  },
  friendly: {
    label: 'Friendly',
    tagline: 'Warm smiles and happy squints.',
    description:
      'Classic crescent cat smiles, a welcoming lean toward you, gentle purring pulses, and affectionate ear flicks.',
    accent: '#40B0C8',
    badgeBg: 'rgba(64, 176, 200, 0.15)',
    action: 'happy',
    trait: 'Pure Warmth',
  },
  neutral: {
    label: 'Calm',
    tagline: 'Relaxed, alert, and watching.',
    description:
      'Balanced seated poise with organic breathing, soft blinks, wandering glances, and subtle tail sways.',
    accent: '#5BA9E8',
    badgeBg: 'rgba(91, 169, 232, 0.12)',
    action: 'idle',
    trait: 'Living Presence',
  },
};
