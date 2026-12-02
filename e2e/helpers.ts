import { expect, Locator, Page } from '@playwright/test';

/** The localStorage key the app persists to (schema v2). */
export const STORAGE_KEY = 'beatit.state';

/** The slice of the persisted v2 schema the assertions read. */
export interface SavedStateV2 {
  version: number;
  bpm: number;
  activeKit: string | null;
  tracks: { voice: string; steps: { on: boolean; pitch: number }[] }[];
}

/** Open the app and wait for the mixer. Each test gets a fresh context (empty storage). */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Mixer' })).toBeVisible();
}

export function playButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Play / Stop' });
}

/** A preset button in the presets row. */
export function presetButton(page: Page, name: string): Locator {
  return page.locator('app-presets-row').getByRole('button', { name, exact: true });
}

/** The "Custom kit" tag that replaces a lit preset once a voice is swapped. */
export function customKitTag(page: Page): Locator {
  return page.getByTestId('custom-kit');
}

/** The step pad for one step of one track (0-based indices). */
export function pad(page: Page, trackIndex: number, stepIndex: number): Locator {
  return page
    .locator('app-track-row')
    .nth(trackIndex)
    .locator('app-step-pad button')
    .nth(stepIndex);
}

/** Every pad currently lit, across all tracks. */
export function padsOn(page: Page): Locator {
  return page.locator('app-step-pad button[aria-pressed="true"]');
}

/** Turn the tempo knob from the keyboard: one arrow press is one BPM. */
export async function nudgeTempo(page: Page, delta: number): Promise<void> {
  const knob = page.getByRole('slider', { name: 'Tempo' });
  await knob.focus();
  for (let i = 0; i < Math.abs(delta); i++) await knob.press(delta > 0 ? 'ArrowUp' : 'ArrowDown');
}

/** Assert the BPM display shows the given tempo. */
export async function expectBpm(page: Page, bpm: number): Promise<void> {
  await expect(page.getByTestId('bpm')).toHaveText(String(bpm));
}

/**
 * Wait until the debounced auto-save has written a state matching the predicate.
 * Reload only after this resolves, or the edit under test may not be persisted yet.
 */
export async function expectSaved(
  page: Page,
  matches: (state: SavedStateV2) => boolean,
): Promise<void> {
  await expect
    .poll(async () => {
      const raw = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
      if (raw === null) return false;
      try {
        return matches(JSON.parse(raw) as SavedStateV2);
      } catch {
        return false;
      }
    })
    .toBe(true);
}
