// Arranger: turns a library entry (chord chart, optional melody) into a
// playable song for a difficulty level, with a backing band in the song's style.
//
// Levels (chords part):
//   1 Iniciante  triads, one chord per change (or per bar)
//   2 Fácil      triads, on the strong beats
//   3 Médio      sevenths, the style's rhythm pattern
//   4 Difícil    full chords + left-hand bass, the style's busier pattern
// Melody part (public-domain songs): 1-2 melody, 3-4 melody + left-hand bass.
(function () {
  const KH = (window.KH = window.KH || {});
  const mod = (x) => ((x % 12) + 12) % 12;

  KH.LEVELS = {
    1: { name: 'Iniciante', short: '1', desc: 'Acordes simples (3 notas), uma vez a cada troca.' },
    2: { name: 'Fácil', short: '2', desc: 'Acordes simples nos tempos fortes.' },
    3: { name: 'Médio', short: '3', desc: 'Acordes com sétima e o ritmo do estilo.' },
    4: { name: 'Difícil', short: '4', desc: 'Acordes completos, ritmo cheio e baixo na mão esquerda.' },
  };
  KH.MELODY_LEVELS = {
    1: { name: 'Iniciante', desc: 'Só a melodia, mão direita.' },
    2: { name: 'Fácil', desc: 'Só a melodia, mão direita.' },
    3: { name: 'Médio', desc: 'Melodia + baixo na mão esquerda a cada troca de acorde.' },
    4: { name: 'Difícil', desc: 'Melodia + baixo na mão esquerda em todos os tempos fortes.' },
  };
  KH.STYLES = {
    pop: 'Pop', rock: 'Rock', ballad: 'Balada', bossa: 'Bossa nova', samba: 'Samba', swing: 'Swing', waltz: 'Valsa',
    reggae: 'Reggae', country: 'Country', forro: 'Forró', funk: 'Funk', shuffle: 'Shuffle', march: 'Marcha',
  };
  KH.GENRES = {
    pop: 'Pop', rock: 'Rock', mpb: 'MPB', sertanejo: 'Sertanejo', pagode: 'Samba e pagode', bossa: 'Bossa nova', gospel: 'Gospel',
    infantil: 'Infantil', natal: 'Natal', classica: 'Clássica', folclore: 'Folclore', jazz: 'Jazz', reggae: 'Reggae', soul: 'Soul e R&B',
    forro: 'Forró', country: 'Country', latina: 'Latina', trilha: 'Trilhas e musicais', indie: 'Indie', eletronica: 'Eletrônica', hino: 'Hinos',
    meus: 'Minhas cifras',
  };

  // Right-hand rhythm patterns per style (beat offsets inside a 4-beat bar)
  const RH = {
    pop: { 3: [0, 2, 3], 4: [0, 1.5, 2.5, 3] },
    rock: { 3: [0, 1, 2, 3], 4: [0, 1, 1.5, 2, 3, 3.5] },
    ballad: { 3: [0, 2], 4: [0, 1.5, 2, 3] },
    bossa: { 3: [0, 1.5, 3], 4: [0, 1.5, 2.5, 3.5] },
    samba: { 3: [0, 1.5, 2, 3.5], 4: [0, 0.75, 1.5, 2, 2.75, 3.5] },
    swing: { 3: [0, 1.5], 4: [0, 1.5, 2, 3.5] },
    reggae: { 3: [1, 3], 4: [1, 1.5, 3, 3.5] },
    country: { 3: [0, 1, 2, 3], 4: [0, 1, 1.5, 2, 3, 3.5] },
    forro: { 3: [0, 1.5, 2], 4: [0, 1, 1.5, 2, 3, 3.5] },
    funk: { 3: [0, 1.5, 2.5], 4: [0, 0.75, 1.5, 2.5, 3, 3.75] },
    shuffle: { 3: [0, 1, 2, 3], 4: [0, 0.66, 1, 1.66, 2, 2.66, 3, 3.66] },
    march: { 3: [0, 1, 2, 3], 4: [0, 1, 2, 3] },
  };
  // Drums per style: [beat, instrument, velocity]
  const DR = {
    pop: [[0, 'kick'], [1, 'snare'], [2, 'kick'], [2.5, 'kick', 0.6], [3, 'snare'], ...eighths('hat', 0.7)],
    rock: [[0, 'kick'], [1, 'snare'], [2, 'kick'], [2.5, 'kick', 0.8], [3, 'snare'], ...eighths('hat', 0.9)],
    ballad: [[0, 'kick', 0.8], [1, 'rim', 0.8], [2.5, 'kick', 0.6], [3, 'rim', 0.8], ...quarters('hat', 0.5)],
    bossa: [[0, 'kick', 0.6], [1.5, 'kick', 0.4], [2, 'kick', 0.6], [3.5, 'kick', 0.4], [0, 'rim', 0.6], [1.5, 'rim', 0.6], [3, 'rim', 0.6], ...eighths('shaker', 0.8)],
    samba: [[1, 'kick'], [3, 'kick'], [0, 'rim', 0.6], [0.75, 'rim', 0.5], [1.5, 'rim', 0.6], [2.5, 'rim', 0.6], [3.25, 'rim', 0.5], ...sixteenths('shaker', 0.9)],
    swing: [[0, 'kick', 0.5], [2, 'kick', 0.5], [1, 'rim', 0.6], [3, 'rim', 0.6], [0, 'hat', 0.8], [1, 'hat', 0.8], [1.66, 'hat', 0.5], [2, 'hat', 0.8], [3, 'hat', 0.8], [3.66, 'hat', 0.5]],
    reggae: [[2, 'kick'], [2, 'rim'], ...eighths('hat', 0.6)],
    country: [[0, 'kick'], [2, 'kick'], [1, 'snare', 0.7], [3, 'snare', 0.7], ...eighths('shaker', 1)],
    forro: [[0, 'kick'], [1.5, 'kick', 0.7], [2, 'kick'], [1, 'rim', 0.7], [3, 'rim', 0.7], ...eighths('hat', 0.8)],
    funk: [[0, 'kick'], [0.75, 'kick', 0.7], [2.5, 'kick'], [1, 'snare'], [3, 'snare'], ...sixteenths('hat', 0.6)],
    shuffle: [[0, 'kick'], [2, 'kick'], [1, 'snare'], [3, 'snare'], ...[0, 0.66, 1, 1.66, 2, 2.66, 3, 3.66].map((b) => [b, 'hat', 0.7])],
    march: [[0, 'kick'], [2, 'kick'], [1, 'snare', 0.8], [3, 'snare', 0.8], [3.5, 'snare', 0.5]],
  };
  const WALTZ_DR = [[0, 'kick'], [1, 'rim', 0.6], [2, 'rim', 0.6], [0, 'hat', 0.5], [1, 'hat', 0.4], [2, 'hat', 0.4]];
  function eighths(k, v) {
    return [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b) => [b, k, (b % 1 ? 0.6 : 1) * v]);
  }
  function quarters(k, v) {
    return [0, 1, 2, 3].map((b) => [b, k, v]);
  }
  function sixteenths(k, v) {
    return [...Array(16)].map((_, i) => [i / 4, k, (i % 4 === 0 ? 1 : i % 2 ? 0.5 : 0.7) * v]);
  }
  // Bass lines per style: [beat, degree] (r root/slash bass, 3, 5, 6, o octave, a approach)
  const BS = {
    pop: [[0, 'r'], [1.5, 'r'], [2, '5']],
    rock: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b) => [b, 'r']),
    ballad: [[0, 'r'], [2, '5']],
    bossa: [[0, 'r'], [1.5, '5'], [2, '5'], [3.5, 'r']],
    samba: [[0, 'r'], [1, '5'], [2, 'r'], [3, '5']],
    swing: [[0, 'r'], [1, '3'], [2, '5'], [3, 'a']],
    reggae: [[0, 'r'], [1.5, 'r'], [2, '5'], [3, 'o']],
    country: [[0, 'r'], [2, '5']],
    forro: [[0, 'r'], [1.5, '5'], [2, 'r'], [3, '5']],
    funk: [[0, 'r'], [0.75, 'r'], [1.5, 'o'], [2.5, 'r'], [3.25, '5']],
    shuffle: [[0, 'r'], [1, '3'], [2, '5'], [3, '6']],
    march: [[0, 'r'], [2, '5']],
  };

  const parsed = (sym) => KH.parseChord(sym);

  // Black keys needed to play the chart in a key (for "easy key")
  function keyCost(segs, k, level) {
    let cost = 0;
    let prev = null;
    const seen = new Set();
    for (const s of segs) {
      const sym = KH.transposeSym(s.sym, k, 0);
      if (seen.has(sym)) continue;
      seen.add(sym);
      const v = KH.voice(KH.chordPcs(parsed(sym), Math.min(level, 2)), prev);
      prev = v;
      cost += v.filter(KH.isBlack).length;
    }
    return cost;
  }
  KH.easyTranspose = function (entry, level = 1) {
    const { segs } = KH.expandChart(entry);
    let best = 0;
    let bestCost = Infinity;
    for (let k = -5; k <= 6; k++) {
      const c = keyCost(segs, k, level) + Math.abs(k) * 0.05;
      if (c < bestCost) {
        bestCost = c;
        best = k;
      }
    }
    return best;
  };

  // "Simplified chord" identity used for the "chords you know" features
  KH.triadId = function (sym) {
    const c = parsed(sym);
    if (!c || c.root == null) return null;
    let q = c.third === 3 ? (c.fifth === 6 ? 'dim' : 'm') : c.fifth === 8 ? 'aug' : '';
    if (c.third === 2 || c.third === 5) q = '';
    return c.root + q;
  };
  KH.triadName = function (id) {
    const m = /^(\d+)(.*)$/.exec(id);
    return KH.spellPc(+m[1], [1, 3, 8, 10].includes(+m[1])) + m[2];
  };
  // unique simplified chords of a chart in a transposition
  KH.chartTriads = function (entry, k = 0) {
    const { segs } = KH.expandChart(entry);
    const ids = new Set();
    for (const s of segs) {
      const id = KH.triadId(KH.transposeSym(s.sym, k, KH.notePc(entry.key) || 0));
      if (id) ids.add(id);
    }
    return [...ids];
  };

  function keyName(entry, k) {
    const minor = /m$/.test(entry.key);
    const pc = KH.notePc(entry.key.replace(/m$/, ''));
    return KH.spellPc(pc + k, KH.FLAT_KEYS.has(mod(pc + k))) + (minor ? 'm' : '');
  }
  KH.keyName = keyName;

  KH.arrangeSong = function (entry, opts = {}) {
    const part = opts.part || 'chords';
    const level = opts.level || 1;
    const meter = entry.meter || 4;
    const k = part === 'melody' ? 0 : opts.transpose || 0;
    const keyPc = KH.notePc((entry.key || 'C').replace(/m$/, '')) || 0;
    const style = meter === 3 ? 'waltz' : entry.style in RH ? entry.style : 'pop';
    const chart = KH.expandChart(entry);
    const segs = chart.segs.map((s) => ({ ...s, sym: KH.transposeSym(s.sym, k, keyPc), c: null }));
    for (const s of segs) s.c = parsed(s.sym);
    const length = chart.length;
    const events = [];
    const backing = [];
    const playerBass = (part === 'chords' && level >= 4) || (part === 'melody' && level >= 3);
    const segAt = (t) => {
      let lo = 0;
      let hi = segs.length - 1;
      let r = null;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (segs[mid].t <= t + 1e-6) {
          r = segs[mid];
          lo = mid + 1;
        } else hi = mid - 1;
      }
      return r && t < r.t + r.beats - 1e-6 ? r : null;
    };
    const bassOf = (s) => (s.c.bass != null && level >= (part === 'chords' ? 4 : 3) ? s.c.bass : s.c.root);
    const lhNote = (pc) => 48 + mod(pc); // C3..B3

    // ---- what the player plays ----
    if (part === 'melody') {
      let t = 0;
      for (const tok of entry.melody.trim().split(/\s+/)) {
        const [note, b = '1'] = tok.split(':');
        const beats = parseFloat(b);
        if (note !== '-') events.push({ t, notes: [KH.n(note)], dur: beats });
        t += beats;
      }
      if (playerBass) {
        // left hand joins the melody note at chord changes (3) or strong beats (4)
        const strong = level >= 4 ? (meter === 3 ? [0] : [0, 2]) : null;
        for (const s of segs) {
          const times = [s.t];
          if (strong) for (let b = Math.ceil(s.t); b < s.t + s.beats - 1e-6; b++) if (strong.includes(b % meter) && b !== s.t) times.push(b);
          for (const tt of times) {
            const bn = lhNote(bassOf(s));
            const ev = events.find((e) => Math.abs(e.t - tt) < 1e-6);
            if (ev && ev.notes[0] > bn + 2) {
              ev.notes = [bn, ...ev.notes];
              ev.bassPc = mod(bn);
            } else if (!ev) events.push({ t: tt, notes: [bn], dur: 1, bassPc: mod(bn), lhOnly: true });
          }
        }
        events.sort((a, b) => a.t - b.t);
      }
    } else {
      const lo = playerBass ? 60 : 55;
      const hi = 72;
      let prev = null;
      const voicings = segs.map((s) => {
        const v = KH.voice(KH.chordPcs(s.c, level), prev, lo, hi);
        prev = v;
        return v;
      });
      const pat = level >= 3 ? (style === 'waltz' ? (level >= 4 ? [1, 2] : [0, 1, 2]) : RH[style][level]) : null;
      const hits = [];
      segs.forEach((s, i) => {
        const end = s.t + s.beats;
        const times = new Set([s.t]);
        if (level === 1) {
          for (let b = Math.ceil(s.t / meter) * meter; b < end - 1e-6; b += meter) if (b - s.t >= meter - 1e-6) times.add(b);
        } else if (level === 2) {
          const strong = meter === 3 ? [0] : meter === 2 ? [0] : [0, 2];
          for (let b = Math.ceil(s.t); b < end - 1e-6; b++) if (strong.includes(b % meter)) times.add(b);
        } else {
          const bar0 = Math.floor(s.t / meter) * meter;
          for (let bar = bar0; bar < end; bar += meter) {
            for (const o of pat) {
              const tt = bar + (meter === 4 || style === 'waltz' ? o : (o * meter) / 4);
              if (tt >= s.t - 1e-6 && tt < end - 1e-6) times.add(tt);
            }
          }
          // waltz level 4: the left hand takes beat 1, right hand 2 and 3
          if (style === 'waltz' && level >= 4) times.add(s.t);
        }
        // avoid a hit just before the next chord change
        const sorted = [...times].sort((a, b) => a - b).filter((tt, j) => j === 0 || end - tt >= 0.4 || Math.abs(end - tt) < 1e-6);
        sorted.forEach((tt) => hits.push({ t: tt, i, first: Math.abs(tt - s.t) < 1e-6 }));
      });
      hits.sort((a, b) => a.t - b.t);
      hits.forEach((h, j) => {
        const s = segs[h.i];
        const next = hits[j + 1];
        const dur = Math.max(0.25, (next ? next.t : s.t + s.beats) - h.t);
        const ev = { t: h.t, notes: voicings[h.i].slice(), label: s.sym, dur, chord: true, section: s.section };
        if (playerBass && h.first) {
          ev.notes = [lhNote(bassOf(s))].concat(ev.notes);
          ev.bassPc = mod(bassOf(s));
          if (style === 'waltz' && level >= 4) {
            ev.notes = [ev.notes[0]];
            ev.lhOnly = true;
          }
        }
        events.push(ev);
      });
    }

    // ---- the band ----
    if (opts.band !== false) {
      // drums
      const pattern = style === 'waltz' ? WALTZ_DR : DR[style];
      const barLen = style === 'waltz' ? 3 : meter;
      const scale = style === 'waltz' || meter === 4 ? 1 : meter / 4;
      const firstT = segs.length ? Math.floor(segs[0].t / barLen) * barLen : 0;
      for (let bar = firstT; bar < length - 1e-6; bar += barLen) {
        for (const [b, kind, v = 1] of pattern) {
          const tt = bar + b * scale;
          if (tt < length) backing.push({ t: tt, kind, vel: v });
        }
      }
      // bass line (unless the player is the bass)
      if (!playerBass) {
        const bl = style === 'waltz' ? [[0, 'r'], [1, '5'], [2, '5']].slice(0, 1) : BS[style];
        const notes = [];
        for (let bar = firstT; bar < length - 1e-6; bar += barLen) {
          for (const [b, d] of bl) notes.push({ t: bar + b * scale, d });
        }
        for (const s of segs) if (!notes.some((x) => Math.abs(x.t - s.t) < 1e-6)) notes.push({ t: s.t, d: 'r' });
        notes.sort((a, b) => a.t - b.t);
        notes.forEach((x, i) => {
          const s = segAt(x.t);
          if (!s) return;
          const r = mod(s.c.bass != null ? s.c.bass : s.c.root);
          let pc = r;
          if (x.d === '5') pc = s.c.root + s.c.fifth;
          if (x.d === '3') pc = s.c.root + (s.c.third || 4);
          if (x.d === '6') pc = s.c.root + 9;
          let m = 36 + mod(pc);
          if (x.d === 'o') m = 36 + r + 12;
          if (x.d === 'a') {
            const ns = segAt(x.t + 1);
            const target = ns ? 36 + mod(ns.c.root) : 36 + r;
            m = target + (Math.random() < 0.5 ? -1 : 1);
          }
          if (m < 33) m += 12;
          const nx = notes[i + 1];
          const dur = Math.min(nx ? nx.t - x.t : 1, 2) * 0.92;
          backing.push({ t: x.t, kind: 'bass', notes: [m], dur });
        });
      }
      // chords from the band when the player is playing the melody
      if (part === 'melody') {
        let prev = null;
        for (const s of segs) {
          const v = KH.voice(KH.chordPcs(s.c, 2), prev, 48, 62);
          prev = v;
          backing.push({ t: s.t, kind: 'pad', notes: v, dur: s.beats });
        }
      }
      backing.sort((a, b) => a.t - b.t);
    }

    const chords = [...new Set(segs.map((s) => s.sym))];
    return {
      key: opts.key,
      id: entry.id,
      part,
      level,
      transpose: k,
      title: entry.title,
      artist: entry.artist,
      emoji: entry.emoji || '🎵',
      origin: entry.artist || '',
      chords,
      keyName: keyName(entry, k),
      partName: (part === 'melody' ? 'Melodia' : 'Acordes') + ' · ' + KH.LEVELS[level].name,
      lyrics: entry.lyrics || null,
      song: { bpm: entry.bpm || 90, meter, events, backing, hasDrums: opts.band !== false, length },
    };
  };
})();
