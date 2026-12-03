import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/** Which arrangement the screen gets. */
export type LayoutName = 'wide' | 'portrait' | 'short';

/** An arrangement: the canvas it is drawn on (design px) and the screens it suits. */
interface LayoutSpec {
  name: LayoutName;
  width: number;
  height: number;
  /** Does this arrangement suit a screen of this aspect (width ÷ height)? */
  suits: (aspect: number) => boolean;
  /** The largest this arrangement is ever drawn; beyond it another one takes over. */
  maxZoom?: number;
}

const WIDE = { width: 900, height: 700 };

/**
 * Around this height (CSS px) and below, a wide screen is a phone on its side
 * or a squat window, and gets the short arrangement; above it, a monitor.
 */
const SHORT_SCREEN_HEIGHT = 600;

/**
 * The arrangements. Every size in the stylesheets is a design px on one of these
 * canvases, and the app frame is zoomed so its canvas fills the screen.
 *
 * Where more than one suits a screen, the one that comes out largest wins (see
 * `fitScreen`), and every switch happens where both arrangements give the same
 * zoom — so resizing a window or rotating a device changes the arrangement
 * without the whole app suddenly jumping in size:
 *
 * - `portrait` ↔ `wide` cross where their zooms meet (aspect 900 ÷ 760 ≈ 1.18).
 * - `short` is capped at the zoom `wide` has at SHORT_SCREEN_HEIGHT. Below that
 *   height it is the larger and wins; above it `wide` is, and takes over at the
 *   exact zoom `short` was drawn at. No cut-off by height or aspect, so nothing
 *   to jump at — and a tall monitor never gets the squat phone arrangement,
 *   because `wide` outgrows the cap long before.
 */
export const LAYOUTS: readonly LayoutSpec[] = [
  { name: 'wide', ...WIDE, suits: (aspect) => aspect >= 1 },
  { name: 'portrait', width: 390, height: 760, suits: (aspect) => aspect < 1.3 },
  {
    name: 'short',
    width: 1000,
    height: 440,
    suits: () => true,
    maxZoom: SHORT_SCREEN_HEIGHT / WIDE.height,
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

/**
 * The zoom that shows the whole of a canvas on a screen — the smaller of the two
 * ratios, and never above the arrangement's cap.
 */
function zoomFor(spec: LayoutSpec, screenWidth: number, screenHeight: number): number {
  return Math.min(
    screenWidth / spec.width,
    screenHeight / spec.height,
    spec.maxZoom ?? Number.POSITIVE_INFINITY,
  );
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

  const candidates = LAYOUTS.filter((spec) => spec.suits(aspect));
  // every screen suits at least one: short suits them all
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
