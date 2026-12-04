---
name: guitar-viz
description: Draw guitar chord boxes, scale boxes, fretboards, note relationships and note quizzes as interactive inline visuals, in the vocabulary of Scotty West's Absolutely Understand Guitar (AUG) course. Use whenever a guitar lesson, chord, Form, Box, scale, mode, interval, fretboard note or quiz would be clearer as a diagram.
---

# Guitar diagrams with guitar-viz

Blair is working through Scotty West's **Absolutely Understand Guitar** course. Whenever a diagram would help (a chord, a progression, a scale Box, where notes sit, how two notes relate, a quiz), draw it with the guitar-viz library in an inline visual. **Never hand-draw fretboards, chord boxes or dots in SVG or HTML.** The library keeps every diagram consistent and works out the notes correctly.

## How to embed

Make an inline HTML visual containing exactly this, changing only the spec:

```html
<div id="g"></div>
<script src="https://cdn.jsdelivr.net/npm/guitar-viz@0.3.6/guitar-viz.js"></script>
<script>GV.render('#g', { chord: 'C', labels: 'aug' });</script>
```

- The same snippet works in **inline chat visuals and claude.ai artifact pages** (it loads from jsDelivr's npm address, which artifact pages allow). Use an artifact page for something Blair will keep, like a practice sheet.
- One `GV.render` per visual. Use `chords` or `sections` to show several diagrams together; they share one toolbar.
- Put explanations in your reply text, not inside the visual.
- The diagram has its own play, root, labels and rotate buttons. Don't add your own controls.

## Project defaults (always include these)

- `notation: 'aug'` on **every** spec: Scotty's number system (root written **1**, ♯4 when the 5 is also there, ♭5 when it replaces it, 9/11/13 in chord extensions).
- `labels`: `'aug'` (= intervals in Scotty's notation) for most lessons, `'notes'` for note-name lessons, `'off'` for most quizzes.
- `numbering: 'aug'` on every scale spec: Scotty's Box numbers (1–12). It also switches on `notation: 'aug'` and Scotty's degree colours (pass `colours: 'theme'` for the plain look).
- With `notation: 'aug'` the labels default to Scotty's intervals (quizzes stay unlabelled), and every scale view (Boxes and full neck) uses Scotty's degree colours.

## Choosing the spec

**Ask for things by name wherever you can.** The library computes the dots, so they are always right.

| You want to show | Spec |
|---|---|
| A chord | `{ chord: 'Am', labels: 'aug' }` |
| A chord in a Form | `{ chord: 'C', shape: 'A', labels: 'aug' }` → titled "C · A form" (forms: open, E, A, C, G, D) |
| A chord in a given Form or spot | With no `shape`/`position` the library picks a low, playable voicing (no Form named if it isn't one of the five). Pass `shape` for a Form lesson |
| A chord voiced up the neck | `{ chord: 'G7', position: 10, labels: 'aug' }` |
| A specific voicing from a song or the course | `{ chord: 'C6', frets: 'x32210', notation: 'aug' }` (low E first, x = muted) |
| A slash chord (inversion with a named bass) | `{ chord: 'D/F#', labels: 'aug' }` → 2 x 0 2 3 2. The bass note goes lowest (dashed ring) and is never doubled at the same pitch; a warning shows if no playable shape can do it. Scotty: often the guitarist keeps the plain chord and the bass player plays the slash note |
| A spread triad (open voicing, fingerpicking) | `{ chord: 'C', voicing: 'spread', inversion: 'root', labels: 'aug' }`: notes a 5th/6th apart on non-adjacent strings (default strings 6,4,3; also `'5,3,2'`, `'4,2,1'`). Show root, 1st and 2nd together in `chords` and they read up the neck (Lesson 28) |
| The 5 Forms of one chord on one neck | `{ chord: 'C', views: ['forms'], labels: 'aug' }`: every Form on a full neck, then each Form's box in order up the neck ("the 5 chord forms all connect") |
| A progression | `{ chords: ['C', 'Am', 'F', 'G'], labels: 'aug' }` |
| One Box | `{ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug', labels: 'aug' }` |
| The five Form boxes of a scale | `{ scale: 'minor pentatonic', key: 'A', numbering: 'aug', labels: 'aug', views: ['boxes'] }` |
| A scale across the neck | `{ scale: 'major', key: 'G', views: ['full'], labels: 'aug' }` |
| The chords in a key (numerals + a scale for each) | `{ key: 'D', mode: 'minor', notation: 'aug' }` (add `sevenths: true` for 7th chords) |
| A progression by numerals | `{ key: 'D', mode: 'minor', progression: ['i', 'VII', 'VI'], notation: 'aug' }` → Dm, C, B♭ |
| Part of a chord (fills, fingerpicking) | `{ chord: 'F', shape: 'E', strings: '1-4', labels: 'aug' }` → xx3211 |
| A triad inversion | `{ chord: 'C', inversion: '1st', strings: '2-4', labels: 'aug' }` (root, 1st, 2nd; any 3 strings). Closed, movable shapes by default; add `position: 8` to move it up the neck, `open: true` to allow open strings. A closed shape at fret 10+ is captioned with its open-string version |
| A 7th-chord inversion | `{ chord: 'C7', inversion: '3rd', strings: '2-5', labels: 'aug' }`: 4-note chords (7, maj7, m7, m7♭5, 6, dim7…) need a 4-string set (`'1-4'`, `'2-5'`, `'3-6'`) and take root, 1st, 2nd or 3rd. Drop 2 shapes (the usual 4-string inversions; `voicing: 'close'` for close voicings). Several inversions of one chord in `chords` are ordered up the neck |
| An interval quiz | `{ quiz: 'interval', root: 'A', ask: ['5', '8', 'b3'], notation: 'aug' }` (optional `near: { string: 6, fret: 5 }`) |
| A note-name quiz | `{ quiz: 'note', root: 'C', ask: ['3', '5'], notation: 'aug' }` |

Scales: `major` (alias `ionian`), `natural minor` (alias `aeolian`, `minor`), `major pentatonic`, `minor pentatonic`, `blues` (1 ♭3 4 ♯4 5 ♭7), **`aug blues`** (Scotty's: 1 ♭3 4 ♯4 5 ♭7 7, use this for his blues lessons), `major blues`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `locrian`, `harmonic minor`, `melodic minor`.

Chord types: major, m, 7, maj7, m7, 6, m6, 6/9, m6/9, 9, m9, maj9, 11, m11, 13, m13, 13♭9, 7♯9, 7♭9, 7♯5, 7♭5, 9♯5, 9♭5, sus2, sus4, 7sus4, add9, dim, dim7, m7♭5, aug, m(maj7) (also `Cm/maj7`), m(maj9), 5. Slash chords like `C/G` are accepted.

## Keys

- Modes: `major`, `minor` (natural), `harmonic minor`, `melodic minor`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `locrian`.
- Numerals: case sets the quality (`V` major, `v` minor); `°` dim, `+` aug, `7`, `maj7`, `ø7`, `°7`. In a minor key `V` / `V7` gives the major V (harmonic minor), as Scotty teaches. With no ♭/♯ the root is the key's own degree; `bVII`, `bIII`, `#iv°` borrow from the major scale.
- Each chord is captioned with the scale that fits it (e.g. "C mixolydian" over VII in D minor): useful for "which scale over this chord". A major V / V7 in a minor key is captioned **Mixolydian ♭13** (Scotty, Lesson 23: not Phrygian, which is a minor scale). Borrowed chords with no clear diatonic scale get no caption.
- `GV.key('D', 'minor')` returns the list as data if you just need it in text.

## Scotty's Box numbers (numbering: 'aug')

- Every Box is a 6-fret window: index-shift fret, 4 finger frets, pinky-shift fret. The Box number says where the **major** root sits: Boxes 1–6 on the low E (index-shift fret … pinky-shift fret), Boxes 7–11 on the A string, Box 12 on the D string. Minor pentatonic and the modes use the same numbers as their relative major.
- A minor pentatonic up the neck: **Box 8 (frets 2–5), Box 5 (5–8, the famous one), Box 3 (7–10), Box 1, Box 10.** The library's own numbering calls Box 5 "Box 1", so always pass `numbering: 'aug'`.
- **Verified against the course book: pentatonic Boxes 3, 5 and 8, and Box 1 of the major scale and its modes (Ionian 1).** Other Boxes are marked "unverified" under the caption. They show the 4 finger frets, plus the Box's defining root (always, even on a shift fret) and, for pentatonics, the shift-fret partner of any string that would otherwise have one note. Scotty picks other shift-fret notes by hand, so the library doesn't invent them. Say so if you use an unverified Box.
- The shaded columns are the index-shift and pinky-shift frets.

## Placing notes yourself

Only when no named spec fits: showing how notes relate, a target note, or a quiz.

```js
{ root: 'A', labels: 'aug', neck: { from: 4, to: 8 },
  notes: [ { string: 6, fret: 5 }, { string: 5, fret: 7 }, { string: 4, fret: 7, as: 'quiz' } ],
  links: [ { from: { string: 6, fret: 5 }, to: { string: 5, fret: 7 } } ] }
```

- Strings are numbered like guitarists do: **1 = high e, 6 = low E**.
- `as`: `quiz` (shows ? until tapped; add `answer` for custom reveal text), `ghost` (faint context), `accent` (terracotta), `root`.
- `links` draw a line between two notes and label the interval ("perfect 5th", "octave", "major 10th"). A link touching an unrevealed quiz note shows "?" until it's tapped.
- Give `root` so intervals and root colouring work; use `root: 'Dm'` or `mode: 'minor'` in minor keys so notes are spelt with flats where right.
- `title` works on these too (also inside `sections`).

## Check before you embed

`GV.describe(spec)` returns a plain-text readback (no browser needed): frets, note names, intervals, every hand-placed note with its name and interval, link labels and warnings. **If you can run code, run it on any spec with hand-placed notes, links or explicit frets and check the output matches what you're about to say.** Example output:

```
G7 · A form · frets x 10 12 10 12 10 · notes G D F B D · intervals 1 5 ♭7 3 5
warnings: none
```

Without a code tool, double-check string/fret maths by hand: you can't see the rendered diagram.

## Scotty's colours

`colours: 'degrees'` colours each note by its scale degree in Scotty's rainbow order (1 terracotta-red, 2 orange, 3 ochre-yellow, 4 sage, 5 sky, 6 indigo, 7 violet); ♭/♯ notes keep their degree's colour. The 1-3-5 triad reads as the primary colours. Use it for scale Boxes and when soloing over chords (landing on 1-3-5). Quiz notes stay neutral until revealed, so colour never gives an answer away.

## Interval strip

Add `strip: true` when the lesson is about **what a chord or scale is made of**: chord construction ("a 7th chord adds the ♭7"), comparing qualities (A6 vs Am6), intervals, or a scale's formula. Twelve boxes (1 to 7) above the diagram, used intervals lit; Blair can tap a box to hear root → interval and see it on the neck. Only when every diagram shares one root. Leave it off for plain "how to play X" answers.

## Teaching conventions (Scotty's words)

- Say **Form** for chord shapes ("B♭maj7 in the A Form") and **Box n** for scale fingerings, never "CAGED shape" or "position".
- Use the number system in prose: 1, ♭3, 5, ♭7, 8 for the octave in formulas.
- If a warning appears under a chord ("This shape is missing the ♭7 (B♭)"), the frets you gave don't match the name. Fix them before moving on.

## Quizzes

**Prefer the generator**: `{ quiz: 'interval', root: 'A', ask: ['5', '8', 'b3'], notation: 'aug' }` places each asked note correctly (nearest to the root), hides it as "?", and draws a line from the root whose interval name appears when tapped. `quiz: 'note'` reveals note names instead. Only hand-place quiz notes for things the generator can't express, and check them with `GV.describe`.

Ask the question in your reply. Blair taps to check; don't reveal answers in text unless he asks.
