import { vi } from 'vitest';
import { tracksFromKit } from '../core/kit';
import { getKit } from '../core/kits';
import { encodeSnapshot, PatternSnapshot } from '../core/saved-state';
import { StorageService } from './storage.service';
import { installLocalStorageMock } from '../testing/local-storage-mock';

const snapshot = (bpm: number): PatternSnapshot => ({
  bpm,
  activeKit: 'club',
  tracks: tracksFromKit(getKit('club')),
});

/** A valid blob as it sits in localStorage. */
const blob = (bpm: number) => JSON.stringify(encodeSnapshot(snapshot(bpm)));

describe('StorageService', () => {
  let svc: StorageService;

  beforeEach(() => {
    installLocalStorageMock();
    svc = new StorageService();
  });

  it('returns null when nothing is saved', () => {
    expect(svc.restore()).toBeNull();
  });

  it('writes the saved-state format after the debounce, and reads it back', () => {
    vi.useFakeTimers();
    svc.save(snapshot(123));
    expect(localStorage.getItem('beatit.state')).toBeNull();
    vi.advanceTimersByTime(300);
    vi.useRealTimers();

    expect(JSON.parse(localStorage.getItem('beatit.state')!)).toEqual(
      encodeSnapshot(snapshot(123)),
    );
    expect(new StorageService().restore()).toEqual(snapshot(123));
  });

  it('reads storage once — every store restores from the same snapshot', () => {
    localStorage.setItem('beatit.state', blob(100));
    const first = svc.restore();
    localStorage.setItem('beatit.state', blob(140));

    expect(svc.restore()).toBe(first);
  });

  it('rejects corrupt JSON and blobs that do not decode', () => {
    localStorage.setItem('beatit.state', '{not json');
    expect(svc.restore()).toBeNull();

    localStorage.setItem('beatit.state', JSON.stringify({ version: 3, tracks: [] }));
    expect(new StorageService().restore()).toBeNull();
  });

  it('reads a legacy v1 save and leaves its key in place', () => {
    localStorage.setItem(
      'pulse.state.v1',
      JSON.stringify({
        version: 1,
        bpm: 111,
        tracks: Array.from({ length: 8 }, () => ({
          steps: Array.from({ length: 16 }, () => ({ on: false, pitch: 0 })),
          vol: 0.5,
          muted: false,
          soloed: false,
        })),
      }),
    );

    expect(svc.restore()?.bpm).toBe(111);
    expect(localStorage.getItem('pulse.state.v1')).not.toBeNull();
  });

  it('prefers the current key over a lingering legacy save', () => {
    localStorage.setItem('beatit.state', blob(140));
    localStorage.setItem('pulse.state.v1', JSON.stringify({ version: 1, bpm: 60, tracks: [] }));

    expect(svc.restore()?.bpm).toBe(140);
  });

  describe('the Pulse → Beat It rename', () => {
    it('restores a pattern saved under the old key, and leaves that key alone', () => {
      localStorage.setItem('pulse.state', blob(133));

      expect(svc.restore()?.bpm).toBe(133);
      expect(localStorage.getItem('pulse.state')).not.toBeNull();
    });

    it('prefers the new key once something has been saved under it', () => {
      localStorage.setItem('pulse.state', blob(133));
      localStorage.setItem('beatit.state', blob(90));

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
