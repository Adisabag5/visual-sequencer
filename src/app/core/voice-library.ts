import { Category, VoiceDef, VoiceId } from './models';

/** Category display labels (the voice picker's groups). */
export const CATEGORY_LABELS: Record<Category, string> = {
  low: 'Low end',
  tonal: 'Bass / tonal',
  snare: 'Snare family',
  hat: 'Hats / cymbals',
  perc: 'Toms / perc',
  fx: 'FX / texture',
};

/** Display order of the categories. */
export const CATEGORY_ORDER: readonly Category[] = ['low', 'tonal', 'snare', 'hat', 'perc', 'fx'];

/** The voice library: every voice, id → display name + category. */
export const VOICE_LIBRARY: Record<VoiceId, VoiceDef> = {
  kick: { name: 'Kick', category: 'low' },
  punch: { name: 'Punch Kick', category: 'low' },
  eight08: { name: '808 Kick', category: 'low' },
  sub: { name: 'Sub Bass', category: 'tonal' },
  synthbass: { name: 'Synth Bass', category: 'tonal' },
  pluck: { name: 'Pluck', category: 'tonal' },
  stab: { name: 'Synth Stab', category: 'tonal' },
  bell: { name: 'Bell', category: 'tonal' },
  marimba: { name: 'Marimba', category: 'tonal' },
  snare: { name: 'Snare', category: 'snare' },
  clap: { name: 'Clap', category: 'snare' },
  rimshot: { name: 'Rimshot', category: 'snare' },
  brush: { name: 'Brush Snare', category: 'snare' },
  hatC: { name: 'Closed Hat', category: 'hat' },
  hatO: { name: 'Open Hat', category: 'hat' },
  shaker: { name: 'Shaker', category: 'hat' },
  ride: { name: 'Ride', category: 'hat' },
  crash: { name: 'Crash', category: 'hat' },
  tamb: { name: 'Tambourine', category: 'hat' },
  lowtom: { name: 'Low Tom', category: 'perc' },
  midtom: { name: 'Mid Tom', category: 'perc' },
  conga: { name: 'Conga', category: 'perc' },
  bongo: { name: 'Bongo', category: 'perc' },
  cowbell: { name: 'Cowbell', category: 'perc' },
  clave: { name: 'Clave', category: 'perc' },
  woodblock: { name: 'Woodblock', category: 'perc' },
  zap: { name: 'Zap', category: 'fx' },
  blip: { name: 'Blip', category: 'fx' },
  sweep: { name: 'Noise Sweep', category: 'fx' },
  vinyl: { name: 'Vinyl Crackle', category: 'fx' },
};

/** All voice ids, in library order. */
export const VOICE_IDS = Object.keys(VOICE_LIBRARY) as readonly VoiceId[];

/** A voice's name and category, e.g. for a track: `voiceOf(track.voice).name`. */
export function voiceOf(voice: VoiceId): VoiceDef {
  return VOICE_LIBRARY[voice];
}

/** Validate an untrusted id (e.g. from a stale save). */
export function isVoiceId(id: unknown): id is VoiceId {
  return typeof id === 'string' && id in VOICE_LIBRARY;
}
