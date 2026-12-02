import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/** Which arrangement the screen gets. */
export type LayoutName = 'wide' | 'portrait' | 'short';

/** An arrangement: the canvas it is drawn on (design px) and the screens it suits. */
interface LayoutSpec {
  name: LayoutName;
  width: number;
  height: number;
  /** Does this arrangement suit a screen of this aspect (width ÷ height) and height (CSS px)? */
  suits: (aspect: number, screenHeight: number) => boolean;
}

/** Below this height (CSS px) a very wide screen is a phone on its side, not a monitor. */
const SHORT_SCREEN_HEIGHT = 600;

/**
 * The arrangements. Every size in the stylesheets is a design px on one of these
 * canvases, and the app frame is zoomed so its canvas fills the screen.
 *
 * Where more than one suits a screen, the one that comes out largest wins (see
 * `fitScreen`). The canvases are sized so that the switch between `portrait` and
 * `wide` happens where both give the same zoom (aspect 900 ÷ 760 ≈ 1.18) — so
 * narrowing a window or rotating a tablet changes the arrangement without the
 * whole app suddenly jumping in size.
 */
export const LAYOUTS: readonly LayoutSpec[] = [
  { name: 'wide', width: 900, height: 700, suits: (aspect) => aspect >= 1 },
  { name: 'portrait', width: 390, height: 760, suits: (aspect) => aspect < 1.3 },
  {
    name: 'short',
    width: 1000,
    height: 440,
    suits: (aspect, screenHeight) => aspect >= 1.5 && screenHeight < SHORT_SCREEN_HEIGHT,
  },
];

/** How the app fits one screen: the arrangement, the zoom, and the frame in design px. */
export interface Fit {
  layout: LayoutName;
  zoom: number;
  /** Frame size in design px: at least the canvas, stretched to the screen's shape. */
  width: number;
  height: number;
}

/** The zoom that shows the whole of a canvas on a screen — the smaller of the two ratios. */
function zoomFor(spec: LayoutSpec, screenWidth: number, screenHeight: number): number {
  return Math.min(screenWidth / spec.width, screenHeight / spec.height);
}

/**
 * Fit the app to a screen: of the arrangements that suit its shape, the one that
 * shows largest. The zoom never crops the canvas, so nothing ever scrolls; the
 * frame then stretches the other way to fill the screen exactly, and the
 * flexible parts (track rows, pads, the Beats list) take up the slack.
 */
export function fitScreen(screenWidth: number, screenHeight: number): Fit {
  const width = Math.max(screenWidth, 1);
  const height = Math.max(screenHeight, 1);
  const aspect = width / height;

  const candidates = LAYOUTS.filter((spec) => spec.suits(aspect, height));
  // every screen suits at least one: wide covers aspect ≥ 1, portrait everything below 1.3
  const best = candidates.reduce((a, b) =>
    zoomFor(b, width, height) > zoomFor(a, width, height) ? b : a,
  );
  const zoom = zoomFor(best, width, height);

  return { layout: best.name, zoom, width: width / zoom, height: height / zoom };
}

function sameFit(a: Fit, b: Fit): boolean {
  return a.layout === b.layout && a.zoom === b.zoom && a.width === b.width && a.height === b.height;
}

/**
 * The screen as the layout sees it: which arrangement, and how far to zoom.
 * Recomputed whenever the window changes size — including rotation and a phone's
 * browser bars sliding in and out. This is about the window, not the music, so it
 * lives with the shared UI rather than in a store.
 */
@Injectable({ providedIn: 'root' })
export class Viewport {
  private readonly _fit = signal<Fit>(this.measure(), { equal: sameFit });

  readonly fit = this._fit.asReadonly();

  constructor() {
    const update = () => this._fit.set(this.measure());

    // `resize` covers rotation in current browsers; `orientationchange` and the
    // visual viewport catch the mobile cases where it arrives late or not at all.
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);

    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    });
  }

  /** The layout viewport — the same box the app's fixed-position host covers. */
  private measure(): Fit {
    return fitScreen(window.innerWidth, window.innerHeight);
  }
}
