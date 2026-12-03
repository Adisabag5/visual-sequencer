import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DEFAULT_BPM, MAX_BPM, MIN_BPM, PITCH_RANGE } from '../../../core/constants';
import { voiceOf } from '../../../core/voice-library';
import { Knob } from '../../../shared/knob/knob';
import { CurrentBeatStore } from '../../../state/current-beat.store';
import { PatternStore } from '../../../state/pattern.store';
import { SelectionStore } from '../../../state/selection.store';
import { SequencerStore } from '../../../state/sequencer.store';
import { TransportStore } from '../../../state/transport.store';
import { SaveControl } from '../save-control/save-control';

/** "+3 st", "0 st", "-5 st" — or with another unit, e.g. "+3 semitones". */
export function formatPitch(pitch: number, unit = 'st'): string {
  return `${pitch > 0 ? '+' : ''}${pitch} ${unit}`;
}

/**
 * The control panel (glossary, 07 §4.1): the strip of hardware controls at the
 * top of the mixer — Transport, Tempo, Step, Beat, and a reserved FX slot.
 * Reads the stores; every action goes to the sequencer store.
 */
@Component({
  selector: 'app-control-panel',
  imports: [Knob, SaveControl],
  templateUrl: './control-panel.html',
  styleUrl: './control-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ControlPanel {
  protected readonly transport = inject(TransportStore);
  private readonly currentBeat = inject(CurrentBeatStore);
  private readonly pattern = inject(PatternStore);
  private readonly selection = inject(SelectionStore);
  protected readonly sequencer = inject(SequencerStore);

  protected readonly minBpm = MIN_BPM;
  protected readonly maxBpm = MAX_BPM;
  protected readonly defaultBpm = DEFAULT_BPM;
  protected readonly minPitch = -PITCH_RANGE;
  protected readonly maxPitch = PITCH_RANGE;

  /** The selected step, resolved against the pattern — null when nothing is picked. */
  protected readonly selected = computed(() => {
    const ref = this.selection.selected();
    if (ref === null) return null;

    const track = this.pattern.tracks()[ref.trackIndex];
    const step = track?.steps[ref.stepIndex];
    if (!track || !step) return null;

    return { ...ref, name: voiceOf(track.voice).name, pitch: step.pitch };
  });

  protected readonly pitch = computed(() => this.selected()?.pitch ?? 0);
  protected readonly pitchReadout = computed(() =>
    this.selected() === null ? '' : formatPitch(this.pitch()),
  );
  protected readonly pitchText = computed(() => formatPitch(this.pitch(), 'semitones'));

  protected readonly selectionLabel = computed(() => {
    const selected = this.selected();
    return selected === null
      ? 'No step picked'
      : `Step ${selected.stepIndex + 1} · ${selected.name}`;
  });

  protected readonly bpmText = computed(() => `${this.transport.bpm()} BPM`);

  /** What the BEAT display reads: the current beat's title, or that it is not saved yet. */
  protected readonly beatTitle = computed(() => this.currentBeat.beat()?.title ?? 'Not saved yet');

  /** Unsaved changes, shown only when there is a saved beat to differ from. */
  protected readonly edited = computed(
    () => this.currentBeat.beat() !== null && this.currentBeat.isDirty(),
  );
}
