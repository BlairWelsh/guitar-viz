# Guitar viz — design spec

> Implemented in `guitar-viz.js` (v0.1.0). API reference: `README.md`. Claude instructions: `skill/SKILL.md`. Live examples: `examples/index.html`.

A small renderer that draws guitar diagrams inline in Claude chats, styled after the Cadence app.
Claude sends data; the code draws. Claude never hand-places dots.

## Architecture

1. **Renderer** (`src/`): plain JS, takes JSON, returns SVG. No framework.
2. **Theory**: Tonal.js for chord/scale notes; shape templates (5 CAGED chord shapes, 5 pentatonic boxes) stored relative to the root and shifted along the neck.
3. **Delivery**, in order:
   - v1: renderer hosted on jsDelivr from a public GitHub repo, plus a Claude Skill telling Claude to use it.
   - v2: remote MCP App on a Cloudflare Worker (free tier), custom connector so it works in web and desktop (mobile unconfirmed).

## Tool inputs

```js
show_chord({ chord: "C", shape: "A" })                     // computed from name + CAGED shape
show_chord({ chord: "C6", position: 5 })                   // computed voicing near a fret
show_chord({ frets: "x32010", chord: "C" })                // explicit coordinates; validated against the name
show_box({ key: "A", scale: "minor pentatonic", box: 1 })
show_neck({ key: "A", scale: "minor pentatonic" })
show_progression({ chords: ["Am", "F", "C", "G"], key: "C" })
```

Every view also accepts the initial toolbar state: `{ root: true, labels: "off" | "notes" | "intervals", orientation: "portrait" | "landscape" }`.
If explicit `frets` don't spell the named chord, render a visible warning, never a silent wrong shape.

## Visual rules (from Cadence)

- **No background.** Transparent, sits on Claude's own surface.
- **Colours** (theme-aware):
  - `--fg`: lines, text, non-root dots. Dark `#E8DFCF`, light `#2B2925`.
  - `--ink`: label text on a `--fg` dot. Dark `#141312`, light `#FAF8F3`.
  - `--tc` terracotta `#B4664A`: root notes, active buttons.
  - `--cr` cream `#FBF3EC`: icons and text on terracotta.
- **Grid**: 6 strings × 5 frets, thin even lines (1.25px), square corners. Single chord: 30px string spacing, 38px fret spacing.
- **Nut**: doubled line at the top, only when the shape starts at fret 1.
- **Fret numbers**: left of the grid. Single-chord view numbers every fret (1–5); grid views show only the starting fret.
- **Above the nut**: thin X = muted, hollow O = open. Open-string circles carry labels when labels are on.
- **Dots**: solid, no outline, r 12.5. Outer-string dots may overhang the frame.
- **Root colouring**: root dots terracotta, others `--fg`. Togglable.
- **Group layout**: 3 per row, centred section title, short divider line between sections.

## Toolbar

Drawn **inside the SVG**, never as HTML `<button>`s: the host restyles real buttons and breaks them.
Vertical pill to the right of the chord. 28px circular buttons, 36px gap.

| Button | States |
|---|---|
| Root (pine tree) | on: terracotta circle, cream filled tree · off: outlined circle, outlined tree |
| Labels | off: outlined circle, "A" in an outlined square, slash across the circle · notes: terracotta circle, cream square, terracotta "A" · intervals: same with "1" |
| Orientation | always terracotta; phone icon rotates with the diagram |
| Play | top of the bar. No fill: outlined circle with a `--fg` eighth note drawn as one filled path, with no `transform` attributes (a rotated ellipse rendered badly in the chat) |

One shared toolbar per group of diagrams; it applies to every diagram in the group.

### Tap and play behaviour (same at every level)

- **Toolbar play**: single chord strums it. Group plays every chord in order, 1.2s apart; the sounding chord's name turns terracotta.
- **Tap a chord box**: strums that chord.
- **Tap a dot** (including open-string circles): plays that one note.
- Every played dot pulses (scale 1 → 1.3 → 1, 260ms).

## Orientation

Landscape is portrait rotated −90° (nut left, high e on top, as seen looking down at the guitar; matches tab).
Animate by rotating the whole board (0.4s, `cubic-bezier(.65,0,.35,1)`) and counter-rotating every text label so it stays upright.

## Motion

- Button press: squash-and-spring scale (260ms).
- Root colour: fill cross-fade (300ms).
- Labels: pop in (scale .4 → 1.12 → 1, 280ms).
- All motion disabled under `prefers-reduced-motion`.

## Audio

Web Audio API, no sample library. **Confirmed working inside Claude's widget sandbox.**
- Pitch per string/fret: MIDI = open-string MIDI (E2 40, A2 45, D3 50, G3 55, B3 59, E4 64) + fret; f = 440 · 2^((midi − 69) / 12).
- **Samples: FatBoy nylon** (chosen by ear test against Tone.js acoustic, MusyngKite steel/nylon, FatBoy steel and FluidR3 nylon). From `gleitz/midi-js-soundfonts` (MIT) via jsDelivr, pinned to `044fab8`: `FatBoy/acoustic_guitar_nylon-mp3/{Note}{Octave}.mp3` with flat names (`Db`, `Eb`, `Gb`, `Ab`, `Bb`). Every MIDI note is available, so no pitch-shifting. About 20KB per note.
- **Signal chain**: notes → low-shelf 220Hz −10dB → peak 450Hz +2dB (Q 0.9) → high-shelf 5.5kHz −4dB → compressor (−20dB, 4:1, knee 8) → [dry + 1.3s generated room reverb at 0.16 wet] → master gain 2.2 → limiter (−2dB, 20:1) → out.
- Fetch and decode only the notes the current view needs, on load, into a suspended AudioContext; resume on first click.
- Humanised strum: low→high, 28–40ms random gaps, velocity 0.62–0.72 dropping slightly per string. Hold 2.4s, then fade over 0.6s.
- **Fallback**: Karplus–Strong synth (decay 0.4985) if a sample fails or hasn't loaded yet. Shows "Synth fallback" under the toolbar.
- Later: swipe-to-strum; a steel vs nylon choice.

## Interval strip (from Cadence's sixth-chords screen)

Twelve small rounded squares (26px, 4px gap, rx 5) above the diagrams, R to 7. Root = terracotta (cream when root highlight is off), used intervals = `--gv-fg` with ink text, unused = `--gv-off` with muted text. Labels follow the toolbar: blank, note names, intervals. Opt-in with `strip: true`; defaults labels to intervals. Tap = root then interval, with matching dots pulsing. Quiz/ghost notes excluded.

Not built: Cadence's position slider. Claude can show the positions directly instead (a group of the same chord in each CAGED position).

## Views to build

1. Chord box (single + group) ✅ prototypes: `prototypes/chord-v5.html` (single), `prototypes/group-v3.html` (C–Am–F–G, current). Group sizing: 18px strings, 22px frets, 145px slots, chord name 46px above the grid, toolbar on the right. To do: barre line for barre chords (F currently shows six dots).
2. Scale view (in progress, prototype in chat: B♭ major pentatonic). From Cadence:
   - **Landscape by default**: nut on the left, high e on top, open-string notes as circles left of the nut, start fret number under the first fret. Portrait available via the toolbar (re-layout with a quick fade, not a rotation).
   - **Intervals on by default**; flats written with ♭ (♭3, ♭7). Root terracotta.
   - **Sections**: CAGED (5 boxes, 5 frets wide, 3 per row), 1 Octave, 2 Octaves, Full (12 frets). Each section has a centred title.
   - **Pentatonic boxes are computed**: start on each scale note on the low E, take the next 2 scale notes per string going up in pitch (this handles the B-string shift automatically). Box start = lowest fretted note (1 if open strings are used). Matches Cadence's B♭ boxes at frets 1, 3, 5, 7, 10.
   - 7-note scales (e.g. B♭ major) need 3 notes per string; algorithm to do.
   - **Play is a run, not a strum, and goes string by string** (as Cadence does): every dot on the low E from low fret to high, then every dot on the A, and so on up to the high e. Duplicate pitches are played again. 170ms per note; each dot gets a terracotta ring as it sounds. Starting a new run stops the current one. Tap a diagram to play its run; the toolbar play runs the first diagram. Prototype: `prototypes/scale-v2.html`.
   - To do: 1 Octave and 2 Octave subsets; size tiers (2 Octaves drawn smaller in Cadence).
3. Full neck
4. Progression strip
