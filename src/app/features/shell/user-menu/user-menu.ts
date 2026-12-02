import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../state/auth.store';

/** What the session looks like from here — exposed on the host for styling and tests. */
export type SessionView = 'restoring' | 'signed-in' | 'signed-out';

/**
 * The user menu (glossary): the button at the right of the header and the menu
 * behind it. Signed out it offers Sign in; signed in it names the account and
 * offers Your beats and Sign out. Replaces the old session button.
 *
 * Whether the menu is open is this component's own UI state — nothing else
 * reads it, so it does not belong in a store.
 */
@Component({
  selector: 'app-user-menu',
  imports: [RouterLink],
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-session]': 'session()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'close()',
  },
})
export class UserMenu {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly _open = signal(false);
  /** In-flight sign-out: the state of this click, not of the session. */
  private readonly _signingOut = signal(false);

  readonly open = this._open.asReadonly();
  readonly signingOut = this._signingOut.asReadonly();

  /**
   * Three states, not two: on a reload the session is unknown until the boot
   * refresh answers, and showing "signed out" in that window is the wrong answer.
   */
  readonly session = computed<SessionView>(() => {
    if (this.auth.isRestoring()) return 'restoring';

    return this.auth.isSignedIn() ? 'signed-in' : 'signed-out';
  });

  readonly triggerLabel = computed(() => {
    switch (this.session()) {
      case 'restoring':
        return 'Account menu, checking your session';
      case 'signed-in':
        return 'Account menu, signed in';
      default:
        return 'Account menu, signed out';
    }
  });

  readonly email = computed(() => this.auth.account()?.email ?? '');

  toggle(): void {
    if (this.session() === 'restoring') return;
    this._open.update((open) => !open);
  }

  close(): void {
    this._open.set(false);
  }

  /** A click anywhere outside the menu closes it. */
  onDocumentClick(event: MouseEvent): void {
    if (!this._open()) return;
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  signIn(): void {
    this.close();
    void this.router.navigate(['/auth']);
  }

  async signOut(): Promise<void> {
    if (this._signingOut()) return;

    this._signingOut.set(true);
    try {
      await this.auth.signOut();
    } finally {
      this._signingOut.set(false);
      this.close();
    }
  }
}
