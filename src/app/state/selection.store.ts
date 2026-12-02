import { Injectable, signal } from '@angular/core';

/** Which step of which track (0-based). */
export interface StepRef {
  trackIndex: number;
  stepIndex: number;
}

/**
 * The step selection (glossary): the one step the control panel's pitch knob
 * acts on. Shared by the grid, which sets it, and the control panel, which reads
 * it — so it lives here rather than in either component.
 */
@Injectable({ providedIn: 'root' })
export class SelectionStore {
  private readonly _selected = signal<StepRef | null>(null);

  readonly selected = this._selected.asReadonly();

  select(trackIndex: number, stepIndex: number): void {
    this._selected.set({ trackIndex, stepIndex });
  }

  clear(): void {
    this._selected.set(null);
  }

  isSelected(trackIndex: number, stepIndex: number): boolean {
    const selected = this._selected();

    return selected?.trackIndex === trackIndex && selected.stepIndex === stepIndex;
  }
}
