/**
 * What sequencer-server puts in `/auth/callback?error=<code>` when a Google
 * sign-in does not end in a session. The codes are the server's contract:
 * renaming one there is a breaking change here.
 */

/** The person pressed Cancel at Google. Not an error: they simply go back. */
export const GOOGLE_SIGN_IN_CANCELLED = 'cancelled';

/** The catch-all — and what an unrecognised code is treated as. */
export const GOOGLE_SIGN_IN_FAILED = 'failed';

const FAILED_MESSAGE = 'We couldn’t sign you in with Google. Please try again.';

/**
 * A Map, not an object literal, so a code like `constructor` or `toString`
 * cannot find something on the prototype and show it as a message.
 */
const MESSAGES = new Map<string, string>([
  [
    'provider_unverified',
    'Your Google account’s email address isn’t confirmed with Google yet. ' +
      'Confirm it with Google, then try again.',
  ],
  [
    'no_email',
    'Google didn’t share an email address with Beat It, so we couldn’t sign you in. ' +
      'Try again and allow access to your email address.',
  ],
  [
    // A Beat It account has this address and has not confirmed it. The server
    // deliberately leaves the address out of the URL, so this cannot name it.
    'account_unconfirmed',
    'A Beat It account already uses this email address, but it hasn’t been confirmed yet. ' +
      'Open the confirmation link we emailed you when you signed up, then try again.',
  ],
  [
    // The address belongs to an existing account and is not a Gmail address, so
    // the server will not link Google to it on its own say-so.
    'link_required',
    'A Beat It account already uses this email address. ' +
      'Sign in with your email and password instead.',
  ],
  ['account_moved', 'Your account changed while you were signing in. Please try again.'],
  [GOOGLE_SIGN_IN_FAILED, FAILED_MESSAGE],
]);

/** What to tell a person whose Google sign-in came back with `code`. */
export function googleSignInMessage(code: string): string {
  return MESSAGES.get(code) ?? FAILED_MESSAGE;
}
