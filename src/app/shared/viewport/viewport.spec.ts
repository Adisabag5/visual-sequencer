import { describe, expect, it } from 'vitest';
import { fitScreen } from './viewport';

describe('fitScreen', () => {
  it('picks the arrangement from the screen shape', () => {
    expect(fitScreen(390, 844).layout).toBe('portrait'); // phone upright
    expect(fitScreen(768, 1024).layout).toBe('portrait'); // iPad upright
    expect(fitScreen(844, 390).layout).toBe('short'); // phone on its side
    expect(fitScreen(1024, 768).layout).toBe('wide'); // iPad landscape
    expect(fitScreen(1440, 900).layout).toBe('wide');
    expect(fitScreen(2560, 1440).layout).toBe('wide');
    expect(fitScreen(3440, 1440).layout).toBe('wide'); // ultrawide monitor, not a phone
    expect(fitScreen(932, 430).layout).toBe('short'); // big phone on its side
  });

  it('zooms so the whole canvas shows — never larger than either side allows', () => {
    const laptop = fitScreen(1440, 900); // canvas 1200×700
    expect(laptop.zoom).toBeCloseTo(1.2);

    const big = fitScreen(2560, 1440);
    expect(big.zoom).toBeCloseTo(1440 / 700); // height runs out first
    expect(big.height).toBeGreaterThanOrEqual(700);
  });

  it('stretches the frame to fill the screen exactly, at least the canvas each way', () => {
    for (const [w, h] of [
      [390, 844],
      [375, 667],
      [844, 390],
      [1024, 768],
      [1920, 1080],
      [3440, 1440],
    ]) {
      const fit = fitScreen(w, h);
      expect(fit.width * fit.zoom).toBeCloseTo(w);
      expect(fit.height * fit.zoom).toBeCloseTo(h);
    }
  });

  it('scales up on big screens and down on small ones', () => {
    expect(fitScreen(1920, 1080).zoom).toBeGreaterThan(1);
    expect(fitScreen(375, 667).zoom).toBeLessThan(1);
  });
});
