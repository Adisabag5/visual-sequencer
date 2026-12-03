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

  it('does not jump in size at the short-layout cut-off (the 1400×599 → 600 report)', () => {
    const below = fitScreen(1400, 599);
    const above = fitScreen(1400, 600);

    expect(below.layout).toBe('short');
    expect(above.zoom / below.zoom).toBeGreaterThan(0.99);
    expect(above.zoom / below.zoom).toBeLessThan(1.01);
  });

  it('does not jump in size while a window is made taller or shorter', () => {
    for (const width of [700, 844, 932, 1000, 1200, 1400, 1920, 2560, 3440]) {
      const heights = Array.from({ length: 241 }, (_, i) => 300 + i * 5); // 300 … 1500
      for (const sweep of [heights, [...heights].reverse()]) {
        let previous = fitScreen(width, sweep[0]).zoom;
        for (const height of sweep.slice(1)) {
          const zoom = fitScreen(width, height).zoom;
          expect(zoom / previous).toBeGreaterThan(0.97);
          expect(zoom / previous).toBeLessThan(1.03);
          previous = zoom;
        }
      }
    }
  });

  it('never jumps between neighbouring window sizes, in any direction', () => {
    for (let width = 320; width <= 3440; width += 20) {
      for (let height = 320; height <= 1600; height += 20) {
        const here = fitScreen(width, height).zoom;
        for (const [w, h] of [
          [width + 20, height],
          [width, height + 20],
        ]) {
          const ratio = fitScreen(w, h).zoom / here;
          expect(ratio).toBeGreaterThan(0.93);
          expect(ratio).toBeLessThan(1.07);
        }
      }
    }
  });

  it('scales up on big screens and down on small ones', () => {
    expect(fitScreen(1920, 1080).zoom).toBeGreaterThan(1);
    expect(fitScreen(375, 667).zoom).toBeLessThan(1);
  });
});
