// Chord engine: parse any chord symbol (international and Brazilian cifra
// notation), simplify it for a difficulty level, voice it close to the
// previous chord, transpose, and parse bar-based chord charts.
// Also holds the song library registry (KH.LIBRARY / KH.addSongs).
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const KH = (G.KH = G.KH || {});
  const mod = (x) => ((x % 12) + 12) % 12;

  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  function notePc(s) {
    if (!s || !(s[0] in LETTER)) return null;
    let pc = LETTER[s[0]];
    for (const c of s.slice(1)) pc += c === '#' || c === '♯' ? 1 : c === 'b' || c === '♭' ? -1 : 0;
    return mod(pc);
  }

  const cache = new Map();
  // Returns { sym, root, bass, tones (intervals), third, fifth, seventh, ext[], ok }
  function parseChord(raw) {
    if (raw == null) return null;
    const sym = String(raw).trim();
    if (!sym || sym === '-' || /^n\.?c\.?$/i.test(sym)) return null;
    if (cache.has(sym)) return cache.get(sym);
    let ok = true;
    let s = sym.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/Δ/g, 'maj7').replace(/[°º]/g, 'dim').replace(/ø/g, 'm7b5');
    // cifra habits: Am7/9, E7/9-, D6/9, A4/7, G5+ (slash + number = extension, not a bass note)
    s = s.replace(/\(([^)]*)\)/g, (_, inner) => '(' + inner.replace(/\//g, ',') + ')'); // (9/4) -> (9,4)
    s = s.replace(/^([A-G][#b]?)5\+(?=$|\/)/, '$1aug');
    s = s.replace(/\/(\d[\d/#b+-]*)/g, (_, ext) => '(' + ext.replace(/\//g, ',') + ')');
    // inside extensions: 9- = b9, 5+ = #5, 11+ = #11
    s = s.replace(/\(([^)]*)\)/g, (_, inner) => '(' + inner.replace(/(\d+)([+-])/g, (__, d, sg) => (sg === '+' ? '#' : 'b') + d) + ')');
    // parenthesised extensions: Am7(9), E7(b9), C(add9), G7(4)
    const ext = [];
    s = s.replace(/\(([^)]*)\)/g, (_, inner) => {
      inner.split(/[,/ ]+/).filter(Boolean).forEach((t) => ext.push(t));
      return '';
    });
    const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s);
    if (!m) {
      const r = { sym, ok: false };
      cache.set(sym, r);
      return r;
    }
    const root = notePc(m[1]);
    const bass = m[3] ? notePc(m[3]) : null;
    let q = m[2];
    let third = 4;
    let fifth = 7;
    let seventh = null;
    const adds = [];
    const take = (re) => {
      const mm = re.exec(q);
      if (mm) q = q.slice(0, mm.index) + q.slice(mm.index + mm[0].length);
      return !!mm;
    };
    // quality
    if (take(/^(m7b5|m7\(b5\)|min7b5)/)) {
      third = 3;
      fifth = 6;
      seventh = 10;
    } else if (take(/^dim7?/)) {
      third = 3;
      fifth = 6;
      if (/^7/.test(q) || /dim7/.test(s)) seventh = 9;
      q = q.replace(/^7/, '');
    } else if (take(/^(aug|\+)/)) fifth = 8;
    else if (take(/^(maj|M(?=[79]|aj)|Ma)/)) {
      // C maj7 / CM7 / Cmaj9
      if (take(/^7/)) seventh = 11;
      else if (take(/^9/)) {
        seventh = 11;
        adds.push(2);
      } else if (take(/^13/)) {
        seventh = 11;
        adds.push(9);
      } else seventh = 11;
    } else if (take(/^(min|mi|m|-)(?!aj)/)) third = 3;
    // Brazilian 7M after the quality: Am7M, C7M
    if (take(/7M|M7|7\+/)) seventh = 11;
    // power chord
    if (take(/^5$/)) third = null;
    // sixths / sevenths / ninths
    if (take(/^6\/9|^69/)) adds.push(9, 2);
    else if (take(/^6/)) adds.push(9);
    if (take(/^7/)) seventh = seventh == null ? 10 : seventh;
    else if (take(/^9/)) {
      seventh = seventh == null ? 10 : seventh;
      adds.push(2);
    } else if (take(/^11/)) {
      seventh = seventh == null ? 10 : seventh;
      adds.push(5);
    } else if (take(/^13/)) {
      seventh = seventh == null ? 10 : seventh;
      adds.push(9);
    }
    // sus / add / alterations
    if (take(/sus2/)) third = 2;
    if (take(/sus4?/)) third = 5;
    q = q.replace(/add/g, ' add').trim();
    const toks = q.split(/[\s,]+/).filter(Boolean).concat(ext);
    for (let t of toks) {
      t = t.replace(/^add/, '');
      if (!t) continue;
      if (t === '9') adds.push(2);
      else if (t === 'b9') adds.push(1);
      else if (t === '#9') adds.push(3);
      else if (t === '4') third = 5; // Brazilian G4 / D7(4) = sus4
      else if (t === '11') adds.push(5);
      else if (t === '#11') adds.push(6);
      else if (t === '13' || t === '6') adds.push(9);
      else if (t === 'b13') adds.push(8);
      else if (t === 'b5' || t === '-5') fifth = 6;
      else if (t === '#5' || t === '+5' || t === '+') fifth = 8;
      else if (t === '7') seventh = seventh == null ? 10 : seventh;
      else if (t === '7M' || t === 'maj7' || t === 'M7') seventh = 11;
      else if (t === '2') adds.push(2);
      else if (t === 'sus') third = 5;
      else if (t === 'M' || t === 'maj') seventh = 11;
      else ok = false;
    }
    const tones = [0];
    if (third != null) tones.push(third);
    tones.push(fifth);
    if (seventh != null) tones.push(seventh);
    for (const a of adds) if (!tones.includes(a)) tones.push(a);
    const r = { sym, root, bass, tones, third, fifth, seventh, ext: [...new Set(adds)], ok };
    cache.set(sym, r);
    return r;
  }

  // Pitch classes to play for a difficulty level.
  //   1-2: triad only (no 7ths, no extensions, no slash bass)
  //   3:   triad + 7th
  //   4:   everything (at most 4 notes: drops the 5th first)
  function chordPcs(c, level) {
    if (!c || !c.ok && c.root == null) return [];
    let iv = [0];
    if (c.third != null) iv.push(c.third);
    iv.push(c.fifth);
    if (level >= 3 && c.seventh != null) iv.push(c.seventh);
    if (level >= 4) for (const e of c.ext) if (!iv.includes(e)) iv.push(e);
    if (iv.length > 4) iv = iv.filter((x) => x !== 7);
    if (iv.length > 4) iv = iv.slice(0, 4);
    return iv.map((x) => mod(c.root + x));
  }

  // Close voicing of pitch classes inside [lo, hi], as near as possible to
  // the previous voicing (voice leading), otherwise near the centre.
  function voice(pcs, prev, lo = 55, hi = 72, depth = 0) {
    if (!pcs.length) return [];
    if (depth > 6) throw new Error('voice: ' + JSON.stringify({ pcs, lo, hi }));
    const uniq = [...new Set(pcs)].sort((a, b) => a - b); // rotations of the sorted set = close positions
    const cands = [];
    for (let rot = 0; rot < uniq.length; rot++) {
      const order = uniq.slice(rot).concat(uniq.slice(0, rot));
      for (let base = lo - 12; base <= hi; base++) {
        if (mod(base) !== order[0]) continue;
        const notes = [base];
        for (let i = 1; i < order.length; i++) {
          let n = notes[i - 1] + 1;
          while (mod(n) !== order[i]) n++;
          notes.push(n);
        }
        if (notes[0] >= lo && notes[notes.length - 1] <= hi && notes[notes.length - 1] - notes[0] <= 12) cands.push(notes);
      }
    }
    if (!cands.length) return voice(pcs, prev, lo - 5, hi + 2, depth + 1);
    const centre = (lo + hi) / 2 + 1;
    let best = null;
    let bestCost = Infinity;
    for (const v of cands) {
      let cost;
      if (prev && prev.length) {
        // each voice moves to its nearest neighbour
        cost = v.reduce((s, n) => s + Math.min(...prev.map((p) => Math.abs(p - n))), 0);
        cost += prev.reduce((s, p) => s + Math.min(...v.map((n) => Math.abs(p - n))), 0);
        const mid = (v[0] + v[v.length - 1]) / 2;
        cost += Math.abs(mid - centre) * 0.35;
      } else {
        const mid = (v[0] + v[v.length - 1]) / 2;
        cost = Math.abs(mid - centre);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = v;
      }
    }
    return best;
  }

  // Transposition. Flats in flat keys, sharps otherwise.
  const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]); // F Bb Eb Ab Db Gb
  function spell(pc, preferFlat) {
    return (preferFlat ? FLAT : SHARP)[mod(pc)];
  }
  function transposeSym(sym, k, keyPc) {
    if (!k) return sym;
    const flat = FLAT_KEYS.has(mod(keyPc + k));
    return sym.replace(/(^|\/)([A-G][#b♯♭]?)/g, (_, pre, n) => pre + spell(notePc(n) + k, flat));
  }

  // ---- chord charts ----
  // Bars separated by "|". Chords in a bar share it evenly unless given
  // ":beats". "%" repeats the previous bar, "-" is a bar of silence.
  function parseBars(spec, meter = 4) {
    const bars = [];
    const errors = [];
    for (let raw of String(spec).split('|')) {
      raw = raw.trim();
      if (!raw) continue;
      if (raw === '%') {
        if (bars.length) bars.push(bars[bars.length - 1].map((x) => ({ ...x })));
        continue;
      }
      const toks = raw.split(/\s+/);
      const fixed = toks.map((t) => {
        const i = t.lastIndexOf(':');
        return i > 0 ? { sym: t.slice(0, i), beats: parseFloat(t.slice(i + 1)) } : { sym: t, beats: null };
      });
      const used = fixed.reduce((s, x) => s + (x.beats || 0), 0);
      const free = fixed.filter((x) => x.beats == null).length;
      const share = free ? (meter - used) / free : 0;
      for (const x of fixed) if (x.beats == null) x.beats = share;
      const total = fixed.reduce((s, x) => s + x.beats, 0);
      if (Math.abs(total - meter) > 1e-6 && !(fixed.length === 1 && fixed[0].beats !== meter && raw.includes(':'))) errors.push(`compasso "${raw}" soma ${total} tempos (esperado ${meter})`);
      for (const x of fixed) if (x.sym !== '-' && !(parseChord(x.sym) || {}).ok) errors.push(`acorde desconhecido "${x.sym}"`);
      bars.push(fixed);
    }
    return { bars, errors };
  }

  // Expand a song's sections + form into a flat list of { t, sym, beats, section }
  function expandChart(song) {
    const meter = song.meter || 4;
    const out = [];
    const errors = [];
    let t = 0;
    const secs = song.sections || { A: song.chords };
    const form = (song.form || Object.keys(secs).join(' ')).trim().split(/\s+/);
    for (let f of form) {
      let times = 1;
      const mm = /^(.+?)[*x](\d+)$/.exec(f);
      if (mm) {
        f = mm[1];
        times = +mm[2];
      }
      if (!(f in secs)) {
        errors.push(`seção "${f}" não existe`);
        continue;
      }
      const { bars, errors: e } = parseBars(secs[f], meter);
      errors.push(...e.map((x) => `[${f}] ${x}`));
      for (let k = 0; k < times; k++) {
        for (const bar of bars) {
          for (const c of bar) {
            if (c.sym !== '-') out.push({ t, sym: c.sym, beats: c.beats, section: f });
            t += c.beats;
          }
        }
      }
    }
    return { segs: out, length: t, errors };
  }

  // ---- library registry ----
  KH.LIBRARY = KH.LIBRARY || [];
  KH.addSongs = (list) => {
    for (const s of list) KH.LIBRARY.push(s);
  };

  Object.assign(KH, { parseChord, chordPcs, voice, transposeSym, notePc, spellPc: spell, parseBars, expandChart, FLAT_KEYS });
})();
