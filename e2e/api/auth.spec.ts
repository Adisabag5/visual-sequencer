import { expect, freshEmail, signIn, signOut, signUp, test, userMenu } from './fixtures';

/**
 * The session, through the browser against a real server. The server's own e2e
 * already proves the endpoints; what only this can prove is that the pieces
 * meet — the cookie is actually stored and returned, the boot refresh exchanges
 * it for a token, and the UI reflects all of it.
 */
test.describe('signing in and out', () => {
  test('signing up leaves you signed in on the mixer', async ({ page }) => {
    await signUp(page);

    await expect(page).toHaveURL(/\/$/);
    await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-in');
  });

  test('the user menu names the account', async ({ page }) => {
    const email = await signUp(page);

    await userMenu(page).locator('.user-btn').click();

    await expect(page.getByRole('menu')).toContainText(email);
    await expect(page.getByRole('menuitem', { name: 'Your beats' })).toBeVisible();
  });

  test('the session survives a reload', async ({ page }) => {
    await signUp(page);
    await page.reload();

    // nothing is persisted but the httpOnly cookie: staying signed in means the
    // boot refresh traded it for a new access token
    await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-in');
  });

  test('signing out ends it, and a reload does not bring it back', async ({ page }) => {
    await signUp(page);
    await signOut(page);

    await page.reload();

    await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-out');
  });

  test('signing back in works', async ({ page }) => {
    const email = await signUp(page);
    await signOut(page);

    await signIn(page, email);

    await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-in');
  });

  test('a wrong password is refused, and says nothing specific', async ({ page }) => {
    const email = await signUp(page);
    await signOut(page);

    await signIn(page, email, 'not-the-password');

    // the server refuses to reveal whether the email exists, so the UI must not
    // invent a more specific message than it was given
    await expect(page.locator('.auth-error')).toHaveText(/email or password is incorrect/i);
    await expect(page).toHaveURL(/\/auth$/);
  });

  test('an unknown email is refused the same way', async ({ page }) => {
    await page.goto('/auth');
    await signIn(page, freshEmail(), 'whatever-123');

    await expect(page.locator('.auth-error')).toHaveText(/email or password is incorrect/i);
  });

  test('a duplicate signup is reported as such', async ({ page }) => {
    const email = await signUp(page);
    await signOut(page);

    await page.goto('/auth');
    await page.getByRole('button', { name: 'Create one' }).click();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('e2e-Password-123');
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.locator('.auth-error')).toHaveText(/already registered/i);
  });

  test('the Beats page invites a signed-out visitor to sign in', async ({ page }) => {
    await page.goto('/beats');

    await expect(page.getByRole('region', { name: 'Saved beats' })).toContainText(
      /saved beats live with your account/i,
    );
  });

  test('the mixer works signed out', async ({ page }) => {
    await page.goto('/');

    // the instrument has never needed an account; only saving does
    await expect(page.getByRole('region', { name: 'Mixer' })).toBeVisible();
    await expect(userMenu(page)).toHaveAttribute('data-session', 'signed-out');
  });
});
