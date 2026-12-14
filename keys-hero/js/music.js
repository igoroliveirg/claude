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

  // Solfège names used in Brazil (Dó, Ré, Mi...).
  const SOLFEGE = ['Dó', 'Dó sustenido', 'Ré', 'Mi bemol', 'Mi', 'Fá', 'Fá sustenido', 'Sol', 'Lá bemol', 'Lá', 'Si bemol', 'Si'];
  KH.SOLFEGE = SOLFEGE;
  KH.solfege = (m) => SOLFEGE[mod12(m)];

  KH.INTERVALS = [
    'tônica',
    '2ª menor (1 semitom)',
    '2ª maior (1 tom)',
    '3ª menor',
    '3ª maior',
    '4ª justa',
    'trítono',
    '5ª justa',
    '6ª menor',
    '6ª maior',
    '7ª menor',
    '7ª maior',
  ];

  // Chord types: suffix -> intervals in half steps from the root.
  KH.CHORD_TYPES = {
    '': { iv: [0, 4, 7], name: 'maior', short: 'maior', feel: 'brilhante, alegre, estável', formula: 'Tônica + 4 + 3' },
    m: { iv: [0, 3, 7], name: 'menor', short: 'menor', feel: 'mais escuro, triste, emotivo', formula: 'Tônica + 3 + 4' },
    dim: { iv: [0, 3, 6], name: 'diminuto', short: 'diminuto', feel: 'tenso, misterioso', formula: 'Tônica + 3 + 3' },
    aug: { iv: [0, 4, 8], name: 'aumentado', short: 'aumentado', feel: 'sonhador, sem resolução', formula: 'Tônica + 4 + 4' },
    sus2: { iv: [0, 2, 7], name: 'com 2ª suspensa', short: 'com 2ª suspensa', feel: 'aberto, flutuante', formula: 'Tônica + 2 + 5' },
    sus4: { iv: [0, 5, 7], name: 'com 4ª suspensa', short: 'com 4ª suspensa', feel: 'aberto, pede para resolver', formula: 'Tônica + 5 + 2' },
    '7': { iv: [0, 4, 7, 10], name: 'com sétima (dominante)', short: 'com sétima', feel: 'blueseiro, pede movimento', formula: 'Maior + 7ª menor' },
    maj7: { iv: [0, 4, 7, 11], name: 'com sétima maior', short: 'com sétima maior', feel: 'sonhador, jazzístico', formula: 'Maior + 7ª maior' },
    m7: { iv: [0, 3, 7, 10], name: 'menor com sétima', short: 'menor com sétima', feel: 'suave, aveludado', formula: 'Menor + 7ª menor' },
    '6': { iv: [0, 4, 7, 9], name: 'com sexta', short: 'com sexta', feel: 'doce, vintage', formula: 'Maior + 6ª' },
    m6: { iv: [0, 3, 7, 9], name: 'menor com sexta', short: 'menor com sexta', feel: 'misterioso', formula: 'Menor + 6ª' },
    add9: { iv: [0, 2, 4, 7], name: 'com nona adicionada', short: 'com nona', feel: 'cintilante, pop moderno', formula: 'Maior + 9ª' },
  };

  // Build a chord. root like "C4", type suffix, inversion 0/1/2.
  KH.chord = function (root, type = '', inversion = 0) {
    const r = typeof root === 'number' ? root : KH.n(root);
    let notes = KH.CHORD_TYPES[type].iv.map((i) => r + i);
    for (let k = 0; k < inversion; k++) notes = notes.slice(1).concat(notes[0] + 12);
    const label = NAMES[mod12(r)] + type + (inversion ? '/' + NAMES[mod12(notes[0])] : '');
    return { notes, label, root: mod12(r), type };
  };

  // Portuguese name for a chord symbol: "Am" -> "Lá menor", "G/B" -> "Sol maior com baixo em Si".
  const PC_OF = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const parsePc = (s) => {
    const m = /^([A-G])([#b♯♭]?)/.exec(s);
    if (!m) return null;
    let pc = PC_OF[m[1]];
    if (m[2] === '#' || m[2] === '♯') pc++;
    if (m[2] === 'b' || m[2] === '♭') pc--;
    return { pc: mod12(pc), len: m[0].length };
  };
  KH.chordName = function (label) {
    if (!label) return '';
    let s = String(label).trim();
    let withBass = false;
    if (/\+\s*baixo$/.test(s)) {
      withBass = true;
      s = s.replace(/\s*\+\s*baixo$/, '');
    }
    const [main, slash] = s.split('/');
    const r = parsePc(main);
    if (!r) return '';
    const suf = main.slice(r.len);
    const t = KH.CHORD_TYPES[suf];
    let out;
    if (t) out = SOLFEGE[r.pc] + ' ' + t.short;
    else {
      // anything else (Brazilian cifra symbols, extensions): describe it
      const c = KH.parseChord && KH.parseChord(main);
      if (!c || !c.ok) return '';
      const q = c.third === 3 ? (c.fifth === 6 ? (c.seventh === 10 ? 'meio-diminuto' : 'diminuto') : 'menor') : c.third === 5 ? 'com 4ª suspensa' : c.third === 2 ? 'com 2ª suspensa' : c.fifth === 8 ? 'aumentado' : 'maior';
      const sev = c.seventh === 11 ? ' com sétima maior' : c.seventh === 10 && q !== 'meio-diminuto' ? ' com sétima' : c.seventh === 9 ? ' com sétima diminuta' : '';
      out = SOLFEGE[r.pc] + ' ' + q + sev + (c.ext.length ? ' e tensões' : '');
    }
    if (slash) {
      const b = parsePc(slash);
      if (b) out += ' com baixo em ' + SOLFEGE[b.pc];
    }
    if (withBass) out += ' + baixo';
    return out;
  };

  // Detect what the player is holding. Returns {name, detail, kind}.
  KH.detect = function (midiNotes) {
    if (!midiNotes.length) return null;
    const sorted = [...midiNotes].sort((a, b) => a - b);
    const bass = mod12(sorted[0]);
    const pcs = [...new Set(sorted.map(mod12))];
    if (pcs.length === 1) {
      return { kind: 'note', name: NAMES[pcs[0]], full: SOLFEGE[pcs[0]], detail: 'nota única', root: pcs[0], pcs };
    }
    if (pcs.length === 2) {
      const iv = mod12(pcs.find((p) => p !== bass) - bass);
      return {
        kind: 'interval',
        name: NAMES[bass] + ' + ' + NAMES[mod12(bass + iv)],
        full: SOLFEGE[bass] + ' + ' + SOLFEGE[mod12(bass + iv)],
        detail: iv + ' semitons · ' + KH.INTERVALS[iv],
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
      return { kind: 'cluster', name: pcs.map((p) => NAMES[p]).join(' '), full: pcs.map((p) => SOLFEGE[p]).join(' · '), detail: 'ainda não é um acorde conhecido', pcs };
    }
    // Prefer the interpretation whose root is the bass note.
    matches.sort((a, b) => (a.root === bass ? -1 : 0) - (b.root === bass ? -1 : 0));
    const best = matches[0];
    let name = NAMES[best.root] + best.suf;
    let inv = 'posição fundamental';
    if (best.root !== bass) {
      name += '/' + NAMES[bass];
      const bassIv = mod12(bass - best.root);
      inv = bassIv <= 4 ? '1ª inversão' : bassIv <= 8 ? '2ª inversão' : '3ª inversão';
    }
    return {
      kind: 'chord',
      name,
      full: KH.chordName(name),
      detail: best.t.name + ' · ' + inv,
      feel: best.t.feel,
      formula: best.t.formula,
      root: best.root,
      type: best.suf,
      pcs,
    };
  };

  // Colour for a pitch class (gem colour of falling notes and highlighted keys).
  // The notes keep a rainbow (one colour per note name) even though the rest
  // of the interface is black, orange and white.
  KH.pcHue = (pc) => (mod12(pc) * 30 + 200) % 360;
  KH.pcColor = (pc, l = 60, a = 1) => `hsla(${KH.pcHue(pc)}, 90%, ${l}%, ${a})`;
})();
