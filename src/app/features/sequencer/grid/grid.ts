import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { BEAT_INDICES, STEPS_PER_BEAT } from '../../../core/constants';
import { VoiceId } from '../../../core/models';
import { CustomizeStore } from '../../../state/customize.store';
import { PatternStore } from '../../../state/pattern.store';
import { SelectionStore } from '../../../state/selection.store';
import { TransportStore } from '../../../state/transport.store';
import { TrackRow } from '../track-row/track-row';

/**
 * The tracks on the mixer (07 §4.3): a header row (M · S, TRACK, VOL and the
 * step numbers) over one row per track, in a recessed well. Reads state,
 * emits intent; the page coordinates the engine.
 */
@Component({
  selector: 'app-grid',
  imports: [TrackRow],
  templateUrl: './grid.html',
  styleUrl: './grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Grid {
  protected readonly pattern = inject(PatternStore);
  protected readonly transport = inject(TransportStore);
  protected readonly customize = inject(CustomizeStore);
  private readonly selection = inject(SelectionStore);

  readonly anySoloed = computed(() => this.pattern.tracks().some((t) => t.soloed));

  readonly stepToggle = output<{ trackIndex: number; stepIndex: number }>();
  readonly muteToggle = output<number>();
  readonly soloToggle = output<number>();
  readonly volumeChange = output<{ trackIndex: number; value: number }>();
  readonly pitchChange = output<{ trackIndex: number; stepIndex: number; pitch: number }>();
  readonly voiceChange = output<{ trackIndex: number; voice: VoiceId }>();

  /** Step numbers 1–16, in the same 4-groups-of-4 layout as the pads. */
  protected readonly beats = BEAT_INDICES;
  protected readonly stepsPerBeat = STEPS_PER_BEAT;

  /** The selected step's index if it is on this track, else null. */
  protected selectedOn(trackIndex: number): number | null {
    const selected = this.selection.selected();

    return selected?.trackIndex === trackIndex ? selected.stepIndex : null;
  }

  /** The first number of each group of four reads brighter. */
  protected isBeat(i: number): boolean {
    return i % STEPS_PER_BEAT === 0;
  }

  /** The column under the playhead while playing. */
  protected isPlayheadCol(i: number): boolean {
    return this.transport.isPlaying() && i === this.transport.currentStep();
  }
}
