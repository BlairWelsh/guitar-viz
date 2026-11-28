// Run: node tests/theory.test.js
// Checks the music theory: every chord type and scale, in all 12 keys.
const fs = require('fs');
const path = require('path');
const g = {};
new Function('window', fs.readFileSync(path.join(__dirname, '..', 'guitar-viz.js'), 'utf8'))(g);
const GV = g.GV, I = GV._internal, OPEN = I.OPEN;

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
  const boxes = I.scaleBoxes(root, ivs);
  const expected = ivs.length === 7 ? 7 : 5;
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
