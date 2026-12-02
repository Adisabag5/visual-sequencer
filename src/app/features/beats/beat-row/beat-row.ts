import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Beat } from '../../../api/api.types';
import { BeatSummary } from '../beat-summary';

/** The maximum the server accepts for a beat title. */
const MAX_TITLE = 100;

/**
 * One saved beat on the Beats page (07 §5): preview button, title and meta, a
 * small picture of its pattern, BPM · kit · steps, and Load / Rename / Delete.
 * Dumb by design — renders and emits. Renaming is the one piece of state it
 * owns, because the half-typed title belongs to this row and nothing else.
 */
@Component({
  selector: 'app-beat-row',
  imports: [DatePipe],
  templateUrl: './beat-row.html',
  styleUrl: './beat-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-previewing]': 'previewing()',
  },
})
export class BeatRow {
  readonly beat = input.required<Beat>();
  /** What the beat holds; null when its data could not be read. */
  readonly summary = input<BeatSummary | null>(null);
  /** This is the beat currently on the grid. */
  readonly active = input(false);
  /** This beat is being previewed. */
  readonly previewing = input(false);
  /** The playhead while previewing, to light the column in the pattern picture. */
  readonly playheadStep = input<number | null>(null);

  readonly preview = output<void>();
  /** Named loadBeat, not load: `load` is a native DOM event. */
  readonly loadBeat = output<void>();
  readonly rename = output<string>();
  readonly remove = output<void>();

  readonly maxTitle = MAX_TITLE;

  private readonly _renaming = signal(false);
  private readonly _draft = signal('');

  readonly renaming = this._renaming.asReadonly();
  readonly draft = this._draft.asReadonly();

  /** The server requires 1-100 characters, so a blank rename is not offered. */
  readonly canConfirm = computed(() => this._draft().trim().length > 0);

  protected readonly previewLabel = computed(
    () => `${this.previewing() ? 'Stop' : 'Preview'} ${this.beat().title}`,
  );

  /** The column under the playhead, only while this beat is previewing. */
  protected isHead(column: number): boolean {
    return this.previewing() && column === this.playheadStep();
  }

  startRename(): void {
    this._draft.set(this.beat().title);
    this._renaming.set(true);
  }

  onDraftInput(value: string): void {
    this._draft.set(value);
  }

  confirmRename(): void {
    if (!this.canConfirm()) return;

    this._renaming.set(false);
    this.rename.emit(this._draft().trim());
  }

  cancelRename(): void {
    this._renaming.set(false);
    this._draft.set('');
  }
}
