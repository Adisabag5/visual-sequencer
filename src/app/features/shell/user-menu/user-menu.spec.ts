import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { UserMenu } from './user-menu';
import { AuthStore, SessionStatus } from '../../../state/auth.store';

function setup(status: SessionStatus, signOut = vi.fn().mockResolvedValue(undefined)) {
  const auth = {
    status: signal(status),
    isSignedIn: signal(status === 'signed-in'),
    isRestoring: signal(status === 'restoring'),
    account: signal(status === 'signed-in' ? { email: 'dj@example.com' } : null),
    signOut,
  };

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
  });

  const fixture = TestBed.createComponent(UserMenu);
  const host = fixture.nativeElement as HTMLElement;
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const trigger = () => host.querySelector('.user-btn') as HTMLButtonElement;
  const item = (text: string) =>
    [...host.querySelectorAll('[role="menuitem"]')].find((el) => el.textContent?.includes(text)) as
      HTMLElement | undefined;

  return { auth, fixture, host, navigate, trigger, item };
}

describe('UserMenu', () => {
  it('says which session state it is in', async () => {
    for (const status of ['restoring', 'signed-in', 'signed-out'] as const) {
      const { fixture, host } = setup(status);
      await fixture.whenStable();
      expect(host.getAttribute('data-session')).toBe(status);
    }
  });

  it('does not open while the session is still unknown', async () => {
    const { fixture, trigger, host } = setup('restoring');
    await fixture.whenStable();

    trigger().click();
    await fixture.whenStable();

    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  describe('signed out', () => {
    it('offers Sign in, which goes to the auth page', async () => {
      const { fixture, trigger, item, navigate, auth } = setup('signed-out');
      await fixture.whenStable();

      trigger().click();
      await fixture.whenStable();
      item('Sign in')!.click();

      expect(navigate).toHaveBeenCalledWith(['/auth']);
      expect(auth.signOut).not.toHaveBeenCalled();
    });
  });

  describe('signed in', () => {
    it('names the account and offers Your beats and Sign out', async () => {
      const { fixture, trigger, item, host } = setup('signed-in');
      await fixture.whenStable();

      trigger().click();
      await fixture.whenStable();

      expect(host.textContent).toContain('dj@example.com');
      expect(item('Your beats')).toBeDefined();
      // the glossary term is "Sign out" — "Log out" is a listed synonym to avoid
      expect(item('Sign out')).toBeDefined();
    });

    it('signs out and closes', async () => {
      const { fixture, trigger, item, auth, host } = setup('signed-in');
      await fixture.whenStable();

      trigger().click();
      await fixture.whenStable();
      item('Sign out')!.click();
      await fixture.whenStable();

      expect(auth.signOut).toHaveBeenCalledTimes(1);
      expect(host.querySelector('[role="menu"]')).toBeNull();
    });
  });

  it('closes on Escape and on a click outside', async () => {
    const { fixture, trigger, host } = setup('signed-in');
    await fixture.whenStable();

    trigger().click();
    await fixture.whenStable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(host.querySelector('[role="menu"]')).toBeNull();

    trigger().click();
    await fixture.whenStable();
    document.body.click();
    await fixture.whenStable();
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });
});
