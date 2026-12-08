export const environment = {
  production: true,
  /**
   * Same-origin, under the server's /api prefix: the NestJS process serves both
   * this app and the API from one domain, so a relative base is all that is
   * needed and no CORS is involved.
   *
   * The prefix is not optional — every server route is mounted under it, so an
   * empty value here 404s every call. If the API is ever moved to its own host,
   * put the full origin in front ('https://api.example.com/api') and add that
   * origin to CORS_ORIGIN on the server, which also means restoring the
   * refresh cookie's SameSite=None.
   */
  apiBaseUrl: '/api',
  /**
   * Shows "Continue with Google" on the auth page. On since 2026-12-08, when
   * the production server got GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and
   * GOOGLE_CALLBACK_URL. If those are ever removed from the box, /auth/google
   * stops being mounted and this must go back to false, or the button 404s.
   */
  googleSignIn: true,
};
