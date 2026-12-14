// Cifra importer: paste a chord chart (chords above the lyrics, as on
// Cifra Club and most songbooks) and get a playable library entry.
// The lyrics stay on this computer and are shown as karaoke while you play.
(function () {
  const KH = (window.KH = window.KH || {});

  const SECTION_RE = /^\s*\[([^\]]+)\]\s*(.*)$/; // [Intro] C G Am F  /  [Refrão]
  const LABEL_RE = /^\s*(intro|introdução|refrão|refrao|ponte|solo|final|pré-refrão|pre-refrão|verso|parte \d+|primeira parte|segunda parte)\s*:?\s*(.*)$/i;
  const TAB_RE = /^\s*[eEBGDA]\|[-0-9|hp/\\~x ]+$/;

  const isChordTok = (t) => {
    const c = KH.parseChord(t);
    return !!(c && c.ok);
  };
  // tokens that can sit on a chord line without being chords
  const FILLER = /^(\||\|\||-+|\(|\)|x\d+|\d+x|\.+|%|n\.?c\.?|\/)$/i;

  function chordLine(line) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return null;
    const out = [];
    let chords = 0;
    const re = /\S+/g;
    let m;
    while ((m = re.exec(line))) {
      let t = m[0].replace(/^\(|\)$/g, '');
      if (!t) continue;
      if (FILLER.test(t)) {
        if (t === '|' || t === '||') out.push({ bar: true, col: m.index });
        continue;
      }
      if (!isChordTok(t)) return null;
      chords++;
      out.push({ sym: t, col: m.index });
    }
    return chords ? out : null;
  }

  // text -> { entry, warnings, stats }
  KH.parseCifra = function (text, opts = {}) {
    const lines = String(text).replace(/\r/g, '').split('\n');
    const meter = opts.meter || 4;
    const perChord = opts.perChord || meter; // beats per chord when no bars are drawn
    const warnings = [];
    let key = null;
    let title = opts.title || '';
    let artist = opts.artist || '';
    const bars = []; // list of bars: [{sym, beats}]
    const lyrics = []; // { t (beats), text }
    let t = 0;
    let section = null;
    let pendingChords = null;

    const pushChords = (items, lyric) => {
      const startT = t;
      const hasBars = items.some((x) => x.bar);
      if (hasBars) {
        // explicit bars: | C G | Am F |
        let cur = [];
        const flush = () => {
          if (cur.length) {
            const each = meter / cur.length;
            bars.push(cur.map((sym) => ({ sym, beats: each })));
            t += meter;
          }
          cur = [];
        };
        for (const x of items) {
          if (x.bar) flush();
          else cur.push(x.sym);
        }
        flush();
      } else {
        for (const x of items) {
          const n = Math.max(1, Math.round(perChord / meter));
          if (perChord < meter) {
            const last = bars[bars.length - 1];
            const used = last ? last.reduce((s, c) => s + c.beats, 0) : meter;
            if (last && used + perChord <= meter + 1e-6 && last.open) {
              last.push({ sym: x.sym, beats: perChord });
              if (used + perChord >= meter - 1e-6) last.open = false;
              t += perChord;
              continue;
            }
            const b = [{ sym: x.sym, beats: perChord }];
            b.open = perChord < meter;
            bars.push(b);
            t += perChord;
            continue;
          }
          for (let k = 0; k < n; k++) bars.push(k === 0 ? [{ sym: x.sym, beats: meter }] : [{ sym: '%', beats: meter }]);
          t += n * meter;
        }
      }
      if (lyric && lyric.trim()) lyrics.push({ t: startT, text: lyric.trim(), section });
      else if (section && !lyrics.length) lyrics.push({ t: startT, text: '', section });
    };

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (!line.trim()) {
        if (pendingChords) {
          pushChords(pendingChords, '');
          pendingChords = null;
        }
        continue;
      }
      if (TAB_RE.test(line)) continue;
      const tom = /^\s*tom\s*:\s*([A-G][#b]?m?)/i.exec(line);
      if (tom) {
        key = tom[1];
        continue;
      }
      const sec = SECTION_RE.exec(line) || LABEL_RE.exec(line);
      if (sec) {
        if (pendingChords) {
          pushChords(pendingChords, '');
          pendingChords = null;
        }
        section = sec[1].trim();
        line = sec[2] || '';
        if (!line.trim()) continue;
      }
      const ch = chordLine(line);
      if (ch) {
        if (pendingChords) pushChords(pendingChords, '');
        pendingChords = ch;
        continue;
      }
      // a lyric line
      if (pendingChords) {
        pushChords(pendingChords, line);
        pendingChords = null;
      } else if (!bars.length && !title && line.trim().length < 60) {
        // the first plain lines are usually "Title" and "Artist"
        title = line.trim();
      } else if (!bars.length && !artist && line.trim().length < 60) {
        artist = line.trim();
      } else {
        // lyric without chords: attach it to the current time
        lyrics.push({ t, text: line.trim(), section });
      }
    }
    if (pendingChords) pushChords(pendingChords, '');

    // build the chart string: repeat marks become the previous chord
    let prevSym = null;
    const barStr = bars
      .map((b) =>
        b
          .map((c) => {
            const sym = c.sym === '%' ? prevSym : c.sym;
            prevSym = sym;
            return b.length === 1 && Math.abs(c.beats - meter) < 1e-6 ? sym : `${sym}:${+c.beats.toFixed(3)}`;
          })
          .join(' ')
      )
      .join(' | ');
    // pad an unfinished last bar
    const syms = bars.flat().map((c) => c.sym).filter((s) => s !== '%');
    if (!syms.length) return { entry: null, warnings: ['Nenhum acorde encontrado. Cole a cifra com os acordes nas linhas acima da letra.'] };
    if (!key) {
      const first = KH.parseChord(syms[0]);
      key = KH.spellPc(first.root, KH.FLAT_KEYS.has(first.root)) + (first.third === 3 ? 'm' : '');
    }
    const fixedBars = bars.map((b) => {
      const used = b.reduce((s, c) => s + c.beats, 0);
      if (used < meter - 1e-6) b[b.length - 1].beats += meter - used;
      return b;
    });
    prevSym = null;
    const chart = fixedBars
      .map((b) =>
        b
          .map((c) => {
            const sym = c.sym === '%' ? prevSym : c.sym;
            prevSym = sym;
            return b.length === 1 ? sym : `${sym}:${+c.beats.toFixed(3)}`;
          })
          .join(' ')
      )
      .join(' | ');
    void barStr;
    const entry = {
      id: 'user-' + Date.now().toString(36),
      title: title || 'Minha música',
      artist: artist || '',
      genre: 'meus',
      style: opts.style || 'pop',
      bpm: opts.bpm || 90,
      meter,
      key,
      level: 2,
      user: true,
      sections: { A: chart },
      form: 'A',
      lyrics: lyrics.filter((l) => l.text),
    };
    const unique = [...new Set(syms)];
    return { entry, warnings, stats: { bars: fixedBars.length, chords: unique, lines: entry.lyrics.length } };
  };
})();
