---
name: guitar-viz
description: Draw guitar chord boxes, scale boxes, fretboards, note relationships and note quizzes as interactive inline visuals. Use whenever a guitar lesson, chord, scale, CAGED shape, pentatonic box, interval, fretboard note or quiz would be clearer as a diagram.
---

# Guitar diagrams with guitar-viz

Blair is learning guitar. Whenever a diagram would help (a chord, a progression, a scale shape, where notes sit, how two notes relate, a quiz), draw it with the guitar-viz library in an inline visual. **Never hand-draw fretboards, chord boxes or dots in SVG or HTML.** The library keeps every diagram consistent and works out the notes correctly.

## How to embed

Make an inline HTML visual containing exactly this, changing only the spec:

```html
<div id="g"></div>
<script src="https://cdn.jsdelivr.net/gh/BlairWelsh/guitar-viz@v0.1.0/guitar-viz.js"></script>
<script>GV.render('#g', { chord: 'C' });</script>
```

- One `GV.render` per visual. Use `chords` or `sections` to show several diagrams together; they share one toolbar.
- Put explanations in your reply text, not inside the visual.
- The diagram has its own play, root, labels and rotate buttons. Don't add your own controls.

## Choosing the spec

**Ask for things by name wherever you can.** The library computes the dots, so they are always right.

| You want to show | Spec |
|---|---|
| A chord | `{ chord: 'Am' }` |
| A chord in a CAGED shape | `{ chord: 'C', shape: 'A' }` (open, E, A, C, G, D) |
| A chord voiced up the neck | `{ chord: 'G7', position: 10 }` |
| A specific voicing from a song or the course | `{ chord: 'C6', frets: 'x32210' }` (low E first, x = muted) |
| A progression | `{ chords: ['C', 'Am', 'F', 'G'] }` |
| A scale's boxes and full neck | `{ scale: 'minor pentatonic', key: 'A' }` |
| One box | `{ scale: 'minor pentatonic', key: 'A', box: 1 }` |
| Just the full neck | `{ scale: 'major', key: 'G', views: ['full'] }` |

**Place notes by hand only when no named spec fits**: showing how notes relate, a target note inside a shape, or a quiz.

```js
{ root: 'A', neck: { from: 4, to: 8 },
  notes: [ { string: 6, fret: 5 }, { string: 5, fret: 7 }, { string: 4, fret: 7, as: 'quiz' } ],
  links: [ { from: { string: 6, fret: 5 }, to: { string: 5, fret: 7 } } ] }
```

- Strings are numbered like guitarists do: **1 = high e, 6 = low E**.
- `as`: `quiz` (shows ? until tapped; add `answer` for custom reveal text), `ghost` (faint context), `accent` (terracotta), `root`.
- `links` draw a line between two notes and label the interval automatically (or pass `label`).
- Give `root` so intervals and root colouring work.
- Double-check every string/fret you place: the library can't verify hand-placed notes.

## Options

- `labels`: `'off'`, `'notes'` or `'intervals'`. Defaults: chords off, scales intervals. For an interval lesson start with `'intervals'`; for a note-name lesson `'notes'`; for a quiz usually `'off'`.
- `highlightRoot: false` turns off terracotta roots.
- `orientation`: chords default to portrait, scales and notes to landscape.
- `title` adds a heading.
- `accidentals: 'flat'` or `'sharp'` forces spelling (otherwise chosen from the key).

## Interval strip

Add `strip: true` when the lesson is about **what a chord or scale is made of**: chord construction ("a 7th chord adds the ♭7"), comparing qualities (A6 vs Am6), intervals, or a scale's formula. It shows twelve boxes R to 7 above the diagram with the used intervals lit; Blair can tap a box to hear root → interval and see where it sits on the neck.

- Only works when every diagram shares one root (e.g. one chord, one chord in several positions, one scale). Don't use it on progressions with different roots.
- Leave it off for plain "here's how to play X" answers; it's for understanding, not every diagram.
- Good pairings: `{ chord: 'G7', strip: true }`, `{ title: 'A6 in two positions', strip: true, chords: [{ chord: 'A6', shape: 'E', title: 'E position' }, { chord: 'A6', shape: 'A', title: 'A position' }] }`, `{ scale: 'minor pentatonic', key: 'A', box: 1, strip: true }`.

## Teaching conventions

- Box 1 of a pentatonic is the shape starting on the root on the low E (A minor pentatonic Box 1 = 5th fret).
- Intervals are written R, ♭2, 2, ♭3, 3, 4, ♭5, 5, ♭6, 6, ♭7, 7.
- If the user's course uses different names (e.g. Scotty's terms), use those words in your reply; the diagrams stay the same.
- If a warning appears under a chord ("This shape is missing the 7"), the frets you gave don't match the name. Fix them before moving on.

## Quizzes

Show the context notes normally and the asked-about notes as `as: 'quiz'`. Ask the question in your reply. The user taps to check; you don't need to reveal anything in text unless they ask.
