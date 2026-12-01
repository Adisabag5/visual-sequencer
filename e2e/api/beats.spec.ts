import {
  beatDisplay,
  beatRows,
  beatsList,
  expect,
  loadBeat,
  openBeats,
  openHome,
  pad,
  save,
  signOut,
  signUp,
  test,
} from './fixtures';

/**
 * Saving and the Beats page, against a real server. These are the paths that
 * unit tests cannot reach: the store's tests fake the API, and the server's e2e
 * never opens a browser.
 */
test.describe('saving a beat', () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page);
  });

  test('the first save asks for a name, then confirms', async ({ page }) => {
    await pad(page, 2, 3).click();
    await save(page, 'First Beat');

    await expect(beatDisplay(page)).toContainText('First Beat');
    await expect(page.locator('app-save-control')).toContainText(/1 beats?/);
  });

  test('the beat survives a reload and is still the one being edited', async ({ page }) => {
    await pad(page, 2, 3).click();
    await save(page, 'Survivor');

    await page.reload();

    // only the id is persisted; the beat is fetched back, which is also the
    // check that it still exists and is still ours
    await expect(beatDisplay(page)).toContainText('Survivor');
  });

  test('saving again updates it rather than making a second one', async ({ page }) => {
    await pad(page, 2, 3).click();
    await save(page, 'Only One');

    await pad(page, 2, 7).click();
    await save(page); // no title prompt expected

    await openBeats(page);
    await expect(beatRows(page)).toHaveCount(1);
  });

  test('the beat display shows "Edited" once the grid moves on', async ({ page }) => {
    await pad(page, 2, 3).click();
    await save(page, 'Dirty Later');
    await expect(beatDisplay(page)).not.toContainText('Edited');

    await pad(page, 2, 11).click();

    await expect(beatDisplay(page)).toContainText('Edited');
  });

  test('signing out lets go of the beat', async ({ page }) => {
    await pad(page, 2, 3).click();
    await save(page, 'Not Yours Now');

    await signOut(page);
    await expect(beatDisplay(page)).not.toContainText('Not Yours Now');
  });
});

test.describe('the Beats page', () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page);
    await pad(page, 2, 3).click();
    await save(page, 'Library Beat');
  });

  test('lists the saved beat and marks it as the one on the grid', async ({ page }) => {
    await openBeats(page);

    await expect(beatRows(page)).toHaveCount(1);
    await expect(beatRows(page).first()).toContainText('Library Beat');
    await expect(beatRows(page).first()).toContainText(/on the grid/i);
  });

  test('loading restores the saved pattern and goes back to the mixer', async ({ page }) => {
    await pad(page, 2, 3).click(); // undo the saved step
    await expect(pad(page, 2, 3)).toHaveAttribute('aria-pressed', 'false');

    await openBeats(page);
    await loadBeat(page).click();
    await beatsList(page).getByRole('button', { name: 'Load anyway' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(pad(page, 2, 3)).toHaveAttribute('aria-pressed', 'true');
  });

  test('warns before loading over unsaved changes', async ({ page }) => {
    await pad(page, 2, 9).click();

    await openBeats(page);
    await loadBeat(page).click();

    await expect(beatsList(page)).toContainText(/unsaved changes/i);
  });

  test('cancelling the warning leaves the grid alone', async ({ page }) => {
    await pad(page, 2, 9).click();
    await openBeats(page);
    await loadBeat(page).click();

    await beatsList(page).getByRole('button', { name: 'Cancel' }).click();
    await openHome(page);

    await expect(pad(page, 2, 9)).toHaveAttribute('aria-pressed', 'true');
  });

  test('previewing plays the beat in place and stops on a second press', async ({ page }) => {
    await openBeats(page);
    const preview = page.getByRole('button', { name: 'Preview Library Beat' });

    await preview.click();

    const stop = page.getByRole('button', { name: 'Stop Library Beat' });
    await expect(stop).toHaveAttribute('aria-pressed', 'true');
    await expect(beatRows(page).first()).toContainText(/playing/i);
    // the playhead runs through the little pattern picture
    await expect(beatRows(page).first().locator('.cell.is-head').first()).toBeVisible();

    await stop.click();
    await expect(preview).toHaveAttribute('aria-pressed', 'false');
  });

  test('renaming updates the row and the beat display', async ({ page }) => {
    await openBeats(page);
    await page.getByRole('button', { name: /^Rename / }).click();
    await page.getByLabel('Beat title').fill('Renamed Beat');
    await page.getByRole('button', { name: 'Confirm new title' }).click();

    await expect(beatRows(page).first()).toContainText('Renamed Beat');
    await openHome(page);
    await expect(beatDisplay(page)).toContainText('Renamed Beat');
  });

  test('deleting asks first, and cancelling keeps the beat', async ({ page }) => {
    await openBeats(page);
    await page.getByRole('button', { name: /^Delete / }).click();

    await expect(beatsList(page)).toContainText(/cannot be undone/i);

    await beatsList(page).getByRole('button', { name: 'Cancel' }).click();

    await expect(beatRows(page)).toHaveCount(1);
    await expect(beatRows(page).first()).toContainText('Library Beat');
  });

  test('deleting the beat on the grid removes it and detaches it', async ({ page }) => {
    await openBeats(page);
    await page.getByRole('button', { name: /^Delete / }).click();
    await beatsList(page).getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(beatRows(page)).toHaveCount(0);
    await openHome(page);
    await expect(beatDisplay(page)).not.toContainText('Library Beat');
    // the grid itself is untouched — only the link to the saved row is gone
    await expect(pad(page, 2, 3)).toHaveAttribute('aria-pressed', 'true');
  });
});
