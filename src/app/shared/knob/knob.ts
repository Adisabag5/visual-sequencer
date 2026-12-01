import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { clamp } from '../../core/util';

export type KnobSize = 'lg' | 'md' | 'sm';

/** Pixels of vertical drag for a full sweep, min to max. */
const DRAG_PIXELS_FOR_FULL_RANGE = 150;
/** Page Up / Page Down move this many steps. */
const PAGE_STEPS = 10;

/** Snap a raw value onto the min/step grid and into range. */
export function snapToStep(value: number, min: number, max: number, step: number): number {
  const snapped = min + Math.round((value - min) / step) * step;
  // trim float noise from the multiplication (0.1 + 0.2 and friends)
  return clamp(Number(snapped.toFixed(6)), min, max);
}

/** Where a value sits in its range, 0…1 — what the ring and the cap's angle are drawn from. */
export function knobFraction(value: number, min: number, max: number): number {
  return max > min ? clamp((value - min) / (max - min), 0, 1) : 0;
}

/**
 * The shared rotary control (glossary: knob) — tempo, step pitch and track
 * volume all use it. 07 §4.5: a 270° sweep from −135°, a pink arc for the value,
 * a silver cap with a pointer.
 *
 * Drag up/down or scroll to turn it; arrow keys move one step, Page Up/Down ten,
 * Home/End jump to the ends; double-click returns to `defaultValue`.
 *
 * Renders and emits only: the owner holds the value. The position crosses into
 * CSS as `--knob-value` (0…1) on the host; every rule that uses it is in the
 * stylesheet.
 */
@Component({
  selector: 'app-knob',
  imports: [],
  templateUrl: './knob.html',
  styleUrl: './knob.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'knob-' + size()",
    '[class.is-dim]': 'dim()',
    '[style.--knob-value]': 'fraction()',
  },
})
export class Knob {
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input(1);
  readonly step = input(0.01);
  /** Where a double-click returns to. Omit to disable the reset. */
  readonly defaultValue = input<number | null>(null);
  readonly size = input<KnobSize>('md');
  /** A placeholder knob: drawn dark and not operable (the FX slot). */
  readonly dim = input(false);
  /** The accessible name — always required, since the visible label is optional. */
  readonly ariaLabel = input.required<string>();
  /** How the value reads aloud ("118 BPM", "+3 semitones"). Defaults to the number. */
  readonly valueText = input<string | null>(null);
  readonly label = input('');
  readonly readout = input('');

  readonly valueChange = output<number>();

  /**
   * The value as this knob last set it, reset whenever the owner's value
   * changes. Fast key repeats arrive before the new value has come back down
   * through the input, so stepping from `value()` would count three presses as
   * one; stepping from this does not.
   */
  private readonly current = linkedSignal(() => this.value());

  readonly fraction = computed(() => knobFraction(this.current(), this.min(), this.max()));

  private dragStartY = 0;
  private dragStartValue = 0;
  private dragPointer: number | null = null;

  /** Emit a new value, snapped and clamped, only if it actually moved. */
  private set(next: number): void {
    const value = snapToStep(next, this.min(), this.max(), this.step());
    if (value === this.current()) return;

    this.current.set(value);
    this.valueChange.emit(value);
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.dim()) return;

    const step = this.step();
    const moves: Record<string, () => number> = {
      ArrowUp: () => this.current() + step,
      ArrowRight: () => this.current() + step,
      ArrowDown: () => this.current() - step,
      ArrowLeft: () => this.current() - step,
      PageUp: () => this.current() + step * PAGE_STEPS,
      PageDown: () => this.current() - step * PAGE_STEPS,
      Home: () => this.min(),
      End: () => this.max(),
    };
    const move = moves[event.key];
    if (!move) return;

    event.preventDefault();
    this.set(move());
  }

  onPointerDown(event: PointerEvent): void {
    if (this.dim()) return;

    this.dragStartY = event.clientY;
    this.dragStartValue = this.current();
    this.dragPointer = event.pointerId;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // synthetic events cannot be captured; the drag still works without it
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (this.dragPointer !== event.pointerId) return;

    const dy = this.dragStartY - event.clientY; // up = more
    const range = this.max() - this.min();
    this.set(this.dragStartValue + (dy / DRAG_PIXELS_FOR_FULL_RANGE) * range);
  }

  onPointerUp(event: PointerEvent): void {
    if (this.dragPointer !== event.pointerId) return;

    this.dragPointer = null;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // already released
    }
  }

  onWheel(event: WheelEvent): void {
    if (this.dim()) return;

    event.preventDefault();
    this.set(this.current() + (event.deltaY < 0 ? this.step() : -this.step()));
  }

  onDoubleClick(): void {
    const reset = this.defaultValue();
    if (!this.dim() && reset !== null) this.set(reset);
  }
}
