# Changelog

## v0.3.6

On npm: load from `https://cdn.jsdelivr.net/npm/guitar-viz@0.3.6/guitar-viz.js`, which works in claude.ai artifact pages as well as chat visuals. The Skill now uses it.

New
- Spread triads (Lesson 28 "open voicings"): `voicing: 'spread'` with `inversion` gives R-5-3, 3-R-5 or 5-3-R on non-adjacent strings (default 6,4,3; any 3 strings). Closed by default, with the open-string version captioned when the closed one sits high.
- `{ chord: 'C', views: ['forms'] }`: the chord's Forms on one full neck (C → A → G → E → D for C), then each Form's box in order up the neck.
- Slash chords mark the bass note with a dashed ring.

Fixes
- Slash chords never double the bass at the same pitch: G/D is x x 0 0 0 3 (not x 5 0 0 0 3).

## v0.3.5

Fixes
- Slash chords put the named note in the bass (Lesson 28): D/F♯ 2 x 0 2 3 2, C/G 3 3 2 0 1 0, Am/G 3 0 2 2 1 0, G/B x 2 0 0 0 3. The library adds the note below the shape (muting anything lower) or swaps the lowest string's note; if no shape can, it searches the neck, and if nothing playable has it, it warns. Given frets without the bass note lowest warn too. `describe` adds "bass F♯ (3)".
- Playability: the lower-voicing search no longer reaches 3+ frets above a barre on a bass string (A6/9 was 5 2 2 2 2 2). A6/9 now uses the E Form 5 4 4 4 5 5.
- Chord titles write ♯/♭ in the bass note too (D/F♯, C7/B♭).
- `aug blues` is titled "A blues (Scotty's, with the 7)".

## v0.3.4

Fixes
- Spelling: altered extensions and the ♭♭7 in chord diagrams are spelt as chord charts write them (E7♯9's ♯9 is G, Cdim7's ♭♭7 is A). Elsewhere double accidentals use one glyph (B𝄫, F𝄪) instead of ♭♭/♯♯.
- Barre bars are a slim, softer rod behind the dots, so the dots and labels on the barred fret stay readable (e.g. iv · Gm in D minor).
- `notation: 'aug'` on any scale view (full neck too) defaults to Scotty's degree colours, matching the Boxes. `colours: 'theme'` still opts out.

Improvements
- Chords with no shape or position asked for no longer land at fret 9+ when a lower playable voicing exists (A6/9, G7♯9, Am9…): the library searches for one (root in the bass, every tone, 4-fret reach, ≤4 fingers). `shape: 'A'` etc. still gives the Form.
- Closed inversions that sit at fret 10+ add a caption with the open-string version (e.g. C 1st inversion on 2–4: "open version: x x 2 0 1 x"; `open: true` draws it).
- `voicing: 'close'` warns when the shape stretches past 4 frets, and its "no playable" error points to the default drop 2.

## v0.3.3

Fixes
- A 4-note chord (C7, maj7, m7…) asked for on 3 strings now errors ("needs 4 strings") instead of silently dropping a tone under a 7th-chord title. Chords with 5+ notes and a triad's "3rd inversion" error too.

New
- 4-note chord inversions on 4-string sets (`strings: '1-4' | '2-5' | '3-6'`): root, 1st, 2nd and 3rd (Lesson 28). Drop 2 voicings by default (e.g. Cmaj7 x3545x); `voicing: 'close'` for close voicings. Default string set is 1-4.
- Several inversions of one chord in `chords` are ordered up the neck, lowest first (`order: 'given'` keeps the order you wrote).

## v0.3.2

Fixes
- Key and progression views show each chord's fret number again (only scale boxes, which carry "frets 5–8" in the caption, skip it).
- Interval quiz: link labels aren't drawn until their note is revealed (no "?" pills that look like extra notes).

Improvements
- Triad inversions default to closed, movable shapes; `position` moves them up the neck; `open: true` allows open strings. Triads never get a barre bar.
- Phones: stacked scale boxes draw larger, and full necks turn portrait so they stay readable.
- `numbering: 'aug'` defaults to Scotty's degree colours (`colours: 'theme'` opts out).
- `notation: 'aug'` defaults labels to Scotty's intervals (quizzes stay unlabelled).

## v0.3.1

Review fixes (course alignment)
- A major V / V7 in a minor key is captioned Mixolydian ♭13 (Lesson 23), not Phrygian; borrowed chords with no clear diatonic scale get no caption. New scale `mixolydian b13` (alias `mixolydian ♭13`).
- AUG Boxes always draw their defining root, even on a shift fret. Ionian Box 1 (and Box 1 of every major mode) uses the verified course fingering (p.38) and is marked verified. Pentatonic strings with one finger-fret note take their partner from the nearer shift fret.
- `numbering: 'aug'` switches on `notation: 'aug'` (override with `notation: 'standard'`). Every Skill example uses Scotty's notation.

Nits
- Small boxes with a fret caption don't repeat the fret number underneath.
- No barre bar on open-position chords.
- Quiz/link pills stay on the diagram.
- Chords inside `sections` draw portrait next to landscape note diagrams.

## v0.3.0

New
- Keys: `{ key, mode }` shows the 7 diatonic chords with roman numerals, each captioned with the scale that fits it; `sevenths: true`; `progression: ['i','VII','VI']` resolves numerals (major V in minor via `V`, borrowed `bVII`). Modes: major, minor, harmonic/melodic minor, dorian, phrygian, lydian, mixolydian, locrian. `GV.key()` returns the list.
- Partial voicings: `strings: '1-4'` keeps a shape's notes on those strings.
- Triad inversions: `inversion: 'root' | '1st' | '2nd'` on any 3 strings.
- Quiz generator: `quiz: 'interval' | 'note'` with `ask: [...]` places the notes itself.
- `colours: 'degrees'`: Scotty's rainbow degree colours, theme-matched, ≥4.5:1 label contrast (except the terracotta root), distinct 5 vs 6 in both modes.
- Barre bars on barre chords; fret numbers 3/5/7/9/12 on full necks; AUG boxes show the 6-fret window with shaded shift frets.
- Phone layout: below 500px the drawing reflows (fewer per row, bigger dots).
- Double sharps/flats parse and spell (e.g. B♭♭ in D♭ minor); chord captions use ♭/♯.

Fixes
- Strip, link labels and warnings stay inside narrow drawings.

## v0.2.0

Correctness
- Interval links: 12 semitones is "octave"; compound names beyond it ("major 10th", "perfect 12th").
- Quiz links show "?" until every quiz note they touch is revealed.
- Notes are spelt from the root's letter and the interval's degree (C7's ♭7 is B♭, F♯'s 7 is E♯). Applies to labels, warnings, strip and describe.
- Note diagrams take `mode: 'minor'` or a minor root (`'Dm'`), so minor keys get flats where correct.
- `title` works on note diagrams (also inside `sections`); `caption` still accepted.
- Voicing check treats the 5 and the course's optional tones as optional (the 3 only in an 11 chord).

Absolutely Understand Guitar alignment
- `numbering: 'aug'`: Scotty's Box 1–12. Pentatonic Boxes 3, 5, 8 verified against the course book; others captioned "unverified".
- `notation: 'aug'` / `labels: 'aug'`: root written 1; ♯4 when the 5 is present, ♭5 when it replaces it; 9/11/13 extensions.
- `scale: 'aug blues'` (1 ♭3 4 ♯4 5 ♭7 7); aliases `ionian`, `aeolian`.
- Chord captions say "Form" ("C · A form"); duplicates in a progression are told apart by Form.
- Box rows are headed "Boxes" and captioned "Box n" with the fret as secondary text.

Readability
- Open-string roots are ringed in terracotta.
- Quizzes keep a labelled root even with labels off.

New
- Chord types: 6/9, m6/9, m9, maj9, 11, m11, 13, m13, 13♭9, 7♯9, 7♭9, 7♯5, 7♭5, 9♯5, 9♭5, m(maj9); aliases incl. `m/maj7`, `min/maj7`; slash chords.
- C, G and D Forms for m, m7, maj7, 6, m6 and more (e.g. Am in the C Form).
- `GV.describe(spec)`: plain-text readback, runs in Node.
- Node export: `require('./guitar-viz.js')`.
- Samples that can't load fall back to the synth silently.

## Next (from the v0.3.6 reviews, parked)
- Audio in artifact pages: ship the samples inside the npm package (artifact pages block fetching them; Play falls back to the synth).
- Open voicings: caption in Scotty's words ("C · open voicing · 5-3-1"); fall back to the open-string version instead of erroring; confirm default strings from p.57.
- Forms view: label each Form's fret span on the neck; optional notes drawn hollow (Am G form).
- Caption drop 2 inversions as "drop 2".
- Roadmap: lick/tab notation (Lesson 25), chord tones inside a Box (`over: 'Dm'`), secondary dominants (V/vi), ear-training quiz, strumming grid.
- AUG Boxes and CHORDS 8–11 slash shapes: verify from the support PDF (attach the file itself in a chat).

## v0.1.0
First release.
