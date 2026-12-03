import { describe, expect, it, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { ApiClient } from '../api/api.client';
import { Beat } from '../api/api.types';
import { ApiError } from '../api/api.errors';
import { BeatListStore } from './beat-list.store';
import { CurrentBeatStore } from './current-beat.store';
import { AuthStore, SessionStatus } from './auth.store';
import { PatternStore } from './pattern.store';
import { TransportStore } from './transport.store';
import { StorageService } from './storage.service';
import { installLocalStorageMock } from '../testing/local-storage-mock';
import { encodeSnapshot } from '../core/saved-state';

function page(items: Beat[], overrides: Record<string, unknown> = {}) {
  return {
    items,
    meta: {
      total: items.length,
      page: 1,
      limit: 20,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
      ...overrides,
    },
  };
}

function beat(overrides: Partial<Beat> = {}): Beat {
  return {
    id: '7',
    userId: '1',
    collectionId: null,
    title: 'Lo-fi',
    data: { version: 2 },
    createdAt: '2026-09-24T10:00:00.000Z',
    updatedAt: '2026-09-24T10:00:00.000Z',
    ...overrides,
  };
}

function setup({ keepStorage = false, status: initial = 'signed-in' as SessionStatus } = {}) {
  // A reload is a new store against the SAME localStorage. Reinstalling the
  // mock would wipe exactly the thing under test.
  if (!keepStorage) installLocalStorageMock();

  const api = {
    createBeat: vi.fn().mockReturnValue(of(beat())),
    updateBeat: vi.fn().mockReturnValue(of(beat({ title: 'Renamed' }))),
    deleteBeat: vi.fn().mockReturnValue(of(undefined)),
    getBeat: vi.fn().mockReturnValue(of(beat())),
    listBeats: vi.fn().mockReturnValue(of(page([beat()]))),
  };

  // Signed in by default: every beat operation needs a session, so that is the
  // state they actually run in. The boot and sign-out cases set it explicitly.
  const status = signal<SessionStatus>(initial);
  const auth = {
    status,
    isSignedIn: computed(() => status() === 'signed-in'),
    // resolves once the boot refresh has answered; syncWithSession awaits it
    restore: vi.fn().mockResolvedValue(undefined),
  };

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiClient, useValue: api },
      { provide: AuthStore, useValue: auth },
    ],
  });

  const store = TestBed.inject(BeatListStore);
  const current = TestBed.inject(CurrentBeatStore);
  const pattern = TestBed.inject(PatternStore);
  const transport = TestBed.inject(TransportStore);
  const storage = TestBed.inject(StorageService);

  /** A valid saved blob for the current grid, with overrides applied. */
  const savedBlob = (bpm: number) =>
    encodeSnapshot({ bpm, activeKit: pattern.activeKit(), tracks: pattern.tracks() });

  return { api, auth, store, current, pattern, transport, storage, savedBlob, status };
}

describe('BeatListStore', () => {
  let h: ReturnType<typeof setup>;

  beforeEach(() => {
    h = setup();
  });

  it('fetches the first page', async () => {
    await h.store.refresh();

    expect(h.store.beats()).toHaveLength(1);
    expect(h.store.total()).toBe(1);
    expect(h.store.hasNext()).toBe(false);
  });

  it('reports a listing failure without throwing', async () => {
    h.api.listBeats.mockReturnValue(throwError(() => ({ kind: 'offline' }) as ApiError));

    await h.store.refresh();

    expect(h.store.status()).toBe('error');
    expect(h.store.error()).toContain('Cannot reach the server');
  });

  it('renames in the list and reports the renamed beat', async () => {
    await h.store.refresh();

    expect((await h.store.rename('7', '  Renamed  '))?.title).toBe('Renamed');
    // trimmed, because the server requires 1-100 characters
    expect(h.api.updateBeat).toHaveBeenCalledWith('7', { title: 'Renamed' });
    expect(h.store.beats()[0].title).toBe('Renamed');
  });

  it('reports a failed rename and says why', async () => {
    await h.store.refresh();
    h.api.updateBeat.mockReturnValue(throwError(() => ({ kind: 'offline' }) as ApiError));

    expect(await h.store.rename('7', 'Renamed')).toBeNull();
    expect(h.store.beats()[0].title).toBe('Lo-fi');
    expect(h.store.error()).toContain('Cannot reach the server');
  });

  it('refuses a blank rename without calling the server', async () => {
    expect(await h.store.rename('7', '   ')).toBeNull();
    expect(h.api.updateBeat).not.toHaveBeenCalled();
  });

  it('appends the next page and remembers where it is', async () => {
    h.api.listBeats.mockReturnValueOnce(of(page([beat({ id: '1' })], { hasNext: true, total: 2 })));
    await h.store.refresh();

    h.api.listBeats.mockReturnValueOnce(of(page([beat({ id: '2' })], { page: 2, total: 2 })));
    await h.store.loadMore();

    expect(h.api.listBeats).toHaveBeenLastCalledWith(2);
    expect(h.store.beats().map((b) => b.id)).toEqual(['1', '2']);
    expect(h.store.hasNext()).toBe(false);
  });

  it('does not repeat a row that offset pagination shifted onto both pages', async () => {
    h.api.listBeats.mockReturnValueOnce(of(page([beat({ id: '1' })], { hasNext: true, total: 2 })));
    await h.store.refresh();

    // a beat saved between the two requests pushes row 1 onto page 2 as well
    h.api.listBeats.mockReturnValueOnce(
      of(page([beat({ id: '1' }), beat({ id: '2' })], { page: 2, total: 2 })),
    );
    await h.store.loadMore();

    expect(h.store.beats().map((b) => b.id)).toEqual(['1', '2']);
  });

  it('fetches pages until it holds enough rows, and stops when there are no more', async () => {
    h.api.listBeats.mockReturnValueOnce(of(page([beat({ id: '1' })], { hasNext: true, total: 3 })));
    await h.store.refresh();
    h.api.listBeats
      .mockReturnValueOnce(of(page([beat({ id: '2' })], { page: 2, hasNext: true, total: 3 })))
      .mockReturnValueOnce(of(page([beat({ id: '3' })], { page: 3, total: 3 })));

    expect(await h.store.ensureLoaded(10)).toBe(true); // all there is

    expect(h.store.beats().map((b) => b.id)).toEqual(['1', '2', '3']);
    expect(h.api.listBeats).toHaveBeenCalledTimes(3);
  });

  it('stops asking when a page fails to arrive', async () => {
    h.api.listBeats.mockReturnValueOnce(of(page([beat({ id: '1' })], { hasNext: true, total: 3 })));
    await h.store.refresh();
    h.api.listBeats.mockReturnValue(throwError(() => ({ kind: 'offline' }) as ApiError));

    expect(await h.store.ensureLoaded(10)).toBe(false);

    expect(h.api.listBeats).toHaveBeenCalledTimes(2);
  });

  it('will not ask for more when there is no next page', async () => {
    await h.store.refresh();
    h.api.listBeats.mockClear();

    await h.store.loadMore();

    expect(h.api.listBeats).not.toHaveBeenCalled();
  });

  it('drops a deleted beat from the list', async () => {
    await h.store.refresh();

    expect(await h.store.remove('7')).toBe(true);
    expect(h.store.beats()).toHaveLength(0);
    expect(h.store.total()).toBe(0);
  });

  it('keeps a beat the server would not delete', async () => {
    await h.store.refresh();
    h.api.deleteBeat.mockReturnValue(throwError(() => ({ kind: 'offline' }) as ApiError));

    expect(await h.store.remove('7')).toBe(false);
    expect(h.store.beats()).toHaveLength(1);
    expect(h.store.total()).toBe(1);
  });
});
