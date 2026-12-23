import type { LumiAction, LumiFeedbackEvent, LumiTouchZone } from '../../types/lumi';
import { lumiAudio } from '../../utils/audioChime';

interface ZoneReactionConfig {
  action: LumiAction;
  duration: number;
  label: string;
  emoji: string;
  messages: string[];
  sound: 'boop' | 'happy' | 'playful' | 'purr' | 'paw';
}

export const ZONE_REACTIONS: Record<LumiTouchZone, ZoneReactionConfig> = {
  eyeLeft: {
    action: 'blink',
    duration: 0.42,
    label: 'Eye Blink',
    emoji: '👁️',
    messages: ['Blink blink! Catching the light.', 'A soft little blink.', 'Bright sapphire eyes!'],
    sound: 'happy',
  },
  eyeRight: {
    action: 'blink',
    duration: 0.42,
    label: 'Eye Blink',
    emoji: '👁️',
    messages: ['Blink blink! Hi there.', 'Curious little blink.', 'Sparkling right back at you!'],
    sound: 'happy',
  },
  earLeft: {
    action: 'curious',
    duration: 1.15,
    label: 'Left Ear Twitch',
    emoji: '👀',
    messages: ['Left ear flick! Did you hear that?', 'Alert little ear twitch!', 'Lumi is listening closely.'],
    sound: 'playful',
  },
  earRight: {
    action: 'curious',
    duration: 1.15,
    label: 'Right Ear Twitch',
    emoji: '👀',
    messages: ['Right ear perked right up!', 'Tickly soft pink ear!', 'Caught a tiny sound!'],
    sound: 'playful',
  },
  ear: {
    action: 'curious',
    duration: 1.15,
    label: 'Ear Twitch',
    emoji: '👀',
    messages: ['Did you hear that?', 'Curious ears perked up!', 'Lumi is listening closely.'],
    sound: 'playful',
  },
  nose: {
    action: 'boop',
    duration: 1.35,
    label: 'Nose Boop!',
    emoji: '💗',
    messages: ['Boop! Instant giggle.', 'Hey! That tickles!', 'A tiny pink nose boop.'],
    sound: 'boop',
  },
  cheekLeft: {
    action: 'cheekTurn',
    duration: 1.3,
    label: 'Cheek Rub',
    emoji: '🌸',
    messages: ['Mmmm, soft cheek scritches!', 'Fluffy left cheek nuzzle.', 'Lumi leans right in!'],
    sound: 'purr',
  },
  cheekRight: {
    action: 'cheekTurn',
    duration: 1.3,
    label: 'Cheek Rub',
    emoji: '🌸',
    messages: ['Purrr... fluffy cheek rubs!', 'Sweet right cheek nuzzle.', 'So cozy and warm!'],
    sound: 'purr',
  },
  head: {
    action: 'headTilt',
    duration: 1.6,
    label: 'Head Tilt',
    emoji: '✨',
    messages: ['A gentle curious head tilt.', 'Purrr... gentle head pats!', 'So soft. So happy.'],
    sound: 'purr',
  },
  belly: {
    action: 'stretch',
    duration: 2.0,
    label: 'Belly Stretch',
    emoji: '☁️',
    messages: ['Biiig cozy cloud stretch!', 'Fluffy belly mode activated.', 'So plush and warm.'],
    sound: 'happy',
  },
  body: {
    action: 'happy',
    duration: 1.7,
    label: 'Cozy Purr',
    emoji: '💙',
    messages: ['Happy soft bounce!', 'Lumi loves the attention.', 'Warm gentle purrs!'],
    sound: 'purr',
  },
  pawLeft: {
    action: 'pawWave',
    duration: 1.45,
    label: 'Left Paw Tap!',
    emoji: '🐾',
    messages: ['Hi there, friend!', 'Soft left paw bounce!', 'Playful little left tap!'],
    sound: 'paw',
  },
  pawRight: {
    action: 'pawWave',
    duration: 1.45,
    label: 'Right Paw Tap!',
    emoji: '🐾',
    messages: ['Hello! Tap again to play.', 'Cute right paw lean!', 'Playful right paw boop!'],
    sound: 'paw',
  },
  tail: {
    action: 'playful',
    duration: 1.9,
    label: 'Tail Swish!',
    emoji: '💫',
    messages: ['Whoa — fluffy tail alert!', 'Swish swish! Play time!', 'Lumi is feeling mischievous.'],
    sound: 'playful',
  },
};

export const ZONE_LABELS: Record<LumiTouchZone, string> = {
  eyeLeft: 'Blink left eye',
  eyeRight: 'Blink right eye',
  earLeft: 'Twitch left ear',
  earRight: 'Twitch right ear',
  ear: 'Tickle ear',
  nose: 'Boop nose',
  cheekLeft: 'Rub left cheek',
  cheekRight: 'Rub right cheek',
  head: 'Pat head',
  belly: 'Stretch belly',
  body: 'Pet Lumi',
  pawLeft: 'Tap left paw',
  pawRight: 'Tap right paw',
  tail: 'Swish tail',
};

let feedbackSeq = 0;

export function createZoneFeedback(zone: LumiTouchZone): {
  event: LumiFeedbackEvent;
  duration: number;
} {
  const cfg = ZONE_REACTIONS[zone];
  const msg = cfg.messages[Math.floor(Math.random() * cfg.messages.length)];
  lumiAudio.playChirp(cfg.sound);

  return {
    duration: cfg.duration,
    event: {
      id: ++feedbackSeq,
      zone,
      action: cfg.action,
      label: cfg.label,
      emoji: cfg.emoji,
      message: msg,
    },
  };
}

export function createActionFeedback(
  action: LumiAction,
  label: string,
  emoji: string,
  message: string
): LumiFeedbackEvent {
  if (action === 'playful') lumiAudio.playChirp('playful');
  else if (action === 'boop') lumiAudio.playChirp('boop');
  else if (action === 'sleep') lumiAudio.playChirp('purr');
  else lumiAudio.playChirp('happy');

  return {
    id: ++feedbackSeq,
    action,
    label,
    emoji,
    message,
  };
}

/**
 * Walks up the raycast hit object tree to find the most specific tagged Lumi touch zone.
 */
export function resolveTouchZone(
  obj: { userData?: Record<string, unknown>; parent?: unknown } | null
): LumiTouchZone | null {
  let curr: { userData?: Record<string, unknown>; parent?: unknown } | null = obj;
  while (curr) {
    const zone = curr.userData?.touchZone;
    if (typeof zone === 'string' && zone in ZONE_REACTIONS) {
      return zone as LumiTouchZone;
    }
    curr = (curr.parent as { userData?: Record<string, unknown>; parent?: unknown } | null) ?? null;
  }
  return null;
}
