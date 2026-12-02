import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Step } from '../../../core/models';
import { clampPitch } from '../../../core/util';

const PIXELS_PER_SEMITONE = 8;
const DRAG_THRESHOLD = 3;

/**
 * A step pad (glossary): one step, drawn as a pad that lights like a bulb in
 * its track's shade when on (07 §4.4). The shade comes from the enclosing
 * `.track-shade-*` scope; every state is a class, every rule is in the stylesheet.
 *
 * Click toggles. Dragging up/down or scrolling on a lit pad changes its pitch —
 * the quick way, kept from the step orb; the control panel's pitch knob is the
 * visible one. Either way the parent makes this the step selection.
 */
@Component({
  selector: 'app-step-pad',
  imports: [],
  templateUrl: './step-pad.html',
  styleUrl: './step-pad.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepPad {
  readonly step = input.required<Step>();
  /** The playhead is on this step while playing. */
  readonly current = input(false);
  /** The owning track is silent (muted, or another track is soloed). */
  readonly inaudible = input(false);
  /** This is the step selection (silver ring). */
  readonly selected = input(false);
  /** Accessible name, e.g. "Snare, step 5". */
  readonly label = input.required<string>();

  readonly stepToggle = output<void>();
  /** New absolute pitch (−12…+12) from a drag or scroll on the pad. */
  readonly pitchChange = output<number>();

  protected readonly tweaked = computed(() => this.step().on && this.step().pitch !== 0);

  private startY = 0;
  private startPitch = 0;
  private pointerId: number | null = null;
  private moved = false;

  onClick(): void {
    // A drag consumes the click, so it does not also toggle the step.
    if (this.moved) {
      this.moved = false;
      return;
    }
    this.stepToggle.emit();
  }

  onPointerDown(event: PointerEvent): void {
    this.startY = event.clientY;
    this.startPitch = this.step().pitch;
    this.moved = false;
    this.pointerId = event.pointerId;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // synthetic events cannot be captured
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    const dy = this.startY - event.clientY; // up = higher
    if (Math.abs(dy) < DRAG_THRESHOLD) return;
    this.moved = true;
    if (!this.step().on) return; // pitch only applies to lit steps
    const next = clampPitch(this.startPitch + Math.round(dy / PIXELS_PER_SEMITONE));
    if (next !== this.step().pitch) this.pitchChange.emit(next);
  }

  onPointerUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    this.pointerId = null;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // already released
    }
  }

  onWheel(event: WheelEvent): void {
    if (!this.step().on) return;
    event.preventDefault();
    const next = clampPitch(this.step().pitch + (event.deltaY < 0 ? 1 : -1));
    if (next !== this.step().pitch) this.pitchChange.emit(next);
  }
}
