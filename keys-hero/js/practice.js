// Practice days and ear training. Dates follow the player's local calendar.
// Only exercise material is retained, never a recording or a stream of MIDI events.
(function () {
  const KH = window.KH;
  const { mod12 } = KH;
  const unique = values => [...new Set(values)];
  const date = (when = Date.now(), delta = 0) => {
    const d = new Date(when);
    d.setDate(d.getDate() + delta);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2,'0')).join('-');
  };
  const streak = (history, now = Date.now()) =>
    history && [date(now), date(now,-1)].includes(history.last) ? history.count : 0;
  const get = state => state.practice ||= { days: {}, spots: [], echoes: 0 };

  function week(state, now = Date.now()) {
    // A pre-upgrade streak tells us which days were completed, but contains
    // no playable exercises. Keep the old dates without inventing notes.
    const last = state.streak?.last;
    const count = Math.min(7, state.streak?.count || 0);
    const old = new Set();
    if (last) for (let i=0; i<count; i++) old.add(date(last + 'T12:00:00', -i));
    return Array.from({ length: 7 }, (_, i) => {
      const day = date(now, i - 6);
      const entry = state.practice?.days?.[day];
      return { day, entry, earned: !!entry || old.has(day), today: i === 6 };
    });
  }

  // One completed exercise extends the streak. The longer daily plan is
  // independent, and completing more work today cannot add another day.
  function award(state, exercise, now = Date.now()) {
    const practice = get(state);
    const day = date(now);
    const fresh = state.streak?.last !== day;
    if (fresh) state.streak = { count: streak(state.streak,now) + 1, last: day };
    const key = exercise.key;
    if (exercise.kind === 'song' && key && !key.startsWith('warm:') && !key.startsWith('drill-')) {
      practice.familiar = unique([key, ...(practice.familiar || [])]).slice(0,4);
    }
    if (!practice.days[day]) {
      const tune = exercise.tune.filter(chord => chord.length).slice(0,6).map(notes => notes.slice(0,6));
      const entry = { title: exercise.title, tune, kind: exercise.kind };
      if (key?.startsWith('lib:')) entry.key = key;
      practice.days[day] = entry;
    }
    for (const key of Object.keys(practice.days)) {
      if (key < date(now,-6) || key > day) delete practice.days[key];
    }
    return { fresh, count: state.streak.count, day };
  }

  // Use exact event indices as well as the chart key (including transposition).
  // The game sorts by beat. A later clean pass retires the corresponding spot.
  const spotId = (key, index) => key + '@' + index;
  const attempted = log => log.some(e => e.state === 'hit' || e.wrongs > 0);
  function remember(state, key, log) {
    const p = get(state);
    if (!attempted(log)) return [];
    const ranked = log.map((e, i) => ({
      key, index: i, weight: (e.state === 'miss' ? 3 : 0) + Math.min(3,e.wrongs || 0),
    })).filter(x => x.weight > 0).sort((a,b) => b.weight - a.weight);
    const selected = [];
    for (const spot of ranked) {
      if (selected.every(other => Math.abs(spot.index - other.index) > 1)) selected.push(spot);
      if (selected.length === 3) break;
    }
    p.spots = [...selected, ...p.spots.filter(x => x.key !== key)].slice(0,8);
    return selected;
  }

  // Echo practices a simplified phrase. Only a full run in the same key,
  // part and difficulty can confirm that it transferred to the arrangement.
  function confirmInSong(state, key, log) {
    const p = get(state);
    if (!p.pending?.length || !attempted(log)) return [];
    const bars = [];
    p.pending = p.pending.filter(spot => {
      if (spot.key !== key) return true;
      const passage = log.slice(spot.start, spot.start + spot.length);
      if (passage.length === spot.length && passage.every(e => e.state === 'hit' && !e.wrongs)) {
        bars.push(spot.bar);
      }
      return false;
    });
    return unique(bars).sort((a,b) => a-b);
  }

  const pianoNotes = notes => {
    const seen = new Set();
    return notes.map(KH.foldNote).filter(m => {
      if (seen.has(mod12(m))) return false;
      seen.add(mod12(m));
      return true;
    }).sort((a,b) => a-b);
  };
  const fingerprint = notes => unique(notes.map(mod12)).sort((a,b) => a-b).join('.');
  function shape(notes) {
    const normalized = pianoNotes(notes);
    const pcs = normalized.map(mod12);
    if (pcs.length === 1) {
      const name = KH.SOLFEGE[pcs[0]].replace(' sustenido','♯').replace(' bemol','♭');
      return { notes: normalized, pcs, name };
    }
    const detection = KH.detect(normalized);
    const name = detection?.kind === 'chord' ? KH.noteName(detection.root) + detection.type : normalized.map(KH.noteName).join('·');
    return { notes: normalized, pcs, name };
  }

  function eventShape(e) {
    const result = shape(e.bassPc != null && e.notes.length > 1 ? e.notes.slice(1) : e.notes);
    // Respect the harmony and spelling in the chart, e.g. Am7 and C6 can use
    // exactly the same piano keys. Always check against the simplified notes.
    const root = /^[A-G][#b♯♭]?/.exec(e.label || '')?.[0];
    if (root && result.notes.length > 2) {
      const relative = fingerprint(result.pcs.map(pc => pc - KH.notePc(root)));
      const found = Object.entries(KH.CHORD_TYPES).find(([,c]) => fingerprint(c.iv) === relative);
      if (found) result.name = root.replace('#','♯').replace('b','♭') + found[0];
    }
    return result;
  }

  function fragment(spot, item) {
    const song = item(spot.key);
    if (!song) return null;
    const events = song.song.events.slice().sort((a,b) => a.t-b.t);
    const focus = events[spot.index];
    if (!focus) return null;
    const melody = song.part === 'melody' || focus.notes.length === 1;
    // Keep the approach into the mistake. Limit dense arrangements to the
    // right-hand figure so a 25-key controller can play the exercise.
    const start = Math.max(0, spot.index - 1);
    const phrase = events.slice(start, start + (melody ? 3 : 2)).map(eventShape);
    const bar = Math.floor(focus.t / (song.song.meter || 4)) + 1;
    return { label: song.title, bar, start, key: spot.key, id: spotId(spot.key,spot.index), phrase };
  }

  // These are short, original responses, each with a stable starting note.
  // Starting from a reference avoids asking beginners for absolute pitch.
  const hooks = [
    [[0,2],[0,4],[0,2,4]],
    [[0,4],[0,2,0],[0,4,2]],
    [[0,2,4],[4,2,0],[0,4,7]],
    [[0,4,2],[2,5,4],[0,4,7,4]],
    [[0,5,4],[4,7,9,7],[7,4,2,0]],
    [[0,4,7,4],[2,5,9,5],[4,7,5,2,0]],
  ];

  function create(state, item, lessonIndex, focus = null) {
    const p = get(state);
    const learned = Object.entries(state.memory?.progress || {})
      .filter(([id, x]) => x.stage && KH.Recall.catalog.has(id)).map(([id]) => id);
    const lessonChords = KH.LESSONS.slice(0, Math.max(0, lessonIndex)).flatMap(l => l.teaches);
    const chords = KH.Recall.allowedIds([...learned, ...lessonChords]);
    // Seed difficulty once. Even an experienced player can be new to ear training.
    p.level ??= Math.min(3, Math.floor(lessonIndex / 2));
    // Move and mirror short motifs within one octave of white keys. Vary
    // their contours without requiring a larger keyboard or random jumps.
    const scale = [0,2,4,5,7,9,11,12];
    const calls = hooks[p.level].map((steps, i) => {
      const degrees = steps.map(v => scale.indexOf(v));
      const high = Math.max(...degrees);
      const shift = Math.floor(p.echoes / 2) % (scale.length - high);
      if (Math.floor(p.echoes / 3) % 2) degrees.reverse();
      const phrase = degrees.map(n => shape([60 + scale[shift + (p.echoes % 2 ? high-n : n)]]));
      return { label: ['Aquecimento', 'De memória', 'De ouvido'][i], phrase };
    });
    if (chords.length >= 2) {
      const pair = [0,1].map(j => KH.Recall.catalog.get(chords[(p.echoes+j) % chords.length]));
      calls[1] = { label: 'Troca de acordes', phrase: pair.map(c => ({ ...shape(c.notes), name: c.symbol })) };
    }
    if (!focus && p.revisit?.length) calls[1] = { ...p.revisit[0], label: 'Revisão de ouvido' };
    const trouble = (focus || p.spots).map(spot => fragment(spot,item)).filter(Boolean);
    // A focused session alternates an easier example with the original
    // trouble spot if there aren't three different spots to revisit.
    if (focus && trouble.length) {
      calls[0] = trouble[0];
      calls[1] = trouble[1] || calls[1];
      calls[2] = trouble[2] || trouble[0];
    } else if (trouble.length) {
      calls[2] = trouble[0];
    } else if (lessonIndex >= 1 || p.familiar?.length) {
      // Choose from completed music only. Unlocking a lesson doesn't mean the
      // player has heard its songs. Skip one-note drills and repeated chords.
      const finished = KH.LESSONS.slice(0, lessonIndex).reverse().flatMap(l => l.songs)
        .filter(key => state.songs?.[key]?.waitDone || state.songs?.[key]?.stars > 0);
      const known = unique([...(p.familiar || []), ...finished]).slice(0,4);
      for (let i=0; i<known.length; i++) {
        const key = known[(i + p.echoes) % known.length];
        const events = item(key)?.song.events || [];
        const changes = [];
        for (let j=1; j<events.length; j++) {
          if (fingerprint(events[j].notes) !== fingerprint(events[j-1].notes)) changes.push(j);
        }
        if (!changes.length) continue;
        const index = changes[Math.floor(p.echoes / known.length) % changes.length];
        const sample = fragment({ key, index },item);
        delete sample.id;
        calls[2] = sample;
        break;
      }
    }
    return { calls, results: [], focused: !!focus, assisted: false, index: 0, step: 0 };
  }

  function match(target, notes) {
    const pcs = unique(notes.map(mod12));
    const extra = pcs.filter(pc => !target.pcs.includes(pc));
    const missing = target.pcs.filter(pc => !pcs.includes(pc));
    return { exact: !extra.length && !missing.length, extra, missing };
  }

  function explain({ extra, missing }, melody = false) {
    const names = pcs => pcs.map(pc => melody ? `${KH.solfege(pc)} (${KH.noteName(pc)})` : KH.noteName(pc)).join(' · ');
    if (extra.length === 1 && missing.length === 1) {
      const distance = mod12(missing[0] - extra[0]);
      const move = distance === 1 ? ' Suba meio tom.' : distance === 11 ? ' Desça meio tom.' : '';
      return `Troque ${names(extra)} por ${names(missing)}.${move}`;
    }
    if (extra.length) return 'Solte ' + names(extra) + ' e tente de novo.';
    return `${missing.length === 1 ? 'Falta' : 'Faltam'} ${names(missing)}.`;
  }

  function forgetSong(state, id) {
    const p = state.practice;
    if (!p) return;
    const belongs = entry => entry.key?.startsWith('lib:' + id + ':');
    p.spots = p.spots.filter(x => !belongs(x));
    if (p.pending) p.pending = p.pending.filter(x => !belongs(x));
    if (p.familiar) p.familiar = p.familiar.filter(key => !belongs({ key }));
    if (p.active?.calls.some(belongs)) delete p.active;
    // Keep credit for the day without keeping the removed chart's notes.
    for (const [day, entry] of Object.entries(p.days)) {
      if (belongs(entry)) p.days[day] = { title:'Música removida', tune:[], kind:'song' };
    }
  }

  const signature = call => call.id || call.phrase.map(c => fingerprint(c.notes)).join('/');
  function finishPhrase(round, state) {
    const current = round.calls[round.index];
    const clean = !round.assisted;
    const same = other => signature(other) === signature(current);
    const priorMiss = round.results.some((result,i) => !result.clean && same(round.calls[i]));
    const entry = { clean, retry: !!current.retry, recovered: clean && priorMiss };
    round.results.push(entry);
    const p = get(state);
    if (current.id && clean) {
      const { id, key, start, bar, phrase } = current;
      p.spots = p.spots.filter(s => spotId(s.key,s.index) !== id);
      const other = (p.pending || []).filter(spot => spot.id !== id);
      p.pending = [{ id, key, start, bar, length: phrase.length }, ...other].slice(0,8);
    }
    // Carry unresolved ear exercises forward. Song errors already live in
    // spots, keyed by arrangement, so they keep their link to the music.
    if (!current.key) {
      p.revisit = (p.revisit || []).filter(c => !same(c));
      if (!clean) p.revisit = [...p.revisit, { phrase: current.phrase }].slice(-4);
    }
    // Repeat a single missed call without its guide. The round remains short
    // even if every phrase required a hint.
    if (!clean && round.calls.length === 3 && !round.calls.slice(round.index+1).some(same)) {
      round.calls.push({ ...current, retry: true });
    }
    round.index++;
    round.step = 0;
    round.assisted = false;
    if (round.index === round.calls.length) {
      const first = round.results.slice(0,3).filter(r => r.clean).length;
      p.echoes++;
      const delta = first === 3 ? 1 : first <= 1 ? -1 : 0;
      p.level = Math.max(0,Math.min(hooks.length-1,(p.level || 0) + delta));
      return { first, fixed: round.results.some(r => r.recovered) };
    }
    return null;
  }

  KH.Practice = { date, streak, week, award, remember, confirmInSong, forgetSong, create, shape, match, explain, finishPhrase };
})();
