/*! guitar-viz v0.1.0 | MIT | Cadence-style guitar diagrams for Claude chats */
(function (global) {
  'use strict';

  var VERSION = '0.1.0';
  var NS = 'http://www.w3.org/2000/svg';
  var OPEN = [40, 45, 50, 55, 59, 64]; // MIDI of open strings, index 0 = low E
  var LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  var IVL = ['R', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
  var REL = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];

  // ---------------------------------------------------------------- theory

  function parseNote(str) {
    var s = String(str).trim().replace(/♭/g, 'b').replace(/♯/g, '#');
    var m = /^([A-Ga-g])([#b]?)(.*)$/.exec(s);
    if (!m) throw new Error('Unknown note "' + str + '"');
    var pc = (LETTER[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
    return { pc: pc, letter: m[1].toUpperCase(), acc: m[2], rest: m[3] };
  }

  function prefersFlat(note, minor) {
    if (note.acc === 'b') return true;
    if (note.acc === '#') return false;
    if (minor) return ['D', 'G', 'C', 'F'].indexOf(note.letter) >= 0;
    return note.letter === 'F';
  }

  function spell(pc, flat) { return (flat ? FLAT : SHARP)[((pc % 12) + 12) % 12]; }

  var QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
    '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10],
    dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], add9: [0, 4, 7, 2],
    '9': [0, 4, 7, 10, 2], '5': [0, 7], mmaj7: [0, 3, 7, 11]
  };
  var QUAL_ALIAS = {
    M: '', maj: '', major: '', min: 'm', minor: 'm', '-': 'm', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7',
    min7: 'm7', '-7': 'm7', 'ø': 'm7b5', 'ø7': 'm7b5', '°': 'dim', '°7': 'dim7', '+': 'aug',
    sus: 'sus4', 'm(maj7)': 'mmaj7', mM7: 'mmaj7', '2': 'sus2', '4': 'sus4'
  };

  function parseChord(name) {
    var parts = String(name).split('/');
    var n = parseNote(parts[0]);
    var q = n.rest.replace(/♭/g, 'b').replace(/\s+/g, '');
    if (!(q in QUAL)) q = QUAL_ALIAS[q];
    if (q === undefined || !(q in QUAL)) throw new Error('Unknown chord type "' + n.rest + '" in ' + name);
    var minor = q === 'm' || q === 'm7' || q === 'm6' || q === 'm7b5' || q === 'mmaj7' || q === 'dim' || q === 'dim7';
    return {
      name: String(name), root: n.pc, quality: q, intervals: QUAL[q],
      pcs: QUAL[q].map(function (i) { return (n.pc + i) % 12; }),
      flat: prefersFlat(n, minor), ext: q === '9' || q === 'add9',
      bass: parts[1] ? parseNote(parts[1]).pc : null
    };
  }

  var OPEN_VOICINGS = {
    C: 'x32010', A: 'x02220', G: '320003', E: '022100', D: 'xx0232',
    Am: 'x02210', Em: '022000', Dm: 'xx0231',
    C7: 'x32310', A7: 'x02020', G7: '320001', E7: '020100', D7: 'xx0212', B7: 'x21202',
    Am7: 'x02010', Em7: '022030', Dm7: 'xx0211',
    Cmaj7: 'x32000', Amaj7: 'x02120', Dmaj7: 'xx0222', Fmaj7: 'xx3210', Gmaj7: '320002', Emaj7: '021100',
    Asus2: 'x02200', Asus4: 'x02230', Dsus2: 'xx0230', Dsus4: 'xx0233', Esus4: '022200',
    C6: 'x32210', A6: 'x02222', D6: 'xx0202', E6: '022120', G6: '320000',
    Cadd9: 'x32030', E5: '022xxx', A5: 'x022xx'
  };

  // Movable shapes: fret offsets from the root fret, per string (low E first). null = muted.
  var SHAPES = {
    E: { root: 0, q: {
      '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0],
      maj7: [0, null, 1, 1, 0, null], sus4: [0, 2, 2, 2, 0, 0], '7sus4': [0, 2, 0, 2, 0, 0],
      '6': [0, null, -1, 1, 0, null], m6: [0, null, -1, 0, 0, null], m7b5: [0, null, 0, 0, -1, null],
      dim7: [0, null, -1, 0, -1, null], mmaj7: [0, 2, 1, 0, 0, 0], '9': [0, null, 0, 1, 0, 2],
      '5': [0, 2, 2, null, null, null] } },
    A: { root: 1, q: {
      '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0],
      maj7: [null, 0, 2, 1, 2, 0], sus2: [null, 0, 2, 2, 0, 0], sus4: [null, 0, 2, 2, 3, 0],
      '7sus4': [null, 0, 2, 0, 3, 0], '6': [null, 0, 2, 2, 2, 2], m6: [null, 0, 2, 2, 1, 2],
      m7b5: [null, 0, 1, 0, 1, null], dim: [null, 0, 1, 2, 1, null], dim7: [null, 0, 1, 2, 1, 2],
      aug: [null, 0, 3, 2, 2, 1], '9': [null, 0, -1, 0, 0, null], add9: [null, 0, 2, 4, 2, 0],
      mmaj7: [null, 0, 2, 1, 1, 0], '5': [null, 0, 2, 2, null, null] } },
    C: { root: 1, q: { '': [null, 0, -1, -3, -2, -3], '7': [null, 0, -1, 0, -2, -3] } },
    G: { root: 0, q: { '': [0, -1, -3, -3, -3, 0], '7': [0, -1, -3, -3, -3, -2] } },
    D: { root: 2, q: {
      '': [null, null, 0, 2, 3, 2], m: [null, null, 0, 2, 3, 1], '7': [null, null, 0, 2, 1, 2],
      maj7: [null, null, 0, 2, 2, 2], m7: [null, null, 0, 2, 1, 1], sus2: [null, null, 0, 2, 3, 0],
      sus4: [null, null, 0, 2, 3, 3] } }
  };

  function parseFrets(f) {
    if (Array.isArray(f)) return f.map(function (x) { return x === null || x === 'x' || x === 'X' ? null : +x; });
    var s = String(f).trim();
    var tokens = /[\s,\-]/.test(s) ? s.split(/[\s,\-]+/) : s.split('');
    if (tokens.length !== 6) throw new Error('Frets "' + f + '" must describe 6 strings, low E first');
    return tokens.map(function (t) { return /^[xX]$/.test(t) ? null : +t; });
  }

  function lowestFret(frets) {
    var pos = frets.filter(function (x) { return x !== null && x > 0; });
    return pos.length ? Math.min.apply(null, pos) : 0;
  }

  function voicing(name, opts) {
    opts = opts || {};
    var c = parseChord(name);
    var key = spell(c.root, c.flat).replace('♭', 'b').replace('♯', '#') + c.quality;
    var cands = [];
    if ((!opts.shape || opts.shape === 'open') && OPEN_VOICINGS[key]) cands.push({ frets: parseFrets(OPEN_VOICINGS[key]), shape: 'open' });
    if (opts.shape !== 'open') {
      Object.keys(SHAPES).forEach(function (sh) {
        if (opts.shape && opts.shape !== sh) return;
        var t = SHAPES[sh], offs = t.q[c.quality];
        if (!offs) return;
        var r = (c.root - OPEN[t.root] % 12 + 120) % 12;
        var minOff = Math.min.apply(null, offs.filter(function (o) { return o !== null; }));
        if (r + minOff < 0) r += 12;
        cands.push({ frets: offs.map(function (o) { return o === null ? null : o + r; }), shape: sh });
      });
    }
    if (!cands.length) throw new Error('No built-in shape for ' + name + (opts.shape ? ' (' + opts.shape + ' shape)' : '') + '. Pass frets instead.');
    var pick;
    if (opts.position != null) {
      pick = cands.slice().sort(function (a, b) {
        return Math.abs(lowestFret(a.frets) - opts.position) - Math.abs(lowestFret(b.frets) - opts.position);
      })[0];
    } else if (opts.shape) {
      pick = cands[0];
    } else {
      var pref = ['open', 'E', 'A'];
      pick = cands.filter(function (x) { return pref.indexOf(x.shape) >= 0; }).sort(function (a, b) {
        if (a.shape === 'open') return -1;
        if (b.shape === 'open') return 1;
        return lowestFret(a.frets) - lowestFret(b.frets);
      })[0] || cands[0];
    }
    return { frets: pick.frets, shape: pick.shape, chord: c };
  }

  function checkVoicing(frets, c) {
    var played = [];
    frets.forEach(function (f, s) { if (f !== null) played.push((OPEN[s] + f) % 12); });
    var extra = played.filter(function (p, i) { return c.pcs.indexOf(p) < 0 && played.indexOf(p) === i; });
    var problems = [];
    if (extra.length) problems.push('has ' + extra.map(function (p) { return spell(p, c.flat); }).join(', ') + ', which ' + (extra.length > 1 ? 'aren\'t' : 'isn\'t') + ' in ' + c.name);
    // Every chord tone must be present except the 5th, which guitarists often drop.
    var missing = c.intervals.filter(function (i) { return i !== 7 && played.indexOf((c.root + i) % 12) < 0; });
    if (missing.length) problems.push('is missing ' + missing.map(function (i) {
      var lab = i === 0 ? 'root' : (c.ext && i === 2 ? '9' : IVL[i]);
      return 'the ' + lab + ' (' + spell(c.root + i, c.flat) + ')';
    }).join(', '));
    return problems.length ? 'This shape ' + problems.join(' and ') + '.' : null;
  }

  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], 'natural minor': [0, 2, 3, 5, 7, 8, 10],
    'major pentatonic': [0, 2, 4, 7, 9], 'minor pentatonic': [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10],
    'major blues': [0, 2, 3, 4, 7, 9], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
    'harmonic minor': [0, 2, 3, 5, 7, 8, 11], 'melodic minor': [0, 2, 3, 5, 7, 9, 11]
  };

  function scaleBoxes(rootPc, ivs) {
    var core = ivs, extras = [];
    if (ivs.length === 6) { // blues: build boxes from the pentatonic, then add the blue note inside each window
      var penta = ivs.indexOf(6) >= 0 ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
      extras = ivs.filter(function (i) { return penta.indexOf(i) < 0; });
      core = penta;
    }
    var nps = core.length === 5 ? 2 : 3, count = core.length;
    var inCore = function (pc) { return core.indexOf((pc - rootPc + 120) % 12) >= 0; };
    var all = [];
    for (var m = 40; m <= 100; m++) if (inCore(m % 12)) all.push(m);
    var starts = [];
    for (var f = 0; f <= 14 && starts.length < count; f++) if (inCore((40 + f) % 12)) starts.push(f);
    // Boxes come back in fret order (as Cadence lists them). rootIndex marks "Box 1": the shape that
    // starts on the root on the low E string, which is how most courses number pentatonic boxes.
    var rootIndex = Math.max(0, starts.findIndex(function (sf) { return (40 + sf) % 12 === rootPc; }));
    var boxes = starts.map(function (sf) {
      var i = all.indexOf(40 + sf), notes = [];
      for (var s = 0; s < 6; s++) for (var k = 0; k < nps; k++) { var mm = all[i++]; notes.push({ s: s, f: mm - OPEN[s] }); }
      // A box starting on the open low E can need "fret -1" after the B-string shift; play it an octave up instead.
      if (notes.some(function (n) { return n.f < 0; })) notes.forEach(function (n) { n.f += 12; });
      if (extras.length) {
        var fr = notes.map(function (n) { return n.f; }), lo = Math.min.apply(null, fr), hi = Math.max.apply(null, fr);
        for (var s2 = 0; s2 < 6; s2++) for (var f2 = lo; f2 <= hi; f2++) {
          var pc = (OPEN[s2] + f2) % 12;
          if (extras.indexOf((pc - rootPc + 120) % 12) >= 0) notes.push({ s: s2, f: f2 });
        }
      }
      return notes;
    });
    var rootBox = boxes[rootIndex];
    var minFret = function (b) { return Math.min.apply(null, b.map(function (n) { return n.f; })); };
    boxes.sort(function (a, b) { return minFret(a) - minFret(b); });
    boxes.rootIndex = boxes.indexOf(rootBox);
    return boxes;
  }

  // ---------------------------------------------------------------- model

  function toStringIndex(v) {
    if (typeof v === 'number') { if (v < 1 || v > 6) throw new Error('string must be 1 (high e) to 6 (low E)'); return 6 - v; }
    var map = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
    if (!(v in map)) throw new Error('Unknown string "' + v + '"');
    return map[v];
  }

  function windowFor(frets, isChord) {
    var pos = frets.filter(function (f) { return f > 0; });
    if (!pos.length) return { start: 1, n: 5 };
    var lo = Math.min.apply(null, pos), hi = Math.max.apply(null, pos);
    // Start at the nut when the shape uses open strings or the 1st fret (Cadence shows these from fret 1).
    var start = frets.indexOf(0) >= 0 || lo <= 1 ? 1 : lo;
    return { start: start, n: Math.max(isChord ? 5 : 5, hi - start + 1) };
  }

  function chordDiagram(item, size) {
    var spec = typeof item === 'string' ? { chord: item } : item;
    var c = parseChord(spec.chord), frets, warning = null;
    if (spec.frets != null) {
      frets = parseFrets(spec.frets);
      warning = checkVoicing(frets, c);
    } else {
      frets = voicing(spec.chord, spec).frets;
    }
    var notes = [], muted = [];
    frets.forEach(function (f, s) { if (f === null) muted.push(s); else notes.push({ s: s, f: f }); });
    var w = windowFor(notes.map(function (n) { return n.f; }), true);
    return {
      kind: 'chord', title: spec.title || c.name, notes: notes, muted: muted, start: w.start, n: w.n,
      root: c.root, flat: c.flat, ext: c.ext, size: size, warning: warning ? c.name + ': ' + warning : null
    };
  }

  function neckDiagram(spec, size) {
    var rootNote = spec.root ? parseNote(spec.root) : null;
    var notes = (spec.notes || []).map(function (n) {
      return { s: toStringIndex(n.string), f: +n.fret, as: n.as || null, label: n.label, answer: n.answer, id: n.id };
    });
    var fr = notes.map(function (n) { return n.f; });
    var nk = spec.neck || {};
    var w = windowFor(fr, false);
    var start = nk.from != null ? Math.max(1, nk.from) : w.start;
    var end = nk.to != null ? nk.to : Math.max(start + 4, Math.max.apply(null, fr.concat([start])));
    return {
      kind: 'neck', title: spec.caption || null, notes: notes, muted: [], start: start, n: end - start + 1,
      root: rootNote ? rootNote.pc : null, flat: rootNote ? prefersFlat(rootNote, false) : !!spec.flats,
      links: spec.links || [], size: size
    };
  }

  function buildModel(spec) {
    var m = { title: spec.title || null, sections: [], playMode: 'run' };
    if (spec.chord) {
      m.sections.push({ items: [chordDiagram(spec, 'large')] });
      m.playMode = 'chords';
      m.defaults = { land: false, lab: 0 };
    } else if (spec.chords) {
      m.sections.push({ items: spec.chords.map(function (c) { return chordDiagram(c, 'box'); }) });
      m.playMode = 'chords';
      m.defaults = { land: false, lab: 0 };
    } else if (spec.scale) {
      var ivs = SCALES[String(spec.scale).toLowerCase()];
      if (!ivs) throw new Error('Unknown scale "' + spec.scale + '". Try: ' + Object.keys(SCALES).join(', '));
      var k = parseNote(spec.key || 'C');
      var minorish = ivs.indexOf(3) >= 0 && ivs.indexOf(4) < 0;
      var flat = prefersFlat(k, minorish);
      var pcSet = ivs.map(function (i) { return (k.pc + i) % 12; });
      var mk = function (notes, size, win, title) {
        return { kind: 'scale', title: title || null, notes: notes, muted: [], start: win.start, n: win.n, root: k.pc, flat: flat, size: size };
      };
      var boxes = scaleBoxes(k.pc, ivs);
      var views = spec.box ? ['box'] : (spec.views || ['caged', 'full']);
      var boxName = ivs.length === 7 ? '3 notes per string' : 'CAGED';
      views.forEach(function (v) {
        if (v === 'box') {
          var b = boxes[(boxes.rootIndex + spec.box - 1) % boxes.length];
          m.sections.push({ items: [mk(b, 'large', windowFor(b.map(function (n) { return n.f; }), false), 'Box ' + spec.box)] });
        } else if (v === 'caged' || v === 'boxes') {
          m.sections.push({ title: boxName, items: boxes.map(function (b) { return mk(b, 'box', windowFor(b.map(function (n) { return n.f; }), false)); }) });
        } else if (v === 'full') {
          var to = spec.to || 12, notes = [];
          for (var s = 0; s < 6; s++) for (var f = 0; f <= to; f++) if (pcSet.indexOf((OPEN[s] + f) % 12) >= 0) notes.push({ s: s, f: f });
          m.sections.push({ title: 'Full', items: [mk(notes, 'full', { start: 1, n: to })] });
        } else throw new Error('Unknown view "' + v + '". Use caged, full or box.');
      });
      if (!spec.title) m.title = spell(k.pc, flat) + ' ' + String(spec.scale).toLowerCase();
      m.defaults = { land: true, lab: 2 };
    } else if (spec.notes) {
      var d = neckDiagram(spec, null);
      m.sections.push({ items: [d] });
      m.defaults = { land: true, lab: d.root !== null ? 2 : 1 };
    } else if (spec.sections) {
      spec.sections.forEach(function (sec) {
        m.sections.push({ title: sec.title, items: sec.items.map(function (it) {
          return it.chord ? chordDiagram(it, 'box') : neckDiagram(it, null);
        }) });
      });
      m.defaults = { land: true, lab: 2 };
    } else {
      throw new Error('Spec needs one of: chord, chords, scale, notes, sections');
    }
    var all = [];
    m.sections.forEach(function (s) { all = all.concat(s.items); });
    if (all.length === 1 && !all[0].size) all[0].size = all[0].n <= 7 ? 'large' : 'full';
    all.forEach(function (d) { if (!d.size) d.size = d.n > 7 ? 'full' : 'box'; });
    if (spec.accidentals === 'flat' || spec.accidentals === 'sharp') all.forEach(function (d) { d.flat = spec.accidentals === 'flat'; });
    m.warnings = all.map(function (d) { return d.warning; }).filter(Boolean);
    m.count = all.length;
    // Interval strip: 12 boxes, R to 7, lit for the intervals the diagrams use. Needs one shared root.
    m.strip = null;
    if (spec.strip) {
      var r0 = all[0] && all[0].root;
      if (r0 == null || !all.every(function (d) { return d.root === r0; })) {
        m.warnings.push('Interval strip needs a root shared by every diagram, so it is hidden.');
      } else {
        var present = {};
        all.forEach(function (d) { d.notes.forEach(function (n) {
          if (n.as === 'quiz' || n.as === 'ghost') return; // don't give quiz answers away
          present[((OPEN[n.s] + n.f) % 12 - r0 + 12) % 12] = true;
        }); });
        m.strip = { root: r0, flat: all[0].flat, present: present };
      }
    }
    return m;
  }

  // ---------------------------------------------------------------- audio

  var SAMPLE_BASE = 'https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@044fab8e1456bfafc5776e86dfd6bb8697149aef/FatBoy/acoustic_guitar_nylon-mp3/';
  var SAMPLE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var A = { ctx: null, bus: null, buf: {}, pending: {}, synth: {}, failed: false };

  function audioInit() {
    if (A.ctx || A.failed) return A.ctx;
    try {
      var ctx = new (global.AudioContext || global.webkitAudioContext)();
      var bus = ctx.createGain();
      var low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 220; low.gain.value = -10;
      var mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 450; mid.Q.value = 0.9; mid.gain.value = 2;
      var hi = ctx.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 5500; hi.gain.value = -4;
      var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
      var conv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      conv.buffer = ir;
      var wet = ctx.createGain(); wet.gain.value = 0.16;
      var master = ctx.createGain(); master.gain.value = 2.2;
      var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
      bus.connect(low).connect(mid).connect(hi).connect(comp);
      comp.connect(master); comp.connect(conv).connect(wet).connect(master);
      master.connect(lim).connect(ctx.destination);
      A.ctx = ctx; A.bus = bus;
    } catch (e) { A.failed = true; }
    return A.ctx;
  }

  function audioLoad(midis) {
    if (!audioInit()) return Promise.resolve(false);
    return Promise.all(midis.map(function (m) {
      if (A.buf[m]) return true;
      if (!A.pending[m]) {
        A.pending[m] = fetch(SAMPLE_BASE + SAMPLE_NAMES[m % 12] + (Math.floor(m / 12) - 1) + '.mp3')
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(function (b) { return A.ctx.decodeAudioData(b); })
          .then(function (b) { A.buf[m] = b; return true; })
          .catch(function () { return false; });
      }
      return A.pending[m];
    })).then(function (rs) { return rs.every(Boolean); });
  }

  function synthBuffer(m) {
    if (A.synth[m]) return A.synth[m];
    var ctx = A.ctx, sr = ctx.sampleRate, f = 440 * Math.pow(2, (m - 69) / 12), len = Math.floor(sr * 2.6), P = Math.round(sr / f);
    var b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(P);
    for (var i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
    for (var j = 0, k = 0; j < len; j++) { var nx = (k + 1) % P, v = ring[k]; ring[k] = 0.4985 * (v + ring[nx]); d[j] = v; k = nx; }
    return (A.synth[m] = b);
  }

  function pluck(m, when, vel, dur, live) {
    if (!audioInit()) return false;
    var ctx = A.ctx;
    if (ctx.state === 'suspended') ctx.resume();
    var b = A.buf[m], src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + 0.03 + when;
    src.buffer = b || synthBuffer(m);
    var v = b ? vel : 0.28 * vel;
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + dur - 0.5); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(g).connect(A.bus); src.start(t); src.stop(t + dur);
    if (live) live.push({ src: src, g: g });
    return true;
  }

  // ---------------------------------------------------------------- styles

  var CSS = [
    '.gv{--gv-fg:#2B2925;--gv-ink:#FAF8F3;--gv-tc:#B4664A;--gv-cr:#FBF3EC;--gv-pill:rgba(0,0,0,.06);--gv-off:rgba(0,0,0,.06);--gv-muted:#8a8780;--gv-danger:#A32D2D;--gv-font:var(--font-sans,-apple-system,system-ui,sans-serif);display:block;width:100%}',
    '[data-mode="dark"] .gv,.gv[data-theme="dark"]{--gv-fg:#E8DFCF;--gv-ink:#141312;--gv-pill:rgba(255,255,255,.07);--gv-off:rgba(255,255,255,.07);--gv-muted:#9c9a92;--gv-danger:#F09595}',
    '@media (prefers-color-scheme:dark){:root:not([data-mode="light"]) .gv:not([data-theme="light"]){--gv-fg:#E8DFCF;--gv-ink:#141312;--gv-pill:rgba(255,255,255,.07);--gv-off:rgba(255,255,255,.07);--gv-muted:#9c9a92;--gv-danger:#F09595}}',
    '@media (prefers-reduced-motion:no-preference){.gv .gv-sq{transition:fill .3s ease}}',
    '.gv svg{display:block;width:100%;height:auto;overflow:visible}',
    '.gv .gv-btn,.gv .gv-dot,.gv .gv-hit{cursor:pointer;outline:none}',
    '.gv .gv-btn:focus-visible .gv-ring,.gv .gv-hit:focus-visible{stroke:var(--gv-tc);stroke-width:2}',
    '@media (prefers-reduced-motion:no-preference){.gv .gv-dot,.gv .gv-cap{transition:fill .3s ease,stroke .2s ease}.gv .gv-lbl{transition:opacity .2s ease}.gv .gv-ring,.gv .gv-fillc,.gv .gv-ic,.gv .gv-tl{transition:fill .25s ease,stroke .25s ease,opacity .2s ease,transform .3s cubic-bezier(.65,0,.35,1)}}'
  ].join('\n');

  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('gv-style')) return;
    var st = document.createElement('style'); st.id = 'gv-style'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- render

  var SZ = {
    large: { SS: 30, FS: 38, r: 12.5, fs: 12, num: 15 },
    box: { SS: 18, FS: 26, r: 8.5, fs: 11, num: 12 },
    full: { SS: 22, FS: 42, r: 9.5, fs: 11, num: 13 }
  };
  var FG = 'var(--gv-fg)';
  var TOOL_W = 60, VB_W = 680;

  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  var ICONS = {
    play: '<circle cx="24" cy="24" r="22.5" style="fill:transparent;stroke:var(--gv-fg)" stroke-width="2.2"/><path d="M26.5 12.5V31.2C26.5 34.4 23.4 36.4 19.9 35.6C16.6 34.8 14.9 32 16.2 29.6C17.5 27.3 21 26.3 23.9 27.4V12.5H24.8C25.6 16.5 31.8 17.6 31.2 24.2C30.4 21.4 28.2 20.1 26.5 19.8Z" style="fill:var(--gv-fg)"/>',
    root: '<circle class="gv-ring" cx="24" cy="24" r="22.5" stroke-width="2.2"/><path class="gv-ic" d="M24 10L31 18.5H28L33.5 25.5H29.5L35.5 33H12.5L18.5 25.5H14.5L20 18.5H17Z" stroke-width="2.2" stroke-linejoin="round"/><rect class="gv-ic" x="22" y="33" width="4" height="5" rx="1" stroke-width="2.2"/>',
    labels: '<circle class="gv-ring" cx="24" cy="24" r="22.5" stroke-width="2.2"/><rect class="gv-fillc" x="15" y="15" width="18" height="18" rx="3.5" stroke-width="2.2"/><text class="gv-tl gv-labtxt" x="24" y="24.5" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="500" style="font-family:var(--gv-font)">A</text><line class="gv-tl gv-slash" x1="9" y1="9" x2="39" y2="39" stroke-width="2.2" stroke-linecap="round"/>',
    orient: '<circle cx="24" cy="24" r="22.5" style="fill:var(--gv-tc);stroke:var(--gv-tc)" stroke-width="2.2"/><rect class="gv-ic gv-phone" x="18" y="13" width="12" height="22" rx="2.5" style="fill:none;stroke:var(--gv-cr);transform-box:fill-box;transform-origin:center" stroke-width="2.6"/>'
  };

  function render(target, spec) {
    injectCSS();
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) throw new Error('guitar-viz: target not found');
    host.classList.add('gv');
    host.innerHTML = '';
    var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var model;
    try { model = buildModel(spec || {}); } catch (err) {
      host.innerHTML = '<div style="font:13px var(--gv-font);color:var(--gv-danger);padding:8px 0">guitar-viz: ' + String(err.message).replace(/</g, '&lt;') + '</div>';
      if (global.console) console.error('guitar-viz:', err);
      return null;
    }
    var toolbar = spec.toolbar !== false;
    var AW = toolbar ? VB_W - TOOL_W - 28 : VB_W;
    var st = {
      root: spec.highlightRoot !== false,
      lab: { off: 0, notes: 1, intervals: 2 }[spec.labels] != null ? { off: 0, notes: 1, intervals: 2 }[spec.labels] : model.strip ? 2 : model.defaults.lab,
      land: spec.orientation ? spec.orientation === 'landscape' : model.defaults.land
    };
    var svg = el('svg', { viewBox: '0 0 680 200', role: 'img' }, host);
    el('title', {}, svg, model.title || 'Guitar diagram');
    var layer = el('g', {}, svg);
    var tools = el('g', {}, svg);
    var status = null;
    var dots = [], recs = [], timers = [], live = [], strip = [];

    function sz(d) {
      var z = SZ[d.size];
      if (d.size === 'full') { var fs = Math.min(z.FS, Math.floor((AW - 44) / d.n)); return { SS: z.SS, FS: fs, r: Math.min(z.r, fs * 0.36), fs: z.fs, num: z.num }; }
      return z;
    }
    function measure(d) {
      var z = sz(d), cap = d.title ? 24 : 0, L = st.land, large = d.size === 'large';
      if (L) return { w: 30 + d.n * z.FS + z.r + 2, h: cap + z.r + 2 + 5 * z.SS + z.r + 20 };
      return { w: (large ? 44 : 34) + 5 * z.SS + z.r + 2, h: cap + 28 + d.n * z.FS + 8 };
    }

    function pos(d, z, gx, gy, s, f) {
      var L = st.land, open = f === 0;
      if (L) return [open ? gx - 15 : gx + (f - d.start + 0.5) * z.FS, gy + (5 - s) * z.SS];
      return [gx + s * z.SS, open ? gy - 15 : gy + (f - d.start + 0.5) * z.FS];
    }

    function drawDiagram(d, ox, oy) {
      var z = sz(d), L = st.land, large = d.size === 'large', cap = d.title ? 24 : 0;
      var g = el('g', { 'class': 'gv-diagram' }, layer);
      var gx = L ? ox + 30 : ox + (large ? 44 : 34);
      var gy = L ? oy + cap + z.r + 2 : oy + cap + 28;
      var W = L ? d.n * z.FS : 5 * z.SS, H = L ? 5 * z.SS : d.n * z.FS;
      var capEl = null;
      if (d.title) capEl = el('text', { 'class': 'gv-cap', x: gx + W / 2, y: oy + 9, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 14, style: 'fill:var(--gv-fg);font-family:var(--gv-font)' }, layer, d.title);
      var hit = el('rect', { 'class': 'gv-hit', x: gx - 4, y: gy - 4, width: W + 8, height: H + 8, fill: 'transparent', tabindex: 0, role: 'button', 'aria-label': 'Play ' + (d.title || 'this shape') }, g);
      var line = function (x1, y1, x2, y2) { el('line', { x1: x1, y1: y1, x2: x2, y2: y2, style: 'stroke:' + FG, 'stroke-width': large ? 1.25 : 1.1 }, g); };
      for (var s = 0; s < 6; s++) L ? line(gx, gy + s * z.SS, gx + W, gy + s * z.SS) : line(gx + s * z.SS, gy, gx + s * z.SS, gy + H);
      for (var i = 0; i <= d.n; i++) L ? line(gx + i * z.FS, gy, gx + i * z.FS, gy + H) : line(gx, gy + i * z.FS, gx + W, gy + i * z.FS);
      if (d.start === 1) L ? line(gx + 4, gy, gx + 4, gy + H) : line(gx, gy + 4, gx + W, gy + 4);
      var texts = [];
      var numCount = large ? d.n : 1;
      for (var k = 0; k < numCount; k++) {
        var nx = L ? gx + (k + 0.5) * z.FS : gx - (large ? 26 : 18), ny = L ? gy + H + z.r + 10 : gy + (k + 0.5) * z.FS;
        texts.push(el('text', { x: nx, y: ny, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': z.num, style: 'fill:var(--gv-fg);font-family:var(--gv-font)' }, g, d.start + k));
      }
      d.muted.forEach(function (s) {
        var p = pos(d, z, gx, gy, s, 0), r = z.r * 0.52;
        el('path', { d: 'M' + (p[0] - r) + ' ' + (p[1] - r) + 'L' + (p[0] + r) + ' ' + (p[1] + r) + 'M' + (p[0] + r) + ' ' + (p[1] - r) + 'L' + (p[0] - r) + ' ' + (p[1] + r), style: 'stroke:' + FG + ';fill:none', 'stroke-width': 1.25 }, g);
      });
      var byId = {}, mine = [];
      (d.links || []).forEach(function (lk) {
        var a = lk.from, b = lk.to;
        var pa = pos(d, z, gx, gy, toStringIndex(a.string), +a.fret), pb = pos(d, z, gx, gy, toStringIndex(b.string), +b.fret);
        el('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1], style: 'stroke:var(--gv-tc)', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.85 }, g);
        var label = lk.label;
        if (label === undefined) {
          var ma = OPEN[toStringIndex(a.string)] + +a.fret, mb = OPEN[toStringIndex(b.string)] + +b.fret;
          label = REL[((mb - ma) % 12 + 12) % 12];
        }
        if (label) {
          // Sit the label just beyond the target note, continuing the line's direction, so labels
          // for several links from one note never stack on top of each other.
          var lw = String(label).length * 6.4 + 12;
          var dx = pb[0] - pa[0], dy = pb[1] - pa[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
          var reach = z.r + 6 + Math.abs(dx / dl) * lw / 2 + Math.abs(dy / dl) * 10;
          var mx = pb[0] + dx / dl * reach, my = pb[1] + dy / dl * reach;
          var lg = el('g', {}, g);
          el('rect', { x: mx - lw / 2, y: my - 10, width: lw, height: 20, rx: 10, style: 'fill:var(--gv-tc)' }, lg);
          texts.push(el('text', { x: mx, y: my + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 11, style: 'fill:var(--gv-cr);font-family:var(--gv-font)' }, lg, label));
          lg.__late = true;
        }
      });
      d.notes.forEach(function (n) {
        var midi = OPEN[n.s] + n.f, pc = midi % 12, open = n.f === 0;
        var p = pos(d, z, gx, gy, n.s, n.f);
        var c = el('circle', { 'class': 'gv-dot', cx: p[0], cy: p[1], r: open ? z.r - 1 : z.r, 'stroke-width': 1.25, style: 'transform-box:fill-box;transform-origin:center' }, g);
        var t = el('text', { 'class': 'gv-lbl', x: p[0], y: p[1] + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': z.fs, style: 'font-family:var(--gv-font);pointer-events:none;transform-box:fill-box;transform-origin:center' }, g);
        texts.push(t);
        var o = { c: c, t: t, d: d, s: n.s, f: n.f, midi: midi, pc: pc, open: open, as: n.as, label: n.label, answer: n.answer, revealed: false };
        dots.push(o); mine.push(o); if (n.id) byId[n.id] = o;
        c.addEventListener('click', function (e) {
          e.stopPropagation();
          if (o.as === 'quiz' && !o.revealed) { o.revealed = true; paint(true, o); }
          pluck(midi, 0, 0.85, 2, null); pulse(o, 0);
        });
      });
      Array.prototype.slice.call(g.children).forEach(function (ch) { if (ch.__late) g.appendChild(ch); });
      var rec = { d: d, g: g, cap: capEl, mine: mine, texts: texts, cx: gx + W / 2, cy: gy + H / 2 };
      recs.push(rec);
      var go = function () { model.playMode === 'chords' ? playChord(rec, 0, true) : playRun(rec); };
      hit.addEventListener('click', go);
      hit.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }

    function build() {
      stop();
      layer.innerHTML = ''; dots = []; recs = [];
      var y = 4;
      if (model.title) { el('text', { x: AW / 2, y: y + 10, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 16, style: 'fill:var(--gv-fg);font-family:var(--gv-font)' }, layer, model.title); y += 34; }
      strip = [];
      if (model.strip) {
        var S = 26, SG = 4, x0 = (AW - (12 * S + 11 * SG)) / 2;
        for (var i = 0; i < 12; i++) (function (i) {
          var sx = x0 + i * (S + SG);
          var g = el('g', { 'class': 'gv-btn', role: 'button', tabindex: 0, 'aria-label': 'Play the ' + REL[i] + ' from the root', style: 'transform-box:fill-box;transform-origin:center' }, layer);
          var rect = el('rect', { 'class': 'gv-sq', x: sx, y: y, width: S, height: S, rx: 5 }, g);
          var t = el('text', { x: sx + S / 2, y: y + S / 2 + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, style: 'font-family:var(--gv-font);pointer-events:none' }, g);
          strip.push({ rect: rect, t: t, i: i });
          var go = function () { if (!reduce) g.animate([{ transform: 'scale(1)' }, { transform: 'scale(.86)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); playInterval(i); };
          g.addEventListener('click', go);
          g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        })(i);
        y += S + 20;
      }
      model.sections.forEach(function (sec) {
        if (sec.title) { el('text', { x: AW / 2, y: y + 9, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 14, style: 'fill:var(--gv-muted);font-family:var(--gv-font)' }, layer, sec.title); y += 30; }
        var gap = st.land ? 22 : 16, rows = [], row = [], rw = 0;
        sec.items.forEach(function (d) {
          var m = measure(d);
          if (row.length && rw + gap + m.w > AW) { rows.push({ items: row, w: rw }); row = []; rw = 0; }
          rw += (row.length ? gap : 0) + m.w; row.push({ d: d, m: m });
        });
        if (row.length) rows.push({ items: row, w: rw });
        rows.forEach(function (r) {
          var x = Math.max(0, (AW - r.w) / 2), h = 0;
          r.items.forEach(function (it) { drawDiagram(it.d, x, y); x += it.m.w + gap; h = Math.max(h, it.m.h); });
          y += h + 14;
        });
        y += 10;
      });
      model.warnings.forEach(function (w) {
        el('text', { x: AW / 2, y: y + 6, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, style: 'fill:var(--gv-danger);font-family:var(--gv-font)' }, layer, '⚠ ' + w);
        y += 20;
      });
      svg.setAttribute('viewBox', '0 0 ' + VB_W + ' ' + Math.ceil(Math.max(y, toolbar ? 186 : 0)));
      paint(false);
    }

    function label(o) {
      if (o.as === 'quiz') return o.revealed ? (o.answer != null ? o.answer : spell(o.pc, o.d.flat)) : '?';
      if (o.label != null) return o.label;
      if (st.lab === 1) return spell(o.pc, o.d.flat);
      if (st.lab === 2 && o.d.root !== null) {
        var iv = (o.pc - o.d.root + 12) % 12;
        return o.d.ext && iv === 2 ? '9' : IVL[iv];
      }
      return '';
    }

    function paint(pop, only) {
      dots.forEach(function (o) {
        if (only && o !== only) return;
        var isRoot = o.as === 'root' || (!o.as && o.d.root !== null && o.pc === o.d.root);
        var tc = (st.root && isRoot) || o.as === 'accent' || (o.as === 'quiz' && o.revealed);
        var c = o.c.style, t = o.t.style;
        if (o.as === 'ghost') { c.fill = 'transparent'; c.stroke = FG; c.opacity = 0.45; t.fill = FG; t.opacity = 0.6; }
        else if (o.open && o.as !== 'quiz') { c.fill = 'transparent'; c.stroke = FG; c.opacity = 1; t.fill = FG; }
        else { c.fill = tc ? 'var(--gv-tc)' : FG; c.stroke = 'none'; c.opacity = 1; t.fill = tc ? 'var(--gv-cr)' : 'var(--gv-ink)'; }
        var lb = label(o);
        if (lb) {
          o.t.textContent = lb; if (o.as !== 'ghost') t.opacity = 1;
          if (pop && !reduce) o.t.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
        } else t.opacity = 0;
      });
      if (!only) strip.forEach(function (q) {
        var sp = model.strip, isRoot = q.i === 0, lit = isRoot || sp.present[q.i], tc = isRoot && st.root;
        q.rect.style.fill = tc ? 'var(--gv-tc)' : lit ? FG : 'var(--gv-off)';
        q.t.style.fill = tc ? 'var(--gv-cr)' : lit ? 'var(--gv-ink)' : 'var(--gv-muted)';
        q.t.style.opacity = lit ? 1 : 0.7;
        q.t.textContent = st.lab === 1 ? spell(sp.root + q.i, sp.flat) : st.lab === 2 ? IVL[q.i] : '';
      });
      if (!toolbar) return;
      var R = tools.querySelector('[data-k="root"]'), rr = R.querySelector('.gv-ring');
      rr.style.fill = st.root ? 'var(--gv-tc)' : 'transparent'; rr.style.stroke = st.root ? 'var(--gv-tc)' : FG;
      R.setAttribute('aria-pressed', st.root);
      Array.prototype.forEach.call(R.querySelectorAll('.gv-ic'), function (e) { e.style.fill = st.root ? 'var(--gv-cr)' : 'none'; e.style.stroke = st.root ? 'var(--gv-cr)' : FG; });
      var Lb = tools.querySelector('[data-k="labels"]'), on = st.lab > 0, lr = Lb.querySelector('.gv-ring'), sq = Lb.querySelector('.gv-fillc');
      lr.style.fill = on ? 'var(--gv-tc)' : 'transparent'; lr.style.stroke = on ? 'var(--gv-tc)' : FG;
      sq.style.fill = on ? 'var(--gv-cr)' : 'none'; sq.style.stroke = on ? 'var(--gv-cr)' : FG;
      var lt = Lb.querySelector('.gv-labtxt'); lt.textContent = st.lab === 2 ? '1' : 'A'; lt.style.fill = on ? 'var(--gv-tc)' : FG;
      var sl = Lb.querySelector('.gv-slash'); sl.style.stroke = FG; sl.style.opacity = on ? 0 : 1;
      Lb.setAttribute('aria-label', 'Labels: ' + ['off', 'notes', 'intervals'][st.lab]);
      tools.querySelector('.gv-phone').style.transform = st.land ? 'rotate(-90deg)' : 'none';
    }

    function pulse(o, delay) {
      if (reduce) return;
      o.c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 270, delay: delay, easing: 'ease-out' });
    }
    function ring(o, ms) {
      timers.push(setTimeout(function () { o.c.style.stroke = 'var(--gv-tc)'; o.c.style.strokeWidth = 2.5; }, ms));
      timers.push(setTimeout(function () { o.c.style.strokeWidth = 1.25; paint(false, o); }, ms + 240));
    }
    function stop() {
      timers.forEach(clearTimeout); timers = [];
      if (A.ctx) live.forEach(function (x) { try { x.g.gain.cancelScheduledValues(A.ctx.currentTime); x.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.03); x.src.stop(A.ctx.currentTime + 0.2); } catch (e) { } });
      live = [];
      dots.forEach(function (o) { o.c.style.strokeWidth = 1.25; paint(false, o); });
      recs.forEach(function (r) { if (r.cap) r.cap.style.fill = 'var(--gv-fg)'; });
    }
    function playChord(rec, when, fresh) {
      if (fresh) stop();
      var t = when;
      rec.mine.slice().sort(function (a, b) { return a.s - b.s; }).forEach(function (o, i) {
        pluck(o.midi, t, 0.62 + Math.random() * 0.1 - i * 0.02, 3, live); pulse(o, t * 1000); t += 0.028 + Math.random() * 0.012;
      });
      if (rec.cap) {
        timers.push(setTimeout(function () { rec.cap.style.fill = 'var(--gv-tc)'; }, when * 1000));
        timers.push(setTimeout(function () { rec.cap.style.fill = 'var(--gv-fg)'; }, when * 1000 + 1100));
      }
    }
    function playRun(rec) {
      stop();
      rec.mine.slice().sort(function (a, b) { return a.s - b.s || a.f - b.f; }).forEach(function (o, i) {
        var ms = i * 170; pluck(o.midi, ms / 1000, 0.8, 1.8, live); pulse(o, ms); ring(o, ms);
      });
    }
    // Strip tap: root then the interval (so you hear the distance), and every matching dot lights up.
    function playInterval(i) {
      stop();
      var root = 48 + model.strip.root;
      pluck(root, 0, 0.8, 1.8, live);
      if (i > 0) pluck(root + i, 0.4, 0.8, 1.8, live);
      dots.forEach(function (o) {
        if (o.as === 'quiz' && !o.revealed) return;
        if ((o.pc - model.strip.root + 12) % 12 === i) { pulse(o, 400); ring(o, 400); }
      });
    }
    function playAll() {
      if (!recs.length) return;
      if (model.playMode === 'chords') { stop(); recs.forEach(function (r, i) { playChord(r, i * 1.3, false); }); }
      else playRun(recs[0]);
    }

    // Redraws run on timers, not animation 'finish' events: those never fire while the page is
    // hidden or off-screen, which would leave the toolbar and the diagram out of step.
    var flipToken = 0;
    function flip() {
      st.land = !st.land;
      var tk = ++flipToken;
      if (reduce) { build(); return; }
      if (recs.length === 1) {
        var r = recs[0], dir = st.land ? -90 : 90, opts = { duration: 380, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' };
        r.g.style.transformBox = 'view-box'; r.g.style.transformOrigin = r.cx + 'px ' + r.cy + 'px';
        r.g.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + dir + 'deg)' }], opts);
        r.texts.forEach(function (t) { t.style.transformBox = 'fill-box'; t.style.transformOrigin = 'center'; t.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + (-dir) + 'deg)' }], opts); });
        setTimeout(function () { if (tk === flipToken) build(); }, 390);
      } else {
        layer.style.transformBox = 'view-box'; layer.style.transformOrigin = (AW / 2) + 'px 120px';
        layer.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
        setTimeout(function () {
          if (tk !== flipToken) return;
          layer.getAnimations().forEach(function (an) { an.cancel(); });
          build();
          layer.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
        }, 150);
      }
      paint(false);
    }

    if (toolbar) {
      var tx = VB_W - TOOL_W + 7;
      el('rect', { x: tx, y: 6, width: 36, height: 144, rx: 18, style: 'fill:var(--bg-neutral,var(--gv-pill))' }, tools);
      [['play', 'Play'], ['root', 'Highlight roots'], ['labels', 'Labels'], ['orient', 'Switch orientation']].forEach(function (b, i) {
        var outer = el('g', { transform: 'translate(' + (tx + 4) + ' ' + (10 + i * 36) + ') scale(0.5833)' }, tools);
        var g = el('g', { 'class': 'gv-btn', 'data-k': b[0], role: 'button', tabindex: 0, 'aria-label': b[1], style: 'transform-box:fill-box;transform-origin:center' }, outer);
        g.innerHTML = ICONS[b[0]];
        var act = { play: playAll, root: function () { st.root = !st.root; paint(false); }, labels: function () { st.lab = (st.lab + 1) % 3; paint(true); }, orient: flip }[b[0]];
        var go = function () { if (!reduce) g.animate([{ transform: 'scale(1)' }, { transform: 'scale(.84)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); act(); };
        g.addEventListener('click', go);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      status = el('text', { x: tx + 18, y: 166, 'text-anchor': 'middle', 'font-size': 11, style: 'fill:var(--gv-muted);font-family:var(--gv-font)' }, tools);
    }

    build();

    if (spec.audio !== false) {
      var need = {};
      model.sections.forEach(function (s) { s.items.forEach(function (d) { d.notes.forEach(function (n) { need[OPEN[n.s] + n.f] = 1; }); }); });
      if (model.strip) for (var si = 0; si < 12; si++) need[48 + model.strip.root + si] = 1;
      if (status) status.textContent = 'Loading…';
      audioLoad(Object.keys(need).map(Number)).then(function (ok) { if (status) status.textContent = A.failed ? 'No audio' : ok ? '' : 'Synth sound'; });
    }

    return {
      element: host, model: model,
      play: playAll, stop: stop,
      set: function (s) {
        if ('labels' in s) st.lab = { off: 0, notes: 1, intervals: 2 }[s.labels];
        if ('highlightRoot' in s) st.root = !!s.highlightRoot;
        if ('orientation' in s && (s.orientation === 'landscape') !== st.land) { st.land = !st.land; build(); }
        paint(false);
      }
    };
  }

  global.GV = {
    version: VERSION, render: render,
    voicing: function (name, opts) { var v = voicing(name, opts); return { frets: v.frets, shape: v.shape }; },
    parseChord: parseChord, checkVoicing: function (frets, name) { return checkVoicing(parseFrets(frets), parseChord(name)); },
    scales: Object.keys(SCALES), chordTypes: Object.keys(QUAL),
    // For tests only; not part of the public API.
    _internal: { buildModel: buildModel, scaleBoxes: scaleBoxes, SCALES: SCALES, SHAPES: SHAPES, OPEN_VOICINGS: OPEN_VOICINGS, OPEN: OPEN, parseFrets: parseFrets }
  };
})(typeof window !== 'undefined' ? window : this);
