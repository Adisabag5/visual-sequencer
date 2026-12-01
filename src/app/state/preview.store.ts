import { inject, Injectable, signal } from '@angular/core';
import { AudioEngine } from '../audio/audio-engine';
import { Beat } from '../api/api.types';
import { tracksFromSaved } from './pattern.store';
import { StorageService } from './storage.service';
import { TransportStore } from './transport.store';

/**
 * Preview (glossary): play a saved beat on the Beats page without loading it —
 * the grid and the current beat are untouched.
 *
 * Uses the engine's existing contract. The engine holds one pattern, so a
 * preview swaps the Home pattern out of it; Home puts its own back when it is
 * next shown (its effect reloads the engine on construction). A preview stops
 * Home playback first, so the two never sound together and the transport never
 * claims to be playing a pattern that is not in the engine.
 */
@Injectable({ providedIn: 'root' })
export class PreviewStore {
  private readonly engine = inject(AudioEngine);
  private readonly storage = inject(StorageService);
  private readonly transport = inject(TransportStore);

  private readonly _previewing = signal<string | null>(null);

  /** The id of the beat being previewed, or null. */
  readonly previewing = this._previewing.asReadonly();

  /** Start previewing a beat. Returns false when its data cannot be read. */
  async preview(beat: Beat): Promise<boolean> {
    const state = this.storage.parse(beat.data);
    const tracks = state === null ? null : tracksFromSaved(state.tracks);
    if (state === null || tracks === null) return false;

    // must run inside the click that asked for it — browsers gate audio on a gesture
    await this.engine.unlock();

    this.engine.stop();
    this.transport.stop();
    this.engine.loadPattern(tracks);
    this.engine.setBpm(state.bpm);
    this.engine.play();
    this._previewing.set(beat.id);

    return true;
  }

  /** Stop the preview, if one is playing. */
  stop(): void {
    if (this._previewing() === null) return;

    this.engine.stop();
    this._previewing.set(null);
  }

  /** Preview this beat, or stop it if it is the one playing. */
  toggle(beat: Beat): Promise<boolean> {
    if (this._previewing() === beat.id) {
      this.stop();
      return Promise.resolve(true);
    }

    return this.preview(beat);
  }
}
