import { vi } from 'vitest';
import { createTrack } from '../core/kit';
import { SavedState, StorageService } from './storage.service';
import { installLocalStorageMock } from '../testing/local-storage-mock';

function v2State(overrides: Partial<SavedState> = {}): SavedState {
  return {
    version: 2,
    bpm: 100,
    activeKit: 'musical8',
    tracks: [
      {
        voice: 'kick',
        steps: [{ on: true, pitch: 0 }],
        vol: 0.9,
        muted: false,
        soloed: false,
      },
    ],
    ...overrides,
  };
}

describe('StorageService', () => {
  let svc: StorageService;

  beforeEach(() => {
    installLocalStorageMock();
    svc = new StorageService();
  });

  it('returns null when nothing is saved', () => {
    expect(svc.restore()).toBeNull();
  });

  it('round-trips a domain snapshot after the debounce', () => {
    vi.useFakeTimers();
    svc.save({ bpm: 123, activeKit: 'club', tracks: [createTrack('marimba', 0.7)] });
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    const restored = svc.restore();
    expect(restored?.version).toBe(2);
    expect(restored?.bpm).toBe(123);
    expect(restored?.activeKit).toBe('club');
    expect(restored?.tracks[0].voice).toBe('marimba');
    expect(restored?.tracks[0].vol).toBe(0.7);
    // Only schema fields are persisted — derived name/colors are not.
    const raw = JSON.parse(localStorage.getItem('beatit.state')!) as Record<string, unknown>;
    expect(Object.keys((raw['tracks'] as object[])[0])).toEqual([
      'voice',
      'steps',
      'vol',
      'muted',
      'soloed',
    ]);
  });

  it('hands the server the identical blob it writes to localStorage', () => {
    // The server stores a beat's pattern as this exact shape. If the two ever
    // diverged, a saved beat would restore differently from a local auto-save.
    const snapshot = {
      bpm: 123,
      activeKit: 'club',
      tracks: [createTrack('marimba', 0.7)],
    } as const;

    vi.useFakeTimers();
    svc.save(snapshot);
    vi.advanceTimersByTime(300);
    vi.useRealTimers();

    expect(svc.toSavedState(snapshot)).toEqual(JSON.parse(localStorage.getItem('beatit.state')!));
  });

  it('rejects a wrong schema version on the v2 key', () => {
    localStorage.setItem('beatit.state', JSON.stringify({ version: 3, tracks: [] }));
    expect(svc.restore()).toBeNull();
  });

  it('rejects corrupt JSON', () => {
    localStorage.setItem('beatit.state', '{not json');
    expect(svc.restore()).toBeNull();
  });

  it('falls back an unknown voice id to kick', () => {
    const state = v2State();
    localStorage.setItem(
      'beatit.state',
      JSON.stringify({ ...state, tracks: [{ ...state.tracks[0], voice: 'kazoo' }] }),
    );
    expect(svc.restore()?.tracks[0].voice).toBe('kick');
  });

  it('falls back an invalid activeKit to null', () => {
    localStorage.setItem('beatit.state', JSON.stringify({ ...v2State(), activeKit: 'megakit' }));
    expect(svc.restore()?.activeKit).toBeNull();
  });

  it('migrates a legacy v1 save — voices by index, activeKit null', () => {
    localStorage.setItem(
      'pulse.state.v1',
      JSON.stringify({
        version: 1,
        bpm: 111,
        tracks: Array.from({ length: 8 }, () => ({
          steps: [{ on: false, pitch: 0 }],
          vol: 0.5,
          muted: true,
          soloed: false,
        })),
      }),
    );
    const restored = svc.restore();
    expect(restored?.version).toBe(2);
    expect(restored?.bpm).toBe(111);
    expect(restored?.activeKit).toBeNull();
    expect(restored?.tracks.map((t) => t.voice)).toEqual([
      'kick',
      'snare',
      'clap',
      'hatC',
      'hatO',
      'lowtom',
      'cowbell',
      'crash',
    ]);
    expect(restored?.tracks[0].muted).toBe(true);
    // Migration must not delete the legacy key.
    expect(localStorage.getItem('pulse.state.v1')).not.toBeNull();
  });

  it('prefers the v2 key over a lingering legacy save', () => {
    localStorage.setItem('beatit.state', JSON.stringify(v2State({ bpm: 140 })));
    localStorage.setItem('pulse.state.v1', JSON.stringify({ version: 1, bpm: 60, tracks: [] }));
    expect(svc.restore()?.bpm).toBe(140);
  });

  describe('the Pulse → Beat It rename', () => {
    it('restores a pattern saved under the old key', () => {
      localStorage.setItem('pulse.state', JSON.stringify(v2State({ bpm: 133 })));

      expect(svc.restore()?.bpm).toBe(133);
      // read-only: the old key is left where it was
      expect(localStorage.getItem('pulse.state')).not.toBeNull();
    });

    it('prefers the new key once something has been saved under it', () => {
      localStorage.setItem('pulse.state', JSON.stringify(v2State({ bpm: 133 })));
      localStorage.setItem('beatit.state', JSON.stringify(v2State({ bpm: 90 })));

      expect(svc.restore()?.bpm).toBe(90);
    });

    it('recalls a beat id remembered under the old key', () => {
      localStorage.setItem('pulse.currentBeat', 'b-42');

      expect(svc.recallBeat()).toBe('b-42');
    });

    it('drops the old beat id on the next write, so Clear cannot bring it back', () => {
      localStorage.setItem('pulse.currentBeat', 'b-42');

      svc.rememberBeat(null);

      expect(svc.recallBeat()).toBeNull();
      expect(localStorage.getItem('pulse.currentBeat')).toBeNull();
    });

    it('writes only under the new key', () => {
      svc.rememberBeat('b-7');

      expect(localStorage.getItem('beatit.currentBeat')).toBe('b-7');
      expect(localStorage.getItem('pulse.currentBeat')).toBeNull();
    });
  });
});
