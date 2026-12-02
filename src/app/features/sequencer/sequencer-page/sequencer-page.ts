import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { AudioEngine } from '../../../audio/audio-engine';
import { KitId, VoiceId } from '../../../core/models';
import { isTrackAudible } from '../../../core/util';
import { BeatsStore } from '../../../state/beats.store';
import { PatternStore } from '../../../state/pattern.store';
import { SelectionStore } from '../../../state/selection.store';
import { StorageService } from '../../../state/storage.service';
import { TransportStore } from '../../../state/transport.store';
import { ControlPanel } from '../control-panel/control-panel';
import { Grid } from '../grid/grid';
import { PresetsRow } from '../presets-row/presets-row';

/** Home: the mixer. Coordinates stores ↔ audio engine. */
@Component({
  selector: 'app-sequencer-page',
  imports: [ControlPanel, PresetsRow, Grid],
  templateUrl: './sequencer-page.html',
  styleUrl: './sequencer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SequencerPage {
  protected readonly pattern = inject(PatternStore);
  protected readonly transport = inject(TransportStore);
  private readonly selection = inject(SelectionStore);
  private readonly engine = inject(AudioEngine);
  private readonly storage = inject(StorageService);
  private readonly beats = inject(BeatsStore);

  constructor() {
    // Re-attach the beat the grid came from, once the boot refresh has said
    // whether anyone is signed in. Here rather than in the store's constructor
    // because this is the page that displays it, and it is rebuilt on every
    // navigation to '/' — including the one straight after signing in.
    void this.beats.syncWithSession();

    // Keep the engine's scheduler snapshot in sync with the pattern. This also
    // puts the Home pattern back in the engine after a preview on the Beats page.
    effect(() => this.engine.loadPattern(this.pattern.tracks()));
    // Keep the engine tempo in sync with the store.
    effect(() => this.engine.setBpm(this.transport.bpm()));
    // Auto-save (debounced inside the service, which owns the schema).
    effect(() =>
      this.storage.save({
        bpm: this.transport.bpm(),
        activeKit: this.pattern.activeKit(),
        tracks: this.pattern.tracks(),
      }),
    );
  }

  /**
   * Clearing means "I am starting something else", so the next Save creates a
   * new beat rather than overwriting the one just cleared away.
   */
  protected onClear(): void {
    this.pattern.clear();
    this.beats.reset();
  }

  /** A kit load replaces the whole pattern, so the next Save starts a new beat. */
  protected onLoadKit(id: KitId): void {
    this.pattern.loadKit(id);
    this.beats.reset();
  }

  /** Swap one track's voice, then audition it once (unlock inside the gesture). */
  protected onVoiceChange(trackIndex: number, voice: VoiceId): void {
    this.pattern.setVoice(trackIndex, voice);
    const vol = this.pattern.tracks()[trackIndex].vol;
    void this.engine.unlock().then(() => this.engine.audition(voice, 0, vol));
  }

  /** Toggle a step, make it the step selection, and audition it if it just turned on. */
  protected onToggleStep(e: { trackIndex: number; stepIndex: number }): void {
    this.pattern.toggleStep(e.trackIndex, e.stepIndex);
    this.selection.select(e.trackIndex, e.stepIndex);
    this.auditionStep(e.trackIndex, e.stepIndex);
  }

  /** A drag or scroll on a pad: set its pitch and make it the step selection. */
  protected onPadPitch(e: { trackIndex: number; stepIndex: number; pitch: number }): void {
    this.selection.select(e.trackIndex, e.stepIndex);
    this.setPitch(e.trackIndex, e.stepIndex, e.pitch);
  }

  /** The control panel's pitch knob acts on the step selection. */
  protected onSelectionPitch(pitch: number): void {
    const selected = this.selection.selected();
    if (selected) this.setPitch(selected.trackIndex, selected.stepIndex, pitch);
  }

  protected async onTogglePlay(): Promise<void> {
    await this.engine.unlock();
    if (this.transport.isPlaying()) {
      this.transport.stop();
      this.engine.stop();
    } else {
      this.transport.play();
      this.engine.play();
    }
  }

  /** Set a step's pitch and audition it at the new pitch (if it is on and audible). */
  private setPitch(trackIndex: number, stepIndex: number, pitch: number): void {
    this.pattern.setStepPitch(trackIndex, stepIndex, pitch);
    this.auditionStep(trackIndex, stepIndex);
  }

  /** Play a step's voice once, if the step is on and its track is audible. */
  private auditionStep(trackIndex: number, stepIndex: number): void {
    const tracks = this.pattern.tracks();
    const track = tracks[trackIndex];
    const step = track.steps[stepIndex];
    const anySoloed = tracks.some((t) => t.soloed);
    if (!step.on || !isTrackAudible(track, anySoloed)) return;
    void this.engine.unlock().then(() => this.engine.audition(track.voice, step.pitch, track.vol));
  }
}
