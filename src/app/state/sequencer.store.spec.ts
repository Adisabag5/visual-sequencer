import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngine } from '../audio/audio-engine';
import { Beat } from '../api/api.types';
import { tracksFromKit } from '../core/kit';
import { getKit } from '../core/kits';
import { encodeSnapshot } from '../core/saved-state';
import { FakeAudioEngine, provideFakeAudioEngine } from '../testing/fake-audio-engine';
import { BeatListStore } from './beat-list.store';
import { CurrentBeatStore } from './current-beat.store';
import { PatternStore } from './pattern.store';
import { SelectionStore } from './selection.store';
import { AUDIO_LOAD_FAILED, SequencerStore } from './sequencer.store';
import { TransportStore } from './transport.store';

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideFakeAudioEngine(), provideHttpClient(), provideHttpClientTesting()],
  });

  const beat = (id: string, bpm = 128): Beat => ({
    id,
    userId: 'u',
    collectionId: null,
    title: `Beat ${id}`,
    data: encodeSnapshot({ bpm, activeKit: 'club', tracks: tracksFromKit(getKit('club')) }),
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  });

  return {
    store: TestBed.inject(SequencerStore),
    engine: TestBed.inject(AudioEngine) as FakeAudioEngine,
    pattern: TestBed.inject(PatternStore),
    transport: TestBed.inject(TransportStore),
    selection: TestBed.inject(SelectionStore),
    currentBeat: TestBed.inject(CurrentBeatStore),
    beatList: TestBed.inject(BeatListStore),
    beat,
  };
}

/** Let the store's effects push to the engine and storage. */
const flush = () => TestBed.tick();

describe('SequencerStore', () => {
  describe('the engine', () => {
    it('follows the pattern and tempo', () => {
      const { store, engine, pattern } = setup();
      flush();
      engine.loadPattern.mockClear();

      store.toggleMute(0);
      store.setBpm(131);
      flush();

      expect(engine.loadPattern).toHaveBeenLastCalledWith(pattern.tracks());
      expect(engine.setBpm).toHaveBeenLastCalledWith(131);
    });

    it('follows the tempo and the pattern each on its own', () => {
      const { store, engine } = setup();
      flush();
      engine.loadPattern.mockClear();
      engine.setBpm.mockClear();

      store.setBpm(125);
      flush();
      expect(engine.setBpm).toHaveBeenCalledWith(125);
      expect(engine.loadPattern).not.toHaveBeenCalled();

      engine.setBpm.mockClear();
      store.toggleStep(0, 3);
      flush();
      expect(engine.loadPattern).toHaveBeenCalledTimes(1);
      expect(engine.setBpm).not.toHaveBeenCalled();
    });

    it('plays and stops with the transport', async () => {
      const { store, engine, transport } = setup();

      await store.togglePlay();
      expect(transport.isPlaying()).toBe(true);
      expect(engine.unlock).toHaveBeenCalled();
      expect(engine.play).toHaveBeenCalledTimes(1);

      await store.togglePlay();
      expect(transport.isPlaying()).toBe(false);
      expect(engine.stop).toHaveBeenCalled();
    });

    it('hands the engine the pattern before the first tick, not after', async () => {
      const { store, engine, pattern } = setup();
      store.toggleMute(3); // no flush: the effect has not run yet

      await store.togglePlay();

      expect(engine.loadPattern).toHaveBeenLastCalledWith(pattern.tracks());
    });
  });

  describe('pattern actions', () => {
    it('toggling a step selects it and plays it once it is on', async () => {
      const { store, engine, pattern, selection } = setup();
      const wasOn = pattern.tracks()[1].steps[2].on;

      store.toggleStep(1, 2);

      expect(pattern.tracks()[1].steps[2].on).toBe(!wasOn);
      expect(selection.selected()).toEqual({ trackIndex: 1, stepIndex: 2 });
      await new Promise((resolve) => setTimeout(resolve)); // the audition waits for unlock
      expect(engine.audition).toHaveBeenCalledTimes(wasOn ? 0 : 1);
    });

    it('the pitch knob acts on the step selection', () => {
      const { store, pattern } = setup();

      store.setSelectionPitch(5); // nothing selected: ignored
      store.setPadPitch(0, 0, 3);
      store.setSelectionPitch(-4);

      expect(pattern.tracks()[0].steps[0].pitch).toBe(-4);
    });

    it('Clear and loading a kit both let go of the current beat', () => {
      const { store, currentBeat } = setup();
      const reset = vi.spyOn(currentBeat, 'reset');

      store.clear();
      store.loadKit('lofi');

      expect(reset).toHaveBeenCalledTimes(2);
    });
  });

  describe('saved beats: preview, save, load', () => {
    it('plays a saved beat at its own tempo, stopping Home playback first', async () => {
      const { store, engine, beat, transport } = setup();
      await store.togglePlay();

      expect(await store.preview(beat('a', 128))).toBe(true);

      expect(transport.isPlaying()).toBe(false);
      expect(engine.setBpm).toHaveBeenLastCalledWith(128);
      expect(engine.play).toHaveBeenCalledTimes(2);
      expect(store.previewing()).toBe('a');
    });

    it("puts Home's pattern back in the engine when it stops", async () => {
      const { store, engine, beat, pattern, transport } = setup();
      await store.preview(beat('a', 128));

      store.stopPreview();
      flush();

      expect(store.previewing()).toBeNull();
      expect(engine.loadPattern).toHaveBeenLastCalledWith(pattern.tracks());
      expect(engine.setBpm).toHaveBeenLastCalledWith(transport.bpm());
    });

    it('toggles off when the same beat is pressed again, and switches to another', async () => {
      const { store, beat } = setup();
      const a = beat('a');

      await store.togglePreview(a);
      await store.togglePreview(beat('b'));
      expect(store.previewing()).toBe('b');

      await store.togglePreview(beat('b'));
      expect(store.previewing()).toBeNull();
    });

    it('refuses data it cannot read, and plays nothing', async () => {
      const { store, engine, beat } = setup();
      const broken = { ...beat('x'), data: { version: 99 } };

      expect(await store.preview(broken)).toBe(false);
      expect(engine.play).not.toHaveBeenCalled();
      expect(store.previewing()).toBeNull();
    });

    it('saving refreshes the beat list, whose total the confirmation shows', async () => {
      const { store, currentBeat, beatList } = setup();
      vi.spyOn(currentBeat, 'save').mockResolvedValue(true);
      const refresh = vi.spyOn(beatList, 'refresh').mockResolvedValue();

      expect(await store.save('Lo-fi')).toBe(true);
      expect(currentBeat.save).toHaveBeenCalledWith('Lo-fi');
      expect(refresh).toHaveBeenCalled();
    });

    it('a failed save leaves the list alone', async () => {
      const { store, currentBeat, beatList } = setup();
      vi.spyOn(currentBeat, 'save').mockResolvedValue(false);
      const refresh = vi.spyOn(beatList, 'refresh');

      expect(await store.save()).toBe(false);
      expect(refresh).not.toHaveBeenCalled();
    });

    it('renaming the current beat shows the new title on the mixer', async () => {
      const { store, currentBeat, beatList, beat } = setup();
      const renamed = { ...beat('a'), title: 'New name' };
      vi.spyOn(beatList, 'rename').mockResolvedValue(renamed);
      const told = vi.spyOn(currentBeat, 'renamed');

      expect(await store.renameBeat('a', 'New name')).toBe(true);
      expect(beatList.rename).toHaveBeenCalledWith('a', 'New name');
      expect(told).toHaveBeenCalledWith(renamed);
    });

    it('a failed rename leaves the current beat alone', async () => {
      const { store, currentBeat, beatList } = setup();
      vi.spyOn(beatList, 'rename').mockResolvedValue(null);
      const told = vi.spyOn(currentBeat, 'renamed');

      expect(await store.renameBeat('a', 'New name')).toBe(false);
      expect(told).not.toHaveBeenCalled();
    });

    it('deleting a beat stops its preview and lets go of it if it is the current beat', async () => {
      const { store, currentBeat, beatList, beat, engine } = setup();
      await store.preview(beat('a'));
      engine.stop.mockClear();
      vi.spyOn(beatList, 'remove').mockResolvedValue(true);
      const told = vi.spyOn(currentBeat, 'deleted');

      expect(await store.deleteBeat('a')).toBe(true);
      expect(store.previewing()).toBeNull();
      expect(engine.stop).toHaveBeenCalled();
      expect(told).toHaveBeenCalledWith('a');
    });

    it('a failed delete keeps the current beat attached', async () => {
      const { store, currentBeat, beatList } = setup();
      vi.spyOn(beatList, 'remove').mockResolvedValue(false);
      const told = vi.spyOn(currentBeat, 'deleted');

      expect(await store.deleteBeat('a')).toBe(false);
      expect(told).not.toHaveBeenCalled();
    });

    it('loading a beat stops its preview and puts it on the grid', async () => {
      const { store, beat, pattern, transport } = setup();
      await store.preview(beat('a', 97));

      expect(store.loadBeat(beat('a', 97))).toBe(true);

      expect(store.previewing()).toBeNull();
      expect(pattern.activeKit()).toBe('club');
      expect(transport.bpm()).toBe(97);
    });
  });
  describe('waiting for the sound engine', () => {
    /** An unlock that finishes only when the test says so — the engine still downloading. */
    function deferUnlock(engine: FakeAudioEngine) {
      let finish!: () => void;
      engine.unlock.mockImplementationOnce(
        () => new Promise<void>((resolve) => (finish = resolve)),
      );
      return () => finish();
    }

    it('a preview stopped while the engine loads never starts', async () => {
      const { store, engine, beat } = setup();
      const loaded = deferUnlock(engine);

      const started = store.preview(beat('a'));
      store.stopPreview(); // e.g. leaving the Beats page
      loaded();

      expect(await started).toBe(false);
      expect(store.previewing()).toBeNull();
      expect(engine.play).not.toHaveBeenCalled();
    });

    it('only the latest preview asked for starts', async () => {
      const { store, engine, beat } = setup();
      const loaded = deferUnlock(engine);

      const first = store.preview(beat('a'));
      const second = store.preview(beat('b'));
      loaded();

      expect(await first).toBe(false);
      expect(await second).toBe(true);
      expect(store.previewing()).toBe('b');
      expect(engine.play).toHaveBeenCalledTimes(1);
    });

    it('pressing play while a preview loads cancels the preview', async () => {
      const { store, engine, beat, transport } = setup();
      const loaded = deferUnlock(engine);

      const preview = store.preview(beat('a'));
      await store.togglePlay();
      loaded();

      expect(await preview).toBe(false);
      expect(store.previewing()).toBeNull();
      expect(transport.isPlaying()).toBe(true);
    });

    it('says so when the engine fails to load, plays nothing, and lets the person retry', async () => {
      const { store, engine, beat, transport } = setup();
      engine.unlock.mockRejectedValueOnce(new Error('chunk failed'));
      engine.unlock.mockRejectedValueOnce(new Error('chunk failed'));

      await store.togglePlay();
      expect(transport.isPlaying()).toBe(false);
      expect(store.audioError()).toBe(AUDIO_LOAD_FAILED);

      expect(await store.preview(beat('a'))).toBe(false);
      expect(store.previewing()).toBeNull();
      expect(engine.play).not.toHaveBeenCalled();

      // the download works the third time: sound starts and the message goes
      await store.togglePlay();
      expect(transport.isPlaying()).toBe(true);
      expect(store.audioError()).toBeNull();
    });

    it('an audition that cannot load the engine reports it instead of throwing', async () => {
      const { store, engine, pattern } = setup();
      engine.unlock.mockRejectedValueOnce(new Error('chunk failed'));

      if (pattern.tracks()[0].steps[0].on) pattern.toggleStep(0, 0); // so the toggle turns it on
      store.toggleStep(0, 0);
      await vi.waitFor(() => expect(store.audioError()).toBe(AUDIO_LOAD_FAILED));
      expect(engine.audition).not.toHaveBeenCalled();
    });
  });
});
