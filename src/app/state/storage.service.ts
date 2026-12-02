import { Injectable } from '@angular/core';
import { decodeSnapshot, encodeSnapshot, PatternSnapshot } from '../core/saved-state';

/** Where auto-save keeps the pattern. */
const KEY = 'beatit.state';
/**
 * Older keys, read in order when the current one is absent and never written
 * or deleted: the same blob under the product's old name (renamed 2026-12-02),
 * then the pre-kit v1 save.
 */
const FALLBACK_KEYS = ['pulse.state', 'pulse.state.v1'];
/**
 * Which saved beat the grid came from. Deliberately its own key rather than a
 * field in the saved state: that blob is what the server stores as a beat's
 * data, and putting a beat's own id inside it would be circular — and wrong the
 * moment the blob is loaded into a different beat.
 */
const BEAT_KEY = 'beatit.currentBeat';
/**
 * The beat pointer under the old name. Read as a fallback, and removed on the
 * next write: left behind, it would bring a beat back after Clear had let it go.
 */
const PRE_RENAME_BEAT_KEY = 'pulse.currentBeat';
const DEBOUNCE_MS = 300;

/**
 * Auto-save and restore: the browser's copy of the pattern. Only the storage
 * part — the saved format and its migrations live in core/saved-state.ts, so
 * the server's copy of a beat goes through exactly the same rules.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private timer?: ReturnType<typeof setTimeout>;
  private restored?: PatternSnapshot | null;

  /**
   * The pattern as it was saved when the app started, or null if there is none
   * or it cannot be read. Read once: several stores restore their part of it,
   * and they must all see the same snapshot.
   */
  restore(): PatternSnapshot | null {
    if (this.restored === undefined) {
      const raw = [KEY, ...FALLBACK_KEYS].map(readRaw).find((value) => value !== null) ?? null;
      this.restored = raw === null ? null : decodeSnapshot(parseJson(raw));
    }

    return this.restored;
  }

  /** Debounced write of the pattern, in the current saved format. */
  save(snapshot: PatternSnapshot): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(
      () => write(KEY, JSON.stringify(encodeSnapshot(snapshot))),
      DEBOUNCE_MS,
    );
  }

  /**
   * Remember (or forget) which beat the grid came from, so a reload does not
   * orphan it. Only the id is kept: the beat itself is re-fetched, which also
   * re-checks that it still exists and still belongs to whoever is signed in.
   */
  rememberBeat(id: string | null): void {
    remove(PRE_RENAME_BEAT_KEY);
    if (id === null) remove(BEAT_KEY);
    else write(BEAT_KEY, id);
  }

  recallBeat(): string | null {
    return readRaw(BEAT_KEY) ?? readRaw(PRE_RENAME_BEAT_KEY);
  }
}

// Storage can be full, or switched off (private windows, blocked site data):
// auto-save is a convenience, so a failure is ignored rather than surfaced.

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore quota / unavailable storage
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore unavailable storage
  }
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
