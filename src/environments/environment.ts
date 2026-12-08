/** Development. Swapped for environment.production.ts by an angular.json fileReplacement. */
export const environment = {
  production: false,
  /**
   * Must match PORT in sequencer-server/.env, plus the server's /api prefix — every
   * server route is mounted under it, so without the prefix every call 404s.
   */
  apiBaseUrl: 'http://localhost:3000/api',
  /**
   * Shows "Continue with Google" on the auth page. The server only mounts
   * /auth/google when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set in its
   * .env; without them the button leads to a 404. On in development so the
   * flow can be tried locally — turn it off if your local server has no keys.
   */
  googleSignIn: true,
};
