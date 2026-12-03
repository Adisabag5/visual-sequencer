import { inject, Injectable, InjectionToken, Injector, Type } from '@angular/core';
import { DEFAULT_BPM } from '../core/constants';
import { Track, VoiceId } from '../core/models';
import { AudioEngine } from './audio-engine';

/**
 * How to fetch the real engine class. A dynamic import, so Tone.js lands in its
 * own chunk instead of the startup bundle. A token rather than an inline
 * import so specs can hand over a fake without ever loading Tone.js.
 */
export const LOAD_AUDIO_ENGINE = new InjectionToken<() => Promise<Type<AudioEngine>>>(
  'LOAD_AUDIO_ENGINE',
  {
    providedIn: 'root',
    factory: () => () => import('./tone-audio-engine').then((m) => m.ToneAudioEngine),
  },
);

/**
 * The AudioEngine the app is bound to: it stands in for ToneAudioEngine until
 * Tone.js has been fetched, so signing in — or any page that plays nothing —
 * never downloads it.
 *
 * Fetching starts the first time it is handed a pattern or a tempo (the
 * sequencer store does that as soon as a page that plays sound opens), so by
 * the time a person presses play the chunk is normally here and `unlock()` runs
 * straight inside their gesture, as browsers require. Until then it keeps the
 * latest pattern and tempo, and hands them over the moment the engine exists.
 */
@Injectable()
export class LazyAudioEngine extends AudioEngine {
  private readonly injector = inject(Injector);
  private readonly loadClass = inject(LOAD_AUDIO_ENGINE);

  private engine?: AudioEngine;
  private loading?: Promise<AudioEngine>;
  private tracks: readonly Track[] = [];
  private bpm = DEFAULT_BPM;

  unlock(): Promise<void> {
    // Straight through when loaded: an extra await could lose the user gesture.
    if (this.engine) return this.engine.unlock();
    return this.load().then((engine) => engine.unlock());
  }

  loadPattern(tracks: readonly Track[]): void {
    this.tracks = tracks;
    if (this.engine) this.engine.loadPattern(tracks);
    else this.preload();
  }

  setBpm(bpm: number): void {
    this.bpm = bpm;
    if (this.engine) this.engine.setBpm(bpm);
    else this.preload();
  }

  // Nothing can sound before unlock() has resolved, and unlock() loads the
  // engine — so these have nothing to do until then.

  audition(voice: VoiceId, pitch?: number, vol?: number): void {
    this.engine?.audition(voice, pitch, vol);
  }

  play(): void {
    this.engine?.play();
  }

  stop(): void {
    this.engine?.stop();
  }

  /**
   * Fetch and create the engine once. A failed fetch is asked for again next
   * time — though Chromium answers a repeated import of a module that failed
   * with the same failure, so there it takes a reload (the sequencer store's
   * message says so).
   */
  private load(): Promise<AudioEngine> {
    this.loading ??= this.loadClass().then(
      (engineClass) => {
        const engine = Injector.create({ providers: [engineClass], parent: this.injector }).get(
          engineClass,
        );
        engine.loadPattern(this.tracks);
        engine.setBpm(this.bpm);
        this.engine = engine;
        return engine;
      },
      (error: unknown) => {
        this.loading = undefined;
        throw error;
      },
    );

    return this.loading;
  }

  /** Start fetching ahead of need; a failure here surfaces on unlock() instead. */
  private preload(): void {
    this.load().catch(() => undefined);
  }
}
