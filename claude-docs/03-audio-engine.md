# Beat It — Audio Engine Design

> Document 3 of 7. The technical heart of Beat It.
> Status: **Decided** (Tone.js, wrapped; **synthesized voices**). Last updated 2026-07-02.
> Sound source is **in-browser synthesis**, not samples (decided 2026-07-02) — the per-voice
> synthesis math lives in `06-design-handoff.md` under "Audio engine".

## Why this doc exists

A step sequencer lives or dies on **timing**. If the beat drifts or stutters, the
product fails no matter how good it looks. This document fixes how Beat It keeps time,
plays sounds and applies per-step pitch — and isolates all
of it from the Angular UI.

## The timing principle (non-negotiable)

JavaScript timers (`setInterval` / `setTimeout`) are too jittery for music. The
correct approach, used by every serious web sequencer, is a **lookahead scheduler**:

- A coarse JS timer wakes up frequently (e.g. every ~25 ms).
- On each wake, it looks a short window ahead (e.g. ~100 ms) and **schedules any
  steps falling in that window** against Web Audio's precise hardware clock.
- The sounds then fire sample-accurately, independent of JS jitter.

We do **not** hand-roll this. **Tone.js** already implements it via `Tone.Transport`.

## Decision: Tone.js, behind our own wrapper

- **Library:** [Tone.js](https://tonejs.github.io/) `^15` (stable 15.1.22 at time of
  writing). Provides `Transport`, synth voices (oscillators + noise), sample-accurate
  scheduling, filters, gain/volume nodes, effects, and an analyser — all sequencer plumbing.
- **Wrapper:** nothing outside `src/app/audio/` imports Tone. All audio goes through
  the `AudioEngine` contract, and only `SequencerStore` calls it. Benefits:
  - UI and audio can be built/changed independently (key for parallel agent work).
  - Tone.js could be swapped for raw Web Audio later by rewriting only the wrapper.
  - The rest of the app depends on **our** vocabulary (see glossary), not Tone's.

```
UI (Angular components)
        │  calls store methods, reads store signals
        ▼
   SequencerStore  ← the only thing that drives the engine
        │  unlock · loadPattern · setBpm · audition · play · stop
        ▼
   AudioEngine  ← the contract (no Tone); bound to LazyAudioEngine in app.config.ts
        │  fetches ToneAudioEngine in its own chunk on first need
        ▼
   ToneAudioEngine + voices.ts  ← the only Tone.js code (src/app/audio/)
        │
        ▼
   Tone.js  →  Web Audio API  →  speakers
```

## AudioEngine interface (the contract)

The surface the rest of the app relies on (`audio/audio-engine.ts`). It is an abstract
class that imports no Tone, so the stores that use it — and their tests — never load
Tone.js. `ToneAudioEngine` implements it; `app.config.ts` binds the contract to
`LazyAudioEngine`, which stands in for it until Tone.js has been fetched (below). Names
follow the glossary.

```ts
abstract class AudioEngine {
  unlock(): Promise<void>;                      // build graph + voices; first user gesture
  loadPattern(tracks: readonly Track[]): void;  // the pattern the scheduler plays from
  setBpm(bpm: number): void;
  audition(voice: VoiceId, pitch?: number, vol?: number): void;  // play one voice now
  play(): void;                                 // start the loop from step 1
  stop(): void;                                 // stop and rewind the playhead
}
```

The State layer owns the **pattern data**; the engine is handed the whole pattern on
every change (it keeps a plain snapshot the scheduler reads on each tick) and is
responsible only for *sounding* it. Mute and solo are applied by the scheduler from that
snapshot. The engine holds one pattern at a time — Home's, or a beat being previewed;
`SequencerStore` decides which (see `05-architecture.md`).

The **playhead** is not on the contract: the engine writes it into `audio/playhead.ts`
from inside the scheduled tick, and the app reads it as `TransportStore.currentStep`.

### Loading Tone.js

Tone.js is about as large as the rest of the app, and signing in plays nothing, so it is
not in the startup bundle. `LazyAudioEngine` (`audio/lazy-audio-engine.ts`) fetches
`ToneAudioEngine` with a dynamic `import()` — its own chunk — the first time it is handed
a pattern or a tempo, which the sequencer store does as soon as Home or the Beats page
opens. Until the engine exists it keeps the latest pattern and tempo and hands them over
on arrival; `audition`, `play` and `stop` have nothing to do before `unlock()`, and
`unlock()` waits for the fetch. By the time a person presses play the chunk is normally
already here, so `unlock()` runs straight inside their gesture, as browsers require. A
failed fetch is tried again on the next call. The fetch is behind the `LOAD_AUDIO_ENGINE`
token so its spec can hand over a fake class without loading Tone.js.

## The synthesized kit (no samples)

- All 8 voices are **generated in code** — no audio files ship. Each `voice`
  (`kick`, `snare`, `clap`, `hat`, `ohat`, `tom`, `cow`, `crash`) is a small
  oscillator/noise + filter + envelope graph. The exact per-voice recipe (frequencies,
  envelope times, filter cutoffs) is specified in `06-design-handoff.md` → "Audio engine".
- `unlock()` builds the reusable pieces once: the master gain and a single pre-generated
  white-noise buffer shared by the noise voices (its length is `NOISE_BUFFER_SECONDS` in
  `voices.ts`).
- **No load/decode step** — there's nothing to fetch, so transport is ready immediately
  (a win over the old sample plan: zero assets, tiny bundle, instant start).
- Envelopes use `setValueAtTime` + `exponentialRampToValueAtTime` (never ramp to exactly
  0 — use `0.0001`). Each trigger builds a short-lived voice graph scaled by the track's volume.

## Per-step pitch

- Implemented as a **frequency scale** on the voice when that step fires: multiply every
  frequency node in the voice by `2^(semitones/12)` — the kick's start+end sweep, the tom
  sweep, the cowbell squares, the snare body, and the noise-filter cutoffs for hats/clap/crash
  (so timbre tracks pitch, not just tone). Musically effective (re-tuned kicks, rising toms).
- Default per step = 0 semitones (no change); range **−12…+12**. Stored on the **step** as a
  semitone offset; the engine applies the multiplier at trigger time. Click-audition uses the
  step's stored pitch too.
- Designed to generalize: the same per-step mechanism can later carry filter, decay, or
  probability (see overview "deferred"). Keep the path extensible.

## Signal graph & routing

```
 each tick, for each track:
   step off, or track inaudible (mute/solo)?  → skipped: no voice is built
   otherwise → Voice (osc/noise + filter + env, pitch-scaled, peak × track volume) ┐
                                                                                   ├→ Master Gain (0.85) → Destination
 click-audition → the same voice, once                                             ┘
```

There are no per-track nodes: each trigger builds a short-lived voice graph that connects
straight to the one master gain.

- **Volume** (0..1) is passed to the voice's `trigger()` and scales its envelope.
- **Mute** and **solo** are decided by the scheduler before anything is built: a track
  that is not audible — muted, or not soloed while another track is — is skipped. The
  rule is `isTrackAudible` in `core/util.ts`, the same one the row dimming and
  click-audition use, so what you see and what you hear always agree.

## No visualizer

The visualizer was removed with the Beat It redesign (2026-12-01), and the engine's
analyser and step-trigger feed with it (2026-12-02). The playhead is the only thing the
engine reports back.

## Audio context unlock (browser requirement)

Browsers start the `AudioContext` **suspended** until a user gesture. Beat It must
call `unlock()` on the **first tap/click** (e.g. the play button) to resume it.
This is the most common "no sound" bug, and is *especially* strict on iOS Safari —
flagged again in the mobile doc.

## Voices & retriggers

A fast retrigger of the same track (two close steps) builds a **new voice graph**
rather than cutting the previous one abruptly, unless the sound is a choke group (e.g.
closed hat chokes open hat — optional, post-v1). v1: allow natural overlap; keep
it simple. (Voice graphs are cheap to spin up and are disposed when their envelope ends.)

## Performance notes

- No assets to load; pre-generate the shared noise buffer once at `unlock()`.
- Build voice graphs at trigger time and dispose them when the envelope completes — avoid
  leaking nodes on fast sequences.
- The scheduler lookahead/interval are Tone defaults unless we measure a problem.

## Locked decisions

- Tone.js `^15`, isolated behind the `AudioEngine` contract.
- Lookahead scheduling via `Tone.Transport` (not hand-rolled).
- **Synthesized voices** (no samples); per-voice recipes in `06-design-handoff.md`.
- Per-step pitch via frequency scaling `2^(n/12)` on every frequency node; stored as a
  semitone offset (−12…+12) on the step.
- `unlock()` on first user gesture.

## Open / deferred

- Fine-tuning of the voice recipes (envelope/filter values) during the audio build.
- Choke groups, swing, additional p-lock parameters → post-v1.
