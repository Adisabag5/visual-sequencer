import { expect, test } from '@playwright/test';
import { openApp, playButton } from './helpers';

/**
 * The sound engine (Tone.js) is its own chunk, downloaded when the mixer opens.
 * If that download fails, pressing play says so instead of doing nothing, and
 * nothing plays. Chromium remembers a failed module download for the life of the
 * page, so the way back is a reload — which the message asks for.
 */
test('a failed sound download is shown, and a reload recovers', async ({ page }) => {
  let failDownload = true;

  // Fail the one script that holds the Tone scheduler; every other script loads.
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (failDownload && body.includes('scheduleRepeat')) return route.abort('failed');
    return route.fulfill({ response, body });
  });

  await openApp(page);
  await playButton(page).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText("The sound didn't load");
  await expect(alert).toContainText('No sound · reload');
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');

  // the compact layouts hide the section labels, but not this one
  for (const size of [
    { width: 390, height: 760 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await expect(alert.getByText('No sound · reload')).toBeVisible();
  }

  await page.setViewportSize({ width: 1280, height: 800 });

  failDownload = false;
  await page.reload();
  await playButton(page).click();

  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(alert).toHaveCount(0);
  await expect(page.getByText('Transport')).toBeVisible();
});
