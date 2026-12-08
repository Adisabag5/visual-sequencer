import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../state/auth.store';
import {
  GOOGLE_SIGN_IN_CANCELLED,
  GOOGLE_SIGN_IN_FAILED,
  googleSignInMessage,
} from '../../../state/google-sign-in';

/**
 * Where sequencer-server sends the browser at the end of a Google sign-in:
 * `/auth/callback` when it set the refresh cookie, `/auth/callback?error=<code>`
 * when it refused. Always a full page load, so the URL is read once.
 */
@Component({
  selector: 'app-auth-callback',
  imports: [RouterLink],
  templateUrl: './auth-callback.html',
  styleUrl: './auth-callback.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCallback {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Why the sign-in did not happen; null while it is still being completed. */
  private readonly _message = signal<string | null>(null);

  readonly message = this._message.asReadonly();

  constructor() {
    void this.complete();
  }

  private async complete(): Promise<void> {
    const code = this.route.snapshot.queryParamMap.get('error');

    // replaceUrl throughout: Back should never land on this page again, where
    // it would try to finish a sign-in that is already over.
    if (code === GOOGLE_SIGN_IN_CANCELLED) {
      await this.router.navigate(['/auth'], { replaceUrl: true });

      return;
    }

    if (code !== null) {
      this._message.set(googleSignInMessage(code));

      return;
    }

    if (await this.auth.completeGoogleSignIn()) {
      await this.router.navigate(['/'], { replaceUrl: true });

      return;
    }

    // The server said yes but the refresh found no session — a cookie that did
    // not stick, or a server that could not be reached. Nothing more specific
    // is known, so it is the generic failure.
    this._message.set(googleSignInMessage(GOOGLE_SIGN_IN_FAILED));
  }
}
