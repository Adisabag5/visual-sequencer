import { describe, expect, it, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthCallback } from './auth-callback';
import { AuthStore } from '../../../state/auth.store';
import { ApiClient } from '../../../api/api.client';
import { AuthResponse } from '../../../api/api.types';

const response: AuthResponse = {
  access_token: 'access.jwt',
  user: {
    id: '1',
    email: 'adi@example.com',
    role: 'USER',
    createdAt: '2026-08-23T00:00:00.000Z',
  },
};

const GENERIC = 'We couldn’t sign you in with Google. Please try again.';

/** Lets the page's async completion run to the end. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * The real AuthStore over a fake ApiClient, so the spec sees the actual restore
 * memoisation — the thing that keeps this page from racing the boot refresh.
 */
function setup(query: Record<string, string>, refresh = vi.fn(() => of(response))) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ApiClient, useValue: { refresh } },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
      },
    ],
  });

  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const auth = TestBed.inject(AuthStore);

  return { refresh, navigate, auth, start: () => TestBed.createComponent(AuthCallback) };
}

/** What the page shows once it has finished. */
async function shown(fixture: ReturnType<ReturnType<typeof setup>['start']>) {
  await settle();
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;

  return {
    message: element.querySelector('[role="alert"]')?.textContent?.trim() ?? null,
    backLink: element.querySelector('a.callback-action')?.getAttribute('href') ?? null,
  };
}

describe('AuthCallback', () => {
  describe('success (no error code)', () => {
    let harness: ReturnType<typeof setup>;

    beforeEach(() => {
      harness = setup({});
    });

    it('completes the session through refresh and goes into the app', async () => {
      const fixture = harness.start();

      expect(await shown(fixture)).toEqual({ message: null, backLink: null });
      expect(harness.auth.isSignedIn()).toBe(true);
      expect(harness.navigate).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    });

    it('shares the boot refresh instead of sending a second one', async () => {
      // the root component starts restore() on this same page load; a second
      // refresh would rotate the cookie out from under the first
      const boot = harness.auth.restore();
      const fixture = harness.start();
      await boot;
      await shown(fixture);

      expect(harness.refresh).toHaveBeenCalledTimes(1);
      expect(harness.navigate).toHaveBeenCalledTimes(1);
    });

    it('says "Signing you in…" while the refresh is still out', () => {
      const fixture = harness.start();
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Signing you in…');
    });
  });

  it('shows the generic failure when the refresh finds no session', async () => {
    const harness = setup(
      {},
      vi.fn(() => throwError(() => ({ kind: 'unauthorized', detail: null }))),
    );

    const page = await shown(harness.start());

    expect(page).toEqual({ message: GENERIC, backLink: '/auth' });
    expect(harness.navigate).not.toHaveBeenCalled();
  });

  it('returns a cancelled sign-in quietly to the sign-in page', async () => {
    const harness = setup({ error: 'cancelled' });

    const page = await shown(harness.start());

    expect(page.message).toBeNull();
    expect(harness.navigate).toHaveBeenCalledWith(['/auth'], { replaceUrl: true });
    expect(harness.refresh).not.toHaveBeenCalled();
  });

  describe('refusals', () => {
    it.each([
      ['provider_unverified', 'isn’t confirmed with Google yet'],
      ['no_email', 'Google didn’t share an email address'],
      ['account_unconfirmed', 'Open the confirmation link we emailed you'],
      ['link_required', 'Sign in with your email and password instead'],
      ['account_moved', 'Your account changed while you were signing in'],
      ['failed', GENERIC],
    ])('explains %s and offers the way back', async (code, expected) => {
      const harness = setup({ error: code });

      const page = await shown(harness.start());

      expect(page.message).toContain(expected);
      expect(page.backLink).toBe('/auth');
      expect(harness.navigate).not.toHaveBeenCalled();
      // a refusal sets no cookie; the page must not try to complete anything
      expect(harness.refresh).not.toHaveBeenCalled();
    });

    it('does not promise a "connect Google" setting that does not exist', async () => {
      const page = await shown(setup({ error: 'link_required' }).start());

      expect(page.message).not.toMatch(/settings|connect/i);
    });

    it.each(['access_denied', 'constructor', ''])(
      'treats an unrecognised code (%j) as the generic failure',
      async (code) => {
        const harness = setup({ error: code });

        const page = await shown(harness.start());

        expect(page.message).toBe(GENERIC);
        expect(harness.navigate).not.toHaveBeenCalled();
      },
    );
  });
});
