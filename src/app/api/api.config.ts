import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

/**
 * Where sequencer-server lives.
 *
 * The value comes from the environment file, which angular.json swaps for the
 * production one at build time — otherwise a shipped build would tell every
 * visitor's browser to call their own machine. Specs override the token directly.
 *
 * In development it must match PORT in sequencer-server/.env: a request to a dead port
 * surfaces in the browser console as a CORS error, which sends you looking in
 * entirely the wrong place.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

/**
 * Whether sequencer-server offers Google sign-in. It mounts /auth/google only
 * when it has Google credentials, and nothing tells the client whether it does,
 * so the environment file says so instead and the button ships switched off
 * until it does. Specs override the token directly.
 */
export const GOOGLE_SIGN_IN_ENABLED = new InjectionToken<boolean>('GOOGLE_SIGN_IN_ENABLED', {
  providedIn: 'root',
  factory: () => environment.googleSignIn,
});
