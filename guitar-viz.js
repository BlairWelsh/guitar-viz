/*! guitar-viz v0.3.6 | MIT | Cadence-style guitar diagrams for Claude chats */
(function (global) {
  'use strict';

  var VERSION = '0.3.6';
  var NS = 'http://www.w3.org/2000/svg';
  var OPEN = [40, 45, 50, 55, 59, 64]; // MIDI of open strings, index 0 = low E
  var STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
  var LETTERS = 'CDEFGAB';
  var LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  // Interval names by semitone, root written "1". Context (ivNames) swaps ♭5/♯4, ♭6/♯5 and extensions.
  var IV_BASE = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
  var REL = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];
  var REL_COMPOUND = ['octave', 'minor 9th', 'major 9th', 'minor 10th', 'major 10th', 'perfect 11th', 'augmented 11th', 'perfect 12th', 'minor 13th', 'major 13th', 'minor 14th', 'major 14th'];

  // ---------------------------------------------------------------- notes and intervals

  function parseNote(str) {
    var s = String(str).trim().replace(/♭/g, 'b').replace(/♯/g, '#');
    var m = /^([A-Ga-g])(##|bb|#|b)?(.*)$/.exec(s);
    if (!m) throw new Error('Unknown note "' + str + '"');
    var letter = m[1].toUpperCase(), acc = m[2] || '';
    var shift = { '': 0, '#': 1, '##': 2, b: -1, bb: -2 }[acc];
    return { pc: (LETTER[letter] + shift + 12) % 12, letter: letter, acc: acc, rest: m[3] };
  }

  function prefersFlat(note, minor) {
    if (note.acc[0] === 'b') return true;
    if (note.acc[0] === '#') return false;
    if (minor) return ['D', 'G', 'C', 'F'].indexOf(note.letter) >= 0;
    return note.letter === 'F';
  }

  function spell(pc, flat) { return (flat ? FLAT : SHARP)[((pc % 12) + 12) % 12]; }

  // 'Bbm7b5' → 'B♭m7♭5' for display (accidentals in the root and the quality).
  function prettyName(name) {
    var m = /^([A-G])(##|bb|#|b)?(.*)$/.exec(String(name));
    if (!m) return name;
    var acc = (m[2] || '').replace('##', '𝄪').replace('bb', '𝄫').replace(/b/g, '♭').replace(/#/g, '♯');
    return m[1] + acc + m[3].replace(/b(?=\d)/g, '♭').replace(/#(?=\d)/g, '♯')
      .replace(/\/([A-G])(##|bb|#|b)?$/, function (_, l, a) { return '/' + l + (a || '').replace('##', '𝄪').replace('bb', '𝄫').replace('b', '♭').replace('#', '♯'); });
  }

  // Spell a note from the root's letter and the interval's degree, so the ♭7 of C is B♭ (never A♯)
  // and the 3rd of F♯ is A♯ (never B♭).
  // Double accidentals use the single glyphs 𝄪 / 𝄫; with `simple` (chord tones) they're spelt enharmonically
  // instead for altered extensions and the ♭♭7 (E7♯9's ♯9 is G, Cdim7's ♭♭7 is A), as chord charts write them.
  function spellIv(rootNote, semis, name, simple) {
    var deg = parseInt(String(name).replace(/[♭♯]/g, ''), 10);
    if (!deg) return spell(rootNote.pc + semis, rootNote.acc === 'b');
    var letter = LETTERS[(LETTERS.indexOf(rootNote.letter) + (deg - 1)) % 7];
    var target = ((rootNote.pc + semis) % 12 + 12) % 12;
    var d = ((target - LETTER[letter]) % 12 + 12) % 12;
    if (d > 6) d -= 12;
    if (simple && (d === 2 || d === -2) && /9|11|13|♭♭7/.test(name)) return spell(target, d < 0 || rootNote.acc === 'b');
    var acc = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[d];
    return acc === undefined ? spell(target, rootNote.acc === 'b') : letter + acc;
  }

  // Context-aware interval names: ♯4 when the 5 is also there, ♭5 when it replaces it (AUG course rule);
  // ♯5 when a major 3rd has no 5; chord extensions named as 9/11/13.
  function ivNames(set, quality, scaleName) {
    var n = IV_BASE.slice();
    var has = function (x) { return set && set.indexOf(x) >= 0; };
    if (set) {
      if (has(6)) n[6] = has(7) || /lydian/.test(scaleName || '') ? '♯4' : '♭5';
      if (has(8)) n[8] = !has(7) && has(4) ? '♯5' : '♭6';
    }
    var ext = quality && CHORD_LABELS[quality];
    if (ext) for (var k in ext) n[k] = ext[k];
    return n;
  }

  function relName(semis) {
    semis = Math.abs(semis);
    if (semis < 12) return REL[semis];
    if (semis < 24) return REL_COMPOUND[semis - 12];
    if (semis === 24) return 'two octaves';
    return relName(semis - 12) + ' + octave';
  }

  // Scale degree (1-7) of an interval name: '♭3' → 3, '9' → 2, '13' → 6, '8' → 1.
  function degreeOf(name) {
    var n = parseInt(String(name).replace(/[♭♯]/g, ''), 10);
    return n ? ((n - 1) % 7) + 1 : 1;
  }

  // Interval written as text ('5', 'b3', '♯4', '8', '9', 'R') → semitones above the root.
  function parseInterval(label) {
    var s = String(label).trim().replace(/b/g, '♭').replace(/#/g, '♯');
    if (/^(R|root|1)$/i.test(s)) return { semis: 0, label: '1' };
    var m = /^([♭♯]*)(\d+)$/.exec(s);
    if (!m || +m[2] < 1) throw new Error('Unknown interval "' + label + '". Use e.g. 5, ♭3, ♯4, 8, 9');
    var deg = +m[2], acc = 0;
    for (var i = 0; i < m[1].length; i++) acc += m[1][i] === '♭' ? -1 : 1;
    return { semis: [0, 2, 4, 5, 7, 9, 11][(deg - 1) % 7] + 12 * Math.floor((deg - 1) / 7) + acc, label: m[1] + deg };
  }

  // Scotty's degree colours (rainbow order: 1 red … 7 violet), muted to sit with the theme.
  // [fill, text] per degree, light then dark. Root keeps the theme terracotta.
  var DEGREE_COLOURS = {
    light: [['#B4664A', '#FBF3EC'], ['#C7843A', '#2B2925'], ['#D9B44A', '#2B2925'], ['#7E9C6B', '#2B2925'], ['#86B9DB', '#2B2925'], ['#4A5C8C', '#FBF3EC'], ['#6E5799', '#FBF3EC']],
    dark: [['#B4664A', '#FBF3EC'], ['#D99A50', '#141312'], ['#E3C25C', '#141312'], ['#93B07F', '#141312'], ['#A6D2EE', '#141312'], ['#6A7DB3', '#141312'], ['#A08BCB', '#141312']]
  };
  function degreeVars(mode) {
    return DEGREE_COLOURS[mode].map(function (c, i) { return '--gv-d' + (i + 1) + ':' + c[0] + ';--gv-t' + (i + 1) + ':' + c[1]; }).join(';');
  }

  // ---------------------------------------------------------------- chords

  // Semitones above the root. Extensions are folded into one octave (9 = 2, 11 = 5, 13 = 9).
  var QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
    '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10],
    dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], add9: [0, 4, 7, 2],
    '9': [0, 4, 7, 10, 2], '5': [0, 7], mmaj7: [0, 3, 7, 11],
    m9: [0, 3, 7, 10, 2], maj9: [0, 4, 7, 11, 2], '6/9': [0, 4, 7, 9, 2], 'm6/9': [0, 3, 7, 9, 2],
    '11': [0, 4, 7, 10, 2, 5], m11: [0, 3, 7, 10, 2, 5], '13': [0, 4, 7, 10, 2, 5, 9], m13: [0, 3, 7, 10, 2, 5, 9],
    '7#9': [0, 4, 7, 10, 3], '7b9': [0, 4, 7, 10, 1], '7#5': [0, 4, 8, 10], '7b5': [0, 4, 6, 10],
    '9#5': [0, 4, 8, 10, 2], '9b5': [0, 4, 6, 10, 2], mmaj9: [0, 3, 7, 11, 2], '13b9': [0, 4, 7, 10, 1, 5, 9]
  };
  // Optional tones per the course chord list (p.55). The 5 is always optional, except in a power chord.
  var OPTIONAL = { '11': [4], m11: [2], '13': [2, 5], m13: [2, 5], '13b9': [5] };
  var CHORD_LABELS = {
    add9: { 2: '9' }, '9': { 2: '9' }, m9: { 2: '9' }, maj9: { 2: '9' }, '6/9': { 2: '9' }, 'm6/9': { 2: '9' },
    '9#5': { 2: '9' }, '9b5': { 2: '9' }, mmaj9: { 2: '9' },
    '11': { 2: '9', 5: '11' }, m11: { 2: '9', 5: '11' },
    '13': { 2: '9', 5: '11', 9: '13' }, m13: { 2: '9', 5: '11', 9: '13' }, '13b9': { 1: '♭9', 5: '11', 9: '13' },
    '7#9': { 3: '♯9' }, '7b9': { 1: '♭9' }, dim7: { 9: '♭♭7' }
  };
  var QUAL_ALIAS = {
    M: '', maj: '', major: '', min: 'm', minor: 'm', '-': 'm', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7',
    min7: 'm7', '-7': 'm7', 'ø': 'm7b5', 'ø7': 'm7b5', '°': 'dim', '°7': 'dim7', '+': 'aug', '+5': 'aug',
    sus: 'sus4', 'm(maj7)': 'mmaj7', mM7: 'mmaj7', 'min/maj7': 'mmaj7', 'm/maj7': 'mmaj7', 'min(maj7)': 'mmaj7',
    '2': 'sus2', '4': 'sus4', min9: 'm9', min11: 'm11', min13: 'm13', M9: 'maj9', 'Δ9': 'maj9',
    '69': '6/9', '6add9': '6/9', m69: 'm6/9', 'm(maj9)': 'mmaj9', m9maj7: 'mmaj9', 'mmaj7(9)': 'mmaj9',
    '7+5': '7#5', aug7: '7#5', '7-5': '7b5', '7+9': '7#9', '7-9': '7b9'
  };

  function lookupQuality(s) {
    if (Object.prototype.hasOwnProperty.call(QUAL, s)) return s;
    if (Object.prototype.hasOwnProperty.call(QUAL_ALIAS, s)) return QUAL_ALIAS[s];
    return null;
  }

  function parseChord(name) {
    var n = parseNote(name);
    var rest = n.rest.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/\s+/g, '');
    var q = lookupQuality(rest), bass = null;
    if (q === null && rest.indexOf('/') >= 0) { // slash chord, e.g. C/G (but 6/9 is handled above)
      var i = rest.lastIndexOf('/');
      bass = parseNote(rest.slice(i + 1)).pc;
      q = lookupQuality(rest.slice(0, i));
    }
    if (q === null) throw new Error('Unknown chord type "' + n.rest + '" in ' + name);
    var minor = /^m(?!aj)/.test(q) || q === 'dim' || q === 'dim7';
    return {
      name: String(name), root: n.pc, letter: n.letter, acc: n.acc, quality: q, intervals: QUAL[q],
      pcs: QUAL[q].map(function (i) { return (n.pc + i) % 12; }),
      optional: (OPTIONAL[q] || []).concat(q === '5' ? [] : [7]),
      names: ivNames(QUAL[q], q), flat: prefersFlat(n, minor), bass: bass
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

  // Movable forms (Scotty: "Form"): fret offsets from the root fret, per string (low E first). null = muted.
  var SHAPES = {
    E: { root: 0, q: {
      '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0],
      maj7: [0, null, 1, 1, 0, null], sus4: [0, 2, 2, 2, 0, 0], '7sus4': [0, 2, 0, 2, 0, 0],
      '6': [0, null, -1, 1, 0, null], m6: [0, null, -1, 0, 0, null], m7b5: [0, null, 0, 0, -1, null],
      dim7: [0, null, -1, 0, -1, null], mmaj7: [0, 2, 1, 0, 0, 0], '9': [0, null, 0, 1, 0, 2],
      '5': [0, 2, 2, null, null, null], '13': [0, null, 0, 1, 2, 2], m13: [0, null, 0, 0, 2, 2],
      '13b9': [0, null, 0, 1, 2, 1], '7#5': [0, null, 0, 1, 1, 0], '6/9': [0, -1, -1, -1, 0, 0] } },
    A: { root: 1, q: {
      '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0],
      maj7: [null, 0, 2, 1, 2, 0], sus2: [null, 0, 2, 2, 0, 0], sus4: [null, 0, 2, 2, 3, 0],
      '7sus4': [null, 0, 2, 0, 3, 0], '6': [null, 0, 2, 2, 2, 2], m6: [null, 0, 2, 2, 1, 2],
      m7b5: [null, 0, 1, 0, 1, null], dim: [null, 0, 1, 2, 1, null], dim7: [null, 0, 1, 2, 1, 2],
      aug: [null, 0, 3, 2, 2, 1], '9': [null, 0, -1, 0, 0, null], add9: [null, 0, 2, 4, 2, 0],
      mmaj7: [null, 0, 2, 1, 1, 0], '5': [null, 0, 2, 2, null, null],
      m9: [null, 0, -2, 0, 0, 0], maj9: [null, 0, -1, 1, 0, 0], '6/9': [null, 0, -1, -1, 0, 0],
      'm6/9': [null, 0, -2, -1, 0, 0], '7#9': [null, 0, -1, 0, 1, null], '7b9': [null, 0, -1, 0, -1, null],
      m11: [null, 0, 0, 0, 1, 0], '11': [null, 0, 0, 0, 0, null], '7b5': [null, 0, 1, 0, 2, null],
      '9#5': [null, 0, -1, 0, 0, 1], '9b5': [null, 0, -1, 0, 0, -1], mmaj9: [null, 0, -2, 1, 0, 0] } },
    C: { root: 1, q: {
      '': [null, 0, -1, -3, -2, -3], '7': [null, 0, -1, 0, -2, -3], m: [null, 0, -2, -3, -2, 0],
      m7: [null, 0, -2, 0, -2, null], maj7: [null, 0, -1, -3, -3, -3], '6': [null, 0, -1, -1, -2, -3],
      m6: [null, 0, -2, -1, -2, 0], sus4: [null, 0, 0, -3, -2, -2], sus2: [null, 0, -3, -3, -2, 0],
      add9: [null, 0, -1, -3, 0, -3] } },
    G: { root: 0, q: {
      '': [0, -1, -3, -3, -3, 0], '7': [0, -1, -3, -3, -3, -2], m: [0, -2, -3, -3, 0, 0],
      m7: [0, -2, 0, -3, 0, 0], maj7: [0, -1, -3, -3, -3, -1], '6': [0, -1, -3, -3, -3, -3] } },
    D: { root: 2, q: {
      '': [null, null, 0, 2, 3, 2], m: [null, null, 0, 2, 3, 1], '7': [null, null, 0, 2, 1, 2],
      maj7: [null, null, 0, 2, 2, 2], m7: [null, null, 0, 2, 1, 1], sus2: [null, null, 0, 2, 3, 0],
      sus4: [null, null, 0, 2, 3, 3], '6': [null, null, 0, 2, 0, 2], m6: [null, null, 0, 2, 0, 1] } }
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
    var key = c.letter + c.acc + c.quality;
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
    if (!cands.length) {
      var have = Object.keys(SHAPES).filter(function (sh) { return SHAPES[sh].q[c.quality]; });
      throw new Error('No built-in ' + (opts.shape ? opts.shape + ' form' : 'shape') + ' for ' + name +
        (have.length ? '. Available forms: ' + have.join(', ') : '') + '. Or pass frets.');
    }
    if (c.bass != null && c.bass !== c.root) {
      var sl = slashVoicing(c, cands, opts);
      if (sl) return { frets: sl.frets, shape: sl.shape, chord: c };
      var found = opts.shape ? null : searchVoicing(c, opts.position != null ? Math.max(1, opts.position) : 12);
      if (found) return { frets: found, shape: 'voicing', chord: c };
      var plain = voicing(name.replace(/\/[^/]*$/, ''), opts);
      return { frets: plain.frets, shape: plain.shape, chord: c, slashMissed: true };
    }
    var pick;
    if (opts.position != null) {
      pick = cands.slice().sort(function (a, b) { return Math.abs(lowestFret(a.frets) - opts.position) - Math.abs(lowestFret(b.frets) - opts.position); })[0];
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
    // A form template can land high (A6/9 → fret 12). With no shape or position asked for, look for a
    // lower playable voicing and use it when it sits at least 3 frets lower.
    if (opts.position == null && !opts.shape && lowestFret(pick.frets) >= 9) {
      var alt = searchVoicing(c, 8);
      if (alt && lowestFret(alt) <= lowestFret(pick.frets) - 3) pick = { frets: alt, shape: 'voicing' };
    }
    return { frets: pick.frets, shape: pick.shape, chord: c };
  }

  // Slash chord (Lesson 28): put the named bass note on the lowest played string of a shape, muting anything
  // below it. Try every string as the bass string: replace that string's note, or add it below the shape.
  function slashVoicing(c, cands, opts) {
    // Shapes in the usual order (asked-for shape/position first, then open, then the lowest E/A Form, then the rest);
    // the first shape that can take the bass note wins, so D/F# stays the open D with F♯ added below.
    var lowF = function (cd) { return lowestFret(cd.frets); };
    var order = cands.slice().sort(function (a, b) {
      if (opts.position != null) return Math.abs(lowF(a) - opts.position) - Math.abs(lowF(b) - opts.position);
      var ra = a.shape === 'open' ? 0 : a.shape === 'E' || a.shape === 'A' ? 1 : 2, rb = b.shape === 'open' ? 0 : b.shape === 'E' || b.shape === 'A' ? 1 : 2;
      return ra - rb || lowF(a) - lowF(b);
    });
    for (var k = 0; k < order.length; k++) { var got = slashOn(c, order[k]); if (got) return got; }
    return null;
  }
  function slashOn(c, cd) {
    var best = null, bestScore = -1e9;
    [cd].forEach(function (cd) {
      var fr0 = cd.frets, fz = fr0.filter(function (f) { return f !== null && f > 0; });
      var lo = fz.length ? Math.min.apply(null, fz) : 1, hi = fz.length ? Math.max.apply(null, fz) : 1;
      var low0 = fr0.findIndex(function (f) { return f !== null; });
      for (var s = 0; s < 5; s++) {
        var choices = [0];
        for (var f = Math.max(1, lo - 1); f <= hi + 2; f++) choices.push(f);
        choices.forEach(function (f) {
          if ((OPEN[s] + f) % 12 !== c.bass) return;
          var fr = fr0.map(function (x, i) { return i < s ? null : i === s ? f : x; });
          var on = fr.filter(function (x) { return x !== null; });
          if (on.length < 4) return;
          var ff = on.filter(function (x) { return x > 0; });
          if (ff.length) {
            var l = Math.min.apply(null, ff), h = Math.max.apply(null, ff), atL = ff.filter(function (x) { return x === l; }).length;
            var barre = atL > 1 && fr.every(function (x, i) { return i < s || x === null || x >= l; });
            var fingers = ff.length - (barre ? atL - 1 : 0);
            if (h - l > 3 || fingers > 4 || (barre && h - l > 2)) return;
          }
          // Every chord tone that isn't optional is still there (the bass may add a non-chord tone, e.g. Am/G).
          var played = fr.map(function (x, i) { return x === null ? null : (OPEN[i] + x) % 12; }).filter(function (x) { return x !== null; });
          var missing = c.intervals.some(function (iv) { return c.optional.indexOf(iv) < 0 && played.indexOf((c.root + iv) % 12) < 0; });
          var extra = played.some(function (p) { return p !== c.bass && c.pcs.indexOf(p) < 0; });
          if (missing || extra) return;
          // No unison doubling of the bass (G/D: x 5 0 0 0 3 plays D twice at the same pitch; x x 0 0 0 3 doesn't).
          var bassMidi = OPEN[s] + f;
          if (fr.some(function (x, i) { return i > s && x !== null && OPEN[i] + x === bassMidi; })) return;
          var inner = 0; for (var i = s + 1; i < 6; i++) if (fr[i] === null && fr.slice(i).some(function (x) { return x !== null; })) inner++;
          var score = on.length * 3 - inner * 2 - (s >= low0 && fr0[s] !== null ? 2 : 0) - Math.abs(s - low0);
          if (score > bestScore) { bestScore = score; best = { frets: fr, shape: cd.shape }; }
        });
      }
    });
    return best;
  }

  // Brute-force a playable voicing at or below `maxStart`: root in the bass, every required tone, adjacent
  // strings (4+), a 4-fret window, at most 4 fingers (a shared lowest fret counts as one barre finger).
  function searchVoicing(c, maxStart) {
    var bassPc = c.bass != null ? c.bass : c.root, best = null, bestScore = -1e9;
    for (var start = 1; start <= maxStart; start++) {
      var opts = [];
      for (var s = 0; s < 6; s++) {
        var o = [null];
        if (c.pcs.indexOf(OPEN[s] % 12) >= 0) o.push(0);
        for (var f = start; f < start + 4; f++) if (c.pcs.indexOf((OPEN[s] + f) % 12) >= 0) o.push(f);
        opts.push(o);
      }
      var cur = [];
      (function rec(s) {
        if (s === 6) {
          var on = []; cur.forEach(function (f, i) { if (f !== null) on.push(i); });
          if (on.length < 4 || on[on.length - 1] - on[0] !== on.length - 1) return;
          if ((OPEN[on[0]] + cur[on[0]]) % 12 !== bassPc) return;
          var fr = on.filter(function (i) { return cur[i] > 0; }).map(function (i) { return cur[i]; });
          if (!fr.length || fr.indexOf(start) < 0) return;
          var lo = Math.min.apply(null, fr), atLo = fr.filter(function (f) { return f === lo; }).length;
          var fingers = fr.length - (atLo > 1 ? atLo - 1 : 0);
          // A note 3+ frets above a barre is only reachable on the treble side of it (pinky), not under it on a bass string.
          var barreFrom = on.filter(function (i) { return cur[i] === lo; })[0];
          var badReach = atLo > 1 && on.some(function (i) { return cur[i] - lo > 2 && i < barreFrom; });
          if (fingers > 4 || badReach || checkVoicing(cur, c)) return;
          var opens = on.filter(function (i) { return cur[i] === 0; }).length, hiF = Math.max.apply(null, fr);
          var score = on.length * 2 - start - (hiF - lo) * 1.5 - fingers - (hiF >= 5 ? opens : 0);
          if (score > bestScore) { bestScore = score; best = cur.slice(); }
          return;
        }
        opts[s].forEach(function (f) { cur[s] = f; rec(s + 1); });
      })(0);
    }
    return best;
  }

  function checkVoicing(frets, c) {
    var played = [];
    frets.forEach(function (f, s) { if (f !== null) played.push((OPEN[s] + f) % 12); });
    var rn = { letter: c.letter, acc: c.acc, pc: c.root };
    var extra = played.filter(function (p, i) { return c.pcs.indexOf(p) < 0 && p !== c.bass && played.indexOf(p) === i; });
    var problems = [];
    if (c.bass != null && played.length && played[0] !== c.bass) problems.push('doesn\'t have ' + spellIv(rn, (c.bass - c.root + 12) % 12, c.names[(c.bass - c.root + 12) % 12] || '', true) + ' in the bass');
    if (extra.length) problems.push('has ' + extra.map(function (p) { var iv = (p - c.root + 12) % 12; return spellIv(rn, iv, c.names[iv], true); }).join(', ') + ', which ' + (extra.length > 1 ? 'aren\'t' : 'isn\'t') + ' in ' + c.name);
    var missing = c.intervals.filter(function (i) { return c.optional.indexOf(i) < 0 && played.indexOf((c.root + i) % 12) < 0; });
    if (missing.length) problems.push('is missing ' + missing.map(function (i) {
      return 'the ' + (i === 0 ? 'root' : c.names[i]) + ' (' + spellIv(rn, i, c.names[i], true) + ')';
    }).join(', '));
    return problems.length ? 'This shape ' + problems.join(' and ') + '.' : null;
  }

  // ---------------------------------------------------------------- scales

  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], 'natural minor': [0, 2, 3, 5, 7, 8, 10],
    'major pentatonic': [0, 2, 4, 7, 9], 'minor pentatonic': [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10],
    'aug blues': [0, 3, 5, 6, 7, 10, 11], 'major blues': [0, 2, 3, 4, 7, 9],
    dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
    'harmonic minor': [0, 2, 3, 5, 7, 8, 11], 'melodic minor': [0, 2, 3, 5, 7, 9, 11],
    'mixolydian b13': [0, 2, 4, 5, 7, 8, 10]
  };
  var SCALE_TITLE = { 'aug blues': 'blues (Scotty\'s, with the 7)' };
  var SCALE_ALIAS = { 'mixolydian ♭13': 'mixolydian b13', ionian: 'major', aeolian: 'natural minor', 'major scale': 'major', 'minor scale': 'natural minor', 'scotty blues': 'aug blues' };
  // Blues scales are drawn as their pentatonic boxes plus the extra notes inside each window.
  var SCALE_CORE = { blues: [0, 3, 5, 7, 10], 'aug blues': [0, 3, 5, 7, 10], 'major blues': [0, 2, 4, 7, 9] };
  // Semitones from the scale's root up to its parent major root (AUG boxes are numbered by the major root).
  var PARENT = {
    major: 0, 'major pentatonic': 0, 'major blues': 0, minor: 3, 'natural minor': 3, 'minor pentatonic': 3,
    blues: 3, 'aug blues': 3, dorian: 10, phrygian: 8, lydian: 7, mixolydian: 5, locrian: 1,
    'harmonic minor': 3, 'melodic minor': 3, 'mixolydian b13': 5
  };

  function scaleName(s) {
    var k = String(s).toLowerCase().trim();
    k = SCALE_ALIAS[k] || k;
    if (!SCALES[k]) throw new Error('Unknown scale "' + s + '". Try: ' + Object.keys(SCALES).concat(Object.keys(SCALE_ALIAS)).join(', '));
    return k;
  }

  // Library numbering: one box per scale note on the low E, built note-to-note up the strings.
  function scaleBoxes(rootPc, name) {
    var ivs = SCALES[name], core = SCALE_CORE[name] || ivs;
    var extras = ivs.filter(function (i) { return core.indexOf(i) < 0; });
    var nps = core.length === 5 ? 2 : 3, count = core.length;
    var inCore = function (pc) { return core.indexOf((pc - rootPc + 120) % 12) >= 0; };
    var all = [];
    for (var m = 40; m <= 100; m++) if (inCore(m % 12)) all.push(m);
    var starts = [];
    for (var f = 0; f <= 14 && starts.length < count; f++) if (inCore((40 + f) % 12)) starts.push(f);
    var rootIndex = Math.max(0, starts.findIndex(function (sf) { return (40 + sf) % 12 === rootPc; }));
    var boxes = starts.map(function (sf) {
      var i = all.indexOf(40 + sf), notes = [];
      for (var s = 0; s < 6; s++) for (var k = 0; k < nps; k++) { var mm = all[i++]; notes.push({ s: s, f: mm - OPEN[s] }); }
      // A box starting on the open low E can need "fret -1" after the B-string shift; play it an octave up instead.
      if (notes.some(function (n) { return n.f < 0; })) notes.forEach(function (n) { n.f += 12; });
      if (extras.length) {
        var fr = notes.map(function (n) { return n.f; }), lo = Math.min.apply(null, fr), hi = Math.max.apply(null, fr);
        for (var s2 = 0; s2 < 6; s2++) for (var f2 = lo; f2 <= hi; f2++) {
          if (extras.indexOf(((OPEN[s2] + f2) % 12 - rootPc + 12) % 12) >= 0) notes.push({ s: s2, f: f2 });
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

  // AUG (Absolutely Understand Guitar) numbering. Each box is a 6-fret window: index-shift fret (w0),
  // 4 finger frets (w1-w4), pinky-shift fret (w5). Box n is set by where the MAJOR root sits:
  // boxes 1-6 = low E at w0-w5, boxes 7-11 = A string at w1-w5, box 12 = D string at w1 (course p.31).
  // Only the 4 finger frets are drawn: Scotty picks shift-fret notes by hand, so they can't be derived.
  var AUG_VERIFIED_PENTA = { 3: true, 5: true, 8: true }; // checked against course dot charts (p.49, p.51)
  var AUG_FORM_BOXES = [8, 5, 3, 1, 10];
  // Major-scale family (all 7 modes share the major scale's Box fingerings, numbered by the parent major root).
  var MAJOR_MODES = { major: 1, 'natural minor': 1, minor: 1, dorian: 1, phrygian: 1, lydian: 1, mixolydian: 1, locrian: 1 };
  // Verified fingerings, as fret offsets from the index-shift fret w0, low E first.
  // Ionian Box 1 in F (course p.38): E 1,3,5,6 · A 1,3,5 · D 2,3,5 · G 2,3,5 · B 3,5 · e 1,3,5 (w0 = 1).
  var AUG_MAJOR_FIXTURES = { 1: [[0, 2, 4, 5], [0, 2, 4], [1, 2, 4], [1, 2, 4], [2, 4], [0, 2, 4]] }; // the 5 no-shift shapes; A, G, E, D, C forms (support package)

  function augBox(rootPc, name, n) {
    n = +n;
    if (!(n >= 1 && n <= 12)) throw new Error('AUG box numbers run 1 to 12');
    var majorRoot = (rootPc + PARENT[name]) % 12;
    var str = n <= 6 ? 0 : n <= 11 ? 1 : 2, at = n <= 6 ? n - 1 : n <= 11 ? n - 6 : 1;
    var w0 = ((majorRoot - OPEN[str] % 12 + 12) % 12) - at;
    if (w0 < 0) w0 += 12;
    var ivs = SCALES[name], notes = [], inScale = function (s, f) { return ivs.indexOf(((OPEN[s] + f) % 12 - rootPc + 12) % 12) >= 0; };
    var pentaFamily = (SCALE_CORE[name] || ivs).length === 5, majorFamily = MAJOR_MODES[name], verified = false;
    var fixture = majorFamily && AUG_MAJOR_FIXTURES[n];
    if (fixture) {
      // Transcribed from the course charts (Scotty chooses the shift-fret notes; they can't be derived).
      fixture.forEach(function (offs, s) { offs.forEach(function (o) { notes.push({ s: s, f: w0 + o }); }); });
      verified = true;
    } else {
      for (var s = 0; s < 6; s++) for (var f = w0 + 1; f <= w0 + 4; f++) if (inScale(s, f)) notes.push({ s: s, f: f });
      // The Box's defining root is always drawn, even when it sits on a shift fret.
      var rf = w0 + at;
      if (!notes.some(function (x) { return x.s === str && x.f === rf; })) notes.push({ s: str, f: rf });
      if (pentaFamily) {
        // A pentatonic string with one finger-fret note takes its partner from the nearer shift fret.
        for (var s2 = 0; s2 < 6; s2++) {
          var on = notes.filter(function (x) { return x.s === s2; });
          if (on.length !== 1) continue;
          var opts = [w0, w0 + 5].filter(function (f2) { return f2 >= 0 && inScale(s2, f2); });
          opts.sort(function (a, b) { return Math.abs(a - on[0].f) - Math.abs(b - on[0].f); });
          if (opts.length) notes.push({ s: s2, f: opts[0] });
        }
        verified = !!AUG_VERIFIED_PENTA[n];
      }
    }
    notes.sort(function (a, b) { return a.s - b.s || a.f - b.f; });
    return { notes: notes, n: n, w0: w0, verified: verified };
  }

  // ---------------------------------------------------------------- keys and roman numerals

  var KEY_MODES = { major: 'major', ionian: 'major', minor: 'natural minor', 'natural minor': 'natural minor', aeolian: 'natural minor',
    'harmonic minor': 'harmonic minor', 'melodic minor': 'melodic minor', dorian: 'dorian', phrygian: 'phrygian',
    lydian: 'lydian', mixolydian: 'mixolydian', locrian: 'locrian' };
  var MODE_DISPLAY = { major: 'ionian', 'natural minor': 'aeolian', 'mixolydian b13': 'mixolydian ♭13' };
  var MINOR_KEYS = { 'natural minor': 1, 'harmonic minor': 1, 'melodic minor': 1 };
  var NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var TRIAD_Q = { '4,7': '', '3,7': 'm', '3,6': 'dim', '4,8': 'aug' };
  var SEVENTH_Q = { '4,7,11': 'maj7', '4,7,10': '7', '3,7,10': 'm7', '3,6,10': 'm7b5', '3,6,9': 'dim7', '3,7,11': 'mmaj7', '4,8,10': '7#5' };

  // The scale that fits a chord built on degree i: the key's scale rotated to start there.
  function chordScaleName(ivs, i) {
    var rot = ivs.map(function (x) { return (x - ivs[i] + 12) % 12; }).sort(function (a, b) { return a - b; }).join(',');
    var names = ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'natural minor', 'locrian', 'harmonic minor', 'melodic minor', 'mixolydian b13'];
    for (var k = 0; k < names.length; k++) if (SCALES[names[k]].join(',') === rot) return MODE_DISPLAY[names[k]] || names[k];
    return 'mode ' + (i + 1) + ' of the key';
  }

  // The 7 diatonic chords of a key (triads, or sevenths).
  function keyChords(keyName, modeName, sevenths) {
    var mode = KEY_MODES[String(modeName || 'major').toLowerCase()];
    if (!mode) throw new Error('Unknown key mode "' + modeName + '". Try: ' + Object.keys(KEY_MODES).join(', '));
    var k = parseNote(keyName), ivs = SCALES[mode], names = ivNames(ivs, null, mode);
    var rootNote = { letter: k.letter, acc: k.acc, pc: k.pc };
    return ivs.map(function (iv, i) {
      var at = function (j) { var x = ivs[(i + j) % 7] + (i + j >= 7 ? 12 : 0); return x - iv; };
      var tq = TRIAD_Q[[at(2), at(4)].join(',')];
      var q = sevenths ? SEVENTH_Q[[at(2), at(4), at(6)].join(',')] : tq;
      if (q === undefined) q = tq;
      var rootName = spellIv(rootNote, iv, names[iv]).replace(/𝄫/g, 'bb').replace(/𝄪/g, '##').replace(/♭/g, 'b').replace(/♯/g, '#');
      var num = /^m|dim/.test(tq) ? NUMERALS[i].toLowerCase() : NUMERALS[i];
      if (!sevenths) num += tq === 'dim' ? '°' : tq === 'aug' ? '+' : '';
      else num += { maj7: 'maj7', '7': '7', m7: '7', m7b5: 'ø7', dim7: '°7', mmaj7: '(maj7)', '7#5': '+7' }[q] || '';
      return { degree: i + 1, numeral: num, name: rootName + q, root: (k.pc + iv) % 12, quality: q, triad: tq,
        // A major V in a minor key: Scotty uses Mixolydian ♭13, not Phrygian, "because it is a MINOR SCALE" (Lesson 23).
        scale: spellIv(rootNote, iv, names[iv]) + ' ' + (MINOR_KEYS[mode] && i === 4 && (tq === '' || tq === 'aug') ? 'mixolydian ♭13' : chordScaleName(ivs, i)) };
    });
  }

  // 'i', 'VII', 'V7', 'bVII', 'ii°', 'IVmaj7' in a key → a chord name. Case sets major/minor;
  // with no accidental the root is the key's own degree, with ♭/♯ it's the major-scale degree moved.
  function resolveNumeral(text, keyName, modeName) {
    var m = /^([b♭#♯]?)([ivIV]+)(.*)$/.exec(String(text).trim());
    if (!m) throw new Error('Unknown roman numeral "' + text + '"');
    var deg = NUMERALS.indexOf(m[2].toUpperCase());
    if (deg < 0) throw new Error('Unknown roman numeral "' + text + '"');
    var upper = m[2] === m[2].toUpperCase(), suffix = m[3];
    var diat = keyChords(keyName, modeName)[deg];
    var k = parseNote(keyName), rootPc = diat.root, rootName = diat.name.slice(0, diat.name.length - diat.triad.length);
    if (m[1]) {
      var majNames = ivNames(SCALES.major);
      var semis = (SCALES.major[deg] + (/[b♭]/.test(m[1]) ? -1 : 1) + 12) % 12;
      rootPc = (k.pc + semis) % 12;
      var nm = spellIv({ letter: k.letter, acc: k.acc, pc: k.pc }, semis, (/[b♭]/.test(m[1]) ? '♭' : '♯') + majNames[SCALES.major[deg]].replace(/[♭♯]/g, ''));
      rootName = nm.replace(/♭/g, 'b').replace(/♯/g, '#');
    }
    var triad = /°|o$|dim/.test(suffix) ? 'dim' : /\+|aug/.test(suffix) ? 'aug' : upper ? '' : (diat.triad === 'dim' && !m[1] ? 'dim' : 'm');
    var rest = suffix.replace(/°|dim|\+|aug/g, '');
    var q;
    if (!rest) q = triad;
    else if (rest === '7') q = triad === 'dim' ? (/°7/.test(suffix) ? 'dim7' : 'm7b5') : triad === 'm' ? 'm7' : triad === 'aug' ? '7#5' :
      (keyChords(keyName, modeName, true)[deg].quality === 'maj7' && !m[1] ? 'maj7' : '7');
    else if (/^(maj7|M7|Δ7?)$/.test(rest)) q = triad === 'm' ? 'mmaj7' : 'maj7';
    else if (/^ø7?$/.test(rest)) q = 'm7b5';
    else q = (triad === 'm' ? 'm' : '') + rest;
    var name = rootName + q;
    parseChord(name); // validate
    return { numeral: String(text).trim(), name: name, root: rootPc };
  }

  // ---------------------------------------------------------------- model

  function toStringIndex(v) {
    if (typeof v === 'number') { if (v < 1 || v > 6) throw new Error('string must be 1 (high e) to 6 (low E)'); return 6 - v; }
    var map = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
    if (!(v in map)) throw new Error('Unknown string "' + v + '"');
    return map[v];
  }

  function windowFor(frets) {
    var pos = frets.filter(function (f) { return f > 0; });
    if (!pos.length) return { start: 1, n: 5 };
    var lo = Math.min.apply(null, pos), hi = Math.max.apply(null, pos);
    var start = frets.indexOf(0) >= 0 || lo <= 1 ? 1 : lo; // Cadence shows open/1st-fret shapes from the nut
    return { start: start, n: Math.max(5, hi - start + 1) };
  }

  var FORM_LABEL = function (shape) { return shape === 'open' ? 'open' : shape + ' form'; };

  // '1-4', '2,3,4', [1,2,3] (guitarist numbering, 1 = high e) → string indexes, low E first.
  function parseStrings(v) {
    var nums = [];
    if (Array.isArray(v)) nums = v.map(Number);
    else String(v).split(',').forEach(function (part) {
      var r = part.split('-').map(Number);
      if (r.length === 2) for (var i = Math.min(r[0], r[1]); i <= Math.max(r[0], r[1]); i++) nums.push(i); else nums.push(r[0]);
    });
    if (!nums.length || nums.some(function (n) { return !(n >= 1 && n <= 6); })) throw new Error('strings must be 1 (high e) to 6 (low E), e.g. "1-4"');
    return nums.map(function (n) { return 6 - n; }).sort(function (a, b) { return a - b; });
  }

  var INVERSIONS = { root: 0, '1st': 1, first: 1, '2nd': 2, second: 2, '3rd': 3, third: 3 };
  var INV_NAMES = ['root position', '1st inversion', '2nd inversion', '3rd inversion'];

  // Inversions: a 3-note chord on 3 strings (close voicing) or a 4-note chord on 4 strings (drop 2, or
  // voicing: 'close'). The bass note is set by the inversion; each higher string takes its tone's next note up.
  function triadVoicing(c, spec) {
    var tones = c.intervals.map(function (i) { return (c.root + i) % 12; }).filter(function (p, i, a) { return a.indexOf(p) === i; });
    var n = tones.length, nm = prettyName(c.name);
    if (n < 3 || n > 4) throw new Error('Inversions work for 3- and 4-note chords; ' + nm + ' has ' + n + ' notes');
    var strs = parseStrings(spec.strings || (spec.voicing === 'spread' ? '6,4,3' : n === 3 ? '1-3' : '1-4'));
    if (strs.length !== n) throw new Error(n === 4
      ? nm + ' has 4 notes, so its inversions need 4 strings, e.g. strings: "1-4", "2-5" or "3-6" (use the plain triad for 3 strings)'
      : 'A triad needs exactly 3 strings, e.g. strings: "1-3"');
    var inv = INVERSIONS[String(spec.inversion || 'root').toLowerCase()];
    if (inv === undefined || inv >= n) throw new Error('inversion must be root, 1st, 2nd' + (n === 4 ? ' or 3rd' : ' (a triad has no 3rd inversion)'));
    var spread = spec.voicing === 'spread';
    if (spread && n !== 3) throw new Error('Spread voicings are for triads (3-note chords); ' + nm + ' has ' + n + ' notes');
    var close = (n === 3 && !spread) || spec.voicing === 'close';
    // 4-note chords default to drop 2 (the playable 4-string inversion): bass, then the tones 2, 3 and 1 steps above it.
    // Spread (Lesson 28 "open voicings"): the close triad with its middle note an octave up, so the notes sit
    // a 5th/6th apart on non-adjacent strings: root R-5-3, 1st 3-R-5, 2nd 5-3-R.
    var order = spread ? [0, 2, 1].map(function (k) { return tones[(inv + k) % 3]; })
      : close ? tones.slice(inv).concat(tones.slice(0, inv)) : [0, 2, 3, 1].map(function (k) { return tones[(inv + k) % 4]; });
    var cands = [];
    for (var f0 = 0; f0 <= 15; f0++) {
      if ((OPEN[strs[0]] + f0) % 12 !== order[0]) continue;
      var prev = OPEN[strs[0]] + f0, frets = [f0], okay = true;
      for (var j = 1; j < n; j++) {
        var p = prev + 1; while (p % 12 !== order[j]) p++;
        var f = p - OPEN[strs[j]];
        if (f < 0 || f > 17) { okay = false; break; }
        frets.push(f); prev = p;
      }
      if (!okay) continue;
      var span = Math.max.apply(null, frets) - Math.min.apply(null, frets);
      if (span <= (close && n === 4 ? 6 : 4)) cands.push(frets);
    }
    // Closed, movable shapes unless open strings are asked for (or no closed shape exists).
    var closed = cands.filter(function (fr) { return fr.indexOf(0) < 0; }), all = cands;
    if (!spec.open && closed.length) cands = closed;
    if (!cands.length) throw new Error('No playable ' + nm + ' ' + INV_NAMES[inv] + ' on strings ' + (spec.strings || '') + (close && n === 4 ? ' as a close voicing; the default drop 2 voicing works' : ''));
    var lo = function (fr) { return Math.min.apply(null, fr); };
    var spanOf = function (fr) { return Math.max.apply(null, fr) - lo(fr); };
    // Prefer the tightest shapes; then the one nearest `position`, else the lowest.
    var best = Math.min.apply(null, cands.map(spanOf));
    var tight = cands.filter(function (fr) { return spanOf(fr) <= Math.max(best, 4); });
    var pick = spec.position != null ? tight.slice().sort(function (a, b) { return Math.abs(lo(a) - spec.position) - Math.abs(lo(b) - spec.position); })[0] : tight[0];
    var out = [null, null, null, null, null, null];
    strs.forEach(function (s, i) { out[s] = pick[i]; });
    // A closed shape high up the neck: point to the open-string version lower down (open: true draws it).
    if (!spec.open && spec.position == null && lo(pick) >= 10) {
      var low = all.filter(function (fr) { return fr.indexOf(0) >= 0 && Math.max.apply(null, fr) < lo(pick); })[0];
      if (low) { var alt = [null, null, null, null, null, null]; strs.forEach(function (s, i) { alt[s] = low[i]; }); out.openAlt = alt; }
    }
    return out;
  }

  function chordDiagram(item, size) {
    var spec = typeof item === 'string' ? { chord: item } : item;
    var c = parseChord(spec.chord), frets, warning = null, shape = 'custom', part = '', sub = null;
    if (spec.frets != null) {
      frets = parseFrets(spec.frets);
      warning = checkVoicing(frets, c);
    } else if (spec.triad || spec.inversion || spec.voicing === 'spread') {
      frets = triadVoicing(c, spec); shape = 'triad';
      var fz = frets.filter(function (f) { return f !== null; }), spanF = Math.max.apply(null, fz) - Math.min.apply(null, fz);
      if (spanF > 4) warning = 'big stretch (' + (spanF + 1) + ' frets); the default drop 2 voicing is easier.';
      if (frets.openAlt) sub = 'open version: ' + frets.openAlt.map(function (f) { return f === null ? 'x' : f; }).join(' ');
      var ivx = INVERSIONS[String(spec.inversion || 'root').toLowerCase()];
      part = spec.voicing === 'spread' ? 'spread ' + ['root', '1st', '2nd'][ivx] : INV_NAMES[ivx];
    } else {
      var v = voicing(spec.chord, spec); frets = v.frets; shape = v.shape;
      if (v.slashMissed) warning = 'no playable shape here puts the bass note lowest; showing the plain chord.';
      if (spec.strings) {
        // Partial voicing: keep the full shape's notes on the chosen strings only (e.g. F E form, strings 1-4 → xx3211).
        var keep = parseStrings(spec.strings);
        frets = frets.map(function (f, s) { return keep.indexOf(s) >= 0 ? f : null; });
        part = 'strings ' + spec.strings;
        var w0 = checkVoicing(frets, c);
        if (w0 && /root/.test(w0)) warning = c.name + ': ' + w0; // a partial shape may drop the 5, but say if it loses the root
      }
    }
    var notes = [], muted = [];
    frets.forEach(function (f, s) { if (f === null) muted.push(s); else notes.push({ s: s, f: f }); });
    if (!notes.length) throw new Error(c.name + ': no notes left on strings ' + spec.strings);
    var w = windowFor(notes.map(function (n) { return n.f; }));
    var title = spec.title || [prettyName(c.name), spec.shape && spec.shape !== 'open' && shape !== 'triad' ? FORM_LABEL(spec.shape) : '', part].filter(Boolean).join(' · ');
    // Barre: the lowest fret covers 3+ adjacent strings and nothing between them is muted, open or lower.
    var barre = null, fretted = notes.filter(function (n) { return n.f > 0; });
    if (fretted.length && shape !== 'triad' && !notes.some(function (n) { return n.f === 0; })) { // no bar for open-position chords or triads
      var fmin = Math.min.apply(null, fretted.map(function (n) { return n.f; }));
      var at = fretted.filter(function (n) { return n.f === fmin; }).map(function (n) { return n.s; });
      var lo = Math.min.apply(null, at), hi = Math.max.apply(null, at);
      if (at.length >= 2 && hi - lo >= 2) {
        var solid = true;
        for (var s = lo; s <= hi; s++) if (frets[s] === null || frets[s] < fmin) solid = false;
        if (solid) barre = { f: fmin, from: lo, to: hi };
      }
    }
    return {
      kind: 'chord', title: title, explicitTitle: !!spec.title, chordName: c.name, shape: shape, frets: frets, barre: barre, sub: sub,
      notes: notes, muted: muted, start: w.start, n: w.n, size: size,
      root: c.root, rootNote: { letter: c.letter, acc: c.acc, pc: c.root }, names: c.names, flat: c.flat, bass: c.bass,
      warning: warning ? prettyName(c.name) + ': ' + warning : null
    };
  }

  function neckDiagram(spec, size) {
    var rootNote = null, minor = spec.mode === 'minor' || spec.minor === true;
    if (spec.root) { rootNote = parseNote(spec.root); if (/^m(?!aj)/.test(rootNote.rest)) minor = true; }
    var notes = (spec.notes || []).map(function (n) {
      return { s: toStringIndex(n.string), f: +n.fret, as: n.as || null, label: n.label, answer: n.answer };
    });
    var fr = notes.map(function (n) { return n.f; });
    var nk = spec.neck || {};
    var w = windowFor(fr);
    var start = nk.from != null ? Math.max(1, nk.from) : w.start;
    var end = nk.to != null ? nk.to : Math.max(start + 4, Math.max.apply(null, fr.concat([start])));
    var set = null;
    if (rootNote) {
      set = [];
      notes.forEach(function (n) { var iv = ((OPEN[n.s] + n.f) % 12 - rootNote.pc + 12) % 12; if (set.indexOf(iv) < 0) set.push(iv); });
      if (minor && set.indexOf(3) < 0) set.push(3);
    }
    return {
      kind: 'neck', title: spec.title || spec.caption || null, notes: notes, muted: [], start: start, n: end - start + 1,
      root: rootNote ? rootNote.pc : null, rootNote: rootNote, names: ivNames(set, null, spec.mode),
      flat: rootNote ? prefersFlat(rootNote, minor) : !!spec.flats, links: spec.links || [], size: size,
      hasQuiz: notes.some(function (n) { return n.as === 'quiz'; })
    };
  }

  // Interval / note quiz: the library places the notes, so Claude never hand-places them.
  function quizToNotes(spec) {
    if (!spec.root) throw new Error('A quiz needs a root, e.g. root: "A"');
    var r = parseNote(spec.root), near = spec.near || null, s0, f0;
    if (near) {
      s0 = toStringIndex(near.string); f0 = +near.fret;
      if ((OPEN[s0] + f0) % 12 !== r.pc) throw new Error('near: string ' + near.string + ' fret ' + near.fret + ' is not ' + spec.root);
    } else {
      s0 = 0; f0 = (r.pc - OPEN[0] % 12 + 12) % 12; if (f0 === 0) f0 = 12;
    }
    var rootMidi = OPEN[s0] + f0, used = {}, notes = [{ string: 6 - s0, fret: f0 }], links = [];
    used[s0 + ':' + f0] = true;
    (spec.ask || []).forEach(function (a) {
      var iv = parseInterval(a), target = rootMidi + iv.semis, best = null;
      for (var s = 0; s < 6; s++) {
        var f = target - OPEN[s];
        if (f < 0 || f > 17 || used[s + ':' + f]) continue;
        var score = Math.abs(f - f0) * 10 + Math.abs(s - s0);
        if (!best || score < best.score) best = { s: s, f: f, score: score };
      }
      if (!best) throw new Error('Can\'t place the ' + a + ' of ' + spec.root + ' near string ' + (6 - s0) + ' fret ' + f0);
      used[best.s + ':' + best.f] = true;
      var note = { string: 6 - best.s, fret: best.f, as: 'quiz' };
      if (spec.quiz === 'interval') note.answer = iv.label === '1' ? '8' : iv.label;
      notes.push(note);
      if (spec.quiz === 'interval') links.push({ from: { string: 6 - s0, fret: f0 }, to: { string: 6 - best.s, fret: best.f } });
    });
    var out = {}; for (var k in spec) out[k] = spec[k];
    out.notes = notes; out.links = links;
    if (out.labels === undefined) out.labels = 'off';
    return out;
  }

  function buildModel(spec) {
    spec = spec || {};
    var isQuiz = false;
    if (spec.quiz) {
      if (spec.quiz !== 'interval' && spec.quiz !== 'note') throw new Error('quiz must be "interval" or "note"');
      spec = quizToNotes(spec); isQuiz = true;
    }
    var m = { title: spec.title || null, sections: [], playMode: 'run', notation: spec.notation === 'aug' || spec.labels === 'aug' || (spec.numbering === 'aug' && spec.notation !== 'standard') ? 'aug' : 'standard',
      colours: spec.colours === 'degrees' || spec.colours === 'aug' || (!spec.colours && spec.scale && (spec.numbering === 'aug' || spec.notation === 'aug' || spec.labels === 'aug')) ? 'degrees' : 'theme',
      labels: spec.labels, isQuiz: isQuiz || (spec.notes || []).some(function (n) { return n.as === 'quiz'; }) };
    if (spec.key && !spec.scale && !spec.chord && !spec.chords && !spec.notes) {
      // A key: its 7 chords with roman numerals, or a progression of numerals resolved in that key.
      var mode = spec.mode || 'major';
      var kc = keyChords(spec.key, mode, !!spec.sevenths);
      var list = spec.progression
        ? spec.progression.map(function (n) {
            var r = resolveNumeral(n, spec.key, mode), diat = kc.filter(function (x) { return x.root === r.root; })[0];
            var q = parseChord(r.name).quality, scale = null;
            var major = /^(|7|maj7|6|9|7sus4|sus4|add9|13)$/.test(q);
            if (diat && diat.degree === 5 && MINOR_KEYS[KEY_MODES[String(mode).toLowerCase()]] && major) {
              scale = diat.scale.split(' ')[0] + ' mixolydian ♭13'; // major V in minor (Lesson 23)
            } else if (diat && (major === (diat.triad === '' || diat.triad === 'aug'))) {
              scale = diat.scale; // same quality as the key's own chord: its mode fits
            }
            return { numeral: r.numeral, name: r.name, scale: scale };
          })
        : kc;
      var items = list.map(function (x) {
        var o = { chord: x.name, title: x.numeral + ' · ' + prettyName(x.name) };
        if (spec.shape) o.shape = spec.shape;
        if (spec.position != null) o.position = spec.position;
        var d = chordDiagram(o, 'box');
        d.sub = x.scale || null;
        return d;
      });
      m.sections.push({ items: items });
      if (!m.title) m.title = prettyName(parseNote(spec.key).letter + parseNote(spec.key).acc) + ' ' + (KEY_MODES[String(mode).toLowerCase()] === 'natural minor' ? 'minor' : String(mode).toLowerCase()) + (spec.progression ? '' : ': chords in the key');
      m.playMode = 'chords';
      m.defaults = { land: false, lab: 0 };
    } else if (spec.chord && spec.views && spec.views.indexOf('forms') >= 0) {
      // Lesson 28: "the 5 chord forms all connect up and down the neck". Every Form of the chord on one neck,
      // then each Form's box, in order up the neck.
      var fc = parseChord(spec.chord), forms = [];
      ['E', 'A', 'C', 'G', 'D'].forEach(function (sh) {
        var vv; try { vv = voicing(spec.chord, { shape: sh }); } catch (e) { return; }
        var fr = vv.frets.slice(), pos = fr.filter(function (f) { return f !== null; });
        if (Math.min.apply(null, pos) >= 12) fr = fr.map(function (f) { return f === null ? null : f - 12; });
        forms.push({ shape: sh, frets: fr, lo: lowestFret(fr) || 0 });
      });
      if (forms.length < 2) throw new Error('Only ' + forms.length + ' Form of ' + spec.chord + ' is built in; pass shape or frets instead');
      forms.sort(function (a, b) { return a.lo - b.lo; });
      var seen = {}, fnotes = [];
      forms.forEach(function (fm) { fm.frets.forEach(function (f, st) { if (f !== null && !seen[st + ':' + f]) { seen[st + ':' + f] = 1; fnotes.push({ string: 6 - st, fret: f }); } }); });
      var hiF = Math.max.apply(null, fnotes.map(function (n) { return n.fret; }));
      var nd = neckDiagram({ root: fc.letter + fc.acc + (/^m(?!aj)/.test(fc.quality) || fc.quality === 'dim' ? 'm' : ''), notes: fnotes, neck: { from: 1, to: Math.max(12, hiF) } }, 'full');
      nd.names = fc.names;
      nd.title = forms.map(function (fm) { return fm.shape; }).join(' → ') + ' Forms, up the neck';
      m.sections.push({ items: [nd] });
      m.sections.push({ title: 'Each Form', items: forms.map(function (fm) {
        var cd = chordDiagram({ chord: spec.chord, frets: fm.frets.map(function (f) { return f === null ? 'x' : f; }).join(' '), title: prettyName(spec.chord) + ' · ' + FORM_LABEL(fm.shape) }, 'box');
        cd.shape = fm.shape; cd.invert = !spec.orientation; return cd;
      }) });
      m.title = prettyName(spec.chord) + ': the ' + forms.length + ' Forms';
      m.playMode = 'chords';
      m.defaults = { land: true, lab: 2 };
    } else if (spec.chord) {
      m.sections.push({ items: [chordDiagram(spec, 'large')] });
      m.title = null; // the chord's own caption is the title
      m.playMode = 'chords';
      m.defaults = { land: false, lab: 0 };
    } else if (spec.chords) {
      var items = spec.chords.map(function (c) { return chordDiagram(c, 'box'); });
      // Several voicings of one chord: say which form each is ("C · A form").
      items.forEach(function (d) {
        if (d.explicitTitle || d.shape === 'custom' || d.shape === 'voicing') return;
        var dup = items.filter(function (o) { return o.chordName === d.chordName; }).length > 1;
        if (dup && d.title === prettyName(d.chordName)) d.title = prettyName(d.chordName) + ' · ' + FORM_LABEL(d.shape);
      });
      // Inversions of one chord on one string set read up the neck, lowest first (unless order: 'given').
      if (spec.order !== 'given' && items.length > 1 && items.every(function (d) { return d.shape === 'triad' && d.chordName === items[0].chordName; })) {
        var lowF = function (d) { return Math.min.apply(null, d.notes.map(function (x) { return x.f; })); };
        items = items.map(function (d, i) { return [d, i]; }).sort(function (a, b) { return lowF(a[0]) - lowF(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
      }
      m.sections.push({ items: items });
      m.playMode = 'chords';
      m.defaults = { land: false, lab: 0 };
    } else if (spec.scale) {
      var name = scaleName(spec.scale), ivs = SCALES[name];
      var k = parseNote(spec.key || 'C');
      var minorish = ivs.indexOf(3) >= 0 && ivs.indexOf(4) < 0;
      var rootNote = { letter: k.letter, acc: k.acc, pc: k.pc };
      var names = ivNames(ivs, null, name);
      var aug = spec.numbering === 'aug';
      var mk = function (notes, size, win, title, sub) {
        return { kind: 'scale', title: title || null, sub: sub || null, notes: notes, muted: [], start: win.start, n: win.n,
          root: k.pc, rootNote: rootNote, names: names, flat: prefersFlat(k, minorish), size: size };
      };
      var augDiagram = function (n, size) {
        var b = augBox(k.pc, name, n);
        // Draw the whole 6-fret window with the index-shift and pinky-shift frets shaded, as in the course charts.
        var win = b.w0 >= 1 ? { start: b.w0, n: 6 } : { start: 1, n: 5 };
        var d = mk(b.notes, size, win, 'Box ' + n, 'frets ' + (b.w0 + 1) + '–' + (b.w0 + 4) + (b.verified ? '' : ' · unverified'));
        d.shade = [b.w0, b.w0 + 5].filter(function (f) { return f >= 1; });
        return d;
      };
      var libBoxes = scaleBoxes(k.pc, name);
      var libNumber = function (i) { return ((i - libBoxes.rootIndex + libBoxes.length) % libBoxes.length) + 1; };
      var libDiagram = function (i, size) {
        var b = libBoxes[i], win = windowFor(b.map(function (n) { return n.f; }));
        return mk(b, size, win, 'Box ' + libNumber(i), 'fret ' + win.start);
      };
      var views = spec.box ? ['box'] : (spec.views || ['boxes', 'full']);
      views.forEach(function (v) {
        if (v === 'box') {
          if (aug) m.sections.push({ items: [augDiagram(spec.box, 'large')] });
          else m.sections.push({ items: [libDiagram((libBoxes.rootIndex + spec.box - 1) % libBoxes.length, 'large')] });
        } else if (v === 'boxes' || v === 'caged') {
          if (aug) {
            var ds = AUG_FORM_BOXES.map(function (n) { return { d: augDiagram(n, 'box'), w: augBox(k.pc, name, n).w0 }; });
            ds.sort(function (a, b) { return a.w - b.w; });
            m.sections.push({ title: 'Boxes', items: ds.map(function (x) { return x.d; }) });
          } else {
            m.sections.push({ title: ivs.length === 7 && !SCALE_CORE[name] ? 'Boxes · 3 notes per string' : 'Boxes', items: libBoxes.map(function (b, i) { return libDiagram(i, 'box'); }) });
          }
        } else if (v === 'full') {
          var to = spec.to || 12, notes = [];
          for (var s = 0; s < 6; s++) for (var f = 0; f <= to; f++) if (ivs.indexOf(((OPEN[s] + f) % 12 - k.pc + 12) % 12) >= 0) notes.push({ s: s, f: f });
          m.sections.push({ title: 'Full', items: [mk(notes, 'full', { start: 1, n: to })] });
        } else throw new Error('Unknown view "' + v + '". Use boxes, full or box.');
      });
      if (!spec.title) m.title = spellIv(rootNote, 0, '1') + ' ' + (SCALE_TITLE[name] || name);
      m.defaults = { land: true, lab: 2 };
    } else if (spec.notes) {
      var d = neckDiagram(spec, null);
      d.title = null; // spec.title is the widget title
      m.sections.push({ items: [d] });
      m.defaults = { land: true, lab: d.hasQuiz ? 0 : d.root !== null ? 2 : 1 };
    } else if (spec.sections) {
      spec.sections.forEach(function (sec) {
        m.sections.push({ title: sec.title, items: sec.items.map(function (it) {
          if (!it.chord) return neckDiagram(it, null);
          var cd = chordDiagram(it, 'box'); if (!spec.orientation) cd.invert = true; // chords read portrait next to landscape necks
          return cd;
        }) });
      });
      m.defaults = { land: true, lab: 2 };
    } else {
      throw new Error('Spec needs one of: chord, chords, scale, notes, sections');
    }
    var all = [];
    m.sections.forEach(function (s) { all = all.concat(s.items); });
    if (all.length === 1 && !all[0].size) all[0].size = all[0].n <= 7 ? 'large' : 'full';
    all.forEach(function (d) {
      if (!d.size) d.size = d.n > 7 ? 'full' : 'box';
      if (spec.accidentals === 'flat' || spec.accidentals === 'sharp') d.accidentals = spec.accidentals;
    });
    m.warnings = all.map(function (d) { return d.warning; }).filter(Boolean);
    m.count = all.length;
    m.strip = null;
    if (spec.strip) {
      var r0 = all[0] && all[0].root;
      if (r0 == null || !all.every(function (d) { return d.root === r0; })) {
        m.warnings.push('Interval strip needs a root shared by every diagram, so it is hidden.');
      } else {
        var present = {}, set = [];
        all.forEach(function (d) { d.notes.forEach(function (n) {
          if (n.as === 'quiz' || n.as === 'ghost') return; // don't give quiz answers away
          var iv = ((OPEN[n.s] + n.f) % 12 - r0 + 12) % 12;
          present[iv] = true; if (set.indexOf(iv) < 0) set.push(iv);
        }); });
        var first = all[0];
        m.strip = { root: r0, present: present, d: { root: r0, rootNote: first.rootNote, flat: first.flat, accidentals: first.accidentals,
          names: first.kind === 'neck' ? ivNames(set) : first.names } };
      }
    }
    return m;
  }

  // ---------------------------------------------------------------- naming helpers (shared by render and describe)

  function ivLabel(d, iv, notation) { return iv === 0 ? (notation === 'aug' ? '1' : 'R') : d.names[iv]; }
  function noteName(d, pc) {
    if (d.accidentals) return spell(pc, d.accidentals === 'flat');
    if (d.rootNote) { var iv = (pc - d.rootNote.pc + 12) % 12; return spellIv(d.rootNote, iv, d.names[iv], d.kind === 'chord'); }
    return spell(pc, d.flat);
  }
  function linkLabel(lk) {
    if (lk.label !== undefined) return lk.label;
    var a = OPEN[toStringIndex(lk.from.string)] + +lk.from.fret, b = OPEN[toStringIndex(lk.to.string)] + +lk.to.fret;
    return relName(b - a);
  }

  // ---------------------------------------------------------------- describe (text, no DOM: for checking specs)

  function describe(spec) {
    var m = buildModel(spec), nt = m.notation, out = [];
    if (m.title) out.push(m.title);
    m.sections.forEach(function (sec) {
      if (sec.title) out.push('[' + sec.title + ']');
      sec.items.forEach(function (d) {
        var head = [d.title, d.sub].filter(Boolean).join(' · ');
        var ivOf = function (n) { return d.root === null ? null : ((OPEN[n.s] + n.f) % 12 - d.root + 12) % 12; };
        var nm = function (n) { var pc = (OPEN[n.s] + n.f) % 12, iv = ivOf(n); return noteName(d, pc) + (iv === null ? '' : ' (' + ivLabel(d, iv, nt) + ')'); };
        if (d.kind === 'chord') {
          var played = d.notes.slice().sort(function (a, b) { return a.s - b.s; });
          var formTxt = d.shape === 'custom' ? 'given frets' : d.shape === 'triad' || d.shape === 'voicing' ? '' : FORM_LABEL(d.shape);
          if (formTxt && (head || '').indexOf(formTxt) >= 0) formTxt = '';
          out.push((head || d.chordName) + (formTxt ? ' · ' + formTxt : '') + (d.barre ? ' · barre at fret ' + d.barre.f : '') +
            ' · frets ' + d.frets.map(function (f) { return f === null ? 'x' : f; }).join(' ') +
            ' · notes ' + played.map(function (n) { return noteName(d, (OPEN[n.s] + n.f) % 12); }).join(' ') +
            ' · intervals ' + played.map(function (n) { return ivLabel(d, ivOf(n), nt); }).join(' ') +
            (d.bass != null && d.bass !== d.root ? ' · bass ' + noteName(d, d.bass) + ' (' + ivLabel(d, (d.bass - d.root + 12) % 12, nt) + ')' : ''));
        } else {
          out.push(d.sub ? head : (head ? head + ' · ' : '') + 'frets ' + d.start + '–' + (d.start + d.n - 1));
          for (var s = 0; s < 6; s++) {
            var on = d.notes.filter(function (n) { return n.s === s; }).sort(function (a, b) { return a.f - b.f; });
            if (!on.length) continue;
            out.push('  ' + STRING_NAMES[s] + ' (string ' + (6 - s) + '): ' + on.map(function (n) {
              return 'fret ' + n.f + ' ' + nm(n) + (n.as ? ' [' + n.as + ']' : '');
            }).join(', '));
          }
          (d.links || []).forEach(function (lk) {
            out.push('  link string ' + lk.from.string + ' fret ' + lk.from.fret + ' → string ' + lk.to.string + ' fret ' + lk.to.fret + ': ' + linkLabel(lk));
          });
        }
      });
    });
    if (m.strip) {
      var lit = [];
      for (var i = 0; i < 12; i++) if (i === 0 || m.strip.present[i]) lit.push(ivLabel(m.strip.d, i, nt) + '=' + noteName(m.strip.d, m.strip.root + i));
      out.push('strip: ' + lit.join(' '));
    }
    out.push('warnings: ' + (m.warnings.length ? m.warnings.join(' | ') : 'none'));
    return out.join('\n');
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
    '.gv{--gv-fg:#2B2925;--gv-ink:#FAF8F3;--gv-tc:#B4664A;--gv-cr:#FBF3EC;--gv-pill:rgba(0,0,0,.06);--gv-off:rgba(0,0,0,.06);--gv-muted:#8a8780;--gv-danger:#A32D2D;--gv-font:var(--font-sans,-apple-system,system-ui,sans-serif);' + degreeVars('light') + ';display:block;width:100%}',
    '[data-mode="dark"] .gv,.gv[data-theme="dark"]{--gv-fg:#E8DFCF;--gv-ink:#141312;--gv-pill:rgba(255,255,255,.07);--gv-off:rgba(255,255,255,.07);--gv-muted:#9c9a92;--gv-danger:#F09595;' + degreeVars('dark') + '}',
    '@media (prefers-color-scheme:dark){:root:not([data-mode="light"]) .gv:not([data-theme="light"]){--gv-fg:#E8DFCF;--gv-ink:#141312;--gv-pill:rgba(255,255,255,.07);--gv-off:rgba(255,255,255,.07);--gv-muted:#9c9a92;--gv-danger:#F09595;' + degreeVars('dark') + '}}',
    '.gv svg{display:block;width:100%;height:auto;overflow:visible}',
    '.gv .gv-btn,.gv .gv-dot,.gv .gv-hit{cursor:pointer;outline:none}',
    '.gv .gv-btn:focus-visible .gv-ring,.gv .gv-hit:focus-visible{stroke:var(--gv-tc);stroke-width:2}',
    '@media (prefers-reduced-motion:no-preference){.gv .gv-sq{transition:fill .3s ease}.gv .gv-dot,.gv .gv-cap{transition:fill .3s ease,stroke .2s ease}.gv .gv-lbl{transition:opacity .2s ease}.gv .gv-ring,.gv .gv-fillc,.gv .gv-ic,.gv .gv-tl{transition:fill .25s ease,stroke .25s ease,opacity .2s ease,transform .3s cubic-bezier(.65,0,.35,1)}}'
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
    spec = spec || {};
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) throw new Error('guitar-viz: target not found');
    host.classList.add('gv');
    host.innerHTML = '';
    var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var model;
    try { model = buildModel(spec); } catch (err) {
      host.innerHTML = '<div style="font:13px var(--gv-font);color:var(--gv-danger);padding:8px 0">guitar-viz: ' + String(err.message).replace(/</g, '&lt;') + '</div>';
      if (global.console) console.error('guitar-viz:', err);
      return null;
    }
    var nt = model.notation, degreeMode = model.colours === 'degrees';
    var toolbar = spec.toolbar !== false;
    // Narrow hosts (phones) get a narrower drawing so everything renders bigger; reflows on resize.
    var narrow = false, vbW = VB_W, AW = 0;
    function setWidth(w) { narrow = w > 0 && w < 500; vbW = narrow ? 420 : VB_W; AW = toolbar ? vbW - TOOL_W - 28 : vbW; }
    setWidth(host.clientWidth || VB_W);
    var LAB = { off: 0, notes: 1, intervals: 2, aug: 2 };
    var st = {
      root: spec.highlightRoot !== false,
      // Explicit labels win; else Scotty's notation means intervals (except in quizzes), else the view's default.
      lab: LAB[model.labels] != null ? LAB[model.labels] : model.strip || (nt === 'aug' && !model.isQuiz) ? 2 : model.defaults.lab,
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
      if (narrow && d.size === 'box' && landOf(d)) return { SS: 22, FS: 34, r: 10.5, fs: 12, num: 13 }; // stacked boxes on phones: bigger
      if (d.size === 'full' && !landOf(d)) return { SS: 22, FS: 32, r: 10, fs: 11, num: 12 };
      if (d.size === 'full') { var fs = Math.min(z.FS, Math.floor((AW - 44) / d.n)); return { SS: z.SS, FS: fs, r: Math.min(z.r, fs * 0.36), fs: z.fs, num: z.num }; }
      return z;
    }
    function capH(d) { return d.title ? (d.sub ? 34 : 24) : 0; }
    // Per-diagram orientation: chords in sections read portrait; on phones a full neck turns portrait so it stays readable.
    function landOf(d) { var inv = d.invert || (narrow && d.size === 'full'); return inv ? !st.land : st.land; }
    function measure(d) {
      var z = sz(d), cap = capH(d), L = landOf(d), large = d.size === 'large';
      if (L) return { w: 30 + d.n * z.FS + z.r + 2, h: cap + z.r + 2 + 5 * z.SS + z.r + 20 };
      return { w: (large ? 44 : 34) + 5 * z.SS + z.r + 2, h: cap + 28 + d.n * z.FS + 8 };
    }

    function pos(d, z, gx, gy, s, f) {
      var L = landOf(d), open = f === 0;
      if (L) return [open ? gx - 15 : gx + (f - d.start + 0.5) * z.FS, gy + (5 - s) * z.SS];
      return [gx + s * z.SS, open ? gy - 15 : gy + (f - d.start + 0.5) * z.FS];
    }

    function drawDiagram(d, ox, oy) {
      var z = sz(d), L = landOf(d), large = d.size === 'large', cap = capH(d);
      var g = el('g', { 'class': 'gv-diagram' }, layer);
      var gx = L ? ox + 30 : ox + (large ? 44 : 34);
      var gy = L ? oy + cap + z.r + 2 : oy + cap + 28;
      var W = L ? d.n * z.FS : 5 * z.SS, H = L ? 5 * z.SS : d.n * z.FS;
      var capEl = null;
      if (d.title) {
        capEl = el('text', { 'class': 'gv-cap', x: gx + W / 2, y: oy + 9, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 14, style: 'fill:var(--gv-fg);font-family:var(--gv-font)' }, layer, d.title);
        if (d.sub) el('text', { x: gx + W / 2, y: oy + 24, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 11, style: 'fill:var(--gv-muted);font-family:var(--gv-font)' }, layer, d.sub);
      }
      var hit = el('rect', { 'class': 'gv-hit', x: gx - 4, y: gy - 4, width: W + 8, height: H + 8, fill: 'transparent', tabindex: 0, role: 'button', 'aria-label': 'Play ' + (d.title || 'this shape') }, g);
      // Shaded index-shift / pinky-shift frets (AUG boxes).
      (d.shade || []).forEach(function (f) {
        var k = f - d.start; if (k < 0 || k >= d.n) return;
        el('rect', L ? { x: gx + k * z.FS, y: gy, width: z.FS, height: H } : { x: gx, y: gy + k * z.FS, width: W, height: z.FS }, g).style.fill = 'var(--gv-off)';
      });
      var line = function (x1, y1, x2, y2) { el('line', { x1: x1, y1: y1, x2: x2, y2: y2, style: 'stroke:' + FG, 'stroke-width': large ? 1.25 : 1.1 }, g); };
      for (var s = 0; s < 6; s++) L ? line(gx, gy + s * z.SS, gx + W, gy + s * z.SS) : line(gx + s * z.SS, gy, gx + s * z.SS, gy + H);
      for (var i = 0; i <= d.n; i++) L ? line(gx + i * z.FS, gy, gx + i * z.FS, gy + H) : line(gx, gy + i * z.FS, gx + W, gy + i * z.FS);
      if (d.start === 1) L ? line(gx + 4, gy, gx + 4, gy + H) : line(gx, gy + 4, gx + W, gy + 4);
      var texts = [];
      // Fret numbers: every fret on a large diagram, the usual inlay frets on a full neck, else the first fret.
      var nums = [];
      for (var k = 0; k < d.n; k++) {
        var fret = d.start + k;
        if (large || (k === 0 && !(d.kind === 'scale' && d.sub && d.size === 'box')) || (d.size === 'full' && [3, 5, 7, 9, 12, 15, 17, 19, 21].indexOf(fret) >= 0)) nums.push(k);
      }
      nums.forEach(function (k) {
        var nx = L ? gx + (k + 0.5) * z.FS : gx - (large ? 26 : 18), ny = L ? gy + H + z.r + 10 : gy + (k + 0.5) * z.FS;
        var muted = d.size === 'full' && k > 0;
        texts.push(el('text', { x: nx, y: ny, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': muted ? z.num - 1 : z.num, style: 'fill:' + (muted ? 'var(--gv-muted)' : 'var(--gv-fg)') + ';font-family:var(--gv-font)' }, g, d.start + k));
      });
      // Barre bar behind the dots: a slim, softer rod so each dot (and its label) on the barred fret stays distinct.
      if (d.barre) {
        var pa = pos(d, z, gx, gy, d.barre.from, d.barre.f), pb = pos(d, z, gx, gy, d.barre.to, d.barre.f), th = z.r * 0.8;
        var bx = Math.min(pa[0], pb[0]), by = Math.min(pa[1], pb[1]);
        el('rect', L ? { x: bx - th / 2, y: by - z.r * 0.2, width: th, height: Math.abs(pb[1] - pa[1]) + z.r * 0.4, rx: th / 2 }
                     : { x: bx - z.r * 0.2, y: by - th / 2, width: Math.abs(pb[0] - pa[0]) + z.r * 0.4, height: th, rx: th / 2 }, g).style.cssText = 'fill:' + FG + ';opacity:0.45';
      }
      d.muted.forEach(function (s) {
        var p = pos(d, z, gx, gy, s, 0), r = z.r * 0.52;
        el('path', { d: 'M' + (p[0] - r) + ' ' + (p[1] - r) + 'L' + (p[0] + r) + ' ' + (p[1] + r) + 'M' + (p[0] + r) + ' ' + (p[1] - r) + 'L' + (p[0] - r) + ' ' + (p[1] + r), style: 'stroke:' + FG + ';fill:none', 'stroke-width': 1.25 }, g);
      });
      var linkLines = el('g', {}, g); // under the dots
      var mine = [], at = {};
      // Slash chord: a ring around the bass note, the note that makes it "D/F♯" rather than plain D.
      var bassS = d.kind === 'chord' && d.bass != null && d.bass !== d.root && d.notes.length ? Math.min.apply(null, d.notes.map(function (n) { return n.s; })) : -1;
      d.notes.forEach(function (n) {
        var midi = OPEN[n.s] + n.f, pc = midi % 12, open = n.f === 0;
        var p = pos(d, z, gx, gy, n.s, n.f);
        if (n.s === bassS && pc === d.bass) el('circle', { 'class': 'gv-bassring', cx: p[0], cy: p[1], r: z.r + 3.2, style: 'fill:none;stroke:' + FG + ';stroke-dasharray:2.4 2', 'stroke-width': 1.3 }, g);
        var c = el('circle', { 'class': 'gv-dot', cx: p[0], cy: p[1], r: open ? z.r - 1 : z.r, 'stroke-width': 1.25, style: 'transform-box:fill-box;transform-origin:center' }, g);
        var t = el('text', { 'class': 'gv-lbl', x: p[0], y: p[1] + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': z.fs, style: 'font-family:var(--gv-font);pointer-events:none;transform-box:fill-box;transform-origin:center' }, g);
        texts.push(t);
        var o = { c: c, t: t, d: d, s: n.s, f: n.f, midi: midi, pc: pc, open: open, as: n.as, label: n.label, answer: n.answer, revealed: false, onReveal: [] };
        dots.push(o); mine.push(o); at[n.s + ':' + n.f] = o;
        c.addEventListener('click', function (e) {
          e.stopPropagation();
          if (o.as === 'quiz' && !o.revealed) { o.revealed = true; paint(true, o); o.onReveal.forEach(function (fn) { fn(); }); }
          pluck(midi, 0, 0.85, 2, null); pulse(o, 0);
        });
      });
      // Links: line under the dots, label pill on top. A link to an unrevealed quiz note shows "?" until tapped.
      (d.links || []).forEach(function (lk) {
        var sa = toStringIndex(lk.from.string), sb = toStringIndex(lk.to.string);
        var pa = pos(d, z, gx, gy, sa, +lk.from.fret), pb = pos(d, z, gx, gy, sb, +lk.to.fret);
        el('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1], style: 'stroke:var(--gv-tc)', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.85 }, linkLines);
        var label = linkLabel(lk);
        if (!label) return;
        var quiz = [at[sa + ':' + lk.from.fret], at[sb + ':' + lk.to.fret]].filter(function (o) { return o && o.as === 'quiz'; });
        var hidden = quiz.some(function (o) { return !o.revealed; });
        var dx = pb[0] - pa[0], dy = pb[1] - pa[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
        var place = function (text) {
          var lw = String(text).length * 6.4 + 12, reach = z.r + 6 + Math.abs(dx / dl) * lw / 2 + Math.abs(dy / dl) * 10;
          var mx = pb[0] + dx / dl * reach, my = pb[1] + dy / dl * reach;
          // keep the pill on the diagram: within the grid (plus a dot's width), and inside the drawing
          mx = Math.max(gx - z.r + lw / 2, Math.min(gx + W + z.r - lw / 2, mx));
          my = Math.max(gy - z.r + 10, Math.min(gy + H + z.r - 10, my));
          mx = Math.max(lw / 2 + 2, Math.min(AW - lw / 2 - 2, mx));
          rect.setAttribute('x', mx - lw / 2); rect.setAttribute('y', my - 10); rect.setAttribute('width', lw);
          tx.setAttribute('x', mx); tx.setAttribute('y', my + 0.5); tx.textContent = text;
        };
        var lg = el('g', {}, g);
        var rect = el('rect', { height: 20, rx: 10, style: 'fill:var(--gv-tc)' }, lg);
        var tx = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 11, style: 'fill:var(--gv-cr);font-family:var(--gv-font);transform-box:fill-box;transform-origin:center' }, lg);
        texts.push(tx);
        // A link to an unrevealed quiz note has no label at all (a "?" pill looks like an extra note).
        place(label);
        if (hidden) lg.style.display = 'none';
        quiz.forEach(function (o) {
          o.onReveal.push(function () {
            if (quiz.some(function (q) { return !q.revealed; })) return;
            lg.style.display = '';
            if (!reduce) tx.animate([{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
          });
        });
      });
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
        var SG = 4, S = Math.min(26, Math.floor((AW - 11 * SG) / 12)), x0 = (AW - (12 * S + 11 * SG)) / 2;
        for (var i = 0; i < 12; i++) (function (i) {
          var sx = x0 + i * (S + SG);
          var g = el('g', { 'class': 'gv-btn', role: 'button', tabindex: 0, 'aria-label': 'Play the ' + relName(i) + ' from the root', style: 'transform-box:fill-box;transform-origin:center' }, layer);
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
        // Wrap long warnings to the drawing width (about 6.4px per character at 12px).
        var words = ('⚠ ' + w).split(' '), lines = [''], max = Math.floor(AW / 6.4);
        words.forEach(function (wd) { var cur = lines[lines.length - 1]; if (cur && (cur + ' ' + wd).length > max) lines.push(wd); else lines[lines.length - 1] = cur ? cur + ' ' + wd : wd; });
        lines.forEach(function (ln) {
          el('text', { x: AW / 2, y: y + 6, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, style: 'fill:var(--gv-danger);font-family:var(--gv-font)' }, layer, ln);
          y += 17;
        });
        y += 3;
      });
      svg.setAttribute('viewBox', '0 0 ' + vbW + ' ' + Math.ceil(Math.max(y, toolbar ? 186 : 0)));
      tools.setAttribute('transform', 'translate(' + (vbW - VB_W) + ' 0)');
      paint(false);
    }

    function isRootDot(o) { return o.as === 'root' || (!o.as && o.d.root !== null && o.pc === o.d.root); }

    function label(o) {
      var d = o.d, iv = d.root === null ? null : (o.pc - d.root + 12) % 12;
      if (o.as === 'quiz') return o.revealed ? (o.answer != null ? o.answer : noteName(d, o.pc)) : '?';
      if (o.label != null) return o.label;
      if (st.lab === 1) return noteName(d, o.pc);
      if (st.lab === 2 && iv !== null) return ivLabel(d, iv, nt);
      if (d.hasQuiz && iv === 0) return ivLabel(d, 0, nt); // quizzes keep a labelled reference point
      return '';
    }

    function paint(pop, only) {
      dots.forEach(function (o) {
        if (only && o !== only) return;
        var tc = (st.root && isRootDot(o)) || o.as === 'accent' || (o.as === 'quiz' && o.revealed);
        var c = o.c.style, t = o.t.style;
        // Degree colours (Scotty): fill = the note's degree; unrevealed quiz notes stay neutral so colour can't give the answer.
        var deg = degreeMode && o.d.root !== null && o.as !== 'ghost' && !(o.as === 'quiz' && !o.revealed)
          ? degreeOf(o.d.names[(o.pc - o.d.root + 12) % 12]) : 0;
        if (o.as === 'ghost') { c.fill = 'transparent'; c.stroke = FG; c.opacity = 0.45; t.fill = FG; t.opacity = 0.6; }
        else if (o.open && o.as !== 'quiz') {
          var ringCol = deg ? 'var(--gv-d' + deg + ')' : tc ? 'var(--gv-tc)' : FG;
          c.fill = 'transparent'; c.stroke = ringCol; c.strokeWidth = deg || tc ? 2.2 : 1.25; c.opacity = 1; t.fill = deg ? FG : tc ? 'var(--gv-tc)' : FG;
        }
        else if (deg) { c.fill = 'var(--gv-d' + deg + ')'; c.stroke = 'none'; c.opacity = 1; t.fill = 'var(--gv-t' + deg + ')'; }
        else { c.fill = tc ? 'var(--gv-tc)' : FG; c.stroke = 'none'; c.opacity = 1; t.fill = tc ? 'var(--gv-cr)' : 'var(--gv-ink)'; }
        var lb = label(o);
        if (lb) {
          o.t.textContent = lb; if (o.as !== 'ghost') t.opacity = 1;
          if (pop && !reduce) o.t.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
        } else t.opacity = 0;
      });
      if (!only) strip.forEach(function (q) {
        var sp = model.strip, isRoot = q.i === 0, lit = isRoot || sp.present[q.i], tc = isRoot && st.root;
        var dg = degreeMode && lit ? degreeOf(sp.d.names[q.i]) : 0;
        q.rect.style.fill = dg ? 'var(--gv-d' + dg + ')' : tc ? 'var(--gv-tc)' : lit ? FG : 'var(--gv-off)';
        q.t.style.fill = dg ? 'var(--gv-t' + dg + ')' : tc ? 'var(--gv-cr)' : lit ? 'var(--gv-ink)' : 'var(--gv-muted)';
        q.t.style.opacity = lit ? 1 : 0.7;
        q.t.textContent = st.lab === 1 ? noteName(sp.d, sp.root + q.i) : st.lab === 2 ? ivLabel(sp.d, q.i, nt) : '';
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

    // Reflow when the host crosses the phone/desktop width.
    if (global.ResizeObserver) {
      var ro = new global.ResizeObserver(function (entries) {
        var w = entries[0].contentRect.width, was = narrow;
        setWidth(w);
        if (narrow !== was) build();
      });
      ro.observe(host);
    }

    if (spec.audio !== false) {
      var need = {};
      model.sections.forEach(function (s) { s.items.forEach(function (d) { d.notes.forEach(function (n) { need[OPEN[n.s] + n.f] = 1; }); }); });
      if (model.strip) for (var si = 0; si < 12; si++) need[48 + model.strip.root + si] = 1;
      if (status) status.textContent = 'Loading…';
      // If samples are blocked (e.g. artifact pages), fall back to the synth quietly.
      audioLoad(Object.keys(need).map(Number)).then(function () { if (status) status.textContent = ''; });
    }

    return {
      element: host, model: model,
      play: playAll, stop: stop,
      set: function (s) {
        if ('labels' in s) st.lab = LAB[s.labels];
        if ('highlightRoot' in s) st.root = !!s.highlightRoot;
        if ('orientation' in s && (s.orientation === 'landscape') !== st.land) { st.land = !st.land; build(); }
        paint(false);
      }
    };
  }

  var GV = {
    version: VERSION, render: render, describe: describe,
    key: function (key, mode, sevenths) { return keyChords(key, mode, sevenths).map(function (c) { return { numeral: c.numeral, chord: c.name, scale: c.scale }; }); },
    voicing: function (name, opts) { var v = voicing(name, opts); var o = { frets: v.frets, shape: v.shape }; if (v.slashMissed) o.slashMissed = true; return o; },
    parseChord: parseChord, checkVoicing: function (frets, name) { return checkVoicing(parseFrets(frets), parseChord(name)); },
    scales: Object.keys(SCALES).concat(Object.keys(SCALE_ALIAS)), chordTypes: Object.keys(QUAL),
    // For tests only; not part of the public API.
    _internal: { buildModel: buildModel, scaleBoxes: scaleBoxes, augBox: augBox, SCALES: SCALES, SHAPES: SHAPES, OPEN_VOICINGS: OPEN_VOICINGS,
      OPEN: OPEN, parseFrets: parseFrets, spellIv: spellIv, ivNames: ivNames, relName: relName, scaleName: scaleName, AUG_FORM_BOXES: AUG_FORM_BOXES,
      keyChords: keyChords, resolveNumeral: resolveNumeral, parseInterval: parseInterval, degreeOf: degreeOf, DEGREE_COLOURS: DEGREE_COLOURS, triadVoicing: triadVoicing, quizToNotes: quizToNotes }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = GV;
  if (global) global.GV = GV;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
