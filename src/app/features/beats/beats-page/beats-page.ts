import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Beat } from '../../../api/api.types';
import { decodeSnapshot } from '../../../core/saved-state';
import { LayoutName, Viewport } from '../../../shared/viewport/viewport';
import { AuthStore } from '../../../state/auth.store';
import { BeatListStore } from '../../../state/beat-list.store';
import { CurrentBeatStore } from '../../../state/current-beat.store';
import { SequencerStore } from '../../../state/sequencer.store';
import { TransportStore } from '../../../state/transport.store';
import { BeatRow } from '../beat-row/beat-row';
import { BeatSummary, summarize } from '../beat-summary';

/** Rows per page in each arrangement — chosen so a page fits without scrolling. */
const ROWS_PER_PAGE: Record<LayoutName, number> = { wide: 4, portrait: 4, short: 3 };

/**
 * The Beats page (glossary, 07 §5): an account's saved beats. Each can be
 * previewed in place or loaded onto Home; renamed or deleted here too.
 * Replaces the Library panel, keeping its two confirmations — loading over
 * unsaved work, and deleting. The page never scrolls: the list pages instead.
 */
@Component({
  selector: 'app-beats-page',
  imports: [BeatRow],
  templateUrl: './beats-page.html',
  styleUrl: './beats-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BeatsPage {
  protected readonly auth = inject(AuthStore);
  protected readonly beatList = inject(BeatListStore);
  protected readonly currentBeat = inject(CurrentBeatStore);
  protected readonly sequencer = inject(SequencerStore);
  protected readonly transport = inject(TransportStore);
  private readonly router = inject(Router);
  private readonly viewport = inject(Viewport);

  /**
   * Where the reader is: the index of the first beat on screen, not a page
   * number. Pages are cut differently in each arrangement (4 rows wide, 3
   * short), so a page number would point at different beats — or past the rows
   * held — after a resize or rotation. The first beat stays on screen instead.
   * Only ever set to a row that is held.
   */
  private readonly _first = signal(0);

  /** How many rows fit without scrolling, per arrangement. */
  protected readonly pageSize = computed(() => ROWS_PER_PAGE[this.viewport.fit().layout]);

  protected readonly pageCount = computed(() => {
    const total = this.beatList.total() ?? this.beatList.beats().length;
    return Math.max(1, Math.ceil(total / this.pageSize()));
  });

  /**
   * The page holding the first beat on screen. A delete can leave that index
   * past the end, so it is clamped to the last beat held — the page shown always
   * starts on a row that is loaded.
   */
  protected readonly page = computed(() => {
    const lastHeld = Math.max(0, this.beatList.beats().length - 1);
    return Math.floor(Math.min(this._first(), lastHeld) / this.pageSize());
  });

  /** The rows on screen — the page never scrolls, it pages. */
  protected readonly visible = computed(() => {
    const start = this.page() * this.pageSize();
    return this.beatList.beats().slice(start, start + this.pageSize());
  });

  private readonly _pendingLoad = signal<Beat | null>(null);
  private readonly _pendingDelete = signal<Beat | null>(null);

  protected readonly pendingLoad = this._pendingLoad.asReadonly();
  protected readonly pendingDelete = this._pendingDelete.asReadonly();

  /** Each beat's summary, worked out once per listing rather than on every render. */
  protected readonly summaries = computed(() => {
    const map = new Map<string, BeatSummary | null>();
    for (const beat of this.beatList.beats())
      map.set(beat.id, summarize(decodeSnapshot(beat.data)));
    return map;
  });

  constructor() {
    void this.fetch();

    // Leaving the page stops a preview, which puts Home's pattern back in the engine.
    inject(DestroyRef).onDestroy(() => this.sequencer.stopPreview());
  }

  /** Wait for the boot refresh to say who is signed in, then list their beats. */
  private async fetch(): Promise<void> {
    await this.auth.restore();
    if (this.auth.isSignedIn()) await this.beatList.refresh();
  }

  protected summaryOf(beat: Beat): BeatSummary | null {
    return this.summaries().get(beat.id) ?? null;
  }

  protected signIn(): void {
    void this.router.navigate(['/auth']);
  }

  protected previousPage(): void {
    this._first.set(Math.max(0, this.page() - 1) * this.pageSize());
  }

  /**
   * Next page, fetching more from the server first when the held rows run out.
   * The page only turns once its rows are here: if the fetch fails, the reader
   * stays where they are and the list's error says why.
   *
   * The layout can change while the rows are on their way — a resize or a
   * rotation cuts pages differently — so once they arrive the page after the
   * one now on screen is worked out again, and fetched for if need be. If the
   * reader moved meanwhile (another click), that move stands.
   */
  protected async nextPage(): Promise<void> {
    const first = this._first();

    for (;;) {
      const size = this.pageSize();
      const next = this.page() + 1;
      if (next >= this.pageCount()) return;

      const start = next * size;
      if (!(await this.beatList.ensureLoaded(start + size))) return;
      if (this._first() !== first) return;
      if (this.pageSize() === size) {
        this._first.set(start);
        return;
      }
    }
  }

  protected onPreview(beat: Beat): void {
    void this.sequencer.togglePreview(beat);
  }

  /** Load straight away, or ask first when it would discard unsaved work. */
  protected onLoad(beat: Beat): void {
    if (this.currentBeat.isDirty()) {
      this._pendingLoad.set(beat);
      return;
    }

    this.load(beat);
  }

  protected confirmLoad(): void {
    const beat = this._pendingLoad();
    this._pendingLoad.set(null);
    if (beat) this.load(beat);
  }

  protected cancelLoad(): void {
    this._pendingLoad.set(null);
  }

  /** Deleting is always confirmed — there is no undo. */
  protected onRemove(beat: Beat): void {
    this._pendingDelete.set(beat);
  }

  protected confirmDelete(): void {
    const beat = this._pendingDelete();
    this._pendingDelete.set(null);
    if (!beat) return;

    void this.sequencer.deleteBeat(beat.id);
  }

  protected cancelDelete(): void {
    this._pendingDelete.set(null);
  }

  protected onRename(beat: Beat, title: string): void {
    void this.sequencer.renameBeat(beat.id, title);
  }

  /** Put the beat on the grid and go to Home, where it now is. */
  private load(beat: Beat): void {
    if (this.sequencer.loadBeat(beat)) void this.router.navigate(['/']);
  }
}
