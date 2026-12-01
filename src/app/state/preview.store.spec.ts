import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AudioEngine } from '../audio/audio-engine';
import { Beat } from '../api/api.types';
import { PreviewStore } from './preview.store';
import { StorageService } from './storage.service';
import { TransportStore } from './transport.store';
import { tracksFromKit } from '../core/kit';
import { getKit } from '../core/kits';

function setup() {
  localStorage.clear();
  const engine = {
    unlock: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn(),
    play: vi.fn(),
    loadPattern: vi.fn(),
    setBpm: vi.fn(),
  };

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: AudioEngine, useValue: engine }] });

  const storage = TestBed.inject(StorageService);
  const beat = (id: string, bpm = 128): Beat => ({
    id,
    userId: 'u',
    collectionId: null,
    title: `Beat ${id}`,
    data: storage.toSavedState({ bpm, activeKit: 'club', tracks: tracksFromKit(getKit('club')) }),
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  });

  return {
    store: TestBed.inject(PreviewStore),
    engine,
    beat,
    transport: TestBed.inject(TransportStore),
  };
}

describe('PreviewStore', () => {
  it('plays a saved beat at its own tempo, stopping Home playback first', async () => {
    const { store, engine, beat, transport } = setup();
    transport.play();

    expect(await store.preview(beat('a', 128))).toBe(true);

    expect(transport.isPlaying()).toBe(false);
    expect(engine.loadPattern).toHaveBeenCalledTimes(1);
    expect(engine.setBpm).toHaveBeenCalledWith(128);
    expect(engine.play).toHaveBeenCalled();
    expect(store.previewing()).toBe('a');
  });

  it('toggles off when the same beat is pressed again', async () => {
    const { store, engine, beat } = setup();
    const a = beat('a');

    await store.toggle(a);
    await store.toggle(a);

    expect(store.previewing()).toBeNull();
    expect(engine.stop).toHaveBeenCalled();
  });

  it('switches straight to another beat', async () => {
    const { store, beat } = setup();

    await store.toggle(beat('a'));
    await store.toggle(beat('b'));

    expect(store.previewing()).toBe('b');
  });

  it('refuses data it cannot read, and plays nothing', async () => {
    const { store, engine, beat } = setup();
    const broken = { ...beat('x'), data: { version: 99 } as unknown as Beat['data'] };

    expect(await store.preview(broken)).toBe(false);
    expect(engine.play).not.toHaveBeenCalled();
    expect(store.previewing()).toBeNull();
  });
});
