import { describe, expect, it, vi } from 'vitest';
import { Injectable, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { tracksFromKit } from '../core/kit';
import { DEFAULT_KIT_ID, getKit } from '../core/kits';
import { FakeAudioEngine } from '../testing/fake-audio-engine';
import { AudioEngine } from './audio-engine';
import { LazyAudioEngine, LOAD_AUDIO_ENGINE } from './lazy-audio-engine';

/** Stands in for ToneAudioEngine, so this spec never loads Tone.js. */
@Injectable()
class LoadedEngine extends FakeAudioEngine {}

function setup(load: () => Promise<Type<AudioEngine>> = () => Promise.resolve(LoadedEngine)) {
  const loadClass = vi.fn(load);
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [LazyAudioEngine, { provide: LOAD_AUDIO_ENGINE, useValue: loadClass }],
  });

  const lazy = TestBed.inject(LazyAudioEngine);
  /** The engine the lazy one created, once it has. */
  const loaded = () => (lazy as unknown as { engine?: LoadedEngine }).engine;

  return { lazy, loadClass, loaded };
}

const tracks = tracksFromKit(getKit(DEFAULT_KIT_ID));

describe('LazyAudioEngine', () => {
  it('fetches nothing until it is handed something to play', () => {
    const { loadClass } = setup();

    expect(loadClass).not.toHaveBeenCalled();
  });

  it('starts fetching on the first pattern, and fetches only once', async () => {
    const { lazy, loadClass } = setup();

    lazy.loadPattern(tracks);
    lazy.setBpm(120);
    await lazy.unlock();

    expect(loadClass).toHaveBeenCalledTimes(1);
  });

  it('hands over the latest pattern and tempo once the engine exists', async () => {
    const { lazy, loaded } = setup();

    lazy.setBpm(90);
    lazy.loadPattern([]);
    lazy.loadPattern(tracks);
    lazy.setBpm(131);
    await lazy.unlock();

    expect(loaded()?.loadPattern).toHaveBeenLastCalledWith(tracks);
    expect(loaded()?.setBpm).toHaveBeenLastCalledWith(131);
    expect(loaded()?.unlock).toHaveBeenCalledTimes(1);
  });

  it('passes every call straight through once loaded', async () => {
    const { lazy, loaded } = setup();
    await lazy.unlock();

    lazy.loadPattern(tracks);
    lazy.setBpm(100);
    lazy.audition('kick', 2, 0.5);
    lazy.play();
    lazy.stop();
    await lazy.unlock();

    const engine = loaded();
    expect(engine?.loadPattern).toHaveBeenLastCalledWith(tracks);
    expect(engine?.setBpm).toHaveBeenLastCalledWith(100);
    expect(engine?.audition).toHaveBeenCalledWith('kick', 2, 0.5);
    expect(engine?.play).toHaveBeenCalledTimes(1);
    expect(engine?.stop).toHaveBeenCalledTimes(1);
    expect(engine?.unlock).toHaveBeenCalledTimes(2);
  });

  it('plays nothing before it is unlocked', () => {
    const { lazy } = setup();

    expect(() => {
      lazy.play();
      lazy.stop();
      lazy.audition('kick');
    }).not.toThrow();
  });

  it('tries the fetch again after it fails', async () => {
    const load = vi
      .fn<() => Promise<Type<AudioEngine>>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(LoadedEngine);
    const { lazy, loaded } = setup(load);

    lazy.loadPattern(tracks); // the preload fails quietly…
    await new Promise((resolve) => setTimeout(resolve)); // …and has settled
    await expect(lazy.unlock()).resolves.toBeUndefined();

    expect(load).toHaveBeenCalledTimes(2);
    expect(loaded()?.loadPattern).toHaveBeenLastCalledWith(tracks);
  });

  it('reports a failed fetch to whoever asked to unlock', async () => {
    const { lazy } = setup(() => Promise.reject(new Error('offline')));

    await expect(lazy.unlock()).rejects.toThrow('offline');
  });
});
