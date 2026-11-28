# guitar-viz

Cadence-style guitar diagrams for Claude chats: chord boxes, scale boxes, full necks, note relationships and quizzes. Everything is interactive: play, root highlight, note and interval labels, and portrait or landscape.

One file, no dependencies, no build step. Claude passes JSON; the library works out the notes.

## Use

```html
<div id="g"></div>
<script src="https://cdn.jsdelivr.net/gh/BlairWelsh/guitar-viz@v0.1.0/guitar-viz.js"></script>
<script>GV.render('#g', { chord: 'C' });</script>
```

Open `examples/index.html` through a local server (`python3 -m http.server`) to see every option.

## Specs

Pick one of `chord`, `chords`, `scale`, `notes` or `sections`.

### Chords (computed)

```js
{ chord: 'C' }                         // open or barre shape, chosen automatically
{ chord: 'C', shape: 'A' }             // CAGED shape: open, E, A, C, G, D
{ chord: 'Cmaj7', position: 8 }        // shape nearest a fret
{ chord: 'C6', frets: 'x32010' }       // exact shape, low E first; checked against the name
{ chords: ['C', 'Am', 'F', 'G'] }      // progression; items can be objects like the above
```

Chord types: major, m, 7, maj7, m7, 6, m6, sus2, sus4, 7sus4, dim, dim7, m7b5, aug, add9, 9, 5, mmaj7 (aliases such as `min7`, `M7`, `°`, `ø`, `+` work).
If `frets` don't spell the named chord, a warning shows under the diagram.

### Scales (computed)

```js
{ scale: 'major pentatonic', key: 'Bb' }                // CAGED boxes + full neck
{ scale: 'minor pentatonic', key: 'A', box: 1 }         // one box; Box 1 starts on the root on the low E
{ scale: 'major', key: 'G', views: ['caged'] }          // 7-note scales: 3 notes per string
{ scale: 'blues', key: 'E', views: ['full'], to: 15 }   // full neck to fret 15
```

Scales: major, minor, major/minor pentatonic, blues, major blues, dorian, phrygian, lydian, mixolydian, locrian, harmonic minor, melodic minor.

### Notes (placed exactly)

```js
{
  root: 'A',                           // optional: enables intervals and root colouring
  neck: { from: 4, to: 8 },            // optional fret window
  notes: [
    { string: 6, fret: 5 },            // string 1 = high e … 6 = low E (or 'E','A','D','G','B','e')
    { string: 4, fret: 7, as: 'quiz' },               // shows "?"; tap reveals the note
    { string: 5, fret: 7, as: 'quiz', answer: '5th' },// custom reveal text
    { string: 4, fret: 5, as: 'ghost' },              // faint, for context
    { string: 3, fret: 6, as: 'accent', label: 'b5' } // terracotta, fixed label
  ],
  links: [{ from: { string: 6, fret: 5 }, to: { string: 5, fret: 7 } }] // auto-labelled "perfect 5th"
}
```

### Sections

```js
{ title: 'A minor', sections: [
  { title: 'Chord', items: [{ chord: 'Am' }] },
  { title: 'Notes', items: [{ root: 'A', notes: [ ... ] }] }
] }
```

### Interval strip

Add `strip: true` to any spec whose diagrams share one root. Twelve small boxes (R to 7) sit above the diagrams: root terracotta, intervals in use lit, the rest dimmed. They follow the labels button (blank, note names, intervals; intervals by default). Tapping a box plays the root then that interval, and every dot with that interval pulses. Quiz and ghost notes don't light boxes, so answers stay hidden.

```js
{ chord: 'G7', strip: true }
{ title: 'A6', strip: true, chords: [{ chord: 'A6', shape: 'E', title: 'E position' }, { chord: 'A6', shape: 'A', title: 'A position' }] }
```

### Common options

`title`, `labels: 'off' | 'notes' | 'intervals'`, `highlightRoot: false`, `orientation: 'portrait' | 'landscape'`, `strip: true`, `accidentals: 'sharp' | 'flat'` (overrides automatic spelling), `toolbar: false`, `audio: false`.

`GV.render` returns `{ play(), stop(), set({ labels, highlightRoot, orientation }) }`.

## Sound

Nylon guitar samples (FatBoy soundfont, MIT, from `gleitz/midi-js-soundfonts`) loaded from jsDelivr, with EQ, compression and a small room. Falls back to a synthesised pluck if samples can't load.

## Design

See `SPEC.md`. Prototypes that led here are in `prototypes/`.
