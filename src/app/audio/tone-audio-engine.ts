import { inject, Injectable } from '@angular/core';
import * as Tone from 'tone';
import { DEFAULT_BPM, STEP_COUNT } from '../core/constants';
import { Track, VoiceId } from '../core/models';
import { isTrackAudible } from '../core/util';
import { AudioEngine } from './audio-engine';
import { createVoices, VoiceKit } from './voices';
import { Playhead } from './playhead';

/** Plain, non-reactive snapshot of a track for the audio scheduler. */
interface MirrorTrack {
  voice: VoiceId;
  muted: boolean;
  soloed: boolean;
  vol: number;
  steps: { on: boolean; pitch: number }[];
}

/**
 * The AudioEngine, built on Tone.js — with voices.ts, the only code that
 * imports it. Owns the voices and the lookahead scheduler. Bound to the
 * AudioEngine contract in app.config.ts.
 */
@Injectable()
export class ToneAudioEngine extends AudioEngine {
  private started = false;
  private master?: Tone.Gain;
  private voices?: VoiceKit;

  /** Non-reactive mirror of the pattern the scheduler reads on each tick. */
  private mirror: MirrorTrack[] = [];
  private currentBpm = DEFAULT_BPM;
  private stepIndex = 0;
  private repeatId?: number;

  /** Set from inside the scheduled tick, so it moves exactly when the music does. */
  private readonly playhead = inject(Playhead);

  /** Resume the AudioContext and build the graph. Must run inside a user gesture. */
  async unlock(): Promise<void> {
    if (this.started) return;
    await Tone.start();
    this.master = new Tone.Gain(0.85).toDestination();
    this.voices = createVoices(this.master);
    Tone.getTransport().bpm.value = this.currentBpm;
    this.started = true;
  }

  /** Update the scheduler's snapshot of the pattern. */
  loadPattern(tracks: readonly Track[]): void {
    this.mirror = tracks.map((t) => ({
      voice: t.voice,
      muted: t.muted,
      soloed: t.soloed,
      vol: t.vol,
      steps: t.steps.map((s) => ({ on: s.on, pitch: s.pitch })),
    }));
  }

  setBpm(bpm: number): void {
    this.currentBpm = bpm;
    if (this.started) Tone.getTransport().bpm.value = bpm;
  }

  /** Play a single voice immediately (click-audition). */
  audition(voice: VoiceId, pitch = 0, vol = 1): void {
    this.voices?.trigger(voice, undefined, pitch, vol);
  }

  /** Start the loop: schedule 16th-note ticks against the audio clock. */
  play(): void {
    if (!this.voices) return;
    const transport = Tone.getTransport();
    transport.bpm.value = this.currentBpm;
    this.stepIndex = 0;
    this.repeatId = transport.scheduleRepeat((time) => {
      const i = this.stepIndex;
      const anySoloed = this.mirror.some((t) => t.soloed);
      for (const track of this.mirror) {
        const step = track.steps[i];
        if (step?.on && isTrackAudible(track, anySoloed)) {
          this.voices?.trigger(track.voice, time, step.pitch, track.vol);
        }
      }
      // Move the playhead exactly when this tick sounds.
      Tone.getDraw().schedule(() => this.playhead.set(i), time);
      this.stepIndex = (i + 1) % STEP_COUNT;
    }, '16n');
    transport.start();
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    if (this.repeatId !== undefined) {
      transport.clear(this.repeatId);
      this.repeatId = undefined;
    }
    this.stepIndex = 0;
    this.playhead.set(0);
  }
}
