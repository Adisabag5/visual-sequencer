import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { Beat } from '../../../api/api.types';
import { AuthStore } from '../../../state/auth.store';
import { BeatListStore } from '../../../state/beat-list.store';
import { CurrentBeatStore } from '../../../state/current-beat.store';
import { SequencerStore } from '../../../state/sequencer.store';
import { fitScreen, Viewport } from '../../../shared/viewport/viewport';
import { BeatsPage } from './beats-page';

function beat(id: string, title: string): Beat {
  return {
    id,
    userId: 'u',
    collectionId: null,
    title,
    data: { version: 2 },
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

function setup(opts: { signedIn: boolean; dirty?: boolean; list?: Beat[] }) {
  const auth = {
    isSignedIn: signal(opts.signedIn),
    isRestoring: signal(false),
    restore: vi.fn().mockResolvedValue(undefined),
  };
  const beats = {
    beats: signal<Beat[]>(opts.list ?? []),
    total: signal<number | null>(opts.list?.length ?? null),
    beat: signal(null),
    isDirty: signal(opts.dirty ?? false),
    isLoading: signal(false),
    error: signal(null),
    hasNext: signal(false),
    refresh: vi.fn().mockResolvedValue(undefined),
    // the page asks for a row count and hears whether it arrived; how the store
    // fetches it is the store's spec
    ensureLoaded: vi.fn<(count: number) => Promise<boolean>>().mockResolvedValue(true),
    load: vi.fn().mockReturnValue(true),
  };
  const sequencer = {
    previewing: signal<string | null>(null),
    audioError: signal<string | null>(null),
    togglePreview: vi.fn(),
    stopPreview: vi.fn(),
    loadBeat: vi.fn((beat: Beat) => beats.load(beat)),
    renameBeat: vi.fn().mockResolvedValue(true),
    deleteBeat: vi.fn().mockResolvedValue(true),
  };

  const screen = signal(fitScreen(1440, 900));

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthStore, useValue: auth },
      // one fake plays both: the list, and the current beat it marks as active
      { provide: BeatListStore, useValue: beats },
      { provide: CurrentBeatStore, useValue: beats },
      { provide: SequencerStore, useValue: sequencer },
      // a fixed laptop screen, so rows-per-page does not depend on the test window
      { provide: Viewport, useValue: { fit: screen } },
    ],
  });

  const fixture = TestBed.createComponent(BeatsPage);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const el = fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as
      HTMLButtonElement | undefined;

  return { fixture, el, auth, beats, sequencer, navigate, button, screen };
}

describe('BeatsPage', () => {
  it('asks a signed-out visitor to sign in, and fetches nothing', async () => {
    const { fixture, el, beats } = setup({ signedIn: false });
    await fixture.whenStable();

    expect(el.textContent).toContain('Your saved beats live with your account.');
    expect(beats.refresh).not.toHaveBeenCalled();
  });

  it('lists the account’s beats once the session is known', async () => {
    const { fixture, el, beats } = setup({
      signedIn: true,
      list: [beat('1', 'One'), beat('2', 'Two')],
    });
    await fixture.whenStable();

    expect(beats.refresh).toHaveBeenCalled();
    expect(el.querySelectorAll('app-beat-row').length).toBe(2);
  });

  it('loads straight onto Home when there is nothing to lose', async () => {
    const { fixture, beats, navigate, button, sequencer } = setup({
      signedIn: true,
      list: [beat('1', 'One')],
    });
    await fixture.whenStable();

    button('Load')!.click();

    // the sequencer store stops any preview as part of loading
    expect(sequencer.loadBeat).toHaveBeenCalled();
    expect(beats.load).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('asks before loading over unsaved changes', async () => {
    const { fixture, el, beats, button } = setup({
      signedIn: true,
      dirty: true,
      list: [beat('1', 'One')],
    });
    await fixture.whenStable();

    button('Load')!.click();
    await fixture.whenStable();

    expect(beats.load).not.toHaveBeenCalled();
    expect(el.textContent).toContain('unsaved changes');

    button('Load anyway')!.click();
    expect(beats.load).toHaveBeenCalled();
  });

  it('confirms before deleting', async () => {
    const { fixture, el, sequencer, button } = setup({ signedIn: true, list: [beat('1', 'One')] });
    await fixture.whenStable();

    (el.querySelector('button[aria-label="Delete One"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('cannot be undone');
    expect(sequencer.deleteBeat).not.toHaveBeenCalled();

    button('Delete')!.click();
    // the sequencer store also stops its preview and lets go of it if it is the current beat
    expect(sequencer.deleteBeat).toHaveBeenCalledWith('1');
  });

  it('says when the sound failed to load', async () => {
    const { fixture, el, sequencer } = setup({ signedIn: true, list: [beat('1', 'One')] });
    sequencer.audioError.set("The sound didn't load.");
    await fixture.whenStable();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain("The sound didn't load.");
  });

  it('stops a preview when the page goes away', async () => {
    const { fixture, sequencer } = setup({ signedIn: true });
    await fixture.whenStable();

    fixture.destroy();

    expect(sequencer.stopPreview).toHaveBeenCalled();
  });

  describe('paging instead of scrolling', () => {
    const many = Array.from({ length: 7 }, (_, i) => beat(String(i + 1), `Beat ${i + 1}`));

    it('shows one page of rows and says how many pages there are', async () => {
      const { fixture, el } = setup({ signedIn: true, list: many });
      await fixture.whenStable();

      // a laptop screen gets the wide arrangement, which fits four rows
      expect(el.querySelectorAll('app-beat-row').length).toBe(4);
      expect(el.textContent).toContain('Page 1 of 2');
    });

    it('moves between pages', async () => {
      const { fixture, el } = setup({ signedIn: true, list: many });
      await fixture.whenStable();

      (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(el.querySelectorAll('app-beat-row').length).toBe(3);
      expect(el.textContent).toContain('Page 2 of 2');

      (el.querySelector('button[aria-label="Previous page"]') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(el.textContent).toContain('Page 1 of 2');
    });

    it('asks the list for every row of the next page before showing it', async () => {
      const { fixture, el, beats } = setup({ signedIn: true, list: many.slice(0, 5) });
      beats.total.set(7);
      beats.hasNext.set(true);
      beats.ensureLoaded.mockImplementation(async () => {
        beats.beats.set(many);
        return true;
      });
      await fixture.whenStable();

      (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
      await fixture.whenStable();

      // page 2 of a four-row layout ends at row 8
      expect(beats.ensureLoaded).toHaveBeenCalledWith(8);
      expect(el.querySelectorAll('app-beat-row').length).toBe(3);
    });

    it('stays on the page when the next rows fail to arrive', async () => {
      // the review's case: more beats on the server than held, and the fetch fails
      const { fixture, el, beats } = setup({ signedIn: true, list: many.slice(0, 5) });
      beats.total.set(7);
      beats.hasNext.set(true);
      beats.ensureLoaded.mockResolvedValue(false); // nothing new arrives
      await fixture.whenStable();

      (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(el.textContent).toContain('Page 1 of 2');
      expect(el.querySelectorAll('app-beat-row').length).toBe(4);
    });

    it('keeps the first beat on screen when a resize changes the rows per page', async () => {
      // the review's case: 21 saved, the first 20 held
      const twenty = Array.from({ length: 20 }, (_, i) => beat(String(i + 1), `Beat ${i + 1}`));
      const { fixture, el, beats, screen } = setup({ signedIn: true, list: twenty });
      beats.total.set(21);
      beats.hasNext.set(true);
      screen.set(fitScreen(844, 390)); // phone on its side: three rows a page
      await fixture.whenStable();

      for (let i = 0; i < 5; i++) {
        (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
        await fixture.whenStable();
      }
      expect(el.textContent).toContain('Page 6 of 7'); // Beats 16–18
      expect(beats.ensureLoaded).toHaveBeenLastCalledWith(18); // all held already

      screen.set(fitScreen(1440, 900)); // four a page
      await fixture.whenStable();

      // page 6 of the wide cut would be Beat 21, which is not held: an empty page.
      // Instead the page that holds Beat 16.
      const titles = [...el.querySelectorAll('app-beat-row')].map((r) => r.textContent ?? '');
      expect(titles).toHaveLength(4);
      expect(titles.some((t) => t.includes('Beat 16'))).toBe(true);
      expect(el.textContent).toContain('Page 4 of 6');
    });

    it('turns to the page after the one on screen when a resize lands mid-fetch', async () => {
      // the review's case: 41 saved, the first 40 held
      const forty = Array.from({ length: 40 }, (_, i) => beat(String(i + 1), `Beat ${i + 1}`));
      const { fixture, el, beats, screen } = setup({ signedIn: true, list: forty });
      beats.total.set(41);
      beats.hasNext.set(true);
      screen.set(fitScreen(844, 390)); // three rows a page
      await fixture.whenStable();

      for (let i = 0; i < 12; i++) {
        (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
        await fixture.whenStable();
      }
      expect(el.textContent).toContain('Page 13 of 14'); // Beats 37–39

      // Next needs Beat 41, so it fetches — and the window widens before it answers
      let arrive!: (ok: boolean) => void;
      beats.ensureLoaded.mockImplementation(
        () => new Promise<boolean>((resolve) => (arrive = resolve)),
      );
      (el.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
      screen.set(fitScreen(1440, 900)); // four a page: Beats 37–40 are now on screen
      await fixture.whenStable();
      expect(el.textContent).toContain('Page 10 of 11');

      beats.ensureLoaded.mockImplementation(async () => {
        beats.beats.set([...forty, beat('41', 'Beat 41')]);
        beats.hasNext.set(false);
        return true;
      });
      arrive(true);
      await new Promise((resolve) => setTimeout(resolve)); // the page fetches once more, for 41
      await fixture.whenStable();

      // the old destination (Beat 40) is on the page already on screen; Next goes past it
      const titles = [...el.querySelectorAll('app-beat-row')].map((r) => r.textContent ?? '');
      expect(titles).toHaveLength(1);
      expect(titles[0]).toContain('Beat 41');
      expect(el.textContent).toContain('Page 11 of 11');
      expect(beats.ensureLoaded).toHaveBeenLastCalledWith(44);
    });

    it('has no pager when everything fits', async () => {
      const { fixture, el } = setup({ signedIn: true, list: many.slice(0, 3) });
      await fixture.whenStable();

      expect(el.querySelector('nav[aria-label="Pages"]')).toBeNull();
    });
  });
});
