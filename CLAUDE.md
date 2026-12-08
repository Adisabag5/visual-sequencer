# CLAUDE.md — Working rules for Beat It

> This file steers any AI coding agent (and human) working in this repo.
> Read it before writing code. It is short on purpose. Keep it current.
> Project codename: **Sequencer** · Product: **Beat It** (formerly Pulse).

## What Beat It is (one paragraph)

An Angular web app: an 8-track × 16-step drum-machine sequencer that looks like a
hardware mixer. Synthesized voices, preset kits, a control panel (transport, tempo knob,
step-pitch knob, save), per-track volume knob/mute/solo, and a customize mode for swapping
voices. Two pages: **Home** (the mixer) and **Beats** (saved beats, with preview and load).
The sequencer itself still works offline and auto-saves to the browser. Designed to wrap
to mobile later (PWA → Capacitor). Full spec in `claude-docs/01-overview.md`.

**Redesign built (decided 2026-12-01, built 2026-12-02).** The product is named **Beat It**
and the UI follows the mixer design in `claude-docs/07-beat-it-design-handoff.md`: the Kit
panel, Library panel and visualizer are gone. The code is renamed too — package and Angular
project `beat-it`, storage keys `beatit.*` (old `pulse.*` keys are still read once, so
nobody loses a saved pattern). Test tooling keeps its old names (`PULSE_*` env vars, the
`pulse_e2e` database).

**Accounts (added 2026-08-22).** The app has a backend: `sequencer-server` (checked out
locally at `~/DEV/nest-server`), a NestJS +
MySQL API providing sign up / sign in, profiles, collections and saved **beats**. This
replaced the original "client-only, no backend" scope. The pattern still auto-saves
locally; the server is what lets a person keep named beats across devices.

## Golden rules (do not break these)

1. **Respect the layers.** Dependencies flow downward only:
   `UI → State → {Audio | API} → Core`. Audio and API sit side by side and never import
   each other. UI never reaches past State: components read stores and call store
   methods, and every mixer action goes through `SequencerStore` — the only thing that
   drives the audio engine. Nothing lower imports anything higher.
   (See `claude-docs/05-architecture.md`.)
2. **Tone.js lives in exactly one place:** `src/app/audio/` (`tone-audio-engine.ts` and
   `voices.ts`). The rest of the app uses the `AudioEngine` contract only — an abstract
   class that imports no Tone, bound once in `app.config.ts` to `LazyAudioEngine`, which
   fetches the Tone engine in its own chunk on first need (so signing in never downloads
   it; never import `ToneAudioEngine` statically outside `audio/`).
   Watch the *import graph*, not just the rule: anything that imported the Tone class
   would pull `tone` into every test that touches it, and the specs that replace `tone`
   with fakes then fail at random depending on which file loads first. So stores inject
   the contract, store and component specs provide `testing/fake-audio-engine.ts`, and
   the playhead lives in `audio/playhead.ts`, a holder that imports nothing but Angular —
   the same shape as `api/access-token.ts`, and for the same reason. The one place a spec
   may load Tone.js is the audio folder's own adapter spec (`tone-audio-engine.spec.ts`).
3. **`HttpClient` lives in exactly one place:** `src/app/api/`. Components and stores
   never call it directly — they go through `ApiClient`. Same quarantine logic as Tone.js:
   one folder to change, and the whole server is trivially fakeable in tests.
4. **Stores are the single source of truth.** Components never own canonical state.
   Pattern/transport/selection live in signal stores; components render + emit.
5. **Use the glossary names** (`claude-docs/02-glossary.md`). One name per concept, in
   code and UI. No synonyms (`step` not `cell/slot`; `track` not `channel/lane`).
6. **No magic numbers.** `STEP_COUNT`, `TRACK_COUNT`, `DEFAULT_BPM`, etc. live in
   `core/constants.ts`.
7. **Timing is sacred.** Never schedule audio with `setInterval`/`setTimeout`. Use
   the engine's Tone-based lookahead scheduler (`claude-docs/03-audio-engine.md`).

## Angular conventions (this is an Angular 22 project)

- **Standalone components only** — no NgModules.
- **Signals for all reactive state** — `signal`, `computed`, `effect`. No
  RxJS `BehaviorSubject` for app state.
- **Do not set state from an `effect`** (decided 2026-11-22). If one signal can be
  worked out from others, make it a `computed`; if something must happen when a person
  does something, call it from the thing they did. An effect that writes hides *when*
  the write happens and turns the order of two reactions into something you have to
  reason about rather than read. `effect` is for pushing into the world outside signals
  — the audio engine, `localStorage`, focus — not for keeping state in step.
  One known exception: `auth.store.ts` watches the token signal to notice a session the
  interceptor dropped. The interceptor lives in `api/`, which may not import from `state/`,
  so a shared signal is the only channel between them — see **Session handling**.
- **Zoneless** — do not add `zone.js`; do not rely on Zone-based change detection.
- **New control flow** in templates — `@if`, `@for`, `@switch`. Never `*ngIf`/`*ngFor`.
- **OnPush** change detection on every component.
- Stores expose **readonly** signals + intent methods (`toggleStep()`, `setBpm()`).
  No public mutable fields.
- One component per folder: `name.ts` / `name.html` / `name.css` / `name.spec.ts`.
- Prefer small, composable components (see the component tree in Doc 5).

## Styling

- **Tailwind CSS v4** utilities for layout/most styling.
- Pull colors, radii, blur, and glow from **design tokens** (CSS variables in
  `src/styles/`). Do not hardcode hex values in components.
- Component SCSS only for things utilities do poorly (step pad glows, knobs, the
  underglow).
- **No inline styles — ever** (decided 2026-07-07). Templates must not contain
  `style="…"` attributes or `[style.*]`/`[ngStyle]` bindings. All CSS rules live in
  stylesheet files (component SCSS or `src/styles/`). Dynamic values cross into CSS
  only as CSS custom properties or classes set from the component class (host
  bindings / `[class.x]`); the rules that consume them live in the stylesheet.
- **One screen, no scrolling, everything scales** (decided 2026-12-02). The app is one
  frame zoomed to the window by `shared/viewport/viewport.ts`: sizes in stylesheets are
  *design px* on a reference canvas (wide 900×700, portrait 390×760, short 1000×440), and
  the zoom scales fonts, pads and spacing together. Of the arrangements that suit a
  screen's shape, the one that shows largest wins, and every switch happens where both
  arrangements give the same zoom, so resizing never jumps in size — in width *or*
  height. Never decide an arrangement with a hard cut-off (a height, an aspect): that is
  a jump. The short arrangement instead has a zoom cap (wide's zoom at 600px tall), past
  which wide simply comes out larger. Never add a page scroll or a fixed max-width; let
  flexible parts (track rows, pads, the Beats list) fill the frame. Per-arrangement tweaks
  go under `:host-context(.layout-portrait | .layout-short)`, never viewport media queries.
  Anything inside a stretching row must scale with the row (track rows are size
  containers — use `cqh`), or a short screen will make it spill. A list that can outgrow
  the screen pages instead of scrolling, and keeps the reader's place by the first row on
  screen, not a page number (pages are cut differently per arrangement); it turns a page
  only once that page's rows are loaded. `e2e/layout.spec.ts` guards all of this.
  **Browser zoom is deliberately not honoured** (Adi, 2026-12-02): zooming the browser
  shrinks the CSS viewport and the fit scales the app back to fill the window. The
  one-screen fit wins; do not "fix" this without asking.
- Match the Beat It design (`claude-docs/07-beat-it-design-handoff.md`): a dark hardware
  mixer — black, dark gray and silver, neon pink for the brand and LEDs, step pads that
  glow orange in their track shade, a pink underglow, Space Grotesk + Space Mono.

## Audio

- All sound goes through `AudioEngine` (`claude-docs/03-audio-engine.md`).
- Per-step **pitch** = playback-rate/detune from a semitone offset on the step.
  Keep the per-step parameter path **extensible** (filter/decay/probability later).
- Resume the AudioContext on the **first user gesture** (`unlock()`).
- **No visualizer** (removed 2026-12-01; the engine's analyser and step-trigger feed were
  removed with it on 2026-12-02). Nothing in the UI should be built on the sound's
  spectrum without Adi's say-so.

## Persistence

- Auto-save the pattern to `localStorage` via `StorageService`, **debounced**.
- Include a schema `version` field for safe migrations. Restore on startup; fall
  back to an empty pattern.
- The **server** stores a beat's pattern as that same versioned `SavedState` blob,
  opaquely. `core/saved-state.ts` owns that format and its migrations (`encodeSnapshot`
  / `decodeSnapshot`); `StorageService` and the API just carry it.

## Session handling

- The **access token is held in memory only** (a signal in `AuthStore`), never in
  `localStorage`. Anything readable by JavaScript is readable by an XSS.
- The **refresh token is an httpOnly cookie** the browser sends automatically, scoped to
  `/auth`. Every API call needs `withCredentials: true` or the cookie never leaves.
- A session survives reload by calling `POST /auth/refresh` on boot, not by persisting
  the token. On failure, the person is simply signed out.
- Access tokens last 15 minutes, so a 401 mid-session is normal: the interceptor refreshes
  once and retries. Two 401s in a row means sign in again.

## Testing & quality

- **Vitest** unit tests for stores, the engine wrapper, and pitch/util logic.
  The scheduler/timing and pitch math especially must have tests.
- **Playwright** e2e in two projects. `pnpm e2e:app` is the instrument on its own —
  toggle steps → play → inspect → clear → reload restores — with no server and no
  database, so it stays fast. `pnpm e2e:api` drives the browser against a real server and
  a throwaway MySQL: signing up and out, the session surviving a reload, saving, the beat
  re-attaching after a reload, and the whole Beats page (list, preview, load, rename, delete). `pnpm e2e` runs both.
  Each API test presents its own `X-Forwarded-For`, because sign-in is rate limited to
  10/min per IP and a shared one makes the eleventh test fail at signup — which reads like
  an auth bug rather than a budget. The server trusts the header because the run sets
  `TRUST_PROXY=1`, the same mechanism nginx uses in production, so there is no test-only
  branch in the server. `PULSE_API_DIR` says where the server checkout is (default
  `../nest-server`, since the folder kept that name).
- Lint with **angular-eslint**, format with **Prettier**. Code must pass both.
- **Typecheck with `pnpm typecheck` (`tsc -b --noEmit`).** Plain `npx tsc --noEmit` silently
  checks *nothing* in this repo: `tsconfig.json` is `files: []` plus project references, so
  without `-b` it has no inputs and exits 0. `pnpm build` and `pnpm test` do compile, so
  errors surface eventually — but the `-b` form is what catches them first.
- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`:
  one job for lint, typecheck, unit tests and the production build, and a separate job for
  Playwright so a formatting slip does not wait behind a browser download. Only chromium is
  installed, because `playwright.config.ts` defines exactly one project. A failed e2e run
  uploads its HTML report as an artifact.
- TypeScript is **strict**. No `any` without a written reason.
- Every new domain concept goes into the glossary **before** it gets code.

## Commands (pnpm)

```bash
pnpm install
pnpm start        # dev server (Angular CLI)
pnpm test         # unit tests (Vitest)
pnpm e2e          # Playwright
pnpm lint         # angular-eslint
pnpm typecheck    # tsc -b --noEmit (see below — plain `tsc --noEmit` checks nothing here)
pnpm build        # production build -> dist/beat-it/browser
```

(Exact scripts live in `package.json`; this file is the source for toolchain rules.)

## How to work in this repo (human-in-the-loop)

**The human (Adi) is the gatekeeper. The agent proposes; Adi decides.** Do not make
big or irreversible moves alone — consult first, in plain language, and wait for a
clear go-ahead. When unsure whether something is "big," treat it as big and ask.

### The loop for every task

1. **Restate** what you're about to do in one or two sentences, in plain English.
2. **Plan** — list the files you'll add/change and the approach. Keep it short.
3. **Checkpoint** — for anything beyond a trivial change, **pause and get Adi's
   approval before writing code.** Trivial = a small fix fully inside one file with
   no interface or scope impact; that you may just do, then report.
4. **Build** in small, reviewable steps, each green (lint + tests pass).
5. **Report back** — say what changed, what you saw, and the next suggested step.
   End by asking how to proceed; don't auto-chain into the next big task.

### Always consult Adi BEFORE (do not do these on your own)

- Adding, removing, or upgrading a dependency.
- Changing an interface/contract (e.g. `AudioEngine`, a store's public API).
- Anything that touches scope — adding a feature, or changing what v1 includes.
- Changing architecture, the layering, or the folder structure.
- Editing these planning docs or the design intent.
- Deleting files, large refactors, or anything hard to undo.
- Any decision where there's a real trade-off or more than one reasonable option —
  present the options and a recommendation, then let Adi choose.

### You may proceed without asking (then report)

- Small bug fixes contained to one file.
- Adding tests, comments, or formatting/lint fixes.
- Work Adi has already explicitly approved in this session.

### Tone of communication

- Keep updates **short and in plain language** — no walls of text, no jargon dumps.
- Surface decisions **early**, while they're cheap to change, not after building.
- When stuck or when reality differs from the plan, **stop and say so** rather than
  guessing or pushing ahead.

### Conflict rules

- Design vs. docs: **design wins for visuals**, **docs win for architecture/scope**.
  Flag the conflict to Adi rather than silently picking.
- Keep these docs updated when decisions change. Stale docs are worse than none.

## Out of scope (do not build)

Per-step velocity, swing, song mode, user uploads, add/remove tracks.
(See `claude-docs/01-overview.md` "deferred".)
Note: v1 **uses** in-browser synthesis (Tone.js) as its sound source — decided 2026-07-02.

**No longer out of scope:** accounts/backend, and multiple patterns — a saved **beat** is
a titled pattern, and a person can have many. Decided 2026-08-22.

**Google sign-in** (added 2026-12-08): "Continue with Google" on the auth page and the
`/auth/callback` page that finishes it, behind `environment.googleSignIn` — off in
production until the server has Google credentials, since without them `/auth/google`
404s. The account-linking rules live on the server (`sequencer-server` PR #38).

Still deliberately absent on the client side of auth: password reset, and email
verification (the server mails a confirmation link; Pulse neither shows whether an
account is confirmed nor offers a resend).

## Doc map

- `claude-docs/01-overview.md` — what Beat It is, scope.
- `claude-docs/02-glossary.md` — naming. **Read this.**
- `claude-docs/03-audio-engine.md` — timing, Tone.js, pitch.
- `claude-docs/04-tech-stack.md` — versions and choices.
- `claude-docs/05-architecture.md` — layers, folders, component tree, routes.
- `claude-docs/06-design-handoff.md` — the Pastel v2 design the code shows today, and the
  **synth voice math**, which still applies. Superseded for visuals by 07.
- `claude-docs/07-beat-it-design-handoff.md` — **visual source of record**: the Beat It
  mixer design — tokens, step pad states, track shades, knob, pages, and the build tasks.
  Design wins for visuals. Canvas: https://claude.ai/artifact/6FLQS4qNfPZK6W7QVo9vAa
  (private to Adi).
- `DEPLOY.md` — how the built client reaches the VPS. Open it for anything about
  deploying; the server's own `DEPLOY.md` (in `sequencer-server`) owns the box.
- `CLAUDE.md` — **this file**: rules, conventions, toolchain, workflow.

Mobile-readiness (PWA → Capacitor) is covered inline in the tech-stack and
architecture docs; no separate mobile doc for now.
