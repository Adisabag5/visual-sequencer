import { STEP_COUNT, TRACK_COUNT } from './constants';
import { Kit, KitSlot, Step, Track, VoiceId } from './models';
import { VOICE_LIBRARY } from './voice-library';

/**
 * Track factories. A track's name and category are always derived from its
 * voice (via the voice library) — never set by hand.
 */

function emptySteps(): Step[] {
  return Array.from({ length: STEP_COUNT }, () => ({ on: false, pitch: 0 }));
}

/** Build a track for a voice. Steps come from a 0/1 kit pattern, or all-off. */
export function createTrack(voice: VoiceId, vol: number, pattern?: readonly number[]): Track {
  return {
    voice,
    name: VOICE_LIBRARY[voice].name,
    category: VOICE_LIBRARY[voice].category,
    steps: pattern
      ? pattern.slice(0, STEP_COUNT).map((on) => ({ on: !!on, pitch: 0 }))
      : emptySteps(),
    vol,
    muted: false,
    soloed: false,
  };
}

/** Build all tracks from a kit's slots (used by loadKit). */
export function tracksFromKit(kit: Kit): Track[] {
  return kit.slots
    .slice(0, TRACK_COUNT)
    .map((slot: KitSlot) => createTrack(slot.voice, slot.vol, slot.pattern));
}
