import { Track, VoiceId } from '../core/models';

/**
 * What the rest of the app may ask of the sound: the audio layer's contract.
 *
 * An abstract class rather than the Tone.js class itself, so that importing it
 * brings in nothing but core types. The State layer depends on this; the Tone
 * implementation (ToneAudioEngine) is bound to it once, in app.config.ts. Every
 * store and component that touches playback can then be tested without
 * loading Tone.js — which matters, because specs that replace `tone` with fakes
 * fail at random once another spec in the same worker has loaded the real one.
 * The playhead lives in its own holder (playhead.ts) for the same reason.
 */
export abstract class AudioEngine {
  /** Resume the AudioContext and build the graph. Must run inside a user gesture. */
  abstract unlock(): Promise<void>;

  /** Replace the pattern the scheduler plays from. */
  abstract loadPattern(tracks: readonly Track[]): void;

  abstract setBpm(bpm: number): void;

  /** Play a single voice immediately (click-audition). */
  abstract audition(voice: VoiceId, pitch?: number, vol?: number): void;

  /** Start the loop from step 1. */
  abstract play(): void;

  /** Stop the loop and rewind the playhead. */
  abstract stop(): void;
}
