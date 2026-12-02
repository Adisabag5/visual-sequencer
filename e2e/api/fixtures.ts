import { expect, Locator, Page, test as base } from '@playwright/test';

/**
 * Fixtures for the API-backed specs: the ones that need a real server and a
 * real database, not just the grid.
 *
 * Each worker presents its own client IP. Sign-in and sign-up are rate limited
 * to 10/min per IP, and five workers signing up in parallel would otherwise
 * share one budget and start handing each other 429s — a flake that would look
 * like an auth bug. The server trusts X-Forwarded-For because the e2e run sets
 * TRUST_PROXY=1, which is the same mechanism nginx uses in production, so this
 * needs no test-only branch in the server.
 */
export const test = base.extend<{ clientIp: string }>({
  /**
   * A distinct client IP per test, derived from its id so it is stable across
   * runs and unique across tests.
   *
   * Sign-in and sign-up allow 10/min per IP. Sharing one IP across the suite
   * trips that after the tenth test and the rest fail at signup — which reads
   * like an auth bug rather than a budget. Per worker was not enough either:
   * one worker can own more than ten tests. Per test, each signup is the only
   * call on its own budget.
   *
   * The server trusts X-Forwarded-For because the run sets TRUST_PROXY=1, the
   * same mechanism nginx uses in production — so this needs no test-only
   * branch in the server.
   */
  // Playwright reads this parameter to work out which fixtures a fixture
  // depends on, so it has to be an object pattern even when it needs none —
  // a named parameter makes it throw. That collides with no-empty-pattern.
  // eslint-disable-next-line no-empty-pattern
  clientIp: async ({}, use, testInfo) => {
    let hash = 0;
    for (const ch of testInfo.testId) hash = (hash * 31 + ch.charCodeAt(0)) % 64516;

    await use(`10.90.${1 + Math.floor(hash / 254)}.${1 + (hash % 254)}`);
  },

  context: async ({ browser, clientIp }, use) => {
    const context = await browser.newContext({
      extraHTTPHeaders: { 'X-Forwarded-For': clientIp },
    });

    await use(context);
    await context.close();
  },
});

export { expect };

/** A fresh account per test, so tests never collide over one row. */
export function freshEmail(): string {
  return `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.invalid`;
}

const PASSWORD = 'e2e-Password-123';

/** Create an account through the UI and land back on the mixer. */
export async function signUp(page: Page, email = freshEmail()): Promise<string> {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Create one' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-in');

  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/**
 * Sign out through the user menu and wait until it is done.
 *
 * The wait is the point. Sign-out is a server call that clears the refresh
 * cookie; navigating before it answers cancels it, the cookie survives, and the
 * next page load quietly signs the person back in — so a following
 * `page.goto('/auth')` is bounced to `/` and the test times out looking for the
 * sign-in form. Waiting for the menu to report "signed-out" means the call finished.
 */
export async function signOut(page: Page): Promise<void> {
  await userMenu(page).locator('.user-btn').click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-out');
}

/** The user menu in the header; its `data-session` says signed-in / signed-out / restoring. */
export function userMenu(page: Page): Locator {
  return page.locator('app-user-menu');
}

/** The control panel's BEAT display: the current beat's title, and "Edited" when it has moved on. */
export function beatDisplay(page: Page): Locator {
  return page.locator('[data-testid="beat-display"]');
}

/** Go to the Beats page through the header nav (keeps the app, and the grid, in memory). */
export async function openBeats(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Beats' }).click();
  await expect(page).toHaveURL(/\/beats$/);
}

/** Back to the mixer through the header nav. */
export async function openHome(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** The step pad for one step of one track (0-based). */
export function pad(page: Page, trackIndex: number, stepIndex: number): Locator {
  return page
    .locator('app-track-row')
    .nth(trackIndex)
    .locator('app-step-pad button')
    .nth(stepIndex);
}

/** Save the grid, naming it when the first save asks. */
export async function save(page: Page, title?: string): Promise<void> {
  await page.locator('app-save-control button').first().click();

  if (title !== undefined) {
    await page.getByLabel('Beat title').fill(title);
    await page.getByRole('button', { name: 'Confirm title' }).click();
  }

  await expect(page.locator('app-save-control')).toContainText(/saved/i);
}

export function beatRows(page: Page): Locator {
  return page.locator('app-beat-row');
}

/** The Beats page's list, so role queries do not also match the header. */
export function beatsList(page: Page): Locator {
  return page.getByRole('region', { name: 'Saved beats' });
}

/** The Load button on the first beat row. */
export function loadBeat(page: Page): Locator {
  return beatRows(page).first().getByRole('button', { name: 'Load', exact: true });
}
