import { expect, test } from '@playwright/test';
import {
  customKitTag,
  expectBpm,
  expectSaved,
  nudgeTempo,
  openApp,
  pad,
  padsOn,
  presetButton,
} from './helpers';

/**
 * Kit system on the mixer: the presets row, customize mode's voice pickers, and
 * persistence of kit + voices + pattern + tempo across reloads.
 */
test.describe('kit system', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
  });

  test('first run loads the default kit', async ({ page }) => {
    await expect(presetButton(page, 'Musical 8')).toHaveAttribute('aria-pressed', 'true');
    await expect(presetButton(page, 'Club / Techno')).toHaveAttribute('aria-pressed', 'false');
  });

  test('loading a preset lights it and fills the grid', async ({ page }) => {
    await presetButton(page, 'Club / Techno').click();

    await expect(presetButton(page, 'Club / Techno')).toHaveAttribute('aria-pressed', 'true');
    await expect(presetButton(page, 'Musical 8')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('app-track-row').nth(3).getByText('Rimshot')).toBeVisible();
    expect(await padsOn(page).count()).toBeGreaterThan(0);
  });

  test('customize mode swaps a voice and marks the kit custom', async ({ page }) => {
    await page.getByRole('button', { name: 'Customize' }).click();
    await page.getByLabel('Voice for track 1', { exact: true }).selectOption('marimba');

    await expect(customKitTag(page)).toBeVisible();
    await expect(presetButton(page, 'Musical 8')).toHaveAttribute('aria-pressed', 'false');

    const customize = page.getByRole('button', { name: 'Customize' });
    await customize.click();
    await expect(customize).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('app-track-row').nth(0).locator('.track-name')).toHaveText('Marimba');
  });

  test('reload restores kit, pattern, and tempo', async ({ page }) => {
    await presetButton(page, 'Lo-fi / Organic').click();
    await pad(page, 0, 1).click(); // off in the Lo-fi preset — a manual edit on top of it
    await nudgeTempo(page, -2);
    await expectBpm(page, 116);

    await expectSaved(
      page,
      (s) => s.activeKit === 'lofi' && s.bpm === 116 && s.tracks[0].steps[1].on,
    );
    await page.reload();

    await expect(presetButton(page, 'Lo-fi / Organic')).toHaveAttribute('aria-pressed', 'true');
    await expectBpm(page, 116);
    await expect(pad(page, 0, 0)).toHaveAttribute('aria-pressed', 'true'); // from the preset
    await expect(pad(page, 0, 1)).toHaveAttribute('aria-pressed', 'true'); // the manual edit
  });

  test('reload restores custom voices', async ({ page }) => {
    await page.getByRole('button', { name: 'Customize' }).click();
    await page.getByLabel('Voice for track 1', { exact: true }).selectOption('eight08');

    await expectSaved(page, (s) => s.activeKit === null && s.tracks[0].voice === 'eight08');
    await page.reload();

    await expect(customKitTag(page)).toBeVisible();
    await expect(page.locator('app-track-row').nth(0)).toContainText('808 Kick');
  });
});
