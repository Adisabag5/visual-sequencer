import { DEFAULT_BPM, MAX_BPM, MIN_BPM, STEP_COUNT, TRACK_COUNT } from './constants';
import { createTrack } from './kit';
import { isKitId } from './kits';
import { KitId, Track, VoiceId } from './models';
import { clamp, clamp01, clampPitch } from './util';
import { isVoiceId } from './voice-library';

/**
 * The saved state (glossary): the one versioned format a pattern is kept in —
 * what auto-save writes to the browser and what a beat holds on the server. The
 * server stores it opaquely, so this file is the only place that knows its
 * shape, its versions and how to migrate them. Pure TypeScript, no Angular.
 */

/** A pattern with its BPM and active kit, as one value (glossary: pattern snapshot). */
export interface PatternSnapshot {
  bpm: number;
  activeKit: KitId | null;
  tracks: readonly Track[];
}

export interface SavedStep {
  on: boolean;
  pitch: number;
}

export interface SavedTrack {
  voice: VoiceId;
  steps: SavedStep[];
  vol: number;
  muted: boolean;
  soloed: boolean;
}

/** Version 2 — the current shape. Version 1 predates kits; it is migrated on read. */
export interface SavedState {
  version: 2;
  bpm: number;
  /** The loaded preset kit, or null for a custom kit. */
  activeKit: KitId | null;
  tracks: SavedTrack[];
}

/** The fixed voice each v1 track index played, for v1 → v2 migration. */
const V1_VOICES: readonly VoiceId[] = [
  'kick',
  'snare',
  'clap',
  'hatC',
  'hatO',
  'lowtom',
  'cowbell',
  'crash',
];

/** A snapshot in the current saved shape. */
export function encodeSnapshot(snapshot: PatternSnapshot): SavedState {
  return {
    version: 2,
    bpm: snapshot.bpm,
    activeKit: snapshot.activeKit,
    tracks: snapshot.tracks.map((track) => ({
      voice: track.voice,
      steps: track.steps.map(({ on, pitch }) => ({ on, pitch })),
      vol: track.vol,
      muted: track.muted,
      soloed: track.soloed,
    })),
  };
}

/**
 * Read untrusted saved data — from the browser or from the server — into a
 * snapshot, or null if it fits no known version. All or nothing: a blob that
 * does not fit is rejected whole, so it can never leave the grid half-applied.
 *
 * "Our own data" is not "trusted data": it may have been written by an older
 * build, or by another device on a newer one. Values are clamped into range and
 * unknown voice or kit ids fall back to safe ones.
 */
export function decodeSnapshot(data: unknown): PatternSnapshot | null {
  if (!isRecord(data) || !Array.isArray(data['tracks'])) return null;

  const version = data['version'];
  if (version !== 1 && version !== 2) return null;

  // A v1 pattern predates kits: its voices come from the fixed v1 line-up, and it is a custom kit.
  const tracks = decodeTracks(data['tracks'], (i) => (version === 1 ? V1_VOICES[i] : 'kick'));
  if (tracks === null) return null;

  const bpm = numberOr(data['bpm'], DEFAULT_BPM);
  const activeKit = version === 2 && isKitId(data['activeKit']) ? data['activeKit'] : null;

  return {
    bpm: clamp(bpm, MIN_BPM, MAX_BPM),
    activeKit,
    tracks,
  };
}

function decodeTracks(raw: unknown[], fallbackVoice: (index: number) => VoiceId): Track[] | null {
  if (raw.length !== TRACK_COUNT) return null;

  const tracks: Track[] = [];
  for (const [index, entry] of raw.entries()) {
    const track = isRecord(entry) ? entry : {};
    const steps = track['steps'];
    if (!Array.isArray(steps) || steps.length !== STEP_COUNT) return null;

    const voice = isVoiceId(track['voice']) ? track['voice'] : fallbackVoice(index);
    tracks.push({
      ...createTrack(voice, clamp01(numberOr(track['vol'], 0))),
      muted: !!track['muted'],
      soloed: !!track['soloed'],
      steps: steps.map((step: unknown) => {
        const s = isRecord(step) ? step : {};
        return { on: !!s['on'], pitch: clampPitch(numberOr(s['pitch'], 0)) };
      }),
    });
  }

  return tracks;
}

/**
 * The one rule for a number in saved data: it must already be a finite number.
 * Every version of the app wrote numbers as numbers, so anything else — null, a
 * boolean, a string, blank or not — is damage, and gets the field's default
 * rather than whatever `Number()` would make of it (`Number(null)` is 0, which
 * would turn a corrupt tempo into the slowest one instead of the default).
 */
function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
