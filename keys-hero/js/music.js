// Music theory core: note names, chords, intervals and a chord detector.
(function () {
  const KH = (window.KH = window.KH || {});

  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const mod12 = (n) => ((n % 12) + 12) % 12;
  KH.mod12 = mod12;
  KH.NAMES = NAMES;
  KH.noteName = (m) => NAMES[mod12(m)];
  KH.noteNameOct = (m) => NAMES[mod12(m)] + (Math.floor(m / 12) - 1);
  KH.isBlack = (m) => [1, 3, 6, 8, 10].includes(mod12(m));

  // "C4" -> 60, "F#3" -> 54, "Bb3" -> 58
  KH.n = function (s) {
    const m = /^([A-G])([#b♯♭]?)(-?\d)$/.exec(s);
    if (!m) throw new Error('bad note ' + s);
    let pc = LETTER_PC[m[1]];
    if (m[2] === '#' || m[2] === '♯') pc += 1;
    if (m[2] === 'b' || m[2] === '♭') pc -= 1;
    return (parseInt(m[3], 10) + 1) * 12 + pc;
  };

  KH.INTERVALS = [
    'root',
    'minor 2nd (1 half step)',
    'major 2nd (whole step)',
    'minor 3rd',
    'major 3rd',
    'perfect 4th',
    'tritone',
    'perfect 5th',
    'minor 6th',
    'major 6th',
    'minor 7th',
    'major 7th',
  ];

  // Chord types: suffix -> intervals in half steps from the root.
  KH.CHORD_TYPES = {
    '': { iv: [0, 4, 7], name: 'major', feel: 'bright, happy, stable', formula: 'Root + 4 + 3' },
    m: { iv: [0, 3, 7], name: 'minor', feel: 'darker, sad, emotional', formula: 'Root + 3 + 4' },
    dim: { iv: [0, 3, 6], name: 'diminished', feel: 'tense, spooky', formula: 'Root + 3 + 3' },
    aug: { iv: [0, 4, 8], name: 'augmented', feel: 'dreamy, unresolved', formula: 'Root + 4 + 4' },
    sus2: { iv: [0, 2, 7], name: 'suspended 2nd', feel: 'open, floating', formula: 'Root + 2 + 5' },
    sus4: { iv: [0, 5, 7], name: 'suspended 4th', feel: 'open, wants to resolve', formula: 'Root + 5 + 2' },
    '7': { iv: [0, 4, 7, 10], name: 'dominant 7th', feel: 'bluesy, wants to move', formula: 'Major + minor 7th' },
    maj7: { iv: [0, 4, 7, 11], name: 'major 7th', feel: 'dreamy, jazzy', formula: 'Major + major 7th' },
    m7: { iv: [0, 3, 7, 10], name: 'minor 7th', feel: 'smooth, mellow', formula: 'Minor + minor 7th' },
    '6': { iv: [0, 4, 7, 9], name: 'major 6th', feel: 'sweet, vintage', formula: 'Major + 6th' },
    m6: { iv: [0, 3, 7, 9], name: 'minor 6th', feel: 'mysterious', formula: 'Minor + 6th' },
    add9: { iv: [0, 2, 4, 7], name: 'add 9', feel: 'shimmering, modern pop', formula: 'Major + 9th' },
  };

  // Build a chord. root like "C4", type suffix, inversion 0/1/2.
  KH.chord = function (root, type = '', inversion = 0) {
    const r = typeof root === 'number' ? root : KH.n(root);
    let notes = KH.CHORD_TYPES[type].iv.map((i) => r + i);
    for (let k = 0; k < inversion; k++) notes = notes.slice(1).concat(notes[0] + 12);
    const label = NAMES[mod12(r)] + type + (inversion ? '/' + NAMES[mod12(notes[0])] : '');
    return { notes, label, root: mod12(r), type };
  };

  // Detect what the player is holding. Returns {name, detail, kind}.
  KH.detect = function (midiNotes) {
    if (!midiNotes.length) return null;
    const sorted = [...midiNotes].sort((a, b) => a - b);
    const bass = mod12(sorted[0]);
    const pcs = [...new Set(sorted.map(mod12))];
    if (pcs.length === 1) {
      return { kind: 'note', name: NAMES[pcs[0]], detail: 'single note', root: pcs[0], pcs };
    }
    if (pcs.length === 2) {
      const iv = mod12(pcs.find((p) => p !== bass) - bass);
      return {
        kind: 'interval',
        name: NAMES[bass] + ' + ' + NAMES[mod12(bass + iv)],
        detail: iv + ' half steps · ' + KH.INTERVALS[iv],
        root: bass,
        pcs,
      };
    }
    const matches = [];
    for (const root of pcs) {
      const ivs = pcs.map((p) => mod12(p - root)).sort((a, b) => a - b);
      for (const [suf, t] of Object.entries(KH.CHORD_TYPES)) {
        if (t.iv.length === ivs.length && t.iv.every((v, i) => v === ivs[i])) {
          matches.push({ root, suf, t });
        }
      }
    }
    if (!matches.length) {
      return { kind: 'cluster', name: pcs.map((p) => NAMES[p]).join(' '), detail: 'not a standard chord (yet!)', pcs };
    }
    // Prefer the interpretation whose root is the bass note.
    matches.sort((a, b) => (a.root === bass ? -1 : 0) - (b.root === bass ? -1 : 0));
    const best = matches[0];
    let name = NAMES[best.root] + best.suf;
    let inv = 'root position';
    if (best.root !== bass) {
      name += '/' + NAMES[bass];
      const bassIv = mod12(bass - best.root);
      inv = bassIv <= 4 ? '1st inversion' : bassIv <= 8 ? '2nd inversion' : '3rd inversion';
    }
    return {
      kind: 'chord',
      name,
      detail: best.t.name + ' · ' + inv,
      feel: best.t.feel,
      formula: best.t.formula,
      root: best.root,
      type: best.suf,
      pcs,
    };
  };

  // Colour for a pitch class: a rainbow around the octave, like guitar-game gems.
  KH.pcHue = (pc) => (mod12(pc) * 30 + 200) % 360;
  KH.pcColor = (pc, l = 60, a = 1) => `hsla(${KH.pcHue(pc)}, 90%, ${l}%, ${a})`;
})();
