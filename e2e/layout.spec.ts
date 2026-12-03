import { expect, Page, test } from '@playwright/test';

/**
 * One screen, no scrolling, everything scales (CLAUDE.md, Styling). The app is
 * zoomed to fit the window, so these check the promise across real device
 * sizes — and across rotation, which is where it broke before.
 */

const SIZES: readonly { name: string; width: number; height: number }[] = [
  { name: 'small phone', width: 375, height: 667 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'phone on its side', width: 844, height: 390 },
  { name: 'iPad upright', width: 768, height: 1024 },
  { name: 'iPad landscape', width: 1024, height: 768 },
  { name: 'square window', width: 1050, height: 900 },
  { name: 'squat window', width: 1400, height: 560 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'ultrawide', width: 3440, height: 1440 },
];

/** Open the mixer and wait until it has drawn its pads. */
async function openMixer(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('app-step-pad').first()).toBeVisible();
}

/** Everything that breaks the promise on the current page, as short labels. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const box = (el: Element) => el.getBoundingClientRect();
    const root = document.documentElement;

    if (root.scrollHeight > innerHeight + 1) problems.push('scrolls vertically');
    if (root.scrollWidth > innerWidth + 1) problems.push('scrolls horizontally');

    const main = box(document.querySelector('.app-main')!);
    const rows = [...document.querySelectorAll('app-track-row')];
    if (rows.length !== 8) problems.push(`${rows.length} track rows`);

    for (const row of rows) {
      const r = box(row);
      if (r.bottom > main.bottom + 1) problems.push('a track row is cut off');
      for (const el of row.querySelectorAll('.ms-btn, .track-name, [role=slider]')) {
        const c = box(el);
        if (c.top < r.top - 1 || c.bottom > r.bottom + 1) problems.push('row content spills');
      }
    }

    const pads = [...document.querySelectorAll('app-step-pad button')].map(box);
    if (pads[0].height < 14) problems.push(`pads ${Math.round(pads[0].height)}px`);
    if (pads.some((p) => Math.abs(p.width - p.height) > 0.5)) problems.push('a pad is not square');
    if (pads.some((p) => Math.abs(p.width - pads[0].width) > 0.5))
      problems.push('pads differ in size');

    // the step numbers sit over their columns
    const ruler = [...document.querySelectorAll('.ruler-slot')].map(box);
    const firstRow = pads.slice(0, 16);
    if (
      ruler.some(
        (n, i) => Math.abs(n.left + n.width / 2 - (firstRow[i].left + firstRow[i].width / 2)) > 1,
      )
    )
      problems.push('step numbers off their columns');

    // the tracks sit centred in the well, equal space left and right
    const well = box(document.querySelector('app-grid')!);
    const start = box(document.querySelector('app-track-row .ms')!).left;
    const end = firstRow[15].right;
    if (Math.abs(start - well.left - (well.right - end)) > 1) problems.push('tracks off centre');

    return [...new Set(problems)];
  });
}

test.describe('one screen at every size', () => {
  for (const size of SIZES) {
    test(`${size.name} (${size.width}×${size.height})`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await openMixer(page);

      await expect.poll(() => layoutProblems(page)).toEqual([]);
    });
  }

  test('rotating keeps it fitted, the same as a fresh load', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openMixer(page);
    await page.setViewportSize({ width: 844, height: 390 });

    await expect.poll(() => layoutProblems(page)).toEqual([]);
    await expect(page.locator('app-root')).toHaveClass(/layout-short/);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => layoutProblems(page)).toEqual([]);
    await expect(page.locator('app-root')).toHaveClass(/layout-portrait/);
  });

  /**
   * The app's zoom after resizing the window, read from the custom property App
   * sets — once the app has caught up with the new size (frame × zoom = window).
   */
  async function zoomAt(page: Page, width: number, height: number): Promise<number> {
    await page.setViewportSize({ width, height });
    const read = () =>
      page.evaluate(() => {
        const style = getComputedStyle(document.querySelector('app-root')!);
        const zoom = Number(style.getPropertyValue('--app-zoom'));
        const frameW = parseFloat(style.getPropertyValue('--frame-w'));
        const frameH = parseFloat(style.getPropertyValue('--frame-h'));
        // Both sides: a width-only resize leaves the height matching already, so
        // checking it alone could pass on the zoom from before the resize.
        const settled =
          Math.abs(frameW * zoom - innerWidth) < 1 && Math.abs(frameH * zoom - innerHeight) < 1;
        return { zoom, settled };
      });

    // The zoom returned is the one from the sample that settled, not a fresh read.
    let zoom = NaN;
    await expect
      .poll(async () => {
        const sample = await read();
        zoom = sample.zoom;
        return sample.settled;
      })
      .toBe(true);
    return zoom;
  }

  test('narrowing a window never jumps the size', async ({ page }) => {
    await openMixer(page);

    let previous = await zoomAt(page, 1600, 900);
    for (let width = 1560; width >= 500; width -= 40) {
      const zoom = await zoomAt(page, width, 900);
      expect(zoom / previous).toBeGreaterThan(0.9);
      previous = zoom;
    }
  });

  test('making a window taller or shorter never jumps the size', async ({ page }) => {
    // across the short-layout cut-off at ~600px tall, in both directions
    await openMixer(page);
    const heights = Array.from({ length: 21 }, (_, i) => 500 + i * 10); // 500 … 700

    for (const sweep of [heights, [...heights].reverse()]) {
      let previous = await zoomAt(page, 1400, sweep[0]);
      for (const height of sweep.slice(1)) {
        const zoom = await zoomAt(page, 1400, height);
        expect(zoom / previous).toBeGreaterThan(0.97);
        expect(zoom / previous).toBeLessThan(1.03);
        previous = zoom;
      }
      await expect.poll(() => layoutProblems(page)).toEqual([]);
    }
  });
});
