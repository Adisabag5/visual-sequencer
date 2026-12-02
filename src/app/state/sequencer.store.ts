import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Beat } from '../api/api.types';
import { AudioEngine } from '../audio/audio-engine';
import { KitId, VoiceId } from '../core/models';
import { decodeSnapshot, PatternSnapshot } from '../core/saved-state';
import { isTrackAudible } from '../core/util';
import { BeatListStore } from './beat-list.store';
import { CurrentBeatStore } from './current-beat.store';
import { PatternStore } from './pattern.store';
import { SelectionStore } from './selection.store';
import { StorageService } from './storage.service';
import { TransportStore } from './transport.store';

/** A beat being previewed: which one, and what it holds. */
interface Preview {
  id: string;
  snapshot: PatternSnapshot;
}

/**
 * The sequencer store (glossary): the one way in for everything a person does
 * to the mixer, and the only part of the app that drives the audio engine.
 *
 * The pattern, transport and selection stores each hold their own state; this
 * store holds the rules that tie them together — Clear also forgets the current
 * beat, toggling a step also selects it and plays it, previewing stops Home
 * playback. Components call it and read the other stores; they never reach the
 * engine. Because every change comes through here, the rules hold whoever makes
 * the change, a click today or another person's edit later.
 *
 * The engine holds one pattern at a time. Which one is worked out, not tracked:
 * the beat being previewed if there is one, otherwise Home's pattern. Stopping a
 * preview therefore puts Home's pattern back in the engine on its own.
 */
@Injectable({ providedIn: 'root' })
export class SequencerStore {
  private readonly engine = inject(AudioEngine);
  private readonly pattern = inject(PatternStore);
  private readonly transport = inject(TransportStore);
  private readonly selection = inject(SelectionStore);
  private readonly currentBeat = inject(CurrentBeatStore);
  private readonly beatList = inject(BeatListStore);
  private readonly storage = inject(StorageService);

  private readonly _preview = signal<Preview | null>(null);

  /** The id of the beat being previewed, or null. */
  readonly previewing = computed(() => this._preview()?.id ?? null);

  /** Home's pattern with its tempo and kit, as one value. */
  private readonly home = computed<PatternSnapshot>(() => ({
    bpm: this.transport.bpm(),
    activeKit: this.pattern.activeKit(),
    tracks: this.pattern.tracks(),
  }));

  /** What the engine should be holding right now. */
  private readonly sounding = computed(() => this._preview()?.snapshot ?? this.home());

  // Split so each push follows only its own input: turning the tempo knob does not
  // hand the engine the whole pattern again, and toggling a step does not reset the tempo.
  private readonly soundingTracks = computed(() => this.sounding().tracks);
  private readonly soundingBpm = computed(() => this.sounding().bpm);

  constructor() {
    // Effects push to the world outside signals — never back into state.
    effect(() => this.engine.loadPattern(this.soundingTracks()));
    effect(() => this.engine.setBpm(this.soundingBpm()));
    // Auto-save (debounced inside the service).
    effect(() => this.storage.save(this.home()));
  }

  // ---- transport -----------------------------------------------------------

  async togglePlay(): Promise<void> {
    // must run inside the click that asked for it — browsers gate audio on a gesture
    await this.engine.unlock();
    this.stopPreview();

    if (this.transport.isPlaying()) {
      this.transport.stop();
      this.engine.stop();
    } else {
      this.syncEngine();
      this.transport.play();
      this.engine.play();
    }
  }

  setBpm(bpm: number): void {
    this.transport.setBpm(bpm);
  }

  // ---- the pattern -----------------------------------------------------------

  /** Clearing means "I am starting something else": the next Save creates a new beat. */
  clear(): void {
    this.pattern.clear();
    this.currentBeat.reset();
  }

  /** A kit replaces the whole pattern, so the next Save starts a new beat too. */
  loadKit(id: KitId): void {
    this.pattern.loadKit(id);
    this.currentBeat.reset();
  }

  /** Swap one track's voice and play it once, so the person hears what they picked. */
  setVoice(trackIndex: number, voice: VoiceId): void {
    this.pattern.setVoice(trackIndex, voice);
    const vol = this.pattern.tracks()[trackIndex].vol;
    void this.engine.unlock().then(() => this.engine.audition(voice, 0, vol));
  }

  /** Toggle a step, make it the step selection, and play it if it just turned on. */
  toggleStep(trackIndex: number, stepIndex: number): void {
    this.pattern.toggleStep(trackIndex, stepIndex);
    this.selection.select(trackIndex, stepIndex);
    this.auditionStep(trackIndex, stepIndex);
  }

  /** A drag or scroll on a pad: set its pitch and make it the step selection. */
  setPadPitch(trackIndex: number, stepIndex: number, pitch: number): void {
    this.selection.select(trackIndex, stepIndex);
    this.setPitch(trackIndex, stepIndex, pitch);
  }

  /** The control panel's pitch knob acts on the step selection. */
  setSelectionPitch(pitch: number): void {
    const selected = this.selection.selected();
    if (selected) this.setPitch(selected.trackIndex, selected.stepIndex, pitch);
  }

  toggleMute(trackIndex: number): void {
    this.pattern.toggleMute(trackIndex);
  }

  toggleSolo(trackIndex: number): void {
    this.pattern.toggleSolo(trackIndex);
  }

  setVolume(trackIndex: number, vol: number): void {
    this.pattern.setVolume(trackIndex, vol);
  }

  // ---- saved beats -------------------------------------------------------------

  /**
   * Save the grid as the current beat — creating it the first time, with this
   * title — then refresh the beat list, whose total the confirmation shows.
   */
  async save(title?: string): Promise<boolean> {
    const saved = await this.currentBeat.save(title);
    if (saved) void this.beatList.refresh();

    return saved;
  }

  /** Rename a saved beat; if it is the current beat, the mixer shows the new title. */
  async renameBeat(id: string, title: string): Promise<boolean> {
    const updated = await this.beatList.rename(id, title);
    if (updated) this.currentBeat.renamed(updated);

    return updated !== null;
  }

  /**
   * Delete a saved beat. Its preview stops first, and if it is the current beat
   * the grid is kept but let go of, so the next Save creates a new beat.
   */
  async deleteBeat(id: string): Promise<boolean> {
    if (this.previewing() === id) this.stopPreview();

    const deleted = await this.beatList.remove(id);
    if (deleted) this.currentBeat.deleted(id);

    return deleted;
  }

  /** Put a saved beat on the grid (glossary: load). Returns false if it cannot be read. */
  loadBeat(beat: Beat): boolean {
    this.stopPreview();

    return this.currentBeat.load(beat);
  }

  /**
   * Play a saved beat without loading it (glossary: preview) — the grid and the
   * current beat are untouched. Home playback stops first, so the two never
   * sound together. Returns false when the beat's data cannot be read.
   */
  async preview(beat: Beat): Promise<boolean> {
    const snapshot = decodeSnapshot(beat.data);
    if (snapshot === null) return false;

    await this.engine.unlock();

    this.engine.stop();
    this.transport.stop();
    this._preview.set({ id: beat.id, snapshot });
    this.syncEngine();
    this.engine.play();

    return true;
  }

  /** Stop the preview, if one is playing. Home's pattern goes back into the engine. */
  stopPreview(): void {
    if (this._preview() === null) return;

    this.engine.stop();
    this._preview.set(null);
  }

  /** Preview this beat, or stop it if it is the one playing. */
  togglePreview(beat: Beat): Promise<boolean> {
    if (this.previewing() === beat.id) {
      this.stopPreview();

      return Promise.resolve(true);
    }

    return this.preview(beat);
  }

  // ---- helpers -------------------------------------------------------------------

  /**
   * Hand the engine what it should be playing, right now. The effects do the
   * same on every change, but they run later; playback calls this first so the
   * first tick never plays a pattern or tempo they have not caught up with yet.
   */
  private syncEngine(): void {
    this.engine.loadPattern(this.soundingTracks());
    this.engine.setBpm(this.soundingBpm());
  }

  /** Set a step's pitch and play it at the new pitch. */
  private setPitch(trackIndex: number, stepIndex: number, pitch: number): void {
    this.pattern.setStepPitch(trackIndex, stepIndex, pitch);
    this.auditionStep(trackIndex, stepIndex);
  }

  /** Play a step's voice once, if the step is on and its track is audible. */
  private auditionStep(trackIndex: number, stepIndex: number): void {
    const tracks = this.pattern.tracks();
    const track = tracks[trackIndex];
    const step = track.steps[stepIndex];
    const anySoloed = tracks.some((t) => t.soloed);
    if (!step.on || !isTrackAudible(track, anySoloed)) return;

    void this.engine.unlock().then(() => this.engine.audition(track.voice, step.pitch, track.vol));
  }
}
