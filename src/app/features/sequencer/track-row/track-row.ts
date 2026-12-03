import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BEAT_INDICES, STEPS_PER_BEAT } from '../../../core/constants';
import { Track, VoiceId } from '../../../core/models';
import { isTrackAudible } from '../../../core/util';
import { voiceOf } from '../../../core/voice-library';
import { Knob } from '../../../shared/knob/knob';
import { StepPad } from '../step-pad/step-pad';
import { VoicePicker } from '../voice-picker/voice-picker';

/**
 * One track on the mixer (07 §4.3): M/S buttons, the name (or, in customize
 * mode, the voice picker), the volume knob, and 16 step pads in four groups.
 * The host carries `.track-shade-<index>`, which colors the pads.
 */
@Component({
  selector: 'app-track-row',
  imports: [StepPad, Knob, VoicePicker],
  templateUrl: './track-row.html',
  styleUrl: './track-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'track-row track-shade-' + index()",
  },
})
export class TrackRow {
  readonly track = input.required<Track>();
  /** 0-based position — picks the track shade and numbers the voice picker. */
  readonly index = input(0);
  readonly currentStep = input(0);
  readonly playing = input(false);
  /** Whether any track in the pattern is soloed. */
  readonly anySoloed = input(false);
  /** Customize mode: show the voice picker instead of the name. */
  readonly customize = input(false);
  /** The selected step's index on this track, or null. */
  readonly selectedStep = input<number | null>(null);

  readonly stepToggle = output<number>();
  readonly muteToggle = output<void>();
  readonly soloToggle = output<void>();
  /** A new volume (0…1) from the knob. */
  readonly volumeChange = output<number>();
  /** A step's new pitch from a drag or scroll on its pad. */
  readonly pitchChange = output<{ stepIndex: number; pitch: number }>();
  readonly voiceChange = output<VoiceId>();

  /** The track's voice: its name and category. */
  protected readonly voice = computed(() => voiceOf(this.track().voice));

  /** This track is silent right now (muted, or not soloed while others are). */
  protected readonly inaudible = computed(() => !isTrackAudible(this.track(), this.anySoloed()));

  protected readonly volumeText = computed(() => `${Math.round(this.track().vol * 100)}%`);

  protected readonly beats = BEAT_INDICES;
  protected readonly stepsPerBeat = STEPS_PER_BEAT;
}
