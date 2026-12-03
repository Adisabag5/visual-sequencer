import { Provider } from '@angular/core';
import { vi } from 'vitest';
import { AudioEngine } from '../audio/audio-engine';

/** A silent engine that records what it was asked to do. */
export class FakeAudioEngine extends AudioEngine {
  readonly unlock = vi.fn(() => Promise.resolve());
  readonly loadPattern = vi.fn();
  readonly setBpm = vi.fn();
  readonly audition = vi.fn();
  readonly play = vi.fn();
  readonly stop = vi.fn();
}

/**
 * Binds the AudioEngine contract to a FakeAudioEngine. Any spec that renders
 * something which plays sound needs it — the real binding lives in app.config.
 * Read it back with `TestBed.inject(AudioEngine) as FakeAudioEngine`.
 */
export function provideFakeAudioEngine(): Provider {
  return { provide: AudioEngine, useClass: FakeAudioEngine };
}
