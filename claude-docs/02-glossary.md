# Beat It — Domain Glossary

> Document 2 of 7. The single source of truth for naming.
> Status: **Locked** (skim and veto any term you dislike). Last updated 2026-12-08
> (Google sign-in and the sign-in callback). Before that 2026-12-01
> (Beat It redesign: added the mixer terms, retired the Kit panel, Library and
> Visualizer terms — see `07-beat-it-design-handoff.md`).

**How to use this:** every term below has one agreed name. Use it consistently in
code (class names, variables, files), UI labels, and all other docs. The
"avoid" column lists synonyms that must **not** appear in the codebase — they are
the main cause of drift. If a new concept appears during the build, add it here
first, then write the code.

## Core model

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Step** | One of the 16 positions in a track. Holds an on/off state and a pitch value. | cell, slot, square (and **beat** — see Accounts below, where Beat means a saved pattern) |
| **Track** | One instrument row. Points at a **voice** (`voiceId`); its name derives from that voice. Its lit steps use its **track shade**. Owns volume, mute, solo. | channel, lane, row (in code), instrument |
| **Pattern** | The full 8×16 grid plus all track/step settings. The unit that auto-saves. | song, sequence, grid (as data), project |
| **Grid** | The visual 8×16 layout of step pads. UI term only — the data is the *pattern*. | board, matrix, table |
| **Pitch** | A per-step tuning offset (semitones or playback-rate). Default = none. | tune (in code), detune, note |

## Kit system (v2)

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Voice** | A named synthesized sound in the voice library (e.g. Kick, Marimba). Identified by a `voiceId`; belongs to exactly one category. | sound, sample, instrument, patch |
| **Voice library** | The catalog of all ~30 voices, grouped by category. Shared by preset kits and the voice picker. | soundbank, palette |
| **Category** | One of six voice groups (`low`, `tonal`, `snare`, `hat`, `perc`, `fx`). Shown as a label under the track name and used to group the voice picker. No longer decides colors (since 2026-12-01). | family, group, type |
| **Kit** | A named preset snapshot: 8 **slots** (voice + pattern + volume). Loading one replaces all tracks and clears mutes/solos. | bank, set, soundpack |
| **Slot** | One kit entry for a track: a voice, a 16-step pattern, and a volume. | row config, entry |
| **Active kit** | The id of the loaded preset kit, or `null` once the user edits — then the presets row reads **"Custom kit"**. | current kit, selected kit |
| **Voice picker** | In customize mode, the per-track dropdown for swapping a track's voice. Lists the whole voice library, grouped by category. | dropdown (in code), select (as a name) |

## Mixer (Beat It redesign)

Added 2026-12-01 with the hardware-mixer redesign (`07-beat-it-design-handoff.md`).

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Mixer** | The whole instrument unit on the Home page: control panel, presets row and the tracks. | console, board, deck, instrument card |
| **Control panel** | The strip of hardware controls at the top of the mixer, in sections: Transport, Tempo, Step, Beat and FX. Replaces the transport bar. | toolbar, transport bar, header |
| **Presets row** | The row of preset-kit buttons, plus the Customize toggle. Replaces the Kit panel's Presets view. | kit bar, preset bar, kit picker |
| **Customize mode** | The mode where each track's name becomes a voice picker. Replaces the Kit panel's Custom view. | edit mode, custom view, kit editor |
| **Knob** | The rotary control used for tempo, step pitch and track volume. One shared component. | dial, rotary, slider |
| **Step pad** | How a step is drawn on the grid: a pad that lights up like a bulb when the step is on. Replaces the step orb. | button (as a name), cell, light, orb |
| **Track shade** | The orange a track's lit step pads use, fixed by the track's position (track 1 deepest red-orange → track 8 golden amber). | track color, hue (alone), category color |
| **Underglow** | The pink light under the mixer and the Beats list. Visual only. | glow (alone), shadow, halo, backlight |

## Accounts & library (v3)

Added 2026-08-22, when Pulse gained a backend. These are the only terms for the
account side; the server (`sequencer-server`) uses the same names for its entities.

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Account** | A registered person, identified by email. Owns the profile, collections and beats. | user (in UI copy), member, login (as a noun) |
| **Profile** | The public-facing details of an account: username, display name, bio, avatar. One per account, created with it. | account, user info, settings |
| **Session** | A signed-in browser. Survives reload via the refresh cookie; ends at sign-out. | login, token (alone), auth |
| **Sign in** / **Sign up** / **Sign out** | Entering an existing account / creating one / ending the session. | log in, register, join, logout |
| **Google sign-in** | Signing in through a Google account instead of a password — which signs up a new address. Started by the "Continue with Google" button; shown only when `environment.googleSignIn` is on. | Google login, social login, OAuth (in UI copy) |
| **Sign-in callback** | The `/auth/callback` page the server returns the browser to after Google. It completes the session through the usual refresh, or says why the server refused. | redirect page, landing page, OAuth page |
| **Access token** | The short-lived (15 min) bearer token sent with API calls. Held in memory only. | JWT (in UI), auth token, key |
| **User menu** | The menu behind the user button at the right of the header: Sign in when signed out; display name, Your beats and Sign out when signed in. Replaces the session button. | account menu, profile menu, avatar menu |
| **Beat** | A **pattern** saved under a title and owned by an account. The pattern is the data; the beat is the saved, named thing. | song, project, track (a track is one instrument row) |
| **Collection** | A named group of a user's beats. A beat belongs to at most one. | folder, playlist, album, set |
| **Current beat** | The beat this session is editing: the one a later Save updates instead of creating a new row. Unset until the first save, and cleared by Clear or loading a kit. | active beat, open beat, draft |
| **Beat list** | The signed-in account's saved beats, as held for the Beats page — fetched a server page at a time (`BeatListStore`). | library, my beats, collection (that is a group of beats) |
| **Beats page** | The `/beats` page listing an account's saved beats. Replaces the Library panel. | library, my beats, gallery, browser, beats panel |
| **Load** (a beat) | Replace the grid with a saved beat's pattern, making it the current beat, and go to the Home page. | open, restore, import, select |
| **Preview** (a beat) | Play a saved beat on the Beats page without loading it. Does not touch the grid or the current beat. | play (alone, in code), audition, listen |
| **Unsaved changes** | The grid differs from the current beat as last saved. Loading another beat over them would lose them. | dirty, modified, pending |

**Two senses of "beat".** Timing code uses *beat* in the musical sense — `BPM` is beats
per minute and `STEPS_PER_BEAT` is 4. That sense stays; it is standard music vocabulary and
only ever appears in transport/timing code. The capital-B **Beat** below is the saved
artefact. If a name would be ambiguous, qualify it (`savedBeat`, `stepsPerBeat`).

**Beat vs Pattern** — the distinction that matters: a *pattern* is the 8×16 grid in
memory (what auto-saves to localStorage). A *beat* is a pattern that has been given a
title and stored against an account on the server. Every beat contains a pattern; a
pattern only becomes a beat when saved. Note this is why **beat** was struck from
Step's "avoid" list — it now names something real.

**Why "current beat" exists.** Saving twice should not leave two near-identical beats.
The first Save creates a beat and the app remembers it; every later Save updates that
same one. Clear and loading a kit both mean "I am starting something else", so they
forget it and the next Save creates a fresh beat. Added 2026-09-23.

**One verb for one gesture.** "Put this beat on the grid" is **Load**, never Open — two
words for one gesture is exactly the kind of drift this file exists to prevent. Added
2026-09-24. **Preview** is a different gesture (hear it, grid untouched), so it gets its
own word. Added 2026-12-01.

## Playback & timing

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Transport** | Global playback controls: play, stop, clear, and BPM. Lives in the control panel's Transport and Tempo sections. | controls, toolbar, header |
| **BPM** | Tempo in beats per minute. Default 118. | tempo (in code), speed, rate |
| **Playhead** | The position currently sounding as playback advances across steps. | cursor, marker, position (alone) |
| **Tick / Step trigger** | The event "step *n* of track *t* fired." Drives the audio and the playhead. | hit, pulse, fire (as a noun), event |
| **Sequencer store** | The state-layer store every mixer action goes through (`SequencerStore`): it applies the action to the pattern, transport and selection stores, keeps the rules that tie them together, and is the only thing that drives the audio engine — including previews. | controller, facade, manager, mixer service |
| **Scheduler** | The lookahead clock that queues step triggers ahead of time for tight timing. | timer, loop, clock (alone) |
| **Voice instance** | A single playing instance of a voice. Fast retriggers create multiple instances. (Distinct from **voice**, the library sound itself.) | sound, instance (alone), node (alone) |

## Per-step control

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Parameter lock** (**p-lock**) | A per-step override of a parameter. v1 ships one: **pitch**. Extensible to filter/decay/probability later. | knob value, tweak, modifier, automation |
| **Step selection** | The one step the control panel's pitch knob acts on. Shown with a silver ring around its step pad. Set by clicking a step. | active step (reserved for the playhead), edit mode, selected cell |

## Per-track control

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Volume** | Per-track level, set with the track's volume knob. | gain (in UI), level, amplitude |
| **Mute** | Track silenced. Toggled with the track's **M** button. | off, disable, hide |
| **Solo** | Isolate one track; all non-soloed tracks are silenced. Toggled with the track's **S** button. | focus, isolate (in code as verb is fine) |

## Persistence

| Term | Definition | Avoid calling it |
| --- | --- | --- |
| **Auto-save** | Writing the current pattern to browser storage on change. | sync, backup, cache |
| **Restore** | Loading the saved pattern on app start. | load (alone), hydrate (reserve for framework use) |
| **Pattern snapshot** | A pattern together with its BPM and active kit, as one value — what is auto-saved, saved as a beat, loaded and previewed. `PatternSnapshot` in code. | state (alone), dump, export |
| **Saved state** | The versioned format a pattern snapshot is stored in, in the browser and on the server alike (`SavedState`, `core/saved-state.ts`). Older versions are migrated when read. | schema (alone), blob (in UI), payload |

## Product naming

| Term | Definition |
| --- | --- |
| **Beat It** | The product name shown to users (since 2026-12-01). |
| **Pulse** | The former product name. Still the Angular project and package name until the code rename task; do not use it in new UI copy. |
| **Sequencer** | Internal project codename. Not shown in UI. |

## Retired terms

Kept so old code, commits and docs stay readable. Do not use them for new work.

| Term | Retired | Replaced by |
| --- | --- | --- |
| **Kit panel** | 2026-12-01 | Presets row + customize mode |
| **Kit card** | 2026-12-01 | A preset button in the presets row |
| **Library** (panel) | 2026-12-01 | Beats page |
| **Session button** | 2026-12-01 | User menu |
| **Visualizer**, **Idle / Active**, **Spectrum bar**, **Particle field** | 2026-12-01 | Nothing — the visualizer was removed |
| **Step orb** | 2026-12-01 | Step pad |
