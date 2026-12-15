# AGENTS.md: working on guitar-viz

Everything an agent needs to pick this project up cold. Read this first, then `README.md` (API), `SPEC.md` (visual design rules) and `CHANGELOG.md` (history and the parked "Next" list).

## What this is and why

Blair is learning guitar through Scotty West's **Absolutely Understand Guitar (AUG)** course and uses Claude chats as a tutor. Claude can't reliably hand-draw fretboards, so this repo is a **single-file JS library** that draws consistent, interactive guitar diagrams (chord boxes, scale Boxes, full necks, intervals, quizzes, keys) styled after the Cadence iOS app. Claude passes a small spec by name (`{ chord: 'Am' }`) and the library computes every dot, so diagrams are always correct.

Delivery:
- **Library:** `guitar-viz.js`, served by jsDelivr from npm: `https://cdn.jsdelivr.net/npm/guitar-viz@<version>/guitar-viz.js`. Also on GitHub tags: `https://cdn.jsdelivr.net/gh/BlairWelsh/guitar-viz@v<version>/guitar-viz.js`.
- **Claude Skill:** `skill/SKILL.md`. Blair uploads it to claude.ai by hand; it tells chat-Claude to embed the library in inline visuals with Scotty's vocabulary. It pins an exact version, so **every release bumps the URL in the Skill**, and Blair must re-upload it.
- Why npm: claude.ai **artifact pages** only allow scripts from `cdn.jsdelivr.net/npm/`, not `/gh/`. Inline chat visuals accept both.

## Repo layout

| Path | What |
|---|---|
| `guitar-viz.js` | The whole library (UMD: global `GV`, `module.exports` for Node). About 96 KB, no dependencies, no build step. |
| `tests/theory.test.js` | Node test suite (`npm test`), about 27,000 checks. Must pass before any release. |
| `examples/index.html` | Gallery of every feature, loads `../guitar-viz.js`. Serve the repo root (`python3 -m http.server 8765`) and open `/examples/`. |
| `skill/SKILL.md` | The claude.ai Skill (the chat-facing usage guide, AUG conventions). |
| `README.md` | Full spec/API reference. |
| `SPEC.md` | Visual design rules taken from the Cadence screenshots. |
| `CHANGELOG.md` | Per-version notes plus the parked **Next** list (the backlog). |
| `package.json` | npm metadata. `files` publishes only the library, README, CHANGELOG, LICENSE. |
| `prototypes/` | Early HTML design iterations, kept for reference only. |
| `.claude/launch.json` | Local static server config (port 8765). |

## API in one screen

`GV.render(target, spec)`, `GV.describe(spec)` (plain-text readback, works in Node; use it to verify specs), `GV.key(key, mode, sevenths)`, `GV.voicing(name, opts)`, `GV.parseChord`, `GV.checkVoicing(frets, name)`, `GV.scales`, `GV.chordTypes`, `GV.version`, and `GV._internal` (exposed for tests).

Spec kinds (see README for every option):
- `chord` (+ `shape` E/A/C/G/D/open, `position`, `frets`, `strings`, `inversion`, `triad`, `voicing: 'close' | 'spread'`, `open`, `views: ['forms']`); `chords: [...]` for groups.
- `scale` + `key` (+ `box`, `views: boxes | full | box`, `numbering: 'aug'`).
- `key` + `mode` (+ `progression: ['i','VII','VI']`, `sevenths`).
- `quiz: 'interval' | 'note'` + `root` + `ask`.
- `notes` (hand-placed, with `root`, `neck`, `links`, `as: quiz | ghost | accent | root`).
- `sections` (mixed groups).
- Common: `labels` (off/notes/intervals/aug), `notation: 'aug'`, `colours: 'degrees' | 'theme'`, `strip: true`, `accidentals`, `orientation`, `toolbar: false`, `audio: false`.

## Architecture notes (inside guitar-viz.js)

- **Theory core:** `parseNote` (supports `##`/`bb`), `parseChord` (quality table `QUAL`, aliases, slash bass), `spellIv` (spells by letter + degree; double accidentals use 𝄪/𝄫 glyphs; with `simple`, altered extensions/♭♭7 spell enharmonically, so E7♯9's ♯9 = G), `ivNames` (♯4 vs ♭5, 9/11/13), `prettyName` (♯/♭ glyphs incl. slash bass).
- **Chord voicings:** `SHAPES` holds movable Form templates as fret offsets per string; `OPEN_VOICINGS` holds open chords. `voicing()` picks open, then the lowest E/A Form, then others. If the pick lands at fret 9 or above, `searchVoicing()` brute-forces a lower playable shape (root in bass, all required tones, adjacent strings, 4-fret window, ≤4 fingers, no 3+ fret reach under a barre on a bass string), shape `'voicing'` (no Form name). `checkVoicing()` validates (the 5 and the course's optional tones are optional).
- **Slash chords:** `slashVoicing()`/`slashOn()` try shapes in preference order; the first that can put the bass note lowest wins (add it below the shape or swap the lowest string's note; mute below; no unison doubling of the bass; reach rules). The fallback is `searchVoicing`, then a warning. The renderer draws a dashed ring (`gv-bassring`) on the bass.
- **Inversions:** `triadVoicing()` covers 3-note chords on 3 strings (close), 4-note chords on 4 strings (**drop 2** by default, `voicing: 'close'` optional, with a stretch warning), and spread triads (`voicing: 'spread'`: R-5-3 / 3-R-5 / 5-3-R, default strings 6,4,3). Closed movable shapes by default (matches the course); at fret 10+ the caption gives the open-string version. Groups of inversions of one chord sort up the neck (`order: 'given'` opts out).
- **Scales:** `SCALES` + aliases, `scaleBoxes` (library numbering), `augBox`/AUG numbering (6-fret window w0..w5: index-shift, 4 finger frets, pinky-shift; Boxes 1–6 root on low E, 7–11 on A, 12 on D; numbered by the parent **major** root). Verified fixtures: `AUG_VERIFIED_PENTA = {3,5,8}`, `AUG_MAJOR_FIXTURES` (Ionian Box 1). Every other Box is captioned "unverified".
- **Keys:** `keyChords`, `resolveNumeral` (major V in minor = harmonic minor, captioned Mixolydian ♭13 per Lesson 23; borrowed `bVII` etc.).
- **Rendering:** SVG only. **The toolbar is drawn inside the SVG** (play, root toggle with a pine-tree icon, label cycle A/1, rotate), because the claude.ai host restyles real HTML buttons. Theme via CSS variables on `.gv` (`--gv-fg`, `--gv-tc` terracotta #B4664A, degree colours `--gv-d1..7`), dark mode via `prefers-color-scheme`/`[data-mode]`, transparent background. A ResizeObserver switches to the phone layout under 500px (420 viewBox, bigger boxes, portrait full necks).
- **Audio:** Web Audio. FatBoy nylon samples are fetched from `cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@044fab8…/FatBoy/acoustic_guitar_nylon-mp3/`. Chain: EQ (cut low, slight mid, soft top), compressor, small convolver room, gain 2.2, limiter. If samples fail, a Karplus–Strong synth plays silently instead. Chords strum; scales play string by string.

## Conventions (AUG course alignment)

- Say **Form** for chord shapes ("C · A form") and **Box n** for scale fingerings; never "CAGED shape" or "position".
- `notation: 'aug'`: root written **1**, ♯4 when the 5 is present, ♭5 when it replaces it, 9/11/13 extensions. It defaults labels to intervals and scale views to Scotty's degree colours (rainbow 1–7; ≥4.5:1 label contrast is tested).
- `numbering: 'aug'` implies `notation: 'aug'` and degree colours.
- Scotty's blues = `aug blues` (1 ♭3 4 ♯4 5 ♭7 7), titled "X blues (Scotty's, with the 7)".
- Quizzes never give answers away: quiz notes stay neutral and unlabelled until tapped; link labels aren't drawn until revealed.
- **Never mark a Box as verified or guess shift-fret notes** without the course's finger charts (see "Open work").

## Testing and verifying a change

1. `npm test` must pass (reports `N passed, 0 failed`). Add tests for every fix; the suite sweeps all chord types × keys × shapes, all slash chords, inversions, spread triads, scales, keys and quiz output.
2. Spot-check with `GV.describe` in Node: `node -e "const GV=require('./guitar-viz.js'); console.log(GV.describe({chord:'D/F#'}))"`.
3. Browser: serve the repo, open `/examples/`, check there are no console errors (the "Cblah" example errors on purpose), nothing drawn outside the SVG viewBox, light and dark mode, and a 375px phone width.
4. Reviews have been done by separate claude.ai chats using the Skill; their feedback is pasted back in rounds. See CHANGELOG for what each round changed.

## Release checklist

1. Bump the version in **four** places: `guitar-viz.js` header comment + `VERSION`, `package.json`, the embed URL in `skill/SKILL.md`, and the README snippet.
2. Add a CHANGELOG entry; add an example to `examples/index.html` for new features.
3. `npm test`, browser check.
4. `git commit`, `git tag vX.Y.Z`, `git push origin main vX.Y.Z`. Check that the jsDelivr gh URL serves a byte-identical file (`curl … | cmp guitar-viz.js -`).
5. **npm publish is done by Blair** (`npm publish` in the repo; it opens a browser passkey/2FA confirmation, account `blairriwelsh`). Agents can't complete it. npm may hold a release as "staged" for a few minutes (or longer for the first publish) before jsDelivr serves it; check once with `npm view guitar-viz version`.
6. Only after the npm version is live and identical: Blair re-uploads `skill/SKILL.md` to claude.ai (the Skill points at the npm URL).

## Machine gotchas (Blair's Mac)

- **Never run `sleep`** (or polling loops with it). In Blair's shell, `sleep` puts the whole MacBook to sleep. To wait on npm/CDN, check once and ask Blair to say when to re-check.
- The repo is public (MIT). Keep personal details out of committed files: LICENSE and package.json use the handle `BlairWelsh`, not a full name or email.
- Commit attribution lines are added per the session's instructions.

## Open work (backlog)

The authoritative list is **CHANGELOG.md → "Next"**. Summary, in the reviewers' priority order:
1. **Audio in artifact pages:** artifact CSP blocks fetching the samples (connect-src), so Play falls back to the synth. Plan: ship samples as base64 in a script on npm (e.g. `guitar-viz/samples.js` loaded via `<script>`), decode with `atob` + `decodeAudioData`, never fetch; at minimum stop retrying after the first failure. Test under the real artifact CSP (`default-src 'none'; script-src cdn.jsdelivr.net/npm; connect-src 'self'`), not just a local file.
2. **Open voicings naming:** Scotty calls spread triads "open voicings" and names them by notes bottom to top ("5-3-1"). Caption "C · open voicing · 5-3-1", keep `voicing: 'spread'` as an alias. Fall back to the open-string version (or suggest a string set) instead of throwing "No playable". Default string set unconfirmed (6,4,3 now; one reviewer suggests 6,4,2): needs book p.57.
3. **Forms view:** label each Form's fret span above the neck; support optional notes drawn hollow (the course marks them "(x)") so hard Forms like Am in the G form become playable.
4. Caption drop 2 inversions "drop 2" (beyond the course; the course shows 7th inversions only as formulas and slash chords).
5. **Roadmap:** lick/tab notation with technique marks (Lesson 25 blues licks; the top request), chord tones inside a Box (`over: 'Dm'`, Lesson 19 "land on 1-3-5"), secondary dominants (`V/vi`, Lesson 31), ear-training quiz by sound, strumming grid (`{ strum: 'D DU UDU' }`).
6. **Course verification:** the AUG **support package PDF** (Scotty's workbook) has the colour-coded Box finger charts and the CHORDS 8–11 slash-chord shapes. Its dots only survive if the PDF is attached as a file (rendered as images); a claude.ai Project copy gives text only. When transcribed, add Boxes as fixtures like `AUG_MAJOR_FIXTURES` and flip them to verified.

Blair has paused development to focus on learning; the library is considered good enough for now. Don't start backlog work unless asked.
