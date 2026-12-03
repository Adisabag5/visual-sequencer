import { getKit } from '../../core/kits';
import { PatternSnapshot } from '../../core/saved-state';

/** What a beat row shows about the pattern inside a beat (07 §5). */
export interface BeatSummary {
  bpm: number;
  kitName: string;
  /** How many steps are lit, across every track. */
  stepsOn: number;
  /** The pattern as on/off, one row per track — drawn as the small preview. */
  cells: readonly (readonly boolean[])[];
}

/** Summarise a beat's validated data, or null when it could not be read. */
export function summarize(state: PatternSnapshot | null): BeatSummary | null {
  if (state === null) return null;

  const cells = state.tracks.map((track) => track.steps.map((step) => step.on));

  return {
    bpm: state.bpm,
    kitName: state.activeKit === null ? 'Custom kit' : getKit(state.activeKit).name,
    stepsOn: cells.reduce((sum, row) => sum + row.filter(Boolean).length, 0),
    cells,
  };
}
