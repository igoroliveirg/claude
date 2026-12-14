// Chord recall. The scheduler and note matching have no dependency on the DOM.
(function () {
  const KH = window.KH;
  const types = ['', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus2', 'sus4', '6', 'm6', 'add9'];
  const catalog = new Map();
  const idFor = (root, type) => KH.NAMES[KH.mod12(root)] + type;
  const unique = list => [...new Set(list)];
  const classes = notes => unique(notes.map(KH.mod12));
  const signature = iv => classes(iv).sort((a, b) => a - b).join(',');
  const byQuality = new Map();

  // Name the third of E major G♯, for example, even though the shared piano
  // calls the same physical key A♭ when it has no harmonic context.
  function spell(rootName, type, pcs) {
    const letters = 'CDEFGAB';
    const start = letters.indexOf(rootName[0]);
    const degrees = type === 'add9' ? [0,1,2,4] :
      [0, type === 'sus2' ? 1 : type === 'sus4' ? 3 : 2, 4, type.endsWith('6') ? 5 : 6];
    return pcs.map((pc, i) => {
      const letter = letters[(start + degrees[i]) % 7];
      const natural = KH.notePc(letter);
      const offset = KH.mod12(pc - natural + 6) - 6;
      const accidental = (offset < 0 ? '♭' : '♯').repeat(Math.abs(offset));
      return { pc, symbol: letter + accidental, solfege: KH.SOLFEGE[natural] + accidental };
    });
  }

  for (const type of types) {
    const { iv } = KH.CHORD_TYPES[type];
    byQuality.set(signature(iv), type);
    for (let root = 0; root < 12; root++) {
      let base = 60 + root;
      if (base + iv.at(-1) > 72) base -= 12;
      const id = idFor(root, type);
      const notes = iv.map(i => base + i);
      const pcs = classes(notes);
      catalog.set(id, { id, symbol: id, type, root, notes, pcs, tones: spell(KH.NAMES[root], type, pcs), name: KH.chordName(id) });
    }
  }

  // An arrangement may use D♭ where the catalog calls the same keys C♯.
  // Keep the score shared, but teach the spelling the player sees in the song.
  function chordFor(id, deck) {
    const c = catalog.get(id);
    const root = deck?.spellings?.[c.root];
    if (!root || root === KH.NAMES[c.root] || !/^[A-G][♯♭]?$/.test(root) || KH.notePc(root) !== c.root) return c;
    const symbol = root + c.type;
    return { ...c, symbol, name: KH.chordName(symbol), tones: spell(root, c.type, c.pcs) };
  }

  // Follow the actual notes of the selected arrangement, including transposition.
  // A chord outside the catalog gets a simpler voicing and an explicit label in the UI.
  function songDeck(symbols, level, title) {
    const ids = [];
    const spellings = {};
    let simplified = false;
    for (const sym of symbols) {
      const c = KH.parseChord(sym);
      if (c?.root == null) continue;
      const root = /^[A-G][#b♯♭]?/.exec(sym.trim())?.[0];
      if (root) spellings[c.root] ||= root.replace('b','♭').replace('#','♯');
      const pcs = KH.chordPcs(c, level);
      if (level >= 4 && c.bass != null && !pcs.includes(c.bass)) simplified = true;
      let type = byQuality.get(signature(pcs.map(p => p - c.root)));
      if (type == null) {
        type = byQuality.get(signature(KH.chordPcs(c, 1).map(p => p - c.root)));
        simplified = true;
      }
      if (type == null) { type = c.third === 3 ? 'm' : ''; simplified = true; }
      ids.push(idFor(c.root, type));
    }
    return { kind: 'song', ids: unique(ids), title, simplified, spellings };
  }

  function compare(id, notes) {
    const chord = catalog.get(id);
    const played = classes(notes);
    const missing = chord.pcs.filter(pc => !played.includes(pc));
    const extra = played.filter(pc => !chord.pcs.includes(pc));
    return { missing, extra, exact: !missing.length && !extra.length };
  }

  const essentials = ['C', 'G', 'Am', 'F'];
  // Common forms first, then the remaining keys. Familiar turns in the player's
  // own collection break ties between new chords.
  const triads = [...catalog.values()].filter(c => !c.type || c.type === 'm').map(c => c.id);
  const sevenths = [...catalog.values()].filter(c => ['7','maj7','m7'].includes(c.type)).map(c => c.id);
  const allowedIds = ids => unique(Array.isArray(ids) ? ids.filter(id => catalog.has(id)) : []);
  const maxCards = 8;
  function pool(deck, progress, frequency) {
    if (deck.kind === 'picked' || deck.kind === 'song') return allowedIds(deck.ids);
    const byUse = (a, b) => (frequency[b] || 0) - (frequency[a] || 0);
    if (deck.kind === 'triads') return triads.slice().sort(byUse);
    if (deck.kind === 'sevenths') return sevenths.slice().sort(byUse);
    return unique([...essentials, ...triads.slice().sort(byUse), ...sevenths.slice().sort(byUse),
      ...allowedIds(Object.keys(progress))]);
  }
  const due = (record, now) => !!record && record.due <= now;
  function plan(deck, progress, frequency = {}, now = Date.now()) {
    const ids = pool(deck, progress, frequency);
    if (!ids.length) return essentials.slice();
    if (ids.length <= maxCards && ['picked', 'song'].includes(deck.kind)) return ids;
    const studied = ids.filter(id => progress[id]).sort((a, b) =>
      progress[a].due - progress[b].due || progress[a].last - progress[b].last);
    const review = studied.filter(id => due(progress[id], now));
    const fresh = ids.filter(id => !progress[id]);
    // A small working set keeps hard chords in rotation. Introduce at most two
    // new shapes once the learner has a pair to review.
    const slots = Math.max(2, 4 - studied.length);
    return unique([...review, ...fresh.slice(0, slots), ...studied, ...fresh]).slice(0, 4);
  }

  // Interval lengths are a product choice, not a claim about optimal timing.
  const intervals = [0, 1, 3, 7, 14, 30, 60];
  const day = (now, plus = 0) => {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime();
  };
  function median(values) {
    if (!values?.length) return null;
    const sorted = values.slice().sort((a,b) => a - b);
    const half = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[half] : (sorted[half-1] + sorted[half]) / 2;
  }

  // An assisted answer earns a new test, never a first-try hit. Require two
  // independent recalls and then actual calendar days before lengthening gaps.
  function record(previous, result, now = Date.now()) {
    const p = { attempts: 0, hits: 0, run: 0, stage: 0, times: [], due: 0, ...previous };
    p.attempts++;
    p.last = now;
    if (result.kind !== 'clean') {
      p.run = 0;
      p.stage = 0;
      p.due = now;
      return p;
    }
    p.hits++;
    p.run++;
    p.times = [...p.times, result.ms].slice(-5);
    if (p.due <= now && p.run >= 2) {
      p.stage = Math.min(p.stage + 1, intervals.length - 1);
      p.due = day(now, intervals[p.stage]);
    } else if (!p.stage) p.due = now;
    return p;
  }

  const roundSize = n => n === 1 ? 3 : n === 2 ? 6 : Math.max(8, n * 2);

  function createRound(ids, random = Math.random) {
    const cards = allowedIds(ids).slice(0, maxCards);
    if (!cards.length) throw new Error('Escolha pelo menos um acorde.');
    const size = roundSize(cards.length);
    const current = cards[Math.floor(random() * cards.length)];
    return { cards, size, current, done: [], assisted: false, guide: false, elapsed: 0 };
  }

  // Give every chord an initial turn. Revisit an assisted attempt after at
  // least one different chord. When all are clean, favor the slowest answers.
  function nextCard(round, random = Math.random) {
    const { cards, done } = round;
    if (done.length >= round.size) return null;
    if (cards.length === 1) return cards[0];
    const choices = cards.filter(id => id !== done.at(-1)?.id).map(id => {
      const attempts = done.filter(a => a.id === id);
      const last = attempts.at(-1);
      const gap = done.length - 1 - done.lastIndexOf(last);
      const retry = last && last.kind !== 'clean';
      const priority = !last ? 100 : retry && attempts.length <= 2 ? 80 :
        50 - attempts.length * 10 + (retry ? 7 : Math.min(5, last.ms / 1500));
      return { id, score: priority + Math.min(gap, 5) + random() * 3 };
    });
    choices.sort((a, b) => b.score - a.score);
    return choices[0].id;
  }

  // For an error-free round, offer focused back-and-forth practice on the
  // slowest two shapes. Ignore timing differences below the displayed precision.
  function slowPair(round) {
    if (round.cards.length < 3 || round.done.some(a => a.kind !== 'clean')) return [];
    const ranked = round.cards.map(id => ({
      id, time: Math.round(median(round.done.filter(a => a.id === id).map(a => a.ms)) / 100),
    })).sort((a,b) => b.time - a.time);
    if (ranked[0].time === ranked.at(-1).time) return [];
    return ranked.slice(0,2).map(card => card.id);
  }

  function finishCard(round, progress, outcome, ms, now = Date.now(), random = Math.random) {
    const id = round.current;
    if (!id) return;
    const kind = outcome === 'skip' ? 'skip' : round.assisted ? 'guided' : 'clean';
    const result = { id, kind, ms: Math.max(1, Math.round(ms)) };
    progress[id] = record(progress[id], result, now);
    round.done.push(result);
    round.current = nextCard(round, random);
    round.assisted = round.guide = false;
    round.elapsed = 0;
    return result;
  }

  KH.Recall = { types, catalog, idFor, chordFor, essentials, songDeck, compare, classes, maxCards, allowedIds,
    day, median, due, plan, record, roundSize, createRound, slowPair, finishCard };
})();
