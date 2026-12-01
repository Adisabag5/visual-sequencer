import { expect, test } from '@playwright/test';
import { expectBpm, expectSaved, nudgeTempo, openApp, pad, padsOn, playButton } from './helpers';

/**
 * Core sequencer flow (CLAUDE.md): toggle steps → play → inspect → clear →
 * reload restores.
 */
test.describe('core flow', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
  });

  test('steps toggle on and off', async ({ page }) => {
    await page.getByRole('button', { name: 'Clear' }).click();
    const step = pad(page, 0, 3);
    await expect(step).toHaveAttribute('aria-pressed', 'false');
    await step.click();
    await expect(step).toHaveAttribute('aria-pressed', 'true');
    await step.click();
    await expect(step).toHaveAttribute('aria-pressed', 'false');
  });

  test('play advances the playhead; stop halts it', async ({ page }) => {
    await playButton(page).click();
    await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');

    // Exactly one step number is lit, and it moves as the transport runs.
    const playheadColumn = () =>
      page
        .locator('.ruler-slot')
        .evaluateAll((slots) => slots.findIndex((s) => s.classList.contains('ruler-playhead')));
    await expect(page.locator('.ruler-playhead')).toHaveCount(1);
    const first = await playheadColumn();
    await expect.poll(playheadColumn).not.toBe(first);

    await playButton(page).click();
    await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.ruler-playhead')).toHaveCount(0);
  });

  test('clear turns every step off', async ({ page }) => {
    // The default kit ships with a preset pattern, so the grid starts non-empty.
    expect(await padsOn(page).count()).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(padsOn(page)).toHaveCount(0);
  });

  test('clicking a step picks it for the pitch knob', async ({ page }) => {
    const knob = page.getByRole('slider', { name: 'Step pitch' });
    await expect(knob).toHaveAttribute('aria-disabled', 'true');

    await page.getByRole('button', { name: 'Clear' }).click();
    await pad(page, 2, 5).click();

    await expect(page.locator('app-control-panel')).toContainText('Step 6 · Snare');
    await knob.focus();
    await knob.press('ArrowUp');
    await knob.press('ArrowUp');

    await expect(knob).toHaveAttribute('aria-valuenow', '2');
    await expectSaved(page, (s) => s.tracks[2].steps[5].pitch === 2);
  });

  test('pattern and tempo survive a reload', async ({ page }) => {
    await page.getByRole('button', { name: 'Clear' }).click();
    await pad(page, 0, 0).click();
    await pad(page, 2, 5).click();
    await nudgeTempo(page, 4);
    await expectBpm(page, 122);

    await expectSaved(
      page,
      (s) => s.bpm === 122 && s.tracks[0].steps[0].on && s.tracks[2].steps[5].on,
    );
    await page.reload();

    await expectBpm(page, 122);
    await expect(padsOn(page)).toHaveCount(2);
    await expect(pad(page, 0, 0)).toHaveAttribute('aria-pressed', 'true');
    await expect(pad(page, 2, 5)).toHaveAttribute('aria-pressed', 'true');
  });
});
