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
  [D, 8, '♭6', 'B♭'], [D, 3, '♭3', 'F'], [Gb, 4, '3', 'B♭'], [C, 9, '♭♭7', 'B♭♭'], [C, 2, '9', 'D'], [C, 9, '13', 'A']]) {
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
  ok(b.notes.every((x) => x.f >= b.w0 + 1 && x.f <= b.w0 + 4), `AUG Box ${n}: notes outside the 4 finger frets`);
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
ok(/G7 · (E|A|C|G|D) form · frets .* · notes .* · intervals .*/.test(g7d) && /warnings: none/.test(g7d), `describe G7:\n${g7d}`);
const quizD = GV.describe({ root: 'A', notes: [{ string: 6, fret: 5 }, { string: 4, fret: 7, as: 'quiz' }], links: [{ from: { string: 6, fret: 5 }, to: { string: 4, fret: 7 } }] });
ok(/fret 7 A \(R\) \[quiz\]/.test(quizD) && /: octave/.test(quizD), `describe quiz readback:\n${quizD}`);


console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
