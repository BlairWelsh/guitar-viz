# guitar-viz

Cadence-style guitar diagrams for Claude chats: chord boxes, scale boxes, full necks, note relationships and quizzes. Everything is interactive: play, root highlight, note and interval labels, and portrait or landscape.

One file, no dependencies, no build step. Claude passes JSON; the library works out the notes.

## Use

```html
<div id="g"></div>
<script src="https://cdn.jsdelivr.net/npm/guitar-viz@0.3.6/guitar-viz.js"></script>
<script>GV.render('#g', { chord: 'C' });</script>
```

Open `examples/index.html` through a local server (`python3 -m http.server`) to see every option.

## Specs

Pick one of `chord`, `chords`, `scale`, `key`, `quiz`, `notes` or `sections`.

### Chords (computed)

```js
{ chord: 'C' }                         // open or barre shape, chosen automatically
{ chord: 'C', shape: 'A' }             // CAGED shape: open, E, A, C, G, D
{ chord: 'Cmaj7', position: 8 }        // shape nearest a fret
{ chord: 'C6', frets: 'x32010' }       // exact shape, low E first; checked against the name
{ chords: ['C', 'Am', 'F', 'G'] }      // progression; items can be objects like the above
```

Chord types: major, m, 7, maj7, m7, 6, m6, 6/9, m6/9, 9, m9, maj9, 11, m11, 13, m13, 13b9, 7#9, 7b9, 7#5, 7b5, 9#5, 9b5, sus2, sus4, 7sus4, dim, dim7, m7b5, aug, add9, mmaj7, mmaj9, 5 (aliases such as `min7`, `M7`, `°`, `ø`, `+`, `m/maj7` work; slash chords like `C/G` too). The 5 and the course's optional tones may be left out of a voicing.
If `frets` don't spell the named chord, a warning shows under the diagram.

Partial voicings and triads:

```js
{ chord: 'F', shape: 'E', strings: '1-4' }             // xx3211: the full shape on strings 1-4 only
{ chord: 'C', inversion: '1st', strings: '2-4' }       // closed, movable triad; position: 8 moves it, open: true allows open strings
{ chord: 'C', voicing: 'spread', inversion: '1st' }    // spread triad: R-5-3 / 3-R-5 / 5-3-R on non-adjacent strings (default 6,4,3)
{ chord: 'C', views: ['forms'] }                      // the 5 Forms on one neck, then each Form's box
{ chord: 'C7', inversion: '3rd', strings: '2-5' }      // 4-note chords: 4 strings, root/1st/2nd/3rd, drop 2 (voicing: 'close' for close)
// Several inversions of one chord in `chords` are ordered up the neck (order: 'given' keeps yours).
```

### Keys (computed)

```js
{ key: 'D', mode: 'minor' }                            // 7 chords with numerals, each captioned with its scale
{ key: 'C', sevenths: true }                           // Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7b5
{ key: 'D', mode: 'minor', progression: ['i', 'VII', 'VI'] }   // Dm C B♭
```

Modes: major, minor, harmonic minor, melodic minor, dorian, phrygian, lydian, mixolydian, locrian. Numeral case sets major/minor (`V` vs `v`); `°`, `+`, `7`, `maj7`, `ø7`, `°7`; `bVII`-style borrowed chords. `GV.key(key, mode, sevenths)` returns the list as data.

### Quizzes (generated)

```js
{ quiz: 'interval', root: 'A', ask: ['5', '8', 'b3'], near: { string: 6, fret: 5 } }  // reveal = interval
{ quiz: 'note', root: 'C', ask: ['3', '5'] }                                          // reveal = note name
```

### Scales (computed)

```js
{ scale: 'major pentatonic', key: 'Bb' }                // boxes + full neck
{ scale: 'minor pentatonic', key: 'A', box: 1 }         // one box; Box 1 starts on the root on the low E
{ scale: 'major', key: 'G', views: ['caged'] }          // 7-note scales: 3 notes per string
{ scale: 'blues', key: 'E', views: ['full'], to: 15 }   // full neck to fret 15
```

Scales: major (ionian), minor (aeolian, natural minor), major/minor pentatonic, blues, aug blues, major blues, dorian, phrygian, lydian, mixolydian, locrian, harmonic minor, melodic minor.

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

### Course alignment (Absolutely Understand Guitar)

- `notation: 'aug'`: root written 1; ♯4 when the 5 is present, ♭5 when it replaces it. `labels: 'aug'` = intervals in this notation.
- `numbering: 'aug'` on scales: Scotty's Box 1–12 (6-fret window, numbered by where the major root sits). Pentatonic Boxes 3, 5, 8 are verified against the course book; others are captioned "unverified" and show only the 4 finger frets.
- `scale: 'aug blues'`: 1 ♭3 4 ♯4 5 ♭7 7.
- Chord captions use "Form": `{ chord: 'C', shape: 'A' }` → "C · A form".

- `colours: 'degrees'`: Scotty's degree colours (1 red … 7 violet, muted to the theme); quiz notes stay neutral until revealed.
- Box diagrams in AUG numbering draw the full 6-fret window with the index-shift and pinky-shift frets shaded.

### Text readback

`GV.describe(spec)` returns plain text (works in Node: `require('./guitar-viz.js').describe(spec)`): frets, note names, intervals, hand-placed notes, links and warnings. Use it to check a spec without seeing it.

### Common options

`title`, `labels: 'off' | 'notes' | 'intervals' | 'aug'`, `notation: 'aug'`, `numbering: 'aug'`, `mode: 'minor'` (note diagrams), `highlightRoot: false`, `orientation: 'portrait' | 'landscape'`, `strip: true`, `accidentals: 'sharp' | 'flat'` (overrides automatic spelling), `colours: 'degrees'`, `toolbar: false`, `audio: false`.

`GV.render` returns `{ play(), stop(), set({ labels, highlightRoot, orientation }) }`.

## Layout

Barre chords draw a barre bar. Full necks number frets 3, 5, 7, 9, 12. Below 500px wide (phones) the drawing reflows: fewer diagrams per row and larger dots.

## Sound

Nylon guitar samples (FatBoy soundfont, MIT, from `gleitz/midi-js-soundfonts`) loaded from jsDelivr, with EQ, compression and a small room. Falls back to a synthesised pluck if samples can't load.

## Design

See `SPEC.md`. Prototypes that led here are in `prototypes/`.
