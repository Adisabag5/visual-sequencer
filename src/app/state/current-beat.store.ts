import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '../api/api.client';
import { Beat } from '../api/api.types';
import { decodeSnapshot, encodeSnapshot, SavedState } from '../core/saved-state';
import { AuthStore } from './auth.store';
import { messageFor } from './error-message';
import { PatternStore } from './pattern.store';
import { StorageService } from './storage.service';
import { TransportStore } from './transport.store';

/** Where a save got to. The UI shows a confirmation on 'saved'. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const SAVE_MESSAGES = {
  unauthorized: 'Your session expired. Sign in and try again.',
  invalid: 'The server refused that beat. Check the title.',
  fallback: 'Could not save. Try again.',
};

/**
 * The current beat (glossary): which saved beat the grid is, saving it, and
 * whether the grid has unsaved changes.
 *
 * The first save creates a beat and keeps its id; every save after that patches
 * it, so five clicks leave one row rather than five. Loading a beat makes it the
 * current beat, so the next save updates what you just opened instead of
 * cloning it.
 */
@Injectable({ providedIn: 'root' })
export class CurrentBeatStore {
  private readonly api = inject(ApiClient);
  private readonly storage = inject(StorageService);
  private readonly pattern = inject(PatternStore);
  private readonly transport = inject(TransportStore);
  private readonly auth = inject(AuthStore);

  private readonly _beat = signal<Beat | null>(null);
  private readonly _status = signal<SaveStatus>('idle');
  private readonly _error = signal<string | null>(null);

  /**
   * The grid as it stood at the last save, load, or fresh start, serialised.
   * Comparing against it is what makes "unsaved changes" a fact rather than a
   * flag that can drift out of step with reality.
   */
  private readonly _baseline = signal<string | null>(null);

  /**
   * The beat the grid is attached to — only while there is a session to attach
   * it to. Derived rather than cleared on sign-out: nothing has to notice the
   * session ending and write in response, so the header cannot be left showing
   * a beat nobody is signed in to.
   */
  readonly beat = computed(() => (this.auth.isSignedIn() ? this._beat() : null));
  readonly status = this._status.asReadonly();
  readonly error = this._error.asReadonly();

  readonly isSaving = computed(() => this._status() === 'saving');

  /** A title is only asked for once — the first save of a fresh pattern. */
  readonly needsTitle = computed(() => this.beat() === null);

  /** The grid right now, in the shape the server stores. */
  private readonly currentState = computed(() =>
    encodeSnapshot({
      bpm: this.transport.bpm(),
      activeKit: this.pattern.activeKit(),
      tracks: this.pattern.tracks(),
    }),
  );

  /** True when the grid has moved on since the last save, load or fresh start. */
  readonly isDirty = computed(() => {
    const baseline = this._baseline();

    return baseline !== null && baseline !== JSON.stringify(this.currentState());
  });

  constructor() {
    // A fresh page is not "unsaved changes" — whatever is on the grid at boot
    // is the starting point to measure against.
    this.rebaseline();
  }

  /**
   * Re-attach the beat the grid came from, once the session is known. Called by
   * the page that displays it rather than driven by an effect watching the
   * session: an effect here would write state in response to a signal, which
   * hides *when* the write happens.
   *
   * `restore()` is memoised, so awaiting it is both the wait for "is anyone
   * signed in" and the answer. Safe to call again — it returns early once a
   * beat is attached.
   *
   * Only the id survived the reload, so the beat is fetched back, which doubles
   * as the check that it still exists and is still ours. Anything else and we
   * quietly let go: a stale pointer would make the next save patch a row that
   * is gone or somebody else's.
   */
  async syncWithSession(): Promise<void> {
    await this.auth.restore();

    const id = this.storage.recallBeat();
    if (!this.auth.isSignedIn() || id === null || this._beat() !== null) return;

    try {
      const beat = await firstValueFrom(this.api.getBeat(id));

      this._beat.set(beat);

      // Baseline against what was SAVED, not against the grid. The grid was
      // restored from localStorage and may have moved on since the last save —
      // in which case "unsaved changes" is exactly what it should say.
      const saved = decodeSnapshot(beat.data);
      this._baseline.set(JSON.stringify(saved ? encodeSnapshot(saved) : this.currentState()));
    } catch {
      this.storage.rememberBeat(null);
    }
  }

  /**
   * Create the beat, or update it if this pattern has already been saved.
   * `title` is required for the first save and ignored afterwards: renaming is
   * a separate act, and silently retitling on every save would surprise people.
   */
  async save(title?: string): Promise<boolean> {
    const data: SavedState = this.currentState();
    // the gated one: signed out there is nothing to patch, so a save creates
    const existing = this.beat();

    this._status.set('saving');
    this._error.set(null);

    try {
      const beat =
        existing === null
          ? await firstValueFrom(this.api.createBeat({ title: (title ?? '').trim(), data }))
          : await firstValueFrom(this.api.updateBeat(existing.id, { data }));

      this.adopt(beat);
      this._status.set('saved');

      return true;
    } catch (error) {
      this._error.set(messageFor(error, SAVE_MESSAGES));
      this._status.set('error');

      return false;
    }
  }

  /**
   * Put a saved beat on the grid and make it the current beat. The data is
   * decoded first: a beat written by another build must not be able to leave
   * the grid half-applied.
   */
  load(beat: Beat): boolean {
    const snapshot = decodeSnapshot(beat.data);

    if (snapshot === null) {
      this._error.set('That beat could not be read. It may have been saved by a newer Beat It.');
      this._status.set('error');

      return false;
    }

    this.pattern.load(snapshot);
    this.transport.setBpm(snapshot.bpm);
    this.adopt(beat);
    this._status.set('idle');

    return true;
  }

  /**
   * Forget the current beat, so the next save creates a new one. Clearing the
   * pattern or loading a kit both mean "I am starting something else".
   */
  reset(): void {
    this._beat.set(null);
    this._status.set('idle');
    this._error.set(null);
    this.storage.rememberBeat(null);
    this.rebaseline();
  }

  /** A beat was renamed elsewhere: show the new title if it is this one. */
  renamed(beat: Beat): void {
    if (this._beat()?.id === beat.id) this._beat.set(beat);
  }

  /**
   * A beat was deleted. If it is this one, the grid stays as it is but is no
   * longer attached: the next save must create a new beat, not patch a row
   * that is gone.
   */
  deleted(id: string): void {
    if (this._beat()?.id === id) this.reset();
  }

  /** Drop a confirmation once it has been shown. */
  acknowledge(): void {
    if (this._status() === 'saved' || this._status() === 'error') this._status.set('idle');
  }

  private adopt(beat: Beat): void {
    this._beat.set(beat);
    this.storage.rememberBeat(beat.id);
    this.rebaseline();
  }

  /** Treat the grid as it stands as the new "no unsaved changes" mark. */
  private rebaseline(): void {
    this._baseline.set(JSON.stringify(this.currentState()));
  }
}
