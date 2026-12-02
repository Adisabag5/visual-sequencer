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
import { Playhead } from '../../../audio/playhead';
import { LayoutName, Viewport } from '../../../shared/viewport/viewport';
import { AuthStore } from '../../../state/auth.store';
import { BeatsStore } from '../../../state/beats.store';
import { PreviewStore } from '../../../state/preview.store';
import { StorageService } from '../../../state/storage.service';
import { BeatRow } from '../beat-row/beat-row';
import { BeatSummary, summarize } from '../beat-summary';

/** Rows per page in each arrangement — chosen so a page fits without scrolling. */
const ROWS_PER_PAGE: Record<LayoutName, number> = { wide: 5, portrait: 4, short: 3 };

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
  protected readonly beats = inject(BeatsStore);
  protected readonly preview = inject(PreviewStore);
  protected readonly playhead = inject(Playhead);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);
  private readonly viewport = inject(Viewport);

  /** 0-based page of the list on screen. */
  private readonly _page = signal(0);

  /** How many rows fit without scrolling, per arrangement. */
  protected readonly pageSize = computed(() => ROWS_PER_PAGE[this.viewport.fit().layout]);

  protected readonly pageCount = computed(() => {
    const total = this.beats.total() ?? this.beats.beats().length;
    return Math.max(1, Math.ceil(total / this.pageSize()));
  });

  /** Clamped: a delete or a rotation can leave the old page past the end. */
  protected readonly page = computed(() => Math.min(this._page(), this.pageCount() - 1));

  /** The rows on screen — the page never scrolls, it pages. */
  protected readonly visible = computed(() => {
    const start = this.page() * this.pageSize();
    return this.beats.beats().slice(start, start + this.pageSize());
  });

  private readonly _pendingLoad = signal<Beat | null>(null);
  private readonly _pendingDelete = signal<Beat | null>(null);

  protected readonly pendingLoad = this._pendingLoad.asReadonly();
  protected readonly pendingDelete = this._pendingDelete.asReadonly();

  /** Each beat's summary, worked out once per listing rather than on every render. */
  protected readonly summaries = computed(() => {
    const map = new Map<string, BeatSummary | null>();
    for (const beat of this.beats.beats())
      map.set(beat.id, summarize(this.storage.parse(beat.data)));
    return map;
  });

  constructor() {
    void this.fetch();

    // Leaving the page stops a preview; Home reloads its own pattern into the engine.
    inject(DestroyRef).onDestroy(() => this.preview.stop());
  }

  /** Wait for the boot refresh to say who is signed in, then list their beats. */
  private async fetch(): Promise<void> {
    await this.auth.restore();
    if (this.auth.isSignedIn()) await this.beats.refresh();
  }

  protected summaryOf(beat: Beat): BeatSummary | null {
    return this.summaries().get(beat.id) ?? null;
  }

  protected signIn(): void {
    void this.router.navigate(['/auth']);
  }

  protected previousPage(): void {
    this._page.set(Math.max(0, this.page() - 1));
  }

  /** Next page, fetching more from the server first when the held rows run out. */
  protected async nextPage(): Promise<void> {
    const next = this.page() + 1;
    if (next >= this.pageCount()) return;

    const needed = (next + 1) * this.pageSize();
    while (this.beats.beats().length < needed && this.beats.hasNext()) {
      const before = this.beats.beats().length;
      await this.beats.loadMore();
      if (this.beats.beats().length === before) break; // the fetch failed; stop asking
    }
    this._page.set(next);
  }

  protected onPreview(beat: Beat): void {
    void this.preview.toggle(beat);
  }

  /** Load straight away, or ask first when it would discard unsaved work. */
  protected onLoad(beat: Beat): void {
    if (this.beats.isDirty()) {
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

    if (this.preview.previewing() === beat.id) this.preview.stop();
    void this.beats.remove(beat.id);
  }

  protected cancelDelete(): void {
    this._pendingDelete.set(null);
  }

  protected onRename(beat: Beat, title: string): void {
    void this.beats.rename(beat.id, title);
  }

  /** Put the beat on the grid and go to Home, where it now is. */
  private load(beat: Beat): void {
    this.preview.stop();
    if (this.beats.load(beat)) void this.router.navigate(['/']);
  }
}
