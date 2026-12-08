# Beat It — Architecture & Folder Structure

> Document 5 of 7. Where everything lives and how the layers relate.
> Status: **Decided.** Last updated 2026-12-02 (architecture refactor: the sequencer
> store, the AudioEngine contract, the saved-state format in core, the two beat stores).
> This file describes the code as it is; history lives in git and in the glossary's
> retired terms.

## Layering (the one rule that matters most)

Beat It has four layers. Dependencies flow **downward only** — an upper layer may use
the one below it, never the reverse, and never skip the engine to touch Tone.js.

```
┌──────────────────────────────────────────────────────┐
│  UI layer     features/ + shared/ components          │  render store signals,
│                                                       │  call store intents
├──────────────────────────────────────────────────────┤
│  State layer  SequencerStore (the way in for mixer    │  signals; single source
│               actions) · PatternStore · Transport-    │  of truth; the rules
│               Store · SelectionStore · CustomizeStore │  that tie stores together
│               · CurrentBeatStore · BeatListStore ·    │
│               AuthStore · StorageService              │
├──────────────────────────┬───────────────────────────┤
│  Audio layer             │  API layer                │  adapters to the outside;
│  AudioEngine (contract)  │  ApiClient — the ONLY     │  neither imports the other
│  ToneAudioEngine — with  │  place HttpClient is      │
│  voices.ts, the ONLY     │  imported                 │
│  code importing Tone.js  │                           │
├──────────────────────────┴───────────────────────────┤
│  Core         models, constants, kits, voice library, │  framework-free, pure TS
│               saved-state format, utils               │
└──────────────────────────────────────────────────────┘
```

- **UI never reaches past State.** Components read store signals and call store
  methods. No component imports `audio/` or `api/` (types such as `Beat` excepted).
- **Audio and API sit side by side**: both are adapters to something outside the app,
  and neither may import the other. Tone.js lives in one folder so swapping audio libs is
  a one-folder rewrite; `HttpClient` lives in one folder so changing transport (or
  faking the whole server in tests) is too.
- **Core is pure.** Anything that is just rules about the domain — the saved-state format
  and its migrations, kit patterns, pitch clamping — lives here, with no Angular.

### The AudioEngine contract

`audio/audio-engine.ts` is an **abstract class** that imports nothing but core types:
`unlock`, `loadPattern`, `setBpm`, `audition`, `play`, `stop`. `ToneAudioEngine`
implements it. `app.config.ts` binds the contract once, to `LazyAudioEngine`, which
fetches `ToneAudioEngine` — and Tone.js with it — in its own chunk the first time it is
handed a pattern, so signing in never downloads Tone (details in `03-audio-engine.md`).

The State layer depends on the contract only, so no store or component loads Tone.js,
and neither do their specs: **store and component specs** provide
`testing/fake-audio-engine.ts`. That matters because specs that replace `tone` with fakes
(`voices.spec.ts`) fail at random once another spec in the same worker has loaded the
real one. The audio layer's own specs are the exception, since testing the adapter is
their job: `tone-audio-engine.spec.ts` loads the real `ToneAudioEngine` (and so Tone.js)
to test its non-audio surface, and `lazy-audio-engine.spec.ts` hands over a fake class
through the `LOAD_AUDIO_ENGINE` token so it never does. Keep any new spec that loads
Tone.js inside `src/app/audio/`.

The playhead lives in `audio/playhead.ts`, a holder that imports nothing but Angular. The
engine writes it from inside the scheduled tick; everyone reads it as
`TransportStore.currentStep`.

## The sequencer store

`SequencerStore` is the one way in for everything a person does to the mixer, and the
only thing that drives the audio engine. The other stores each hold their own state;
the sequencer store holds the rules that tie them together:

- Clear and loading a kit also forget the current beat.
- Toggling a step also selects it and plays it; turning a pitch plays it.
- Swapping a voice plays it once.
- Previewing a beat stops Home playback; loading a beat stops the preview. A preview
  still waiting for the sound engine is cancelled by a stop, by leaving the Beats page or
  by pressing play, and only the latest one asked for starts.
- If the sound engine fails to download, nothing starts and `audioError` says so (the
  Transport label on Home, a note on Beats). The message asks for a reload, because
  Chromium remembers a failed module download for the life of the page.
- Saving refreshes the beat list (the confirmation shows its total).
- Renaming the current beat shows the new title on the mixer; deleting it stops its
  preview and lets go of it, so the next Save creates a new beat. The beat list only
  reports what the server did; it knows nothing about the current beat.

Because every change comes through here, the rules hold whoever makes the change — a
click today, another person's edit in real-time collaboration later.

What the engine holds is **computed, not tracked**: the beat being previewed if there
is one, otherwise Home's pattern. Two effects push it to the engine — the pattern and the
tempo each on their own, so turning the tempo knob does not hand over the whole pattern
again — and playback makes the same two pushes first, so the first tick never plays a
stale pattern.
Stopping a preview therefore puts Home's pattern back by itself. Auto-save is an effect
here too (debounced in `StorageService`), so it runs whichever page is on screen.

## Folder structure

```
src/
├─ app/
│  ├─ core/                 framework-free domain
│  │  ├─ models.ts          Track, Step, Kit, VoiceId, Category …
│  │  ├─ constants.ts       STEP_COUNT, TRACK_COUNT, BPM bounds, PITCH_RANGE, MAX_TITLE_LENGTH
│  │  ├─ kits.ts · kit.ts   the preset kits; track factories
│  │  ├─ voice-library.ts   every voice: name + category; voiceOf()
│  │  ├─ saved-state.ts     PatternSnapshot, SavedState, encode/decode + v1 migration
│  │  └─ util.ts            clamps, the audibility rule
│  ├─ audio/                AUDIO LAYER
│  │  ├─ audio-engine.ts    the contract (no Tone)
│  │  ├─ lazy-audio-engine.ts  the bound engine: fetches the Tone one on first need (no Tone)
│  │  ├─ tone-audio-engine.ts  the scheduler, on Tone.js
│  │  ├─ voices.ts          the 30 synthesized voices, on Tone.js
│  │  ├─ playhead.ts        the playhead holder (no Tone)
│  │  └─ pitch.util.ts
│  ├─ api/                  API LAYER — ApiClient, types, errors, auth interceptor, token holder
│  ├─ state/                STATE LAYER
│  │  ├─ sequencer.store.ts     mixer actions, the engine, previews, auto-save
│  │  ├─ pattern.store.ts       the tracks and the active kit
│  │  ├─ transport.store.ts     playing, BPM, playhead
│  │  ├─ selection.store.ts     the step selection
│  │  ├─ customize.store.ts     customize mode
│  │  ├─ current-beat.store.ts  the current beat, saving, unsaved changes
│  │  ├─ beat-list.store.ts     the account's saved beats, paging, rename, delete
│  │  ├─ auth.store.ts · auth.guard.ts
│  │  ├─ storage.service.ts     the browser's copy: restore once, debounced save, beat pointer
│  │  ├─ error-message.ts       API error → words, per context
│  │  └─ google-sign-in.ts      the server's Google refusal codes → words
│  ├─ features/             UI LAYER
│  │  ├─ shell/             app-header/, user-menu/, app-footer/
│  │  ├─ sequencer/         sequencer-page/, control-panel/, save-control/, presets-row/,
│  │  │                     grid/, track-row/, step-pad/, voice-picker/
│  │  ├─ beats/             beats-page/, beat-row/, beat-summary.ts
│  │  └─ auth/              auth-page/, auth-callback/
│  ├─ shared/               knob/, viewport/
│  ├─ testing/              spec helpers: localStorage mock, fake audio engine
│  ├─ app.ts · app.html · app.scss · app.routes.ts · app.config.ts
├─ styles.css               Tailwind entry, design tokens, global hardware classes
└─ main.ts                  bootstrap (zoneless)
```

## Routes

| Path | Page | Notes |
| --- | --- | --- |
| `/` | Home — the mixer | `SequencerPage` |
| `/beats` | Beats page | the beat list: preview, load, rename, delete |
| `/auth` | Sign in / sign up | `redirectIfSignedIn` guard |
| `/auth/callback` | Sign-in callback | where the server returns the browser after Google; unguarded |

The header and footer live in the app shell (`app.html`), around `<router-outlet>`.

## Component tree

```
App (shell)                 layout-* class, zoom and frame size from Viewport
├─ AppHeader                logo · "Beat It" · nav (Home / Beats) · UserMenu
├─ <router-outlet>
│  ├─ SequencerPage (/)     layout only: stage, underglow, chassis
│  │  ├─ ControlPanel       Transport · Tempo · Step (pitch knob) · Beat (title + SaveControl) · FX
│  │  ├─ PresetsRow         preset buttons · Custom kit tag · Customize toggle
│  │  └─ Grid               step numbers + the well
│  │     └─ TrackRow ×8     M/S · name or VoicePicker · volume Knob · StepPad ×16
│  ├─ BeatsPage (/beats)
│  │  └─ BeatRow ×n         preview · title/meta · pattern picture · Load · Rename · Delete
│  ├─ AuthPage (/auth)
│  └─ AuthCallback (/auth/callback)
└─ AppFooter
```

**Two kinds of component.** The panels and pages (`ControlPanel`, `PresetsRow`, `Grid`,
`SaveControl`, `BeatsPage`, `UserMenu`, `AuthPage`, `AuthCallback`) inject stores, read their signals
and call their methods. The pieces inside them (`TrackRow`, `StepPad`, `VoicePicker`,
`Knob`, `BeatRow`) are presentational: inputs in, outputs out, no stores. Nothing relays
an output upward just to call a store.

## Data flow (one cycle)

1. **A person toggles a step** → `StepPad` emits → `TrackRow` emits → `Grid` calls
   `SequencerStore.toggleStep()`.
2. The sequencer store updates `PatternStore` and `SelectionStore`, and auditions the
   step through the engine.
3. Signals update the view; the sequencer store's effects hand the new pattern to the
   engine and auto-save it (debounced).
4. **On play**, the engine's scheduler sounds each step on the audio clock and moves the
   playhead exactly when it sounds; `TransportStore.currentStep` reads it.

## Initialization order

1. Bootstrap Angular (zoneless). `App` starts the session restore (`POST /auth/refresh`).
2. `PatternStore` and `TransportStore` restore from `StorageService.restore()` — read
   and decoded once, so both see the same snapshot.
3. Home's `SequencerPage` re-attaches the current beat once the session is known.
4. Home or the Beats page opens → the sequencer store hands the engine a pattern, and
   `LazyAudioEngine` starts fetching the Tone.js chunk.
5. First user gesture → `AudioEngine.unlock()` builds the graph and resumes the context.

## Conventions (full set in CLAUDE.md)

- One component per folder; `*.ts`, `*.html`, `*.scss`, `*.spec.ts` together.
- Stores expose **readonly signals** + intent methods; no public mutable state.
- Effects push to the world outside signals (engine, storage, focus), never into state.
- Glossary names only; constants in `core/constants.ts`.

## Mobile-readiness

The UI layer is the only thing that changes for a touch layout (and already fits every
screen — see the one-screen rule in CLAUDE.md); audio, state and core are
platform-agnostic and carry straight into a PWA/Capacitor wrapper.

## Locked decisions

Four layers, downward-only deps · Tone.js and HttpClient each in one folder · the
AudioEngine contract bound in app.config, with Tone.js fetched on first need · signal
stores as single source of truth · every mixer action through the sequencer store ·
feature-folder component structure.
