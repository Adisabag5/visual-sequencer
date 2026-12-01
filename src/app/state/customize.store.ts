import { Injectable, signal } from '@angular/core';

/**
 * Customize mode (glossary): while on, each track's name becomes a voice picker.
 * The presets row toggles it and the grid reads it, so it lives in a store.
 * Not persisted — every visit starts on the plain mixer.
 */
@Injectable({ providedIn: 'root' })
export class CustomizeStore {
  private readonly _on = signal(false);

  readonly on = this._on.asReadonly();

  toggle(): void {
    this._on.update((on) => !on);
  }

  off(): void {
    this._on.set(false);
  }
}
