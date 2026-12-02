# Beat It — Design Handoff (mixer redesign)

> Status: **Approved by Adi in design, 2026-12-01. Not yet implemented.**
> Source of truth for the visuals: the design canvas **"Beat It — mixer redesign"**
> (https://claude.ai/artifact/6FLQS4qNfPZK6W7QVo9vAa — private to Adi).
> This doc transcribes that canvas into tokens, component specs and build tasks.
>
> This is the **visual source of record** from 2026-12-01 and supersedes
> `06-design-handoff.md` ("Pastel v2") for visuals. Docs updated in task 1; tasks 2–12
> built on 2026-12-02 (branch `feat/beat-it-redesign`) — see the status note in §8.

---

## 1. What changes, in one list

| # | Change | Today | New |
|---|---|---|---|
| 1 | **Name** | Pulse | **Beat It** (UI, `<title>`, route titles). Code/package rename is a separate task. |
| 2 | **Header** | Eyebrow + "Pulse" + session button inside the page | App-wide header: logo placeholder · "Beat It" · nav **Home / Beats** · user button with menu (right) |
| 3 | **Pages** | One page + slide-out Library | Two routes: **Home** (`/`) and **Beats** (`/beats`) |
| 4 | **Kit panel** | Left slide-out drawer opened by the Kit button | **Removed.** Presets become a row of buttons on the mixer; voice swapping becomes **Customize** mode (a dropdown on each track) |
| 5 | **Library panel** | Right slide-out drawer | **Removed.** Its job moves to the Beats page |
| 6 | **Visualizer** | Canvas spectrum + particles | **Removed entirely** |
| 7 | **Transport** | Play, Kit, Clear, Save, BPM ± | **Control panel**: Transport · Tempo · Step · Beat · FX (reserved) |
| 8 | **Track volume** | Thin slider | **Knob** |
| 9 | **Step pitch** | Select-then-tweak control inside the step orb | **Pitch knob in the control panel**, acting on the selected step |
| 10 | **Footer** | One-line hint | Simple footer (placeholder content) |
| 11 | **Look** | Pastel glass, gradient orbs, Fredoka | Dark hardware mixer: black / dark gray / silver / neon pink, glowing orange step pads, pink underglow |

---

## 2. Design tokens

Replace the Pastel tokens in `src/styles.css`. Names below are proposals; keep the
`--color-*` prefix so the Tailwind `@theme` mapping still works.

### Colors

| Token | Value | Use |
|---|---|---|
| `--color-page` | `#050506` | Page background |
| `--color-chrome` | `#0A0A0B` | Header, footer |
| `--color-chassis-top` / `--color-chassis-bottom` | `#19191C` / `#111113` | Mixer body gradient (180deg) |
| `--color-panel-top` / `--color-panel-bottom` | `#232327` / `#1A1A1D` | Control panel gradient |
| `--color-well` | `#0E0E10` | Track area (recessed) |
| `--color-lcd` | `#050505` | Displays (BPM, beat name, dropdown field) |
| `--color-popover` | `#161618` | Menus, dropdown lists |
| `--color-key-top` / `--color-key-bottom` | `#2C2C31` / `#1C1C20` | Hardware button face gradient |
| `--color-pad-off-top` / `--color-pad-off-bottom` | `#2B2B30` / `#1E1E22` | Unlit step pad |
| `--color-line` | `#1C1C20` | Track dividers |
| `--color-edge` | `#2E2E34` | Chassis / panel borders, group dividers |
| `--color-edge-strong` | `#3A3A40` | Button borders |
| `--color-ink` | `#E8E9EC` | Primary text |
| `--color-silver` | `#C9CCD1` | Secondary text, icons, selected-step ring |
| `--color-dim` | `#8E9198` | Labels, meta text |
| `--color-faint` | `#5C5F66` | Disabled / inaudible track name, column numbers |
| `--color-neon` | `#FF2E93` | Brand pink: LEDs, play-on, solo, active nav bar, underglow |
| `--color-neon-soft` | `#FF4FA3` | Pink text on dark (readable at small sizes) |
| `--color-neon-hot` | `#FF6AB4` | Underglow core |
| `--color-neon-deep` | `#A8366E` | "BPM" caption under the display |

### Type

| Role | Font | Notes |
|---|---|---|
| UI, headings, buttons | **Space Grotesk** 400/500/600/700 | Replaces Fredoka. Self-host in `public/fonts` like today. |
| Displays, panel labels, numbers | **Space Mono** 400/700 | Already self-hosted. |

Panel section labels ("TRANSPORT", "TEMPO", …): Space Mono 10px, letter-spacing 0.18em,
`--color-dim`, uppercase — screen-printed hardware labels.

### Radii

Chassis 22px · control panel / well 16px · buttons, displays, dropdowns 10px · step pad 7px ·
M/S buttons 8px · menus 14px.

### Effects

- **Hardware button:** face `linear-gradient(180deg, key-top, key-bottom)`, border 1px
  `edge-strong`, `box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 2px 0 #000`.
- **LCD display:** `background: lcd`, border 1px `#2A2A2F`,
  `box-shadow: inset 0 2px 8px rgba(0,0,0,.9)`; pink text with
  `text-shadow: 0 0 10px rgba(255,46,147,.75)`.
- **LED:** 8px circle. Off `#34343A`; on `neon` + `box-shadow: 0 0 8px neon`.
- **Corner screws** on the chassis: 8px circles, `radial-gradient(circle at 35% 35%, #C9CCD1, #4A4D52)`, 9px in from each corner.

---

## 3. The underglow (mixer and Beats list)

The panel floats with a soft pink light underneath it, even on all four sides.

Structure (the light must sit **outside** any `overflow` box, or it gets clipped — that
was the bug in the first draft):

```
.stage            position: relative; z-index: 0;
  .glow-wide      position: absolute; inset: 6% 3%; border-radius: 48px;
                  background: neon; filter: blur(64px); opacity: .6; pointer-events: none
  .glow-core      position: absolute; inset: 30% 22%; border-radius: 50%;
                  background: neon-hot; filter: blur(48px); opacity: .55; pointer-events: none
  .scroller       position: relative; z-index: 1; overflow-x: auto; border-radius: 22px
    section.chassis   border 1px edge; box-shadow: inset 0 1px 0 rgba(255,255,255,.08),
                      inset 0 -1px 0 rgba(255,79,163,.45)
```

Give `.stage` vertical margin (24px top / 40px bottom on Home) so the blur has room.
The Beats list uses the same stage without the scroller.

---

## 4. Home page (`/`)

Order top to bottom: **Header → Mixer (stage) → Footer.** Content max-width 1280px,
24px side padding. The mixer has `min-width: 1040px` inside its horizontal scroller, so
it scrolls sideways on narrow screens rather than squashing the pads.

### 4.1 Control panel

One strip at the top of the chassis: brushed-metal background
(`repeating-linear-gradient(90deg, rgba(255,255,255,.018) 0 1px, transparent 1px 3px)`
over the panel gradient), border 1px `edge`, padding 18px 20px, wraps with 14px gap.
Sections are split by a 1px `edge` line on their right.

| Section | Contents |
|---|---|
| **TRANSPORT** | Play/stop button 68×68, radius 14. Idle: silver triangle. Playing: pink square icon, `box-shadow: 0 0 0 1px neon, 0 0 26px rgba(255,46,147,.55)`. Then **CLEAR** (hardware button, 44px high). |
| **TEMPO** | LCD 112×68 showing BPM (Space Mono 34px bold, pink, glowing) with "BPM" caption, then a **Tempo knob** (52px). The knob replaces the ± steppers; keep ±2 steps and the 60–180 clamp. |
| **STEP** | **Pitch knob** (52px) with a pink readout under it (`+3 st`), and beside it the selected step's name ("Step 5 · Snare") plus the hint "Pick a step, then turn". Range ±`PITCH_RANGE`. |
| **BEAT** | LCD field with the current beat's title in uppercase pink (ellipsis when long; "unsaved" state still needed — see open questions), then **SAVE**. Save keeps today's titling flow. |
| **FX · COMING SOON** | Dashed 1px box with two dimmed knobs. Placeholder only — reserves the space for effects. |

### 4.2 Presets row

Label "PRESETS", then one hardware button per preset kit (Musical 8 · Club / Techno ·
Lo-fi / Organic). Each has an LED; the **active kit** has its LED lit, border `neon`, white
text, `aria-pressed="true"`. When the active kit is `null` (edited), show
"● CUSTOM KIT" in `neon-soft`. Right-aligned: **Customize** button (sliders icon + LED),
a toggle, `aria-pressed`.

### 4.3 Tracks (the well)

Recessed well, padding 8px 18px 12px. A header row then 8 track rows, all on one grid:

`grid-template-columns: 76px 190px 52px minmax(0, 1fr); gap: 18px`

- **Header row:** "M · S", "TRACK", "VOL", then step numbers 1–16 in 4 groups.
  Numbers: `faint`; the first of each group `silver`; the playhead's number `neon-soft`.
- **M / S:** 34×34 buttons. Mute on: silver face (`#E4E6EA → #A9ADB4`), black letter.
  Solo on: pink face, black letter, pink glow. Off: hardware face, `dim` letter.
- **Track name:** 15px/600 + category in Space Mono 9px. Inaudible (muted, or another track
  soloed): name turns `faint`.
- **Customize mode:** the name becomes a dropdown field (44px, LCD background, chevron).
  Open: border `neon`; a 290px list below it (max-height 380, scrolls) with the **whole voice
  library grouped by category**, current voice highlighted (`#2A1020` row, pink text, check).
  Picking a voice swaps it and sets the active kit to `null` (same as today's Custom view).
- **Volume knob:** 42px, no label.
- **Step pads:** 16 pads in 4 groups of 4. 40px high, radius 7, 6px gap inside a group,
  14px between groups.

### 4.4 Step pad states

Every lit pad looks like a bulb with a light inside, in **its track's shade of orange**.

| State | Background | Shadow |
|---|---|---|
| Off | `linear-gradient(180deg, pad-off-top, pad-off-bottom)` | `inset 0 1px 0 rgba(255,255,255,.06), 0 2px 0 #000` |
| Off, under playhead | `linear-gradient(180deg, #4A4A51, #36363C)` | `inset 0 1px 0 rgba(255,255,255,.12), 0 2px 0 #000` |
| **On** | `radial-gradient(circle at 50% 42%, C 0%, B 34%, E 72%, R 100%)` | `inset 0 0 8px hsla(h,100%,75+k%,.9), inset 0 1px 0 rgba(255,255,255,.4), 0 0 8px hsl(h,100%,60+k%), 0 0 22px hsla(h,100%,56+k%,.75)` |
| On, under playhead | `radial-gradient(circle at 50% 42%, #FFF4E8 0%, hsl(h,100%,72%) 32%, hsl(h,100%,46%) 72%, hsl(h,100%,30%) 100%)` | `inset 0 0 10px hsla(h,100%,80%,.95), inset 0 1px 0 rgba(255,255,255,.6), 0 0 12px hsl(h,100%,55%), 0 0 34px hsla(h,100%,50%,.95)` |
| On, track inaudible | `radial-gradient(circle at 50% 42%, hsl(h,60%,26%), hsl(h,60%,12%))` | no glow |
| Selected (pitch target) | any of the above | `outline: 2px solid silver; outline-offset: 2px` |

**Track shades** — by track position (row 1 = index 0), `h = 8 + round(i·36/7)`,
`k = round(i·1.5)`. C/B/E/R = lightness of center / body / edge / rim:

| Track | h | k | C | B | E | R |
|---|---|---|---|---|---|---|
| 1 | 8 | 0 | 84% | 64% | 50% | 36% |
| 2 | 13 | 2 | 86% | 66% | 52% | 38% |
| 3 | 18 | 3 | 87% | 67% | 53% | 39% |
| 4 | 23 | 5 | 89% | 69% | 55% | 41% |
| 5 | 29 | 6 | 90% | 70% | 56% | 42% |
| 6 | 34 | 8 | 92% | 72% | 58% | 44% |
| 7 | 39 | 9 | 93% | 73% | 59% | 45% |
| 8 | 44 | 11 | 95% | 75% | 61% | 47% |

All colors `hsl(h, 100%, L)`. Put these 8 rows in CSS (e.g. `--track-hue` and
`--track-lift` set per track row by a class or host binding) — not computed in a template.

### 4.5 Knob

One shared component, used for Tempo, Pitch, Volume and the FX placeholders.

- Square of size `s` (52 / 42 / 40px). Value `v` in 0–1 maps to a 270° sweep
  starting at −135°.
- **Ring:** `conic-gradient(from 225deg, neon 0deg A, #2A2A2F A 270deg, transparent 270deg 360deg)` with `A = v·270deg`.
- **Cap:** inset `max(5px, 13% of s)`, circle,
  `radial-gradient(circle at 35% 28%, #F5F6F8 0%, #BFC3C9 36%, #70747B 76%, #3C3F44 100%)`,
  `box-shadow: 0 4px 8px rgba(0,0,0,.7), inset 0 -3px 4px rgba(0,0,0,.35), inset 0 2px 2px rgba(255,255,255,.45)`,
  rotated `−135deg + v·270deg`.
- **Pointer:** 3px × 32% bar, black, from 9% below the cap's top.
- **Dim (placeholder):** ring arc `#3A3A40`, darker cap (`#6A6D73 → #26272A`).
- Optional label (Space Mono 10px uppercase `dim`) and readout (11px `neon-soft`).
- **Interaction (not drawn, needed for real):** drag up/down to change; arrow keys ±1 step,
  Page Up/Down larger; `role="slider"` with `aria-valuemin/max/now/text`; double-click resets.

---

## 5. Beats page (`/beats`)

Header (Beats active) → title block → list on the same underglow stage → footer.

- **Title block:** "LIBRARY" eyebrow (Space Mono 11px, `neon-soft`), "Your beats" 36px/700,
  and on the right "6 beats · newest first" (Space Mono 12px, `dim`).
- **Row** (wraps on narrow screens), padding 14px 16px, radius 14:
  1. Round play button 52px. Playing: pink square, pink ring and glow.
  2. Title 17px/600 (+ "● PLAYING" tag while playing) and meta line: collection (or
     "No collection") · "Edited …".
  3. Pattern preview on an LCD background: 8×16 cells of 6×5px, lit cells in that **track's
     shade** (`hsl(h,100%,60+k%)` with a 5px glow), playhead column white-hot when playing.
  4. BPM (Space Mono 18px bold, pink) · Kit name · Steps count (number of lit steps).
  5. **LOAD** (hardware button) → loads the beat on Home and navigates there.
     **Delete** icon button (keeps today's confirm flow).
- Playing row: background `#1A1117`, border `#4A1D35`.
- Only one beat plays at a time. **Play here does not change the Home pattern.**

---

## 6. Header, user menu, footer

- **Header** 72px, `chrome` background, bottom border `#222226`, padding 0 32px.
  Logo placeholder 40×40 (dashed `#6B6E75` border, "LOGO") + "Beat It" 22px/700.
  Nav links fill the header height; active link white with a 2px `neon` bar at the bottom,
  `aria-current="page"`.
- **User button** 44px circle, silver user icon; a pink status dot when signed in.
  Opens a 260px menu (radius 14, `popover`, border `#34343A`):
  - Signed in: "SIGNED IN AS" + display name, "Your beats" link, **Sign out** (pink text).
  - Signed out: one line of copy, **Sign in** (solid pink button, black text), and
    "New here? Create an account" link to the existing auth page.
- **Footer:** `chrome` background, top border `#1A1A1D`; "Beat It" · About / Help / Privacy
  links (placeholders) · "© 2026 Beat It".

---

## 7. How this fits the repo rules

- **No inline styles.** Every per-item value (track hue, knob angle, pad state) crosses into
  CSS as a **class** or a **CSS custom property** set by a host binding
  (`--knob-value`, `--track-hue`, `--track-lift`); the rules live in component SCSS or
  `src/styles/`.
- **Tokens, not hex,** in components (section 2).
- **Stores own state.** New state this design needs:
  - *Customize mode on/off* and *which track's dropdown is open* — UI state; a small store or
    component-local signal (to decide).
  - *Selected step* for the pitch knob — must be shared between the pads and the control
    panel, so it belongs in a store.
- **Audio stays behind `AudioEngine`.** Previewing a beat on the Beats page needs the engine
  to play a pattern that is *not* the Home pattern — that's an interface change (see open
  questions).
- **Removing the visualizer** removes the only consumer of the analyser feed and
  `StepTrigger` particles; the engine can keep them for now. *(They were removed in the
  2026-12-02 architecture refactor.)*

---

## 8. Suggested build tasks (one branch + PR each)

1. **Glossary + docs** — add the new terms (below) and update CLAUDE.md / 01 / 05 / 06 for
   the decisions in section 1. *(Done 2026-12-01.)*
> **Status 2026-12-02:** tasks 2–12 are built. Follow-up the same day: Space Grotesk is
> self-hosted, the code is renamed (package/project `beat-it`, storage keys `beatit.*` with a
> read-once fallback to `pulse.*`), and the whole app scales to the screen in one view with
> no scrolling — see §10.6. The `Mixer` component was not split out — the
> mixer markup lives in `SequencerPage`. Answers chosen for §10 are recorded there.

2. **Tokens + fonts** — new color tokens, Space Grotesk self-hosted, page background.
   Old Pastel tokens removed once nothing reads them.
3. **App shell** — header (logo placeholder, nav, user menu), footer, `/beats` route,
   "Beat It" titles. Session button logic moves into the user menu.
4. **Knob component** — shared, accessible, with unit tests for value ↔ angle.
5. **Control panel** — replaces the transport bar: play, clear, tempo LCD + knob, beat
   field + save, FX placeholder.
6. **Track rows + pads** — new grid, M/S, volume knob, glowing pads with track shades,
   selected-step outline.
7. **Step selection + pitch knob** — selected step in a store; pitch knob in the panel;
   remove the per-orb pitch control.
8. **Presets row + Customize mode** — replaces the Kit panel and voice picker; then delete
   `kit-panel`, `kit-card`, `kit-panel.store`.
9. **Remove the visualizer** — component and its wiring.
10. **Beats page** — list, metadata, Load, Delete; then delete `library-panel` and its store.
11. **Beat preview playback** on the Beats page — after the engine decision.
12. **e2e updates** — selectors and flows for the new layout (Kit panel and Library tests
    move to presets/customize and `/beats`).

---

## 9. Glossary

Added to `02-glossary.md` on 2026-12-01 — the glossary is the authority; this is a summary.

New: **Mixer**, **Control panel**, **Presets row**, **Customize mode**, **Knob**,
**Step pad**, **Track shade**, **Underglow**, **Beats page**, **Preview** (a beat),
**User menu**. Updated: **Step selection** (now drives the control panel's pitch knob),
**Voice picker** (now the per-track dropdown in customize mode), **Category** (no longer
decides colors), **Volume** / **Mute** / **Solo** (now a knob and M/S buttons).

Retired: **Kit panel**, **Kit card**, **Library** (panel), **Session button**,
**Visualizer** and its sub-terms, **Step orb**.

Wording in this doc that predates the glossary: "pad" means **step pad**; "selected step"
means the **step selection**.

---

## 10. Open questions for Adi

Answers 1–3 were chosen during the 2026-12-02 build so the work could finish overnight.
Each is easy to change — Adi to confirm or overrule.

1. **Previewing a beat on the Beats page.** *Built without changing `AudioEngine`:* a preview
   stops Home playback, loads the saved pattern and tempo into the engine through its existing
   `loadPattern` / `setBpm` / `play`, and Home puts its own pattern back when it is next shown.
   Leaving the Beats page stops the preview. *(Since the 2026-12-02 refactor, `SequencerStore`
   owns previews and puts Home's pattern back the moment a preview stops — see
   `05-architecture.md`.)*
2. **Unsaved changes.** *Shown in the BEAT display* as "· Edited" next to the title, only
   when there is a saved beat to differ from.
3. **Tempo knob behaviour.** *Knob only* (drag, scroll, arrows ±1, Page ±10, double-click
   resets to 118). The ± steppers are gone.
4. **Logo, footer links and the display name** in the user menu are placeholders.
5. **Rename scope:** *Adi chose "app code only" (2026-12-02):* package, Angular project and
   storage keys are `beat-it` / `beatit.*`; test tooling (`PULSE_*`, `pulse_e2e`) and the
   server keep their names.
6. **Mobile and every other screen:** *Adi chose (2026-12-02): everything bound to the
   screen, one view, no scrolling either way.* The app frame is zoomed to the window
   (`shared/viewport/viewport.ts`), so fonts, pads, knobs and spacing all scale together,
   and the frame stretches to the screen's shape so the track rows and pads fill it. Three
   arrangements: **wide** (aspect ≥ 1 — canvas 900×700), **portrait** (aspect < 1.3 —
   390×760; each track on two lines, pads full width), **short** (aspect ≥ 1.5 and under
   600 px tall, i.e. phones on their side — 1000×440; no footer, panel labels off). Where
   several suit, the one that shows largest wins; the wide/portrait switch sits where both
   give the same zoom (aspect ≈ 1.18), so resizing never jumps. Track rows scale their M/S,
   name and knob with the row's height (container query units), so nothing spills. The
   Beats page pages (4 / 4 / 3 rows) instead of scrolling. Swept 240 sizes from 320×320 to
   2600×1500: clean everywhere at or above phone size (≈ 360×600, or 600×360 on its side).