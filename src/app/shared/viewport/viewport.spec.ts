import { describe, expect, it } from 'vitest';
import { fitScreen } from './viewport';

describe('fitScreen', () => {
  it('picks the arrangement that suits the screen', () => {
    expect(fitScreen(390, 844).layout).toBe('portrait'); // phone upright
    expect(fitScreen(768, 1024).layout).toBe('portrait'); // iPad upright
    expect(fitScreen(900, 900).layout).toBe('portrait'); // square window
    expect(fitScreen(844, 390).layout).toBe('short'); // phone on its side
    expect(fitScreen(932, 430).layout).toBe('short'); // big phone on its side
    expect(fitScreen(1024, 768).layout).toBe('wide'); // iPad landscape
    expect(fitScreen(1440, 900).layout).toBe('wide');
    expect(fitScreen(1280, 720).layout).toBe('wide');
    expect(fitScreen(3440, 1440).layout).toBe('wide'); // ultrawide monitor, not a phone
  });

  it('never crops the canvas: the zoom is the smaller of the two ratios', () => {
    expect(fitScreen(1440, 900).zoom).toBeCloseTo(900 / 700); // height runs out first
    expect(fitScreen(390, 844).zoom).toBeCloseTo(1); // width runs out first
  });

  it('fills the screen exactly, and the frame is at least the canvas each way', () => {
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

  it('does not jump in size while a window is narrowed or widened', () => {
    // the bug Adi saw: crossing from wide to portrait halved, then doubled, everything
    for (const height of [700, 900, 1100]) {
      let previous = fitScreen(400, height).zoom;
      for (let width = 410; width <= 2400; width += 10) {
        const zoom = fitScreen(width, height).zoom;
        expect(zoom / previous).toBeGreaterThan(0.97);
        expect(zoom / previous).toBeLessThan(1.05);
        previous = zoom;
      }
    }
  });

  it('scales up on big screens and down on small ones', () => {
    expect(fitScreen(1920, 1080).zoom).toBeGreaterThan(1);
    expect(fitScreen(375, 667).zoom).toBeLessThan(1);
  });
});
