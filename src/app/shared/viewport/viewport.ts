import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/** Which arrangement fits the screen's shape. */
export type LayoutName = 'wide' | 'portrait' | 'short';

/** The design-px canvas each arrangement is drawn for, and when it applies. */
interface LayoutSpec {
  name: LayoutName;
  width: number;
  height: number;
  /** Does this arrangement suit a screen of this aspect (width ÷ height) and height (CSS px)? */
  fits: (aspect: number, screenHeight: number) => boolean;
}

/** Below this height (CSS px), a very wide screen is a phone on its side, not a monitor. */
const SHORT_SCREEN_HEIGHT = 600;

/**
 * The three arrangements, checked in order. Every size in the stylesheets is a
 * design px on one of these canvases; the frame is zoomed so the canvas fills the
 * screen. Phones held upright get `portrait`; phones on their side (very wide
 * and under 600 px tall) get `short`; everything else — laptops, desktops,
 * ultrawide monitors, iPads in landscape — gets `wide`.
 */
export const LAYOUTS: readonly LayoutSpec[] = [
  { name: 'portrait', width: 390, height: 760, fits: (aspect) => aspect < 0.8 },
  {
    name: 'short',
    width: 1000,
    height: 480,
    fits: (aspect, screenHeight) => aspect >= 1.8 && screenHeight < SHORT_SCREEN_HEIGHT,
  },
  { name: 'wide', width: 1200, height: 700, fits: () => true },
];

/** The frame for one screen size: arrangement, zoom, and the frame's size in design px. */
export interface Fit {
  layout: LayoutName;
  zoom: number;
  /** Frame size in design px — at least the canvas, stretched to the screen's shape. */
  width: number;
  height: number;
}

/**
 * Fit the app to a screen. The zoom is the largest that still shows the whole
 * canvas, so nothing ever scrolls; the frame then stretches in the other
 * direction to fill the screen exactly, and flexible parts (pads, rows) take up
 * the slack.
 */
export function fitScreen(screenWidth: number, screenHeight: number): Fit {
  const aspect = screenWidth / Math.max(screenHeight, 1);
  const spec =
    LAYOUTS.find((layout) => layout.fits(aspect, screenHeight)) ?? LAYOUTS[LAYOUTS.length - 1];
  const zoom = Math.min(screenWidth / spec.width, screenHeight / spec.height);

  return {
    layout: spec.name,
    zoom,
    width: screenWidth / zoom,
    height: screenHeight / zoom,
  };
}

/**
 * The screen as the layout sees it: which arrangement, and how far to zoom.
 * Recomputed on every resize and rotation. This is about the window, not the
 * music, so it lives with the shared UI rather than in a store.
 */
@Injectable({ providedIn: 'root' })
export class Viewport {
  private readonly _fit = signal<Fit>(fitScreen(window.innerWidth, window.innerHeight));

  readonly fit = this._fit.asReadonly();

  constructor() {
    const update = () => this._fit.set(fitScreen(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', update);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', update));
  }
}
