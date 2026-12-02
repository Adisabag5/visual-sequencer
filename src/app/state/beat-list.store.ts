import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '../api/api.client';
import { Beat } from '../api/api.types';
import { CurrentBeatStore } from './current-beat.store';
import { messageFor } from './error-message';

/** Where the listing got to. */
export type ListStatus = 'idle' | 'loading' | 'error';

const LIST_MESSAGES = {
  unauthorized: 'Your session expired. Sign in and try again.',
  fallback: 'Something went wrong with your beats. Try again.',
};

/**
 * The beat list (glossary): the signed-in account's saved beats, as the Beats
 * page shows them — fetched a server page at a time, renamed and deleted here.
 *
 * Renaming or deleting the current beat has to show on the mixer too, so this
 * store tells the current-beat store. The dependency runs one way only: the
 * current beat knows nothing about the list, which the Beats page refreshes
 * every time it opens.
 */
@Injectable({ providedIn: 'root' })
export class BeatListStore {
  private readonly api = inject(ApiClient);
  private readonly current = inject(CurrentBeatStore);

  private readonly _beats = signal<readonly Beat[]>([]);
  private readonly _total = signal<number | null>(null);
  private readonly _hasNext = signal(false);
  private readonly _page = signal(1);
  private readonly _status = signal<ListStatus>('idle');
  private readonly _error = signal<string | null>(null);

  readonly beats = this._beats.asReadonly();
  /** How many beats the account has in all — more than are held, until every page is in. */
  readonly total = this._total.asReadonly();
  readonly hasNext = this._hasNext.asReadonly();
  readonly status = this._status.asReadonly();
  readonly error = this._error.asReadonly();

  readonly isLoading = computed(() => this._status() === 'loading');

  /** Fetch the first page, replacing whatever is held. */
  refresh(): Promise<void> {
    return this.fetchPage(1, 'replace');
  }

  /**
   * Append the next page. Offset pagination can shift rows when the underlying
   * data changes between requests, so a beat saved meanwhile could in principle
   * repeat — the id guard keeps it out rather than rendering it twice.
   */
  loadMore(): Promise<void> {
    if (!this._hasNext() || this.isLoading()) return Promise.resolve();

    return this.fetchPage(this._page() + 1, 'append');
  }

  /**
   * Hold the first `count` beats — or every beat there is, if there are fewer —
   * fetching more pages as needed. The Beats page shows a few rows at a time;
   * the server sends 20.
   *
   * Answers whether that range is now held, so a caller can wait for the rows
   * before showing them. False means a fetch failed; `error` says why.
   */
  async ensureLoaded(count: number): Promise<boolean> {
    while (this._beats().length < count && this._hasNext()) {
      const before = this._beats().length;
      await this.loadMore();
      if (this._beats().length === before) return false; // the fetch failed; stop asking
    }

    return true;
  }

  async rename(id: string, title: string): Promise<boolean> {
    const trimmed = title.trim();
    if (trimmed.length === 0) return false;

    try {
      const updated = await firstValueFrom(this.api.updateBeat(id, { title: trimmed }));

      this._beats.update((beats) => beats.map((beat) => (beat.id === id ? updated : beat)));
      this.current.renamed(updated);

      return true;
    } catch (error) {
      this._error.set(messageFor(error, LIST_MESSAGES));

      return false;
    }
  }

  async remove(id: string): Promise<boolean> {
    try {
      await firstValueFrom(this.api.deleteBeat(id));

      this._beats.update((beats) => beats.filter((beat) => beat.id !== id));
      this._total.update((total) => (total === null ? null : Math.max(0, total - 1)));
      this.current.deleted(id);

      return true;
    } catch (error) {
      this._error.set(messageFor(error, LIST_MESSAGES));

      return false;
    }
  }

  private async fetchPage(page: number, mode: 'replace' | 'append'): Promise<void> {
    this._status.set('loading');
    this._error.set(null);

    try {
      const result = await firstValueFrom(this.api.listBeats(page));

      this._beats.update((held) =>
        mode === 'replace' ? result.items : dedupeById([...held, ...result.items]),
      );
      this._page.set(result.meta.page);
      this._total.set(result.meta.total);
      this._hasNext.set(result.meta.hasNext);
      this._status.set('idle');
    } catch (error) {
      this._error.set(messageFor(error, LIST_MESSAGES));
      this._status.set('error');
    }
  }
}

function dedupeById(beats: readonly Beat[]): Beat[] {
  const seen = new Map(beats.map((beat) => [beat.id, beat]));

  return [...seen.values()];
}
