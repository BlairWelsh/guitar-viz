// Run: node tests/theory.test.js
// Checks the music theory: every chord type and scale, in all 12 keys.
const fs = require('fs');
const path = require('path');
const GV = require(path.join(__dirname, '..', 'guitar-viz.js'));
const I = GV._internal, OPEN = I.OPEN;
void fs;

let passed = 0, failed = 0;
const fail = (msg) => { failed++; console.log('  FAIL ' + msg); };
const ok = (cond, msg) => (cond ? passed++ : fail(msg));
const section = (name) => console.log('\n' + name);
const KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const pcOf = (s, f) => (OPEN[s] + f) % 12;
const fmt = (fr) => fr.map((x) => (x === null ? 'x' : x)).join(' ');

section('Chord parsing');
const parseCases = { C: [0, ''], Am: [9, 'm'], 'F#m7': [6, 'm7'], Bbmaj7: [10, 'maj7'], 'C♯dim7': [1, 'dim7'], 'E♭m7b5': [3, 'm7b5'],
  Cmin7: [0, 'm7'], CM7: [0, 'maj7'], 'C°': [0, 'dim'], 'Cø': [0, 'm7b5'], 'C+': [0, 'aug'], Csus: [0, 'sus4'], 'C/G': [0, ''], Cmaj: [0, ''] };
for (const [name, [root, q]] of Object.entries(parseCases)) {
  const c = GV.parseChord(name);
  ok(c.root === root && c.quality === q, `${name} parsed as root ${c.root} "${c.quality}", expected ${root} "${q}"`);
}
for (const bad of ['H', 'Cxyz', '']) {
  let threw = false; try { GV.parseChord(bad); } catch (e) { threw = true; }
  ok(threw, `"${bad}" should be rejected`);
}

section('Built-in open voicings spell their chord');
for (const [name, frets] of Object.entries(I.OPEN_VOICINGS)) {
  const w = GV.checkVoicing(frets, name);
  ok(!w, `${name} ${frets}: ${w}`);
}

section('Every chord type x every key x every shape spells its chord and is playable');
let shapeCount = 0;
for (const q of GV.chordTypes) for (const k of KEYS) {
  const name = k + q;
  let v; try { v = GV.voicing(name); } catch (e) { fail(`${name}: no default voicing (${e.message})`); continue; }
  ok(!GV.checkVoicing(v.frets, name), `${name} default ${v.shape} ${fmt(v.frets)}: ${GV.checkVoicing(v.frets, name)}`);
  for (const sh of Object.keys(I.SHAPES)) {
    if (!I.SHAPES[sh].q[q]) continue;
    const s = GV.voicing(name, { shape: sh });
    shapeCount++;
    const played = s.frets.filter((f) => f !== null);
    const fretted = played.filter((f) => f > 0);
    const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
    ok(!GV.checkVoicing(s.frets, name), `${name} ${sh}-shape ${fmt(s.frets)}: ${GV.checkVoicing(s.frets, name)}`);
    ok(played.every((f) => f >= 0 && f <= 17), `${name} ${sh}-shape ${fmt(s.frets)} goes off the neck`);
    ok(span <= 4, `${name} ${sh}-shape ${fmt(s.frets)} spans ${span + 1} frets (too wide to play)`);
    ok(s.frets[I.SHAPES[sh].root] !== null && pcOf(I.SHAPES[sh].root, s.frets[I.SHAPES[sh].root]) === GV.parseChord(name).root,
      `${name} ${sh}-shape: root string doesn't hold the root`);
  }
}
console.log(`  (${shapeCount} shape voicings checked)`);

section('position picks the nearest shape');
for (const [name, pos] of [['C', 8], ['C', 3], ['G7', 10], ['Am', 5], ['Cmaj7', 8]]) {
  const v = GV.voicing(name, { position: pos });
  const lo = Math.min(...v.frets.filter((f) => f !== null && f > 0));
  ok(Math.abs(lo - pos) <= 3, `${name} near fret ${pos} gave ${fmt(v.frets)}`);
}

section('Validation catches wrong shapes');
for (const [frets, name, expectBad] of [['x32010', 'C6', true], ['x32013', 'Cmaj7', true], ['x32010', 'Am', true], ['x02210', 'Am', false], ['320033', 'G', false], ['x3x010', 'C', false]]) {
  const w = GV.checkVoicing(frets, name);
  ok(!!w === expectBad, `${frets} as ${name}: expected ${expectBad ? 'a warning' : 'no warning'}, got ${w}`);
}

section('Scales: every scale x every key');
for (const sc of Object.keys(I.SCALES)) for (const k of KEYS) {
  const ivs = I.SCALES[sc], root = GV.parseChord(k).root;
  const inScale = (pc) => ivs.includes((pc - root + 12) % 12);
  const boxes = I.scaleBoxes(root, sc);
  const expected = ivs.length === 7 && sc !== 'aug blues' ? 7 : 5;
  ok(boxes.length === expected, `${k} ${sc}: ${boxes.length} boxes, expected ${expected}`);
  boxes.forEach((b, i) => {
    ok(b.every((n) => inScale(pcOf(n.s, n.f))), `${k} ${sc} box ${i}: a note isn't in the scale`);
    ok(b.every((n) => n.f >= 0 && n.f <= 20), `${k} ${sc} box ${i}: fret out of range`);
    const fr = b.map((n) => n.f).filter((f) => f > 0);
    const span = Math.max(...fr) - Math.min(...fr);
    ok(span <= (ivs.length === 7 ? 6 : 5), `${k} ${sc} box ${i}: spans ${span + 1} frets`);
    const perString = [0, 1, 2, 3, 4, 5].map((s) => b.filter((n) => n.s === s).length);
    ok(perString.every((c) => c >= 2), `${k} ${sc} box ${i}: a string has fewer than 2 notes`);
    const found = new Set(b.map((n) => (pcOf(n.s, n.f) - root + 12) % 12));
    ok(ivs.every((iv) => found.has(iv)), `${k} ${sc} box ${i}: missing a scale degree`);
  });
  const mins = boxes.map((b) => Math.min(...b.map((n) => n.f)));
  ok(mins.every((m, i) => i === 0 || m >= mins[i - 1]), `${k} ${sc}: boxes not in fret order`);
  const r = boxes[boxes.rootIndex];
  ok(r && r.some((n) => n.s === 0 && pcOf(0, n.f) === root), `${k} ${sc}: Box 1 doesn't start on the root on the low E`);
}

section('Model building: every spec type, and errors are reported');
const specs = [
  { chord: 'C' }, { chord: 'C', shape: 'A' }, { chord: 'C6', frets: 'x32010' }, { chords: ['C', 'Am', 'F', 'G'] },
  { scale: 'major pentatonic', key: 'Bb' }, { scale: 'minor pentatonic', key: 'A', box: 1 }, { scale: 'major', key: 'G', views: ['caged', 'full'] },
  { root: 'A', notes: [{ string: 6, fret: 5 }, { string: 'e', fret: 5, as: 'quiz' }] },
  { sections: [{ title: 'x', items: [{ chord: 'Am' }, { root: 'A', notes: [{ string: 1, fret: 5 }] }] }] },
  { chord: 'G7', strip: true }, { chords: ['C', 'G'], strip: true }
];
for (const s of specs) {
  let m; try { m = I.buildModel(s); } catch (e) { fail(`${JSON.stringify(s)} threw ${e.message}`); continue; }
  ok(m.sections.length > 0 && m.count > 0, `${JSON.stringify(s)} built no diagrams`);
}
ok(I.buildModel({ chord: 'C6', frets: 'x32010' }).warnings.length === 1, 'wrong C6 should carry a warning');
ok(I.buildModel({ chords: ['C', 'G'], strip: true }).strip === null, 'mixed-root strip should be hidden');
const g7 = I.buildModel({ chord: 'G7', strip: true }).strip;
ok(g7 && [0, 4, 7, 10].every((i) => g7.present[i]) && Object.keys(g7.present).length === 4, 'G7 strip should light R 3 5 b7 only');
const quiz = I.buildModel({ root: 'C', strip: true, notes: [{ string: 5, fret: 3 }, { string: 3, fret: 0, as: 'quiz' }] }).strip;
ok(quiz && !quiz.present[7], 'quiz notes must not light the strip');
for (const bad of [{}, { chord: 'Cxyz' }, { scale: 'nope', key: 'C' }, { notes: [{ string: 7, fret: 1 }] }, { chord: 'C', frets: 'x3201' }]) {
  let threw = false; try { I.buildModel(bad); } catch (e) { threw = true; }
  ok(threw, `${JSON.stringify(bad)} should be rejected with a message`);
}

// ------------------------------------------------------------------ v0.2: course alignment and P0 fixes

section('Interval names for links (octave and compound intervals)');
for (const [semis, want] of [[0, 'unison'], [7, 'perfect 5th'], [12, 'octave'], [-12, 'octave'], [16, 'major 10th'], [19, 'perfect 12th'], [24, 'two octaves'], [28, 'major 10th + octave']]) {
  ok(I.relName(semis) === want, `relName(${semis}) = ${I.relName(semis)}, expected ${want}`);
}

section('Spelling by degree (never A♯ for the ♭7 of C)');
const C = { letter: 'C', acc: '', pc: 0 }, Fs = { letter: 'F', acc: '#', pc: 6 }, D = { letter: 'D', acc: '', pc: 2 }, Gb = { letter: 'G', acc: 'b', pc: 6 };
for (const [rn, semis, name, want] of [[C, 10, '♭7', 'B♭'], [C, 3, '♭3', 'E♭'], [C, 6, '♯4', 'F♯'], [C, 6, '♭5', 'G♭'], [Fs, 11, '7', 'E♯'], [Fs, 4, '3', 'A♯'],
  [D, 8, '♭6', 'B♭'], [D, 3, '♭3', 'F'], [Gb, 4, '3', 'B♭'], [C, 9, '♭♭7', 'B𝄫'], [C, 2, '9', 'D'], [C, 9, '13', 'A']]) {
  const got = I.spellIv(rn, semis, name);
  ok(got === want, `${rn.letter}${rn.acc} + ${name} = ${got}, expected ${want}`);
}
const c7warn = GV.checkVoicing('x3201x', 'C7');
ok(/B♭/.test(c7warn) && !/A♯/.test(c7warn), `C7 warning should name B♭: ${c7warn}`);
ok(/F♯/.test(GV.describe({ chord: 'A6' })), 'A6 notes should include F♯');
ok(/B♭/.test(GV.describe({ scale: 'minor', key: 'D', views: ['full'] })) && !/A♯/.test(GV.describe({ scale: 'minor', key: 'D', views: ['full'] })), 'D minor should be spelt with B♭');
ok(/B♭/.test(GV.describe({ root: 'Dm', notes: [{ string: 5, fret: 1 }] })), 'note diagram in D minor should spell A string fret 1 as B♭');
ok(/B♭/.test(GV.describe({ root: 'D', mode: 'minor', notes: [{ string: 5, fret: 1 }] })), 'mode:minor should spell as B♭');

section('♯4 vs ♭5 (♯4 when the 5 is present, ♭5 when it replaces it)');
ok(I.ivNames(I.SCALES.blues)[6] === '♯4', 'blues: ♯4');
ok(I.ivNames(I.SCALES['aug blues'])[6] === '♯4', 'aug blues: ♯4');
ok(I.ivNames(I.SCALES.lydian, null, 'lydian')[6] === '♯4', 'lydian: ♯4');
ok(I.ivNames(I.SCALES.locrian)[6] === '♭5', 'locrian: ♭5');
ok(GV.parseChord('C7b5').names[6] === '♭5', '7♭5: ♭5');
ok(GV.parseChord('Cm7b5').names[6] === '♭5', 'm7♭5: ♭5');
ok(GV.parseChord('Caug').names[8] === '♯5', 'aug: ♯5');
ok(I.ivNames(I.SCALES.minor)[8] === '♭6', 'minor: ♭6');
ok(GV.parseChord('C13').names[9] === '13' && GV.parseChord('C7#9').names[3] === '♯9', 'extension names 13 and ♯9');

section('New chord types and aliases');
for (const [name, q] of [['C6/9', '6/9'], ['Cm6/9', 'm6/9'], ['Cm/maj7', 'mmaj7'], ['Cmin/maj7', 'mmaj7'], ['Cm9maj7', 'mmaj9'], ['C7#9', '7#9'], ['C7♭9', '7b9'], ['C13', '13'], ['Cm11', 'm11'], ['C/G', ''], ['Am7/G', 'm7']]) {
  let c; try { c = GV.parseChord(name); } catch (e) { fail(`${name}: ${e.message}`); continue; }
  ok(c.quality === q, `${name} parsed as "${c.quality}", expected "${q}"`);
}
ok(GV.parseChord('C/G').bass === 7, 'C/G bass should be G');
ok(!GV.checkVoicing('x3333x', 'C11'), '11 chord may leave out the 3 (course p.55)');
ok(!!GV.checkVoicing('x3333x', 'C9'), '9 chord must not leave out the 3');
ok(!GV.voicing('Am', { shape: 'C' }).frets.includes(undefined), 'Am in the C form exists');

section('Scale aliases');
ok(I.scaleName('ionian') === 'major' && I.scaleName('Aeolian') === 'natural minor', 'ionian / aeolian aliases');

section('AUG box numbering: A minor pentatonic fixtures from the course book (p.49, p.51)');
const A = 9;
const fixture = {
  8: { E: [3, 5], A: [3, 5], D: [2, 5], G: [2, 5], B: [3, 5], e: [3, 5] },
  5: { E: [5, 8], A: [5, 7], D: [5, 7], G: [5, 7], B: [5, 8], e: [5, 8] },
  3: { E: [8, 10], A: [7, 10], D: [7, 10], G: [7, 9], B: [8, 10], e: [8, 10] }
};
for (const [n, want] of Object.entries(fixture)) {
  const b = I.augBox(A, 'minor pentatonic', +n);
  const got = {}; ['E', 'A', 'D', 'G', 'B', 'e'].forEach((s, i) => { got[s] = b.notes.filter((x) => x.s === i).map((x) => x.f).sort((a, c) => a - c); });
  ok(JSON.stringify(got) === JSON.stringify(want), `AUG Box ${n}: got ${JSON.stringify(got)}`);
  ok(b.verified, `AUG Box ${n} should be marked verified`);
}
ok(I.augBox(A, 'minor pentatonic', 5).w0 === 4, 'Box 5 window starts at the index-shift fret 4');
ok(!I.augBox(A, 'minor pentatonic', 1).verified && !I.augBox(A, 'minor pentatonic', 10).verified, 'Boxes 1 and 10 are provisional');
ok(!I.augBox(7, 'major', 3).verified, '7-note AUG boxes are provisional');
// Same numbers for the relative major (minor pentatonic root = major pentatonic 6th, Lesson 21)
ok(JSON.stringify(I.augBox(0, 'major pentatonic', 5).notes) === JSON.stringify(I.augBox(A, 'minor pentatonic', 5).notes), 'C major pentatonic Box 5 = A minor pentatonic Box 5');
// Moving one box up moves the root one fret: in the same key, a higher box number sits lower on the neck.
ok(I.augBox(A, 'minor pentatonic', 3).w0 - I.augBox(A, 'minor pentatonic', 5).w0 === 2, 'Box 3 sits 2 frets above Box 5');
for (let n = 1; n <= 12; n++) {
  const b = I.augBox(A, 'minor pentatonic', n);
  ok(b.notes.every((x) => x.f >= b.w0 && x.f <= b.w0 + 5), `AUG Box ${n}: notes outside the 6-fret window`);
  ok([0, 1, 2, 3, 4, 5].every((st) => b.notes.filter((x) => x.s === st).length >= 2), `AUG Box ${n}: a pentatonic string has only one note`);
  const str = n <= 6 ? 0 : n <= 11 ? 1 : 2, at = n <= 6 ? n - 1 : n <= 11 ? n - 6 : 1;
  ok(b.notes.some((x) => x.s === str && x.f === b.w0 + at && (I.OPEN[x.s] + x.f) % 12 === 0), `AUG Box ${n}: defining root (C) missing`);
  const shiftNotes = b.notes.filter((x) => x.f === b.w0 || x.f === b.w0 + 5);
  ok(shiftNotes.every((x) => x.s === str && x.f === b.w0 + at || b.notes.filter((y) => y.s === x.s).length === 2), `AUG Box ${n}: unexplained shift-fret note`);
}
for (const n of [3, 5, 8]) ok(I.augBox(A, 'minor pentatonic', n).notes.every((x) => x.f >= I.augBox(A, 'minor pentatonic', n).w0 + 1 && x.f <= I.augBox(A, 'minor pentatonic', n).w0 + 4), `verified Box ${n} stays inside the finger frets`);

section('AUG Ionian Box 1 fixture (course p.38, key of F)');
const ion1 = I.augBox(5, 'major', 1), wantIon = { E: [1, 3, 5, 6], A: [1, 3, 5], D: [2, 3, 5], G: [2, 3, 5], B: [3, 5], e: [1, 3, 5] };
const gotIon = {}; ['E', 'A', 'D', 'G', 'B', 'e'].forEach((st, i) => { gotIon[st] = ion1.notes.filter((x) => x.s === i).map((x) => x.f); });
ok(JSON.stringify(gotIon) === JSON.stringify(wantIon) && ion1.w0 === 1 && ion1.verified, `Ionian 1 in F: ${JSON.stringify(gotIon)}`);
const dor1 = I.augBox(7, 'dorian', 1); // G dorian has parent F major: same fingering
ok(JSON.stringify(dor1.notes) === JSON.stringify(ion1.notes), 'G Dorian Box 1 = F Ionian Box 1 (same Box, different root)');
for (const key of [0, 2, 4, 5, 7, 9, 11]) {
  const b = I.augBox(key, 'major', 1);
  ok(b.notes.every((x) => I.SCALES.major.includes(((I.OPEN[x.s] + x.f) % 12 - key + 12) % 12)), `Ionian 1 in pc ${key}: note outside the scale`);
}
const augModel = I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug' });
ok(augModel.sections[0].items[0].title === 'Box 5' && /frets 5–8/.test(augModel.sections[0].items[0].sub), 'single AUG box captioned "Box 5", frets 5–8');
const augRow = I.buildModel({ scale: 'minor pentatonic', key: 'A', numbering: 'aug', views: ['boxes'] }).sections[0];
ok(augRow.title === 'Boxes' && augRow.items.map((d) => d.title).join(',') === 'Box 8,Box 5,Box 3,Box 1,Box 10', `AUG row order up the neck: ${augRow.items.map((d) => d.title)}`);
const libRow = I.buildModel({ scale: 'minor pentatonic', key: 'A', views: ['boxes'] }).sections[0];
ok(libRow.title === 'Boxes' && libRow.items.every((d) => /^Box \d$/.test(d.title) && /^fret \d+/.test(d.sub)), 'library row: "Box n" with fret as secondary text');

section('AUG labels and blues');
ok(/\(1\)/.test(GV.describe({ chord: 'G7', labels: 'aug' })) === false && /intervals 1 /.test(GV.describe({ chord: 'G7', labels: 'aug' })), 'labels:aug writes the root as 1');
ok(/intervals R /.test(GV.describe({ chord: 'G7' })), 'default labels write the root as R');
ok(JSON.stringify(I.SCALES['aug blues']) === JSON.stringify([0, 3, 5, 6, 7, 10, 11]), 'aug blues = 1 ♭3 4 ♯4 5 ♭7 7');
ok(/♯4/.test(GV.describe({ scale: 'aug blues', key: 'A', box: 5, numbering: 'aug', labels: 'aug' })), 'aug blues box shows ♯4');

section('Titles: "Form" naming and title on note diagrams');
ok(I.buildModel({ chord: 'C', shape: 'A' }).sections[0].items[0].title === 'C · A form', 'C · A form');
const dupT = I.buildModel({ chords: ['C', { chord: 'C', shape: 'A' }, { chord: 'C', shape: 'E' }] }).sections[0].items.map((d) => d.title);
ok(dupT.join('|') === 'C · open|C · A form|C · E form', `duplicate chords get forms: ${dupT.join('|')}`);
ok(I.buildModel({ sections: [{ items: [{ title: 'Target', root: 'A', notes: [{ string: 1, fret: 5 }] }] }] }).sections[0].items[0].title === 'Target', 'title works on note diagrams in sections');

section('describe()');
const g7d = GV.describe({ chord: 'G7', position: 10 });
ok(/G7 · (E|A|C|G|D) form( · barre at fret \d+)? · frets .* · notes .* · intervals .*/.test(g7d) && /warnings: none/.test(g7d), `describe G7:\n${g7d}`);
const quizD = GV.describe({ root: 'A', notes: [{ string: 6, fret: 5 }, { string: 4, fret: 7, as: 'quiz' }], links: [{ from: { string: 6, fret: 5 }, to: { string: 4, fret: 7 } }] });
ok(/fret 7 A \(R\) \[quiz\]/.test(quizD) && /: octave/.test(quizD), `describe quiz readback:\n${quizD}`);



// ------------------------------------------------------------------ v0.3

section('Keys: diatonic chords in every key and mode');
const expectKeys = {
  'C major': 'C Dm Em F G Am Bdim', 'A minor': 'Am Bdim C Dm Em F G', 'D minor': 'Dm Edim F Gm Am Bb C',
  'E dorian': 'Em F#m G A Bm C#dim D', 'D mixolydian': 'D Em F#dim G Am Bm C', 'A harmonic minor': 'Am Bdim Caug Dm E F G#dim',
  'Bb major': 'Bb Cm Dm Eb F Gm Adim', 'F# major': 'F# G#m A#m B C# D#m E#dim', 'Gb major': 'Gb Abm Bbm Cb Db Ebm Fdim'
};
for (const [kk, want] of Object.entries(expectKeys)) {
  const [key, ...mode] = kk.split(' ');
  const got = I.keyChords(key, mode.join(' ')).map((c) => c.name).join(' ');
  ok(got === want, `${kk}: ${got}, expected ${want}`);
}
ok(I.keyChords('D', 'minor').map((c) => c.numeral).join(' ') === 'i ii° III iv v VI VII', 'D minor numerals');
ok(I.keyChords('C', 'major', true).map((c) => c.name).join(' ') === 'Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7b5', 'C major sevenths');
ok(I.keyChords('C', 'major').map((c) => c.scale).join(',') === 'C ionian,D dorian,E phrygian,F lydian,G mixolydian,A aeolian,B locrian', 'scale per chord');
const KEYS12 = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
for (const key of KEYS12) for (const mode of ['major', 'minor', 'dorian', 'mixolydian', 'harmonic minor', 'lydian', 'phrygian', 'locrian', 'melodic minor']) {
  const kc = I.keyChords(key, mode);
  ok(kc.length === 7, `${key} ${mode}: 7 chords`);
  kc.forEach((c) => {
    let p; try { p = GV.parseChord(c.name); } catch (e) { fail(`${key} ${mode}: ${c.name} doesn't parse`); return; }
    ok(p.root === c.root, `${key} ${mode} ${c.numeral}: ${c.name} root mismatch`);
    const scalePcs = I.SCALES[{ major: 'major', minor: 'natural minor' }[mode] || mode].map((i) => (GV.parseChord(key).root + i) % 12);
    ok(p.pcs.every((x) => scalePcs.includes(x)), `${key} ${mode}: ${c.name} has a note outside the key`);
    let v; try { v = GV.voicing(c.name); } catch (e) { fail(`${key} ${mode}: ${c.name} has no voicing`); return; }
    ok(!GV.checkVoicing(v.frets, c.name), `${key} ${mode}: ${c.name} voicing fails check`);
  });
}

section('Roman numerals');
for (const [num, key, mode, want] of [['i', 'D', 'minor', 'Dm'], ['VII', 'D', 'minor', 'C'], ['VI', 'D', 'minor', 'Bb'], ['V', 'A', 'minor', 'E'], ['v', 'A', 'minor', 'Em'],
  ['V7', 'A', 'minor', 'E7'], ['ii°', 'A', 'minor', 'Bdim'], ['iiø7', 'A', 'minor', 'Bm7b5'], ['I', 'G', 'major', 'G'], ['IV', 'G', 'major', 'C'], ['V7', 'G', 'major', 'D7'],
  ['Imaj7', 'C', 'major', 'Cmaj7'], ['I7', 'C', 'major', 'Cmaj7'], ['ii7', 'C', 'major', 'Dm7'], ['bVII', 'D', 'mixolydian', 'C'], ['bVII', 'C', 'major', 'Bb'], ['bIII', 'C', 'major', 'Eb'],
  ['IV', 'E', 'dorian', 'A'], ['i', 'E', 'dorian', 'Em'], ['vii°7', 'A', 'harmonic minor', 'G#dim7'], ['#iv°', 'C', 'major', 'F#dim']]) {
  let r; try { r = I.resolveNumeral(num, key, mode); } catch (e) { fail(`${num} in ${key} ${mode}: ${e.message}`); continue; }
  ok(r.name === want, `${num} in ${key} ${mode} = ${r.name}, expected ${want}`);
}
const prog = I.buildModel({ key: 'D', mode: 'minor', progression: ['i', 'VII', 'VI'] }).sections[0].items.map((d) => d.title).join(' | ');
ok(prog === 'i · Dm | VII · C | VI · B♭', `progression titles: ${prog}`);

section('Partial voicings and triad inversions');
ok(GV.describe({ chord: 'F', shape: 'E', strings: '1-4' }).includes('frets x x 3 2 1 1'), 'F E form strings 1-4 = xx3211');
let triCount = 0;
for (const root of KEYS12) for (const q of ['', 'm', 'dim', 'aug']) for (const inv of ['root', '1st', '2nd']) for (const strs of ['1-3', '2-4', '3-5', '4-6']) {
  const name = root + q, c = GV.parseChord(name);
  let fr; try { fr = I.triadVoicing(c, { inversion: inv, strings: strs }); } catch (e) { fail(`${name} ${inv} on ${strs}: ${e.message}`); continue; }
  triCount++;
  const played = fr.map((f, s) => (f === null ? null : I.OPEN[s] + f)).filter((x) => x !== null);
  const tri = c.intervals.slice(0, 3).map((i) => (c.root + i) % 12), k = { root: 0, '1st': 1, '2nd': 2 }[inv];
  const order = tri.slice(k).concat(tri.slice(0, k));
  ok(played.length === 3 && played.every((p, i) => p % 12 === order[i]), `${name} ${inv} on ${strs}: wrong notes/order`);
  ok(played[0] < played[1] && played[1] < played[2] && played[2] - played[0] < 12, `${name} ${inv} on ${strs}: not a close voicing`);
  const fz = fr.filter((f) => f !== null);
  ok(Math.max(...fz) - Math.min(...fz) <= 4, `${name} ${inv} on ${strs}: too wide`);
}
console.log(`  (${triCount} triad voicings checked)`);
ok(I.buildModel({ chord: 'C', triad: true, inversion: '1st', strings: '2-4' }).sections[0].items[0].title === 'C · 1st inversion', 'triad title');

section('Quiz generator');
for (const root of KEYS12) {
  const ask = ['2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7', '8', '9'];
  let q; try { q = I.quizToNotes({ quiz: 'interval', root, ask }); } catch (e) { fail(`quiz ${root}: ${e.message}`); continue; }
  const r = q.notes[0], rm = I.OPEN[6 - r.string] + r.fret;
  ok(rm % 12 === GV.parseChord(root).root, `quiz ${root}: root note wrong`);
  q.notes.slice(1).forEach((n, i) => {
    const m = I.OPEN[6 - n.string] + n.fret;
    ok(m - rm === I.parseInterval(ask[i]).semis, `quiz ${root}: the ${ask[i]} is ${m - rm} semitones up`);
    ok(n.as === 'quiz', 'quiz notes are hidden');
  });
  const keys = q.notes.map((n) => n.string + ':' + n.fret);
  ok(new Set(keys).size === keys.length, `quiz ${root}: two notes share a position`);
}
const qd = GV.describe({ quiz: 'interval', root: 'A', ask: ['5', '8'], near: { string: 6, fret: 5 } });
ok(/fret 7 E \(5\) \[quiz\]/.test(qd) && /: perfect 5th/.test(qd) && /: octave/.test(qd), `interval quiz readback:\n${qd}`);
let badNear = false; try { I.quizToNotes({ quiz: 'interval', root: 'A', ask: ['5'], near: { string: 6, fret: 3 } }); } catch (e) { badNear = true; }
ok(badNear, 'near must be the root');

section('Barre detection');
for (const [spec, want] of [[{ chord: 'F' }, 1], [{ chord: 'Bb', shape: 'A' }, 1], [{ chord: 'Bm' }, 2], [{ chord: 'C' }, null], [{ chord: 'G7' }, null], [{ chord: 'Fmaj7' }, null], [{ chord: 'Dm7' }, null]]) {
  const d = I.buildModel(spec).sections[0].items[0];
  ok((d.barre ? d.barre.f : null) === want, `${JSON.stringify(spec)} barre ${JSON.stringify(d.barre)}, expected ${want}`);
}

section('Degree colours: order and contrast');
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q2) => q2 - p); return (x + 0.05) / (y + 0.05); };
for (const mode of ['light', 'dark']) I.DEGREE_COLOURS[mode].forEach(([fill, text], i) => {
  if (i === 0) return; // degree 1 keeps the theme terracotta + cream (the existing root style)
  ok(ratio(fill, text) >= 4.5, `${mode} degree ${i + 1}: label contrast ${ratio(fill, text).toFixed(2)} < 4.5`);
});
for (const mode of ['light', 'dark']) {
  const [, , , , five, six] = I.DEGREE_COLOURS[mode];
  ok(Math.abs(lum(five[0]) - lum(six[0])) > 0.15, `${mode}: 5 and 6 must differ clearly in lightness`);
}
ok(I.degreeOf('♭3') === 3 && I.degreeOf('9') === 2 && I.degreeOf('13') === 6 && I.degreeOf('8') === 1 && I.degreeOf('♯4') === 4, 'degreeOf');

// ------------------------------------------------------------------ v0.3.1 review fixes
section('v0.3.1: major V in minor keys = Mixolydian ♭13');
const amProg = I.buildModel({ key: 'A', mode: 'minor', progression: ['i', 'iv', 'V7', 'v', 'VI'] }).sections[0].items.map((d) => d.sub);
ok(amProg[2] === 'E mixolydian ♭13', `V7 in A minor: ${amProg[2]}`);
ok(amProg[3] === 'E phrygian', `v in A minor: ${amProg[3]}`);
ok(amProg[0] === 'A aeolian' && amProg[4] === 'F lydian', `other captions: ${amProg}`);
ok(I.keyChords('A', 'harmonic minor')[4].scale === 'E mixolydian ♭13', 'harmonic minor V caption');
ok(I.keyChords('C', 'major')[4].scale === 'G mixolydian', 'major key V stays mixolydian');
ok(JSON.stringify(I.SCALES['mixolydian b13']) === JSON.stringify([0, 2, 4, 5, 7, 8, 10]) && I.scaleName('mixolydian ♭13') === 'mixolydian b13', 'mixolydian ♭13 scale');

section('v0.3.1: notation follows numbering, barres, portrait chords in sections');
ok(I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug' }).notation === 'aug', 'numbering:aug turns on aug notation');
ok(I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug', notation: 'standard' }).notation === 'standard', 'notation:standard overrides');
for (const ch of ['A6', 'C', 'Am', 'E', 'D', 'G', 'Cadd9', 'Asus2']) ok(!I.buildModel({ chord: ch }).sections[0].items[0].barre, `${ch}: open-position chord has no barre`);
ok(I.buildModel({ chord: 'F' }).sections[0].items[0].barre, 'F keeps its barre');
const secChord = I.buildModel({ sections: [{ items: [{ chord: 'Am' }, { root: 'A', notes: [{ string: 1, fret: 5 }] }] }] }).sections[0].items;
ok(secChord[0].invert === true && !secChord[1].invert, 'chords in sections draw portrait');

// ------------------------------------------------------------------ v0.3.2 review round 2
section('v0.3.2: inversions are closed and movable by default');
let openTriads = 0;
for (const root of KEYS12) for (const inv of ['root', '1st', '2nd']) for (const strs of ['1-3', '2-4', '3-5', '4-6']) {
  const fr = I.triadVoicing(GV.parseChord(root), { inversion: inv, strings: strs });
  if (fr.includes(0)) openTriads++;
}
ok(openTriads === 0, `${openTriads} major triads still use open strings by default`);
ok(I.triadVoicing(GV.parseChord('C'), { inversion: '2nd', strings: '1-3', open: true }).join() === ',,,0,1,0', 'open:true allows the open shape');
const pos5 = I.triadVoicing(GV.parseChord('G'), { inversion: 'root', strings: '2-4', position: 5 }).filter((f) => f !== null);
ok(Math.min(...pos5) >= 3 && Math.min(...pos5) <= 8, `position moves a triad up the neck: ${pos5}`);
ok(!I.buildModel({ chord: 'C', inversion: '2nd', strings: '1-3' }).sections[0].items[0].barre, 'triads never get a barre bar');

section('v0.3.2: defaults');
ok(I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug' }).colours === 'degrees', 'numbering:aug defaults to degree colours');
ok(I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5, numbering: 'aug', colours: 'theme' }).colours === 'theme', 'colours:theme opts out');
ok(I.buildModel({ scale: 'minor pentatonic', key: 'A', box: 5 }).colours === 'theme', 'library numbering keeps the theme');
const keyD = I.buildModel({ key: 'D', mode: 'minor' }).sections[0].items;
ok(keyD.every((d) => d.kind === 'chord' && d.sub), 'key chords carry a scale caption');
ok(I.buildModel({ quiz: 'interval', root: 'A', ask: ['5'], notation: 'aug' }).isQuiz === true, 'quiz specs are flagged so labels stay off');

section('v0.3.3: 4-note chord inversions (drop 2 on 4-string sets)');
{
  const ROOTS12 = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const OPENP = [4, 9, 2, 7, 11, 4]; // E A D G B e
  let n4 = 0;
  for (const r of ROOTS12) for (const q of ['7', 'maj7', 'm7', 'm7b5', '6', 'm6', 'dim7', 'mmaj7']) for (const strs of ['1-4', '2-5', '3-6']) ['root', '1st', '2nd', '3rd'].forEach((inv, k) => {
    const c = GV.parseChord(r + q);
    let fr; try { fr = I.triadVoicing(c, { inversion: inv, strings: strs }); } catch (e) { fail(`${r + q} ${inv} on ${strs}: ${e.message}`); return; }
    const used = fr.map((f, s) => f === null ? null : { s, f }).filter(Boolean);
    const pcs = used.map((u) => (OPENP[u.s] + u.f) % 12);
    const tones = c.intervals.map((i) => (c.root + i) % 12);
    ok(used.length === 4, `${r + q} ${inv} ${strs}: 4 strings`);
    ok(tones.every((t) => pcs.includes(t)) && pcs.every((p) => tones.includes(p)), `${r + q} ${inv} ${strs}: all four tones`);
    ok(pcs[0] === tones[k], `${r + q} ${inv} ${strs}: bass is tone ${k + 1}`);
    const pitches = used.map((u) => OPENP[u.s] + [40, 45, 50, 55, 59, 64][u.s] - OPENP[u.s] + u.f);
    ok(pitches.every((p, i) => i === 0 || p > pitches[i - 1]), `${r + q} ${inv} ${strs}: ascending`);
    const fs = used.map((u) => u.f);
    ok(Math.max(...fs) - Math.min(...fs) <= 4, `${r + q} ${inv} ${strs}: span ≤ 4`);
    ok(!fs.includes(0), `${r + q} ${inv} ${strs}: closed`);
    n4++;
  });
  console.log(`  (${n4} four-note inversions checked)`);
  ok(I.triadVoicing(GV.parseChord('Cmaj7'), { inversion: 'root', strings: '2-5' }).join() === ',3,5,4,5,', 'Cmaj7 drop 2 on 2-5 is x3545x');
  ok(I.triadVoicing(GV.parseChord('C7'), { inversion: 'root', strings: '2-5' }).join() === ',3,5,3,5,', 'C7 drop 2 on 2-5 is x3535x');
  const throws = (spec, re, msg) => { try { I.buildModel(spec); fail(msg + ' did not throw'); } catch (e) { ok(re.test(e.message), `${msg}: ${e.message}`); } };
  throws({ chord: 'C7', inversion: '1st', strings: '2-4' }, /4 strings/, 'C7 on 3 strings');
  throws({ chord: 'Cmaj7', triad: true, strings: '1-3' }, /4 strings/, 'Cmaj7 triad on 3 strings');
  throws({ chord: 'C', inversion: '3rd', strings: '1-3' }, /no 3rd inversion/, 'triad 3rd inversion');
  throws({ chord: 'C9', inversion: 'root', strings: '1-4' }, /3- and 4-note/, 'C9 inversion');
  ok(I.buildModel({ chord: 'C7', inversion: '3rd', strings: '1-4' }).sections[0].items[0].title === 'C7 · 3rd inversion', '3rd inversion title');
  ok(I.buildModel({ chord: 'C7', inversion: 'root' }).sections[0].items[0].notes.length === 4, '4-note chords default to strings 1-4');
  const cl = I.triadVoicing(GV.parseChord('C7'), { inversion: 'root', strings: '1-4', voicing: 'close' }).filter((f) => f !== null);
  ok(cl.join() === '10,9,8,6', `voicing:close gives the close shape: ${cl}`);
  const grp = I.buildModel({ chords: [{ chord: 'C', inversion: '2nd', strings: '2-4' }, { chord: 'C', inversion: 'root', strings: '2-4' }, { chord: 'C', inversion: '1st', strings: '2-4' }] }).sections[0].items;
  const lows = grp.map((d) => Math.min(...d.notes.map((x) => x.f)));
  ok(lows.every((l, i) => i === 0 || l >= lows[i - 1]), `inversion group reads up the neck: ${lows}`);
  const given = I.buildModel({ order: 'given', chords: [{ chord: 'C', inversion: '1st', strings: '2-4' }, { chord: 'C', inversion: 'root', strings: '2-4' }] }).sections[0].items;
  ok(given[0].title === 'C · 1st inversion', "order:'given' keeps the order");
  const mixed = I.buildModel({ chords: [{ chord: 'G', inversion: '1st', strings: '2-4' }, { chord: 'C', inversion: 'root', strings: '2-4' }] }).sections[0].items;
  ok(mixed[0].chordName === 'G', 'different chords keep their order');
}

section('v0.3.4: round-2 review fixes');
{
  const first = (sp) => GV.describe(sp).split('\n')[0];
  ok(/notes E G♯ D G /.test(first({ chord: 'E7#9' })), 'E7♯9 spells the ♯9 as G: ' + first({ chord: 'E7#9' }));
  ok(/ A · /.test(first({ chord: 'Cdim7' })), 'Cdim7 spells the ♭♭7 as A');
  ok(!/♯♯|♭♭/.test(GV.describe({ key: 'Db', mode: 'minor' }).replace(/intervals[^\n]*/g, '')), 'double accidentals use 𝄪/𝄫 glyphs');
  ok(/B𝄫/.test(GV.describe({ key: 'Db', mode: 'minor' })), 'D♭ minor keeps B𝄫 (theory spelling inside keys)');
  ok(I.spellIv({ letter: 'E', acc: '', pc: 4 }, 3, '♯9') === 'F𝄪', 'spellIv without simple keeps F𝄪');
  ok(I.buildModel({ scale: 'major', key: 'G', views: ['full'], notation: 'aug' }).colours === 'degrees', 'notation:aug scale views get degree colours');
  ok(I.buildModel({ scale: 'major', key: 'G', views: ['full'], notation: 'aug', colours: 'theme' }).colours === 'theme', 'colours:theme still overrides');
  ok(I.buildModel({ chord: 'C', notation: 'aug' }).colours === 'theme', 'chords keep the theme colours');
  const KEYS12 = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  let high = 0, alts = 0;
  for (const q of GV.chordTypes) for (const k of KEYS12) {
    let v; try { v = GV.voicing(k + q); } catch (e) { continue; }
    const fr = v.frets.filter((f) => f !== null && f > 0), lo = fr.length ? Math.min(...fr) : 0;
    if (v.shape === 'voicing') {
      alts++;
      ok(!GV.checkVoicing(v.frets, k + q), `${k + q} search voicing has every tone`);
      ok(Math.max(...fr) - lo <= 3, `${k + q} search voicing within 4 frets`);
      const on = v.frets.map((f, s) => f === null ? null : s).filter((s) => s !== null);
      ok((OPEN[on[0]] + v.frets[on[0]]) % 12 === GV.parseChord(k + q).root, `${k + q} search voicing has the root in the bass`);
    }
    if (lo >= 10) high++;
  }
  console.log(`  (${alts} lower voicings found by search)`);
  ok(high === 0, `${high} default chord voicings still start at fret 10+`);
  const a69 = GV.voicing('A6/9').frets.filter((f) => f > 0);
  ok(Math.min(...a69) < 9, 'A6/9 default is low on the neck: ' + GV.voicing('A6/9').frets.join());
  ok(GV.voicing('A6/9', { shape: 'A' }).frets[1] === 12, 'asking for the A form still gives it');
  const inv = I.buildModel({ chord: 'C', inversion: '1st', strings: '2-4' }).sections[0].items[0];
  ok(inv.sub === 'open version: x x 2 0 1 x', 'high closed inversion points to the open version: ' + inv.sub);
  ok(!I.buildModel({ chord: 'C', inversion: 'root', strings: '2-4' }).sections[0].items[0].sub, 'low inversions get no extra caption');
  ok(/big stretch/.test(I.buildModel({ chord: 'C7', inversion: '1st', strings: '1-4', voicing: 'close' }).sections[0].items[0].warning || ''), 'close voicing stretch warns');
  ok(!I.buildModel({ chord: 'C7', inversion: '1st', strings: '1-4' }).sections[0].items[0].warning, 'drop 2 has no stretch warning');
}

section('v0.3.5: slash chords, reach, titles');
{
  const fx = (n, o) => GV.voicing(n, o).frets.map((f) => f === null ? 'x' : f).join(' ');
  const EXPECT = { 'D/F#': '2 x 0 2 3 2', 'C/G': '3 3 2 0 1 0', 'C/E': '0 3 2 0 1 0', 'Am/G': '3 0 2 2 1 0', 'G/B': 'x 2 0 0 0 3',
    'D/A': 'x 0 0 2 3 2', 'Am/C': 'x 3 2 2 1 0', 'F/C': 'x 3 3 2 1 1', 'Dm/A': 'x 0 0 2 3 1', 'C7/Bb': 'x 1 2 3 1 0', 'E/G#': '4 2 2 1 0 0' };
  for (const [n, want] of Object.entries(EXPECT)) ok(fx(n) === want, `${n} = ${want} (got ${fx(n)})`);
  const K = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  let nSlash = 0;
  for (const r of K) for (const q of ['', 'm', '7', 'm7', 'maj7']) for (const b of K) {
    if (b === r) continue;
    const n = r + q + '/' + b, v = GV.voicing(n), on = v.frets.map((f, s) => f === null ? null : s).filter((s) => s !== null);
    const pc = GV.parseChord(n), biv = (pc.bass - pc.root + 12) % 12;
    const usual = pc.pcs.includes(pc.bass) || (pc.intervals.length === 3 && [2, 9, 10, 11].includes(biv));
    if (v.slashMissed) {
      ok(!usual, `${n}: found a voicing with the bass lowest`);
      ok(/bass note lowest/.test(I.buildModel({ chord: n }).sections[0].items[0].warning || ''), `${n}: a missed bass warns`);
      continue;
    }
    ok((OPEN[on[0]] + v.frets[on[0]]) % 12 === GV.parseChord(n).bass, `${n}: bass note is the lowest played note`);
    ok(!GV.checkVoicing(v.frets, n), `${n}: every chord tone present`);
    const fr = v.frets.filter((f) => f > 0);
    ok(!fr.length || Math.max(...fr) - Math.min(...fr) <= 3, `${n}: within reach`);
    nSlash++;
  }
  console.log(`  (${nSlash} slash chords checked)`);
  ok(/bass F♯ \(3\)/.test(GV.describe({ chord: 'D/F#', notation: 'aug' })), 'describe lists the bass note and interval');
  ok(/in the bass/.test(GV.describe({ chord: 'C/G', frets: 'x32010' })), 'given frets without the bass note warn');
  ok(/warnings: none/.test(GV.describe({ chord: 'Am/G', frets: '302210' })), 'a non-chord bass note is allowed');
  ok(I.buildModel({ chord: 'D/F#' }).sections[0].items[0].title === 'D/F♯', 'slash titles use ♯');
  ok(I.buildModel({ chord: 'C7/Bb' }).sections[0].items[0].title === 'C7/B♭', 'slash titles use ♭');
  ok(fx('A6/9') === '5 4 4 4 5 5', 'A6/9 default is the E form 5 4 4 4 5 5: ' + fx('A6/9'));
  for (const q of GV.chordTypes) for (const k of K) {
    let v; try { v = GV.voicing(k + q); } catch (e) { continue; }
    if (v.shape !== 'voicing') continue;
    const on = v.frets.map((f, s) => f === null ? null : s).filter((s) => s !== null), fr = on.map((s) => v.frets[s]).filter((f) => f > 0);
    const lo = Math.min(...fr), atLo = fr.filter((f) => f === lo).length, barreFrom = on.find((s) => v.frets[s] === lo);
    ok(!(atLo > 1 && on.some((s) => v.frets[s] - lo > 2 && s < barreFrom)), `${k + q}: no stretch under a barre (${v.frets.join()})`);
  }
  ok(/^A blues \(Scotty's/.test(GV.describe({ scale: 'aug blues', key: 'A', box: 5, numbering: 'aug' })), 'aug blues title reads as blues (Scotty\'s)');
}

section('v0.3.6: slash unisons, spread triads, Forms view');
{
  const fx = (n, o) => GV.voicing(n, o).frets.map((f) => f === null ? 'x' : f).join(' ');
  ok(fx('G/D') === 'x x 0 0 0 3', 'G/D has no unison bass: ' + fx('G/D'));
  const K = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  for (const r of K) for (const q of ['', 'm', '7']) for (const b of K) {
    if (b === r) continue;
    const v = GV.voicing(r + q + '/' + b); if (v.slashMissed) continue;
    const on = v.frets.map((f, s) => f === null ? null : s).filter((s) => s !== null), bm = OPEN[on[0]] + v.frets[on[0]];
    ok(!on.slice(1).some((s) => OPEN[s] + v.frets[s] === bm), `${r + q}/${b}: bass not doubled in unison`);
  }
  const PITCH = [40, 45, 50, 55, 59, 64];
  let nSp = 0;
  for (const r of K) for (const q of ['', 'm']) for (const inv of ['root', '1st', '2nd']) for (const st of ['6,4,3', '5,3,2', '4,2,1']) {
    const c = GV.parseChord(r + q); let fr;
    try { fr = I.triadVoicing(c, { inversion: inv, strings: st, voicing: 'spread', open: true }); } catch (e) { continue; }
    const on = fr.map((f, s) => f === null ? null : s).filter((s) => s !== null), p = on.map((s) => PITCH[s] + fr[s]);
    const k = { root: 0, '1st': 1, '2nd': 2 }[inv], tones = c.intervals.map((i) => (c.root + i) % 12);
    ok(p[0] % 12 === tones[k], `${r + q} spread ${inv} ${st}: bass is the inversion's tone`);
    ok(p[1] - p[0] >= 7 && p[2] - p[1] >= 5, `${r + q} spread ${inv} ${st}: notes a 5th/6th apart (${p})`);
    ok(new Set(p.map((x) => x % 12)).size === 3, `${r + q} spread ${inv} ${st}: all three tones`);
    nSp++;
  }
  console.log(`  (${nSp} spread triads checked)`);
  ok(I.buildModel({ chord: 'C', voicing: 'spread' }).sections[0].items[0].title === 'C · spread root', 'spread title');
  const fm = I.buildModel({ chord: 'C', views: ['forms'] });
  ok(fm.sections[1].items.map((d) => d.shape).join('') === 'CAGED', 'C Forms run C-A-G-E-D up the neck: ' + fm.sections[1].items.map((d) => d.shape).join(''));
  ok(fm.sections[1].items.every((d) => !d.warning), 'every Form is a correct C');
  ok(fm.sections[0].items[0].notes.every((n) => [0, 4, 7].includes((OPEN[n.s] + n.f) % 12)), 'Forms neck only has C, E, G');
  ok(fm.title === 'C: the 5 Forms', 'Forms title');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
