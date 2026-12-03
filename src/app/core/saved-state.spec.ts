import { createTrack, tracksFromKit } from './kit';
import { getKit } from './kits';
import { decodeSnapshot, encodeSnapshot, PatternSnapshot, SavedState } from './saved-state';

const snapshot = (overrides: Partial<PatternSnapshot> = {}): PatternSnapshot => ({
  bpm: 100,
  activeKit: 'musical8',
  tracks: tracksFromKit(getKit('musical8')),
  ...overrides,
});

/** A valid saved blob, with any fields replaced. */
const saved = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  ...encodeSnapshot(snapshot()),
  ...overrides,
});

const v1Track = (on: boolean) => ({
  steps: Array.from({ length: 16 }, (_, j) => ({ on: on && j === 0, pitch: 0 })),
  vol: 0.5,
  muted: true,
  soloed: false,
});

describe('saved state', () => {
  describe('encodeSnapshot', () => {
    it('keeps only the stored fields — names and categories are derived, not saved', () => {
      const state = encodeSnapshot(snapshot({ tracks: [createTrack('marimba', 0.7)] }));

      expect(state.version).toBe(2);
      expect(Object.keys(state.tracks[0])).toEqual(['voice', 'steps', 'vol', 'muted', 'soloed']);
    });

    it('round-trips through decodeSnapshot', () => {
      const original = snapshot({
        bpm: 133,
        activeKit: 'club',
        tracks: tracksFromKit(getKit('club')),
      });

      expect(decodeSnapshot(JSON.parse(JSON.stringify(encodeSnapshot(original))))).toEqual(
        original,
      );
    });
  });

  describe('decodeSnapshot', () => {
    it.each([null, 'text', 42, {}, { version: 3, tracks: [] }, { version: 2 }])(
      'rejects %j',
      (data) => {
        expect(decodeSnapshot(data)).toBeNull();
      },
    );

    it('rejects a blob with the wrong number of tracks or steps, whole', () => {
      const state = encodeSnapshot(snapshot()) as SavedState;

      expect(decodeSnapshot({ ...state, tracks: state.tracks.slice(0, 3) })).toBeNull();
      expect(
        decodeSnapshot({
          ...state,
          tracks: state.tracks.map((t, i) => (i === 5 ? { ...t, steps: t.steps.slice(1) } : t)),
        }),
      ).toBeNull();
    });

    it('falls back an unknown voice to kick and an unknown kit to custom', () => {
      const state = encodeSnapshot(snapshot());
      const decoded = decodeSnapshot({
        ...state,
        activeKit: 'megakit',
        tracks: state.tracks.map((t, i) => (i === 0 ? { ...t, voice: 'kazoo' } : t)),
      });

      expect(decoded?.tracks[0].voice).toBe('kick');
      expect(decoded?.activeKit).toBeNull();
    });

    it('clamps values into range', () => {
      const state = encodeSnapshot(snapshot());
      const decoded = decodeSnapshot({
        ...state,
        bpm: 999,
        tracks: state.tracks.map((t, i) =>
          i === 0 ? { ...t, vol: 7, steps: t.steps.map((s) => ({ ...s, pitch: 40 })) } : t,
        ),
      });

      expect(decoded?.bpm).toBe(180);
      expect(decoded?.tracks[0].vol).toBe(1);
      expect(decoded?.tracks[0].steps[0].pitch).toBe(12);
    });

    it('uses the default tempo when the saved one is not a number', () => {
      expect(decodeSnapshot(saved({ bpm: 'fast' }))?.bpm).toBe(118);
    });

    // Number() would read null, false and '' as 0 and true as 1 — a corrupt tempo
    // would then restore at the slowest one (60) instead of the default.
    it.each([null, true, false, '', ' ', '120', {}, [], NaN, Infinity])(
      'treats a malformed tempo (%s) as missing',
      (bpm) => {
        expect(decodeSnapshot(saved({ bpm }))?.bpm).toBe(118);
      },
    );

    it.each([null, true, '', '0.5', {}, NaN])(
      'treats a malformed volume or pitch (%s) as missing',
      (bad) => {
        const state = encodeSnapshot(snapshot());
        const decoded = decodeSnapshot({
          ...state,
          tracks: state.tracks.map((t, i) =>
            i === 0 ? { ...t, vol: bad, steps: t.steps.map((s) => ({ ...s, pitch: bad })) } : t,
          ),
        });

        expect(decoded?.tracks[0].vol).toBe(0);
        expect(decoded?.tracks[0].steps.every((step) => step.pitch === 0)).toBe(true);
      },
    );

    it('migrates a v1 save — voices by track position, kit custom', () => {
      const decoded = decodeSnapshot({
        version: 1,
        bpm: 111,
        tracks: Array.from({ length: 8 }, (_, i) => v1Track(i === 0)),
      });

      expect(decoded?.bpm).toBe(111);
      expect(decoded?.activeKit).toBeNull();
      expect(decoded?.tracks.map((t) => t.voice)).toEqual([
        'kick',
        'snare',
        'clap',
        'hatC',
        'hatO',
        'lowtom',
        'cowbell',
        'crash',
      ]);
      expect(decoded?.tracks[0].muted).toBe(true);
      expect(decoded?.tracks[0].steps[0].on).toBe(true);
    });
  });
});
