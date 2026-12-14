// App shell: screens, lesson slides, chord lab, settings, progress.
(function () {
  const KH = window.KH;
  const $ = (s, el = document) => el.querySelector(s);
  const mod12 = KH.mod12;
  const { icon, escape: esc, labelRange, levelBars } = KH.ui;
  const { cover } = KH;
  const STORE = 'keyshero.v1';

  // ---------- persistence ----------
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch (e) {
      return {};
    }
  };
  const state = Object.assign(
    { progress: {}, songs: {}, settings: {} },
    load()
  );
  state.settings = Object.assign({ volume: 0.7, metronome: true, labels: true, hands: true, band: true, speed: 1, offsetMs: 0, unlockAll: false, device: 'all' }, state.settings);
  state.songs = state.songs || {};
  state.favorites = state.favorites || [];
  state.tempo = state.tempo || {}; // adaptive tempo per song/level
  state.learned = state.learned || []; // simplified chords you have played in songs
  state.userSongs = state.userSongs || []; // imported cifras
  state.lastSetup = state.lastSetup || {}; // last part/level/key used per library song
  state.daily = state.daily || null;
  state.streak = state.streak || { count: 0, last: null };
  state.settings.adaptive = state.settings.adaptive !== false;
  KH.addSongs(state.userSongs);

  // "Am" -> "Am <small>Lá menor</small>" (symbol plus its Portuguese name)
  const chordHtml = (sym) => {
    const full = KH.chordName(sym);
    return full ? `${esc(sym)} <small class="cname">${esc(full)}</small>` : esc(sym);
  };
  const detectHtml = (d) => (d.full && d.full !== d.name ? `${d.name} <small class="cname">${d.full}</small>` : d.name);
  const nameOf = (notes) => {
    if (notes.length > 2) return detectHtml(KH.detect(notes));
    return notes.map((m) => `${KH.noteName(m)} <small class="cname">${KH.solfege(m)}</small>`).join(' ');
  };
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) {}
  };

  // ---------- progress ----------
  // Progress is kept per song part ("mary:melody"); a lesson is done as soon as
  // you finish any of its songs (Practice or Play).
  const itemCache = {};
  let LIBMAP = null;
  const lib = (id) => (LIBMAP || (LIBMAP = new Map(KH.LIBRARY.filter((e) => !e.id.startsWith('exemplo-')).map((e) => [e.id, e])))).get(id);
  const libAll = () => (lib(''), [...LIBMAP.values()]);
  const resetLib = () => {
    LIBMAP = null;
    for (const k of Object.keys(itemCache)) if (k.startsWith('lib:')) delete itemCache[k];
  };
  // keys: lesson songs "mary:chords"; library "lib:<id>:<part>:<level>:<transpose>"; warm-ups "warm:C,G,Am"
  const item = (key) => {
    if (itemCache[key]) return itemCache[key];
    let it = null;
    if (key.startsWith('lib:')) {
      const [, id, part, lv, tr] = key.split(':');
      const e = lib(id);
      if (!e) return null;
      if (KH.Midi.isPart(part)) {
        const score = KH.MidiLibrary.read(e);
        if (!score || (part === 'midi-chords' && !score.study && !score.canEstimate) ||
          (part.startsWith('midi-') && part !== 'midi-chords' &&
          !score.playable.some(p => p.id === part))) return null;
        it = KH.Midi.play(e, score, part, +lv, +tr || 0);
        const mixes = Object.keys(itemCache).filter(k => itemCache[k]?.song.midi);
        if (mixes.length >= 8) delete itemCache[mixes[0]];
      } else {
        it = KH.arrangeSong(e, { part, level: +lv, transpose: +tr || 0, key, band: true });
      }
      it.key = key;
      it.progKey = `lib:${id}:${part}:${lv}`;
      it.lib = e;
      it.origin = [e.artist, e.year].filter(Boolean).join(' · ');
    } else if (key.startsWith('warm:')) {
      const chords = key.slice(5).split(',');
      const e = { id: 'warm', title: 'Trocas de acordes', key: chords[0], style: 'ballad', bpm: 66, meter: 4, sections: { A: chords.join(' | ') }, form: 'A*2' };
      it = KH.arrangeSong(e, { part: 'chords', level: 1, key, accompaniment: false });
      it.key = key;
      it.progKey = 'warm';
      it.origin = 'Treino do dia';
      it.partName = 'Aquecimento';
    } else {
      it = KH.buildSong(key);
      if (it) it.progKey = key;
    }
    return (itemCache[key] = it);
  };
  const libKey = (id, part, level, tr) => `lib:${id}:${part}:${level}:${tr || 0}`;
  const songProg = (key) => state.songs[key] || {};
  const songDone = (key) => {
    const p = state.songs[key];
    return !!(p && (p.waitDone || p.stars > 0));
  };
  const legacyDone = (id) => {
    const ids = [id].concat(Object.keys(KH.LESSON_ALIASES).filter((k) => KH.LESSON_ALIASES[k] === id));
    return ids.some((x) => {
      const p = state.progress[x];
      return p && (p.waitDone || p.stars > 0);
    });
  };
  const lessonById = (id) => KH.LESSONS.find((l) => l.id === id);
  const lessonDone = (id) => {
    const l = lessonById(id);
    return !!l && (l.songs.some(songDone) || legacyDone(id));
  };
  const unlocked = (i) => state.settings.unlockAll || i === 0 || lessonDone(KH.LESSONS[i - 1].id);
  const totalStars = () => Object.values(state.songs).reduce((s, p) => s + (p.stars || 0), 0);
  const allSongKeys = () => KH.LESSONS.flatMap((l) => l.songs);
  const lessonIdxOf = (key) => KH.LESSONS.findIndex((l) => l.songs.includes(key));
  const songOpen = (key) => unlocked(lessonIdxOf(key));
  const songsPlayed = () => new Set(Object.keys(state.songs).filter(songDone)
    .filter((k) => k !== 'warm' && !k.startsWith('drill-'))
    .map((k) => k.startsWith('lib:') ? k.split(':')[1] : k.split(':')[0])).size;
  const chordChips = (list, cls = '') => list.map((c) => `<span class="cchip ${cls}">${esc(c)}<small>${esc(KH.chordName(c))}</small></span>`).join('');
  // "Você toca os acordes · o app canta a melodia"
  const roleText = (it) =>
    it.part === 'melody'
      ? it.song.backing.length ? 'Você toca a melodia · a banda acompanha' : 'Você toca as notas'
      : it.part === 'bass'
        ? 'Você toca acorde + baixo · a banda faz a bateria'
        : KH.songById(it.id) && KH.songById(it.id).melody ? 'Você toca os acordes · o app canta a melodia' : 'Você toca os acordes · a banda faz o groove';

  // ---------- chords you know ----------
  // Lessons teach chords; every chord song you finish adds its chords too.
  const knownIds = () => {
    const ids = new Set(state.learned);
    for (const [id, review] of Object.entries(state.memory?.progress || {})) {
      const chord = KH.Recall.catalog.get(id);
      if (review.stage > 0 && chord && ['', 'm', 'dim', 'aug'].includes(chord.type)) {
        ids.add(KH.triadId(id));
      }
    }
    KH.LESSONS.forEach((l) => {
      if (lessonDone(l.id)) l.teaches.forEach((c) => ids.add(KH.triadId(c)));
    });
    return ids;
  };
  const shiftId = (id, k) => {
    const m = /^(\d+)(.*)$/.exec(id);
    return ((+m[1] + k) % 12 + 12) % 12 + m[2];
  };
  const triadCache = new Map();
  // For a library song: the transposition that needs the fewest chords you don't know yet
  function fit(e, known) {
    if (!triadCache.has(e.id)) triadCache.set(e.id, KH.chartTriads(e, 0));
    const base = triadCache.get(e.id);
    let best = { k: 0, missing: base.filter((id) => !known.has(id)) };
    for (let k = -5; k <= 6; k++) {
      if (!k) continue;
      const missing = base.map((id) => shiftId(id, k)).filter((id) => !known.has(id));
      if (missing.length < best.missing.length) best = { k, missing };
    }
    return { ...best, total: base.length };
  }
  const missingText = (f) => f.missing.map(KH.triadName).join(', ');
  const learnChords = (it) => {
    if (it.part === 'melody' || (it.song.midi && !KH.Midi.isChords(it.part))) return;
    const set = new Set(state.learned);
    it.chords.forEach((c) => {
      const id = KH.triadId(c);
      if (id) set.add(id);
    });
    state.learned = [...set];
  };

  // ---------- daily plan & streak ----------
  const today = () => KH.Practice.date();
  function dailyPlan() {
    if (state.daily && state.daily.date === today()) {
      // A first-day plan could contain the same C drill twice. Keep finished work.
      const unique = new Set(state.daily.tasks.map(t => t.key));
      if (state.daily.tasks.every(t => t.done || t.key === 'memory' || item(t.key)) &&
          (unique.size === state.daily.tasks.length || state.daily.tasks.some(t => t.done))) return state.daily;
    }
    const tasks = [];
    const known = [...knownIds()].map(KH.triadName);
    const warm = known.length >= 2 ? known.slice(-4) : null;
    const recall = state.memory?.active || Object.values(state.memory?.progress || {}).some(p => KH.Recall.due(p, Date.now()));
    tasks.push(recall
      ? { kind: 'Memorizar', key: 'memory', text: 'Uma rodada de acordes' }
      : warm
      ? { kind: 'Aquecimento', key: 'warm:' + warm.join(','), text: 'Trocas de acordes: ' + warm.join(' → ') }
      : { kind: 'Aquecimento', key: 'drill-c:melody', text: 'Caça ao Dó' });
    // review: something you already played, with the fewest stars
    const played = Object.keys(state.songs).filter((k) => songDone(k) && k !== 'warm' && !k.startsWith('drill'));
    if (played.length) {
      played.sort((a, b) => (state.songs[a].stars || 0) - (state.songs[b].stars || 0) || Math.random() - 0.5);
      const pk = played[0];
      const key = pk.startsWith('lib:') ? pk + ':' + ((state.lastSetup[pk.split(':')[1]] || {}).tr || 0) : pk;
      if (item(key)) tasks.push({ kind: 'Revisão', key, text: item(key).title + ' · buscar mais estrelas' });
    }
    // new: the next lesson song, or a library song you can already play
    const li = KH.LESSONS.findIndex((l, i) => unlocked(i) && !lessonDone(l.id));
    if (li >= 0) {
      const k = KH.LESSONS[li].songs.find((x) => !songDone(x));
      if (tasks.some(t => t.key === k)) {
        const melody = lib('au-clair-de-la-lune');
        tasks.push({ kind: 'Melodia', key: libKey(melody.id, 'melody', 1, 0), text: melody.title });
      } else tasks.push({ kind: 'Nova lição', key: k, idx: li, text: item(k).title });
    } else {
      const kn = knownIds();
      const cand = libAll().filter((e) => !Object.keys(state.songs).some((k) => k.startsWith('lib:' + e.id + ':')) && fit(e, kn).missing.length === 0);
      const e = cand[Math.floor(Math.random() * cand.length)];
      if (e) {
        const f = fit(e, kn);
        tasks.push({ kind: 'Novidade', key: libKey(e.id, 'chords', 1, f.k), text: e.title + ' · ' + (e.artist || '') });
      }
    }
    state.daily = { date: today(), tasks: tasks.map((t) => ({ ...t, done: false })) };
    save();
    return state.daily;
  }
  // The daily plan is a bonus. A successful session in any practice mode
  // can earn the day's record, even if it wasn't on the plan.
  function complete(kind, { key, title, tune }) {
    const plan = dailyPlan();
    const base = k => k.startsWith('lib:') ? k.split(':').slice(0,4).join(':') : k;
    const task = plan.tasks.find(t => !t.done && base(t.key) === base(kind === 'song' ? key : kind));
    if (task) task.done = true;
    const dayDone = !!task && plan.tasks.every(t => t.done);
    const award = KH.Practice.award(state, { key, title, tune, kind });
    return { ...award, kind, dayDone };
  }

  // ---------- listen back ----------
  let stopTake = null;
  function playTake(r, it, onDone) {
    if (stopTake) stopTake();
    const song = it.song;
    const bus = KH.Audio.bus(song.midiGain);
    const speed = 60 / (song.bpm * r.spb);
    const clock = KH.songTimeline(song, speed);
    const backing = state.settings.band === false ? [] : song.backing;
    const start = Math.min(0, r.rec[0]?.t || 0);
    const clockNow = () => KH.Audio.ctx?.currentTime ?? performance.now() / 1000;
    let index = 0, player = 0, timer, origin;
    let end = Math.max(0, r.rec.at(-1)?.t || 0);
    for (const b of backing) end = Math.max(end, clock.at(b.t + (b.dur || .5)));
    const stop = () => {
      bus?.stop();
      clearTimeout(timer);
      for (const m of KH.Audio.voices.keys()) KH.Audio.noteOff(m, true);
      stopTake = null;
    };
    const tick = () => {
      if (stopTake !== stop) return;
      const now = clockNow();
      const t = now - origin;
      while (index < backing.length && clock.at(backing[index].t) <= t + .12) {
        const b = backing[index++];
        const onset = clock.at(b.t);
        if (onset >= t - .25) KH.fireBacking(b, clock.duration(b.t, b.dur || .5), bus, origin + onset);
      }
      while (player < r.rec.length && r.rec[player].t <= t) {
        const n = r.rec[player++];
        if (n.off) KH.Audio.noteOff(n.note);
        else KH.Audio.noteOn(n.note, n.vel);
      }
      if (t < end + .75) timer = setTimeout(tick, 12);
      else { stop(); onDone?.(); }
    };
    stopTake = stop;
    KH.Midi.prepare(song).then(() => {
      origin = clockNow() - start + .025;
      tick();
    });
    return stopTake;
  }

  // ---------- feedback ----------
  // Reads the per-note log of a run and says what to fix.
  function analyse(r, it, spots) {
    const meter = it.song.meter || 4;
    const by = new Map();
    for (const e of r.log) {
      const name = e.label ? e.label.replace(/\s*\+\s*baixo$/, '') : e.notes.map(KH.noteName).join('+');
      const g = by.get(name) || { name, n: 0, miss: 0, wrongs: 0, devs: [], missing: {} };
      g.n++;
      if (e.state === 'miss') g.miss++;
      g.wrongs += e.wrongs || 0;
      if (e.dev != null) g.devs.push(e.dev);
      for (const pc of e.missing || []) g.missing[pc] = (g.missing[pc] || 0) + 1;
      by.set(name, g);
    }
    const tips = [];
    const groups = [...by.values()];
    const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const allDev = groups.flatMap((g) => g.devs);
    if (r.mode === 'play' && allDev.length >= 4) {
      const d = avg(allDev) * 1000;
      if (d > 70) tips.push(`Você está tocando um pouco <b>atrasado</b> (média +${Math.round(d)} ms). Prepare a mão antes da nota chegar à linha.`);
      else if (d < -70) tips.push(`Você está <b>adiantado</b> (média ${Math.round(d)} ms). Espere a nota tocar a linha.`);
    }
    const worstMiss = groups.filter((g) => g.miss >= 2).sort((a, b) => b.miss / b.n - a.miss / a.n)[0];
    if (worstMiss) {
      const pc = Object.entries(worstMiss.missing).sort((a, b) => b[1] - a[1])[0];
      tips.push(`<b>${esc(worstMiss.name)}</b> escapou ${worstMiss.miss} de ${worstMiss.n} vezes${pc ? ` — quase sempre faltou o <b>${KH.NAMES[pc[0]]}</b> (${KH.SOLFEGE[pc[0]]})` : ''}.`);
    }
    if (r.mode === 'play') {
      const late = groups.filter((g) => g.devs.length >= 2 && avg(g.devs) > 0.12 && g !== worstMiss).sort((a, b) => avg(b.devs) - avg(a.devs))[0];
      if (late) tips.push(`A troca para <b>${esc(late.name)}</b> está lenta (+${Math.round(avg(late.devs) * 1000)} ms). Treine só essa troca algumas vezes.`);
    }
    const wrong = groups.filter((g) => g.wrongs >= 3).sort((a, b) => b.wrongs - a.wrongs)[0];
    if (wrong && wrong !== worstMiss) tips.push(`Várias notas erradas no <b>${esc(wrong.name)}</b>. Confira a posição dos dedos no guia de mãos.`);
    // hardest 2-bar window
    let hard = null;
    const span = meter * 2;
    const last = r.log.length ? r.log[r.log.length - 1].t : 0;
    for (let t0 = 0; t0 <= last; t0 += meter) {
      const evs = r.log.filter((e) => e.t >= t0 && e.t < t0 + span);
      const score = evs.reduce((s, e) => s + (e.state === 'miss' ? 1 : 0) + 0.4 * (e.wrongs || 0) + (e.dev > 0.12 ? 0.4 : 0), 0);
      if (score >= 2 && (!hard || score > hard.score)) hard = { t0, t1: t0 + span, score, bar: t0 / meter + 1 };
    }
    if (!tips.length && spots.length) {
      const e = r.log[spots[0].index];
      const bar = Math.floor(e.t / meter) + 1;
      const target = e.label || e.notes.map(KH.solfege).join(' · ');
      tips.push(`Ouça a entrada de <b>${esc(target)}</b> no <b>compasso ${bar}</b> e toque o trecho devagar.`);
    }
    if (!tips.length) tips.push(r.accuracy >= 90 ? 'Que tal subir o nível ou o andamento?' : 'Tente tocar a música inteira em um ritmo confortável.');
    return { tips, hard };
  }

  // part of an item, for loop practice
  function sliceItem(it, t0, t1) {
    const inR = (x) => x.t >= t0 - 1e-6 && x.t < t1 - 1e-6;
    return {
      ...it,
      song: {
        ...it.song,
        time: it.song.time?.shift(t0),
        length: t1 - t0,
        events: it.song.events.filter(inR).map((e) => ({ ...e, t: e.t - t0,
          ...(it.song.midi ? { dur: Math.min(e.dur, t1 - e.t) } : {}) })),
        backing: it.song.midi ? KH.Midi.region(it.song, t0, t1)
          : it.song.backing.filter(inR).map((b) => ({ ...b, t: b.t - t0 })),
      },
      lyrics: (it.lyrics || []).filter(inR).map((l) => ({ ...l, t: l.t - t0 })),
    };
  }

  // ---------- DOM keyboard (lessons, Jam, chord lab and recall) ----------
  function makeKeyboard(container, opts = {}) {
    const low = opts.low || KH.KEY_LOW;
    const high = opts.high || KH.KEY_HIGH;
    const whites = [];
    for (let m = low; m <= high; m++) if (!KH.isBlack(m)) whites.push(m);
    const el = document.createElement('div');
    el.className = 'kb';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Teclado de piano');
    const keys = new Map();
    const ww = 100 / whites.length;
    for (let m = low; m <= high; m++) {
      const k = document.createElement('button');
      k.setAttribute('aria-label', KH.solfege(m) + ', ' + KH.noteNameOct(m));
      k.title = k.getAttribute('aria-label');
      const black = KH.isBlack(m);
      k.className = 'key ' + (black ? 'black' : 'white');
      if (black) {
        const i = whites.indexOf(m - 1);
        k.style.left = (i + 1) * ww - ww * 0.31 + '%';
        k.style.width = ww * 0.62 + '%';
      } else {
        k.style.width = ww + '%';
      }
      k.style.setProperty('--hue', KH.pcHue(mod12(m)));
      const lab = document.createElement('span');
      lab.className = 'lab';
      k.appendChild(lab);
      const fin = document.createElement('span');
      fin.className = 'fin';
      k.appendChild(fin);
      // On chord exercises a single pointer builds a chord one key at a time.
      // Normal piano keys still play on press and sustain until release.
      if (opts.pick && !opts.latch) k.setAttribute('aria-pressed', 'false');
      if (!opts.pick || opts.latch) {
        k.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || opts.latch?.()) return;
          e.preventDefault();
          k.setPointerCapture(e.pointerId);
          KH.Audio.init();
          KH.Input.noteOn(m, 100);
        });
        k.addEventListener('lostpointercapture', () => KH.Input.noteOff(m));
      }
      k.onclick = e => {
        if (opts.pick && (!opts.latch || opts.latch())) return opts.pick(m);
        if (e.detail !== 0) return;
        KH.Audio.init();
        KH.Input.noteOn(m, 100);
        setTimeout(() => KH.Input.noteOff(m), 300);
      };
      keys.set(m, { k, lab, fin, black });
      el.appendChild(k);
    }
    container.innerHTML = '';
    container.classList.add('with-hands');
    container.appendChild(el);

    // ghost-hands overlay: covers the keys and the hand zone below them
    // The layer reaches above the keys so the back of the hand is never cut off.
    const cv = document.createElement('canvas');
    cv.className = 'hands-layer';
    container.appendChild(cv);
    const ext = () => Math.round(el.clientHeight * 0.8);
    const ghost = new KH.GhostHands();
    let handShapes = [];
    let lastTs = performance.now();
    const geo = () => ({
      center: (m) => {
        const o = keys.get(KH.foldNote(m));
        return o ? o.k.offsetLeft + o.k.offsetWidth / 2 : 0;
      },
      isBlack: (m) => KH.isBlack(m),
      ww: el.clientWidth / whites.length,
      top: ext() + 3,
      h: el.clientHeight - 3,
      kbBottom: ext() + el.clientHeight,
      bottom: cv.clientHeight,
    });
    let raf;
    let settleAt;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    cleanup.push(() => cancelAnimationFrame(raf));
    const frame = (ts) => {
      if (!el.isConnected) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const dpr = window.devicePixelRatio || 1;
      const e = ext();
      if (cv.dataset.ext !== String(e)) {
        cv.dataset.ext = e;
        cv.style.top = -e + 'px';
        cv.style.height = `calc(100% + ${e}px)`;
      }
      const W = cv.clientWidth;
      const H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (W > 0 && state.settings.hands && handShapes.length) {
        ghost.draw(g, handShapes, geo(), reduced.matches ? 1 : dt);
        // Once the guide settles the pose is static. Leave the GPU idle until the next change.
        if (!reduced.matches && ts < settleAt) raf = requestAnimationFrame(frame);
      }
    };
    const repaint = () => {
      if (!el.isConnected) return;
      settleAt = performance.now() + 750;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    };
    KH.Hands3D?.ready.then(repaint);
    const observer = new ResizeObserver(repaint);
    observer.observe(el);
    cleanup.push(() => observer.disconnect());

    let targets = new Set();
    let secondary = new Set();
    const api = {
      set({ keys: t = [], keys2 = [], fingers = {}, labels = true, hands = [], names = {} } = {}) {
        handShapes = hands || [];
        container.classList.toggle('show-hands', state.settings.hands && handShapes.length > 0);
        repaint();
        targets = new Set(t);
        secondary = new Set(keys2);
        for (const [m, o] of keys) {
          o.k.classList.toggle('target', targets.has(m));
          o.k.classList.toggle('second', secondary.has(m));
          const show = state.settings.labels && labels && (targets.has(m) || m % 12 === 0);
          o.lab.textContent = show ? names[m] || KH.noteName(m) : '';
          o.fin.textContent = state.settings.hands === false ? fingers[m] || '' : '';
        }
      },
      pressed(notes, extra = []) {
        const set = new Set(notes.map(KH.foldNote));
        for (const [m, o] of keys) {
          o.k.classList.toggle('down', set.has(m));
          o.k.classList.toggle('extra', set.has(m) && extra.includes(mod12(m)));
          if (opts.pick) {
            if (!opts.latch || opts.latch()) o.k.setAttribute('aria-pressed', set.has(m));
            else o.k.removeAttribute('aria-pressed');
          }
        }
      },
      destroy() {
        el.remove();
      },
    };
    return api;
  }

  // ---------- screens ----------
  let current = null;
  let cleanup = [];
  const screens = {};
  const titles = {
    home: 'Hoje', map: 'Lições', songs: 'Biblioteca', favorites: 'Favoritas',
    jam: 'Jam', lab: 'Laboratório de acordes', memory: 'Memorizar acordes', echo: 'Eco musical', settings: 'Ajustes',
    import: 'Importar cifra', results: 'Resultado', song: 'Biblioteca',
  };
  const subtitle = (value) => { $('#view-subtitle').textContent = value; };
  function show(name, arg) {
    cleanup.forEach((f) => f());
    cleanup = [];
    padActions = {};
    KH.Input.releaseAll();
    const old = $('.screen.active');
    if (old) {
      old.classList.remove('active');
      old.replaceChildren();
    }
    const el = $('#screen-' + (name === 'favorites' ? 'songs' : name));
    current = document.body.dataset.screen = name;
    el.classList.add('active');
    el.scrollTop = 0;
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    const tab = name === 'intro' ? 'map' : name === 'song' ? (arg?.source || 'songs')
      : name === 'import' ? 'songs' : name === 'results' ? (arg.source || (arg.from === 'lessons' ? 'songs' : arg.from) || 'map') : name;
    for (const btn of document.querySelectorAll('[data-nav]')) {
      if (btn.dataset.nav === tab) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    }
    $('#back').hidden = !['intro', 'song', 'import', 'results'].includes(name) && !(name === 'lab' && arg?.chord);
    $('#view-title').textContent = titles[name] || '';
    subtitle('');
    $('#shortcuts').close();
    $('#midi-panel').hidePopover();
    $('#sidebar').classList.remove('open');
    updateMemoryBadge();
    screens[name](el, arg);
    el.setAttribute('aria-label', $('#view-title').textContent || 'Tocar');
  }
  const onInput = (fn) => cleanup.push(KH.Input.on(fn));

  // Pads: 1 = main action, 2 = listen/replay, 3 = pause, 4 = back
  let padActions = {};
  const setPads = (a) => (padActions = a || {});
  KH.Input.on((ev) => {
    if (ev.type === 'pad' && !document.querySelector('dialog[open]')) {
      const fn = padActions[ev.pad];
      if (fn) fn();
    }
    if (ev.type === 'cc' && ev.cc === 70) {
      setVolume(ev.value / 127);
    }
    if (ev.type === 'devices') renderStatus();
    if (ev.type === 'noteon') checkOctaveHint(ev.note);
  });

  let previousVolume = 0.7;
  function renderVolume() {
    const value = state.settings.volume;
    for (const input of document.querySelectorAll('#s-vol, #volume')) {
      input.value = value;
      input.setAttribute('aria-valuetext', Math.round(value * 100) + '%');
      labelRange(input);
    }
    if ($('#s-volv')) $('#s-volv').textContent = Math.round(value * 100) + '%';
    const mute = $('#mute');
    mute.title = value ? 'Silenciar' : 'Ativar som';
    mute.setAttribute('aria-label', mute.title);
    mute.innerHTML = icon(value ? 'volume' : 'mute', 17);
  }
  function setVolume(value) {
    if (state.settings.volume) previousVolume = state.settings.volume;
    state.settings.volume = value;
    KH.Audio.setVolume(value);
    renderVolume();
    save();
  }
  function renderStatus() {
    const button = $('#midi-status');
    const I = KH.Input;
    const connected = I.status === 'connected';
    const error = ['unsupported', 'denied', 'error'].includes(I.status);
    const label = connected ? I.deviceLabel() : error ? 'MIDI indisponível' : 'Teclado do Mac';
    button.className = connected ? 'connected' : error ? 'error' : '';
    button.title = 'Teclado e MIDI — ' + label;
    button.setAttribute('aria-label', button.title);
    button.innerHTML = icon(connected ? 'keys' : 'keyboard', 18) + `<span>${esc(label)}</span>` + icon('down', 12);
    devicePanel();
    if (current === 'settings') refreshDevices();
  }

  function selectDevice(id) {
    KH.Input.releaseAll();
    state.settings.device = KH.Input.selectedId = id;
    renderStatus();
    save();
  }

  function deviceOptions() {
    const { devices, selectedId } = KH.Input;
    const options = [{ id: 'all', name: 'Todas as entradas' },
      ...devices.map(d => ({ id: d.id, name: d.name || 'Teclado MIDI' }))];
    const selected = devices.some(d => d.id === selectedId) ? selectedId : 'all';
    return { options, selected };
  }

  // A quick device change shouldn't interrupt a lesson or a recording.
  function devicePanel() {
    const panel = $('#midi-panel');
    const { options, selected } = deviceOptions();
    const connected = KH.Input.status === 'connected';
    panel.innerHTML = `
      <h2>${connected ? 'Entrada MIDI' : 'Teclado do Mac'}</h2>
      ${connected ? options.map(({ id, name }, i) => `
        <button data-device="${i}" aria-pressed="${id === selected}" ${id === selected ? 'autofocus' : ''}>
          ${icon('check', 15)} <span>${esc(name)}</span>
        </button>`).join('') : `
        <p>Use as teclas de <kbd>A</kbd> a <kbd>K</kbd> para tocar de Dó a Dó ou conecte um teclado MIDI via USB.</p>`}
      <hr>
      <button id="midi-help" ${connected ? '' : 'autofocus'}>${icon('keyboard', 16)} Atalhos</button>
      <button id="midi-settings">${icon('settings', 16)} Ajustes de som e teclado…</button>`;
    for (const button of panel.querySelectorAll('[data-device]')) {
      button.onclick = () => {
        panel.hidePopover();
        selectDevice(options[button.dataset.device].id);
      };
    }
    $('#midi-help').onclick = shortcuts;
    $('#midi-settings').onclick = () => {
      panel.hidePopover();
      if (current !== 'settings') show('settings');
      $('#screen-settings').scrollTop = 0;
      $('#s-dev').focus();
    };
  }

  let octaveHintShown = false;
  function checkOctaveHint(m) {
    if (octaveHintShown) return;
    if (m < KH.KEY_LOW - 6 || m > KH.KEY_HIGH + 6) {
      octaveHintShown = true;
      toast('Seu MPK Mini está em outra oitava. Tudo bem, qualquer oitava vale! Aperte os dois botões de Octave juntos para resetar.');
    }
  }

  function toast(msg, ms = 5000) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.tm);
    toast.tm = setTimeout(() => t.classList.remove('show'), ms);
  }

  const stars = (n, max = 3) => '★'.repeat(n) + '<span class="dim">' + '★'.repeat(max - n) + '</span>';

  // Today's record shelf doubles as a way back to recently practiced songs.
  const picks = ['garota-de-ipanema', 'let-it-be-beatles', 'tempo-perdido',
    'the-scientist-coldplay', 'velha-infancia', 'stand-by-me-ben-e-king',
    'oceano', 'imagine-lennon', 'yellow-coldplay', 'ceu-azul', 'moon-river', 'evidencias'];

  function heartButton(entry) {
    const selected = state.favorites.includes(entry.id);
    const title = selected ? 'Remover das favoritas' : 'Adicionar às favoritas';
    return `<button class="icon-button favorite" data-heart="${entry.id}" aria-pressed="${selected}"
      title="${title}" aria-label="${title} — ${esc(entry.title)}">${icon('heart', 18, selected)}</button>`;
  }
  function bindHearts(el, onRemove) {
    el.querySelectorAll('[data-heart]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.heart;
        const add = !state.favorites.includes(id);
        if (add) state.favorites.push(id);
        else state.favorites = state.favorites.filter(x => x !== id);
        save();
        if (!add && onRemove) return onRemove();
        for (const other of el.querySelectorAll('[data-heart]')) {
          if (other.dataset.heart !== id) continue;
          const title = add ? 'Remover das favoritas' : 'Adicionar às favoritas';
          other.setAttribute('aria-pressed', add);
          other.setAttribute('aria-label', title + ' — ' + lib(id).title);
          other.title = title;
          other.innerHTML = icon('heart', 18, add);
        }
      };
    });
  }

  screens.home = (el) => {
    const idx = KH.LESSONS.findIndex((l, i) => unlocked(i) && !lessonDone(l.id));
    const next = KH.LESSONS[Math.max(0, idx)];
    const plan = dailyPlan();
    const completed = plan.tasks.filter(t => t.done).length;
    const total = plan.tasks.length;
    const recent = Object.entries(state.songs).filter(([key]) => key.startsWith('lib:'))
      .sort((a, b) => b[1].last - a[1].last).map(([key]) => key.split(':')[1]);
    const shelf = [...new Set([...recent, ...picks])].map(lib).filter(Boolean).slice(0, 12);
    const known = [...knownIds()].map(KH.triadName);
    const played = songsPlayed();
    const earned = totalStars();
    const date = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    subtitle(date[0].toUpperCase() + date.slice(1));
    el.innerHTML = `
      <div class="page today">
        <div class="today-pair">
        <section class="feature" aria-label="${idx < 0 ? 'Rever lições' : 'Próxima lição'}">
          <div class="feature-copy">
            <div class="eyebrow">${idx < 0 ? 'Curso concluído' : 'Lição ' + (idx + 1) + ' de ' + KH.LESSONS.length}</div>
            <h2>${idx < 0 ? 'Todas as lições concluídas' : next.title}</h2>
            <p>${idx < 0 ? 'Revisite uma lição ou escolha uma música para tocar.' : next.goal + '.'}</p>
            <div class="feature-actions">
              <button class="btn" id="go-continue">${icon('play', 15)}${idx < 0 ? 'Rever lições' : idx ? 'Continuar lição' : 'Começar lição'}</button>
              <button class="text-link" id="go-map">${idx < 0 ? 'Biblioteca' : 'Todas as lições'} ${icon('right', 13)}</button>
            </div>
          </div>
        </section>

        <button class="echo-feature" id="go-echo">
          <span class="eyebrow">Jogo de ouvido</span>
          <b>Eco musical</b>
          <span class="echo-description">${state.practice?.active ? 'Volte de onde parou.' :
            state.practice?.spots?.length ? 'Reveja um trecho difícil.' : 'Ouça e repita 3 trechos.'}</span>
          <span class="echo-cta">
            <span class="btn${state.practice?.active ? ' resume' : ''}">${icon('play',14)} ${state.practice?.active ? 'Continuar' : 'Jogar'}</span>
            <span class="echo-mark">${KH.practiceUI.vinyl()}</span>
          </span>
        </button></div>

        <section class="daily">
          <div class="section-head">
            <div class="daily-heading">
              <h2>Treino do dia</h2>
              <div class="daily-total ${completed === total ? 'finished' : ''}">
                <span class="ring" style="--progress:${completed/total*100}%"></span>
                ${completed === total ? 'Concluído' : completed + ' de ' + total}
              </div>
            </div>
            ${KH.practiceUI.weekButton(state)}
          </div>
          <div class="d-tasks">${plan.tasks.map((t, i) => `
            <button class="d-task ${t.done ? 'done' : ''}" data-i="${i}" title="${esc(t.text)}" ${t.key === 'memory' || item(t.key) ? '' : 'disabled'}>
              <span class="d-art">${icon(t.key === 'memory' ? 'cards' : ['wave', 'notes', 'keys'][i], 25)}</span>
              <span class="d-info"><small>${esc(t.kind)}</small><b>${esc(t.key === 'memory' ? t.text : t.key.startsWith('warm:') ? t.key.slice(5).split(',').join(' → ') : item(t.key)?.title || t.text)}</b></span>
              <span class="play-circle">${t.done ? icon('check', 18) : icon('play', 15)}</span>
            </button>`).join('')}</div>
        </section>

        <section class="shelf">
          <div class="section-head">
            <h2><button class="text-link" id="go-songs">Para tocar agora ${icon('right', 18)}</button></h2>
            <div class="shelf-controls">
              <button class="icon-button" id="shelf-prev" aria-label="Músicas anteriores">${icon('left')}</button>
              <button class="icon-button" id="shelf-next" aria-label="Próximas músicas">${icon('right')}</button>
            </div>
          </div>
          <div class="records">${shelf.map(e => `
            <div class="record">
              <button class="open-song" data-id="${e.id}" title="${esc(e.title)} — ${esc(e.artist)}">
                ${cover(e)}
                <b>${esc(e.title)}</b><span>${esc(e.id === 'garota-de-ipanema' ? 'Tom Jobim e Vinicius' : e.artist || KH.GENRES[e.genre])}</span>
              </button>
              ${heartButton(e)}
            </div>`).join('')}</div>
        </section>

        <section class="practice" aria-label="Seu progresso">
          <div class="stats">
            <span>${icon('book')} <b>${KH.LESSONS.filter(l => lessonDone(l.id)).length}/${KH.LESSONS.length}</b> lições</span>
            <span>${icon('notes')} <b>${played}</b> ${played === 1 ? 'música' : 'músicas'}</span>
            <span>${icon('keys')} <b>${known.length}</b> ${known.length === 1 ? 'acorde' : 'acordes'}</span>
            <span>${icon('star')} <b>${earned}</b> ${earned === 1 ? 'estrela' : 'estrelas'}</span>
          </div>
          ${known.length ? `<div class="known">${chordChips(known)}</div>` : ''}
        </section>
      </div>`;
    const startNext = () => idx < 0 ? show('map') : show('intro', idx);
    $('#go-continue', el).onclick = startNext;
    $('#go-echo', el).onclick = () => show('echo');
    KH.practiceUI.bindWeek(el,state);
    const refreshDate = () => {
      if (plan.date !== today() && !document.querySelector('dialog[open]')) show('home');
    };
    window.addEventListener('focus', refreshDate);
    cleanup.push(() => window.removeEventListener('focus',refreshDate));
    $('#go-map', el).onclick = () => show(idx < 0 ? 'songs' : 'map');
    $('#go-songs', el).onclick = () => show('songs');
    el.querySelectorAll('.d-task').forEach((b) => (b.onclick = () => {
      const t = plan.tasks[+b.dataset.i];
      if (t.key === 'memory') return show('memory', state.memory?.active ? {} : { deck:{ kind:'auto' } });
      show('game', { key: t.key, mode: 'wait', idx: t.idx, from: 'home' });
    }));
    el.querySelectorAll('.open-song').forEach(b => b.onclick = () => show('song', { id: b.dataset.id, source: 'home' }));
    bindHearts(el);
    const records = $('.records', el);
    const arrows = [$('#shelf-prev', el), $('#shelf-next', el)];
    const sync = () => {
      arrows[0].disabled = records.scrollLeft <= 1;
      arrows[1].disabled = records.scrollLeft + records.clientWidth >= records.scrollWidth - 1;
    };
    arrows.forEach((b, i) => b.onclick = () => records.scrollBy({ left: (i ? 1 : -1) * records.clientWidth }));
    records.onscroll = sync;
    const observer = new ResizeObserver(sync);
    observer.observe(records);
    cleanup.push(() => observer.disconnect());
    sync();
    setPads({ 0: startNext, 3: () => show('map') });
  };

  // Each miniature shows the opening keys of the lesson, folded to one octave.
  function miniature(lesson) {
    const notes = lesson.slides[0].keys || [];
    const white = [0, 2, 4, 5, 7, 9, 11];
    const key = (pc, x, y, w, h) => {
      const target = notes.some(n => mod12(n) === pc);
      const fill = target ? 'var(--tint)' : KH.isBlack(pc) ? '#24242a' : '#fff';
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.8" fill="${fill}"/>`;
    };
    return `<svg class="miniature" viewBox="0 0 72 44" aria-hidden="true">
      <rect width="72" height="44" rx="6" fill="#29292e"/>
      ${white.map((pc, i) => key(pc, 2 + i * 9.9, 4, 8.8, 37)).join('')}
      ${[1,3,6,8,10].map(pc => key(pc, 9.9 * white.indexOf(pc + 1) - 1.8, 3, 6.5, 23)).join('')}
    </svg>`;
  }
  screens.map = (el) => {
    const lessons = KH.LESSONS;
    const done = lessons.filter(l => lessonDone(l.id)).length;
    const next = lessons.findIndex((l,i) => unlocked(i) && !lessonDone(l.id));
    subtitle(`${done} de ${lessons.length} concluídas`);
    const row = (lesson, i) => {
      const open = unlocked(i);
      const complete = lessonDone(lesson.id);
      const status = complete ? 'done' : i === next ? 'current' : open ? 'open' : 'locked';
      const count = lesson.songs.reduce((n,k) => n + (songProg(k).stars || 0), 0);
      return `<button class="lrow ${status}" data-i="${i}" ${open ? '' : 'disabled'}>
        <span class="lesson-index">${complete ? icon('check', 17) : i + 1}</span>
        ${miniature(lesson)}
        <span class="lesson-copy">
          <b>${lesson.title}</b>
          <span>${lesson.goal}</span>
        </span>
        <span class="teaches">${lesson.teaches.join(' · ')}</span>
        ${count ? `<span class="lesson-stars">${icon('star', 14, true)} ${count}</span>` : ''}
        ${i === next ? `<span class="btn primary small">${done ? 'Continuar' : 'Começar'} ${icon('right', 13)}</span>` :
          icon(open ? 'right' : 'lock', 16)}
      </button>`;
    };
    el.innerHTML = `<div class="page journey">
      <p class="sub">${done === lessons.length ? 'Você completou todas as lições. Escolha uma para rever.' :
        'Complete uma música em Treino ou ganhe uma estrela no ritmo para liberar a próxima lição.'}</p>
      <div class="course-progress" aria-hidden="true">${lessons.map(l => `<i class="${lessonDone(l.id) ? 'done' : ''}"></i>`).join('')}</div>
      ${Object.entries(KH.WORLDS).map(([num, world]) => {
        const indexes = lessons.map((l,i) => l.world === +num ? i : -1).filter(i => i >= 0);
        const count = indexes.filter(i => lessonDone(lessons[i].id)).length;
        return `<section class="chapter">
          <div class="section-head"><h2>${world.name}</h2><span>${count} de ${indexes.length}</span></div>
          <div class="lesson-list">${indexes.map(i => row(lessons[i], i)).join('')}</div>
        </section>`;
      }).join('')}
    </div>`;
    el.querySelectorAll('.lrow:enabled').forEach(b => b.onclick = () => show('intro', +b.dataset.i));
    const currentRow = $('.lrow.current', el);
    if (currentRow && currentRow.offsetTop > el.clientHeight * .85) currentRow.scrollIntoView({block: 'center'});
    setPads({ 0: () => show('intro', Math.max(0, next)), 3: () => show('home') });
  };

  // INTRO (slides)
  screens.intro = (el, arg) => {
    const idx = typeof arg === 'object' ? arg.idx : arg;
    const lesson = KH.LESSONS[idx];
    const slides = lesson.slides.concat([{ final: true }]);
    let s = typeof arg === 'object' && arg.songs ? slides.length - 1 : 0;
    let kb = null;
    let tryStep = 0;
    let tryDone = false;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const stopDemo = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
    };
    cleanup.push(stopDemo);
    $('#view-title').textContent = 'Lição ' + (idx + 1);
    subtitle(lesson.title);

    el.innerHTML = `
      <div class="page slide-page">
        <div class="slide-top">
          <div class="slide-step"><span id="step-label"></span><div id="dots" class="dots"></div></div>
          <button class="btn small ghost" id="skip">Ir para as músicas ${icon('right', 13)}</button>
        </div>
        <div class="slide-card">
          <div class="slide-copy">
            <h2 id="s-title" aria-live="polite"></h2>
            <div id="s-text" class="s-text"></div>
            <div id="s-try" class="try" aria-live="polite"></div>
          </div>
          <div id="s-modes"></div>
          <div class="instrument">
            <div class="instrument-bar">
              <div id="s-detect" class="detect" role="status"></div>
              <button class="btn small" id="listen">${icon('volume', 16)} Ouvir</button>
            </div>
            <div id="s-kb" class="kb-wrap"></div>
          </div>
        </div>
        <div class="slide-nav">
          <button class="btn" id="prev">${icon('left', 14)} Voltar</button>
          <button class="btn primary" id="next">Avançar ${icon('right', 14)}</button>
        </div>
      </div>`;
    const selected = new Set();
    const latch = () => slides[s].tryIt?.[tryStep]?.notes.length > 1;
    kb = makeKeyboard($('#s-kb', el), {
      latch, pick(m) {
        if (!selected.delete(m)) {
          selected.add(m);
          KH.Audio.tone(m, .45, 'keys', 90);
        }
        checkStep('pick');
      },
    });

    // Ghost-hand shapes for a slide: the slide's own fingering if it has one,
    // otherwise worked out from the notes.
    const handsFor = (sl, notes, bassPc) => {
      if (!sl || sl.hands === false || !notes || !notes.length) return [];
      if (sl.fingers && notes.every((m) => sl.fingers[m] != null)) {
        const f = {};
        notes.forEach((m) => (f[m] = sl.fingers[m]));
        return KH.fingerFromMap(f);
      }
      return KH.fingerChord(notes, { bass: !!sl.bass || bassPc != null });
    };

    const playSlide = () => {
      stopDemo();
      const sl = slides[s];
      if (sl.demo) {
        sl.demo.forEach((ch, i) => later(() => {
          KH.Audio.play(ch, 0.9);
          kb.set({ keys: ch, hands: handsFor(sl, ch) });
        }, i * 1000));
        later(() => kb.set({ keys: sl.keys || [], keys2: sl.keys2, fingers: sl.fingers, hands: handsFor(sl, sl.keys) }), sl.demo.length * 1000 + 100);
        return;
      }
      const notes = sl.play || sl.keys || sl.tryIt?.[Math.min(tryStep, sl.tryIt.length - 1)].notes;
      if (!notes) return;
      KH.Audio.play(notes, 1.1, sl.arp || 0);
      if (sl.play2) later(() => KH.Audio.play(sl.play2, 1.1), 1300);
    };

    const renderTry = () => {
      const sl = slides[s];
      const box = $('#s-try', el);
      if (!sl.tryIt) {
        box.innerHTML = '';
        return;
      }
      box.innerHTML = sl.tryIt
        .map((st, i) => {
          const chord = st.notes.length > 2 && sl.tryIt.length > 1 ? KH.detect(st.notes) : null;
          const name = chord ? `${chord.name}<small class="cname">${st.notes.map(KH.noteName).join(' · ')}</small>` : nameOf(st.notes);
          const cls = i < tryStep || tryDone ? 'ok' : i === tryStep ? 'now' : '';
          return `<span class="step ${cls}"${chord ? ` title="${esc(chord.full)}"` : ''}>${i < tryStep || tryDone ? '✓ ' : ''}${name}</span>`;
        })
        .join('<span class="arrow">→</span>');
      if (tryDone) box.innerHTML += `<span class="great">Muito bem!</span>`;
      const cur = sl.tryIt[Math.min(tryStep, sl.tryIt.length - 1)];
      kb.set({ keys: cur.notes, fingers: sl.fingers || {}, hands: handsFor(sl, cur.notes, cur.bassPc) });
      $('#next', el).classList.toggle('success', tryDone);
    };

    const render = () => {
      const sl = slides[s];
      stopDemo();
      tryStep = 0;
      tryDone = false;
      selected.clear();
      kb.pressed(KH.Input.heldNotes());
      el.scrollTop = 0;
      $('#next', el).classList.remove('success');
      $('#step-label', el).textContent = `Etapa ${s + 1} de ${slides.length}`;
      $('#skip', el).hidden = !!sl.final;
      $('#dots', el).innerHTML = slides.map((_, i) => `<i class="${i < s ? 'done' : i === s ? 'on' : ''}"></i>`).join('');
      $('#prev', el).innerHTML = icon('left', 14) + (s ? ' Voltar' : ' Lições');
      const idle = latch() ? 'Toque o acorde ou clique nas notas, uma por vez.' : sl.tryIt ? 'Sua vez' : 'Toque uma tecla para ouvir';
      $('#s-detect', el).textContent = idle;
      $('#s-modes', el).innerHTML = '';
      $('.slide-card', el).classList.toggle('final', !!sl.final);
      if (sl.final) {
        const its = lesson.songs.map(item);
        $('#s-title', el).textContent = 'Hora de tocar';
        $('#s-text', el).innerHTML = 'No <b>Treino</b>, a música espera você acertar. Em <b>Jogar</b>, acompanhe o ritmo para ganhar estrelas.' +
          (idx < KH.LESSONS.length - 1 ? ' Complete uma música para liberar a próxima lição.' : '');
        $('#s-try', el).innerHTML = '';
        kb.set();
        $('#next', el).hidden = true;
        $('#s-modes', el).className = 'songlist';
        $('#s-modes', el).innerHTML = its.map((it, k) => songCard(it, k === its.findIndex((x) => !songDone(x.key)))).join('');
        bindSongCards($('#s-modes', el), { idx });
        const first = its.find((x) => !songDone(x.key)) || its[0];
        setPads({ 0: () => show('game', { key: first.key, mode: 'wait', idx }), 1: () => show('game', { key: first.key, mode: 'play', idx }), 3: back });
        return;
      }
      $('#s-modes', el).className = 'modes';
      $('#listen', el).style.visibility = sl.play || sl.keys || sl.demo || sl.tryIt ? 'visible' : 'hidden';
      $('#next', el).hidden = false;
      $('#s-title', el).textContent = sl.title;
      $('#s-text', el).innerHTML = sl.text;
      kb.set({ keys: sl.keys || [], keys2: sl.keys2 || [], fingers: sl.fingers || {}, hands: handsFor(sl, sl.keys) });
      renderTry();
      setPads({ 0: next, 1: playSlide, 3: back });
    };

    const next = () => {
      if (s < slides.length - 1) {
        s++;
        render();
      }
    };
    const back = () => {
      if (s > 0) {
        s--;
        render();
      } else show('map');
    };

    function checkStep(type) {
      const held = [...KH.Input.heldNotes(), ...selected];
      const feedback = $('#s-detect', el);
      const st = slides[s].tryIt?.[tryStep];
      if (!st) {
        kb.pressed(held);
        const d = KH.detect(held);
        feedback.innerHTML = tryDone ? 'Etapa concluída' :
          d ? `<b>${detectHtml(d)}</b> <span>${d.detail}</span>` : 'Toque uma tecla para ouvir';
        return;
      }
      const match = KH.Practice.match({ pcs: [...new Set(st.notes.map(mod12))] }, held);
      kb.pressed(held, match.extra);
      if (type === 'noteoff') return;
      if (!held.length) {
        feedback.textContent = 'Sua vez';
        return;
      }
      if (!match.exact) {
        feedback.textContent = KH.Practice.explain(match,st.notes.length === 1);
        return;
      }
      if (st.bassPc != null && mod12(Math.min(...held)) !== st.bassPc) {
        feedback.textContent = `Toque ${KH.noteName(st.bassPc)} como a nota mais grave.`;
        return;
      }
      if (st.bassPc != null && new Set(held.filter(m => mod12(m) === st.bassPc)).size < 2) {
        feedback.textContent = 'Toque o Dó em duas oitavas, uma com cada mão.';
        return;
      }
      if (selected.size) KH.Audio.play(held, .55);
      selected.clear();
      tryStep++;
      tryDone = tryStep === slides[s].tryIt.length;
      if (tryDone) KH.Audio.sparkle();
      feedback.textContent = tryDone ? 'Etapa concluída' : 'Muito bem! Agora, a próxima.';
      renderTry();
      kb.pressed(KH.Input.heldNotes());
    }
    onInput(ev => {
      if (ev.type === 'noteon' || ev.type === 'noteoff') checkStep(ev.type);
    });

    $('#prev', el).onclick = back;
    $('#next', el).onclick = next;
    $('#listen', el).onclick = playSlide;
    $('#skip', el).onclick = () => {
      s = slides.length - 1;
      render();
    };
    render();
  };

  // GAME
  let game = null;
  screens.game = (el, arg) => {
    const { key, mode, idx, from, source, loop } = arg;
    const base = item(key);
    if (!base) return show('songs');
    const lesson = loop ? sliceItem(base, loop.t0, loop.t1) : base;
    // tempo: loops climb from 70%; Play uses the adaptive tempo per song/level
    const pk = base.progKey;
    const tempo = loop ? loop.tempo : mode === 'play' && state.settings.adaptive && pk.startsWith('lib:') ? state.tempo[pk] || (base.song.midi ? 1 : .8) : null;
    const speed = tempo ?? (mode === 'play' ? state.settings.speed : 1);
    el.innerHTML = `
      <header class="hud">
        <button class="icon-button" id="g-back" aria-label="Sair da música" title="Sair (Esc)">${icon('left')}</button>
        <div class="h-title">
          ${cover(lesson)}
          <div><b>${esc(lesson.title)}</b>
            <span>${loop ? `Compassos ${loop.bar}–${loop.bar + 1} · Volta ${loop.pass}` : lesson.partName}</span>
          </div>
        </div>
        <div class="h-tempo"><b>${mode === 'wait' ? 'Treino' : 'Jogar'}</b>
          <span>${Math.round(lesson.song.bpm * speed)} bpm${speed !== 1 ? ' · ' + Math.round(speed * 100) + '%' : ''}</span>
        </div>
        <div class="h-next"><div><span id="g-prompt">A seguir</span><b id="g-next">–</b></div><div id="g-keycaps" aria-label="Teclas do Mac"></div></div>
        <div class="h-score"><b id="g-score">0</b><span>Pontos</span></div>
        <div class="h-combo"><b id="g-combo">0</b><span>Combo <i id="g-mult">×1</i></span></div>
        <div class="player-controls">
          <button class="icon-button" id="g-hands" title="Mostrar mãos" aria-label="Mostrar mãos" aria-pressed="${state.settings.hands}">${icon('hand', 20)}</button>
          <button class="icon-button" id="g-pause" title="Pausar (Espaço)" aria-label="Pausar">${icon('pause', 17)}</button>
        </div>
        <div class="h-prog"><i id="g-prog"></i></div>
      </header>
      ${base.lib ? `<div class="game-sequence">
        <span>Tom <b>${esc(lesson.keyName)}</b></span>
        <div class="sequence" id="g-line" role="list" aria-label="Sequência a tocar"></div>
        <span id="g-bar"></span>
      </div>` : ''}
      <div class="game-detect" id="g-detect"></div>
      <div class="lyric" id="g-lyric"></div>
      <canvas id="g-canvas" aria-label="Piano de 25 teclas. Toque quando as notas chegarem à linha."></canvas>
      <div class="pause-shade" hidden>
        <section role="group" aria-label="Música pausada">
          <h2>Pausa</h2>
          <p>${esc(lesson.title)}</p>
          <button class="btn primary big" id="g-resume">${icon('play', 17)} Continuar</button>
          <button class="btn" id="g-restart">${icon('repeat', 16)} Recomeçar</button>
          <button class="btn" id="g-exit">Sair da música</button>
          <small>Espaço ou Pad 3 para continuar</small>
        </section>
      </div>`;
    const canvas = $('#g-canvas', el);
    const last = {};
    const setText = (id, v, html) => {
      if (last[id] !== v) {
        last[id] = v;
        $('#' + id, el)[html ? 'innerHTML' : 'textContent'] = v;
      }
    };
    const startup = requestAnimationFrame(() => {
      game = new KH.Game(canvas, lesson, mode, state.settings, {
        onHud(h) {
          setText('g-score', h.score.toLocaleString('pt-BR'));
          setText('g-prompt', h.next ? (h.waiting ? 'Toque agora' : 'A seguir') : 'Fim');
          setText('g-combo', String(h.combo));
          setText('g-mult', '×' + h.mult);
          const nx = h.next ? (h.next.label ? chordHtml(h.next.label.replace(/\s*\+\s*baixo$/, '')) + (h.next.bassPc != null ? ' <small class="cname">+ baixo</small>' : '') : nameOf(h.next.notes)) : icon('check', 20);
          setText('g-next', nx, true);
          if (base.lib && last.index !== h.next?.i) {
            last.index = h.next?.i;
            const { events, meter } = lesson.song;
            const line = $('#g-line', el);
            line.innerHTML = h.next ? sequence(events.slice(last.index, last.index + 8), meter) : '';
            line.firstElementChild?.setAttribute('aria-current', 'true');
            const bar = h.next && Math.floor(h.next.t / meter) + (loop?.bar || 1);
            setText('g-bar', h.next ? 'Compasso ' + bar : 'Fim');
          }
          const keys = h.next && state.settings.labels && KH.Input.status !== 'connected' ?
            [...new Set(h.next.notes.map(n => KH.Input.computerKeyFor(n, true)))] : [];
          const keyString = keys.join('');
          if (last.keys !== keyString) {
            last.keys = keyString;
            $('#g-keycaps', el).innerHTML = keys.map(k => `<kbd>${esc(k)}</kbd>`).join('');
          }
          if (lesson.lyrics && lesson.lyrics.length) setText('g-lyric', h.lyric || h.lyricNext ? `${h.section ? `<small>${esc(h.section)}</small>` : ''}<b>${esc(h.lyric)}</b><span>${esc(h.lyricNext)}</span>` : '', true);
          const pw = Math.round(h.progress * 100) + '%';
          if (last.prog !== pw) {
            last.prog = pw;
            $('#g-prog', el).style.width = pw;
          }
        },
        onEnd(r) {
          if (loop) {
            // loop practice: speed up 10% after every clean pass until full tempo
            const clean = r.accuracy >= 90;
            if (clean && loop.tempo >= 0.999) {
              KH.Audio.sparkle();
              toast(`Trecho dominado no tempo normal!`);
              return show('results', { key, idx, from, source, mode, r, loopDone: loop });
            }
            const next = clean ? Math.min(1, Math.round((loop.tempo + 0.1) * 10) / 10) : loop.tempo;
            toast(clean ? `Limpo! Subindo para ${Math.round(next * 100)}%` : `${r.accuracy}% de precisão. Mais uma volta em ${Math.round(next * 100)}%`, 2500);
            return show('game', { ...arg, loop: { ...loop, tempo: next, pass: loop.pass + 1 } });
          }
          show('results', { key, idx, from, source, mode, r, tempo });
        },
      }, { tempo, loop: !!loop });
      game.start();
      KH.currentGame = game;
    });
    const pause = () => {
      if (!game?.running) return;
      const paused = game.togglePause();
      $('.pause-shade', el).hidden = !paused;
      const button = $('#g-pause', el);
      button.setAttribute('aria-label', paused ? 'Continuar' : 'Pausar');
      button.title = button.getAttribute('aria-label') + ' (Espaço)';
      button.innerHTML = icon(paused ? 'play' : 'pause', 17);
      $('.hud', el).inert = paused;
      if (paused) $('#g-resume', el).focus();
      else el.focus();
      KH.Input.releaseAll();
    };
    const quit = () => {
      if (from === 'songs' && base.lib) show('song', { id: base.lib.id, source });
      else if (from === 'lessons') show('songs', { restore: true });
      else if (from === 'home' || idx == null) show('home');
      else show('intro', { idx, songs: true });
    };
    $('#g-pause', el).onclick = $('#g-resume', el).onclick = pause;
    $('#g-back', el).onclick = $('#g-exit', el).onclick = quit;
    $('#g-restart', el).onclick = () => show('game', arg);
    $('#g-hands', el).onclick = e => {
      state.settings.hands = !state.settings.hands;
      e.currentTarget.setAttribute('aria-pressed', state.settings.hands);
      game?.resize();
      save();
    };
    const onKey = (e) => {
      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) pause();
      }
      if (e.key === 'Escape' && !e.repeat) quit();
    };
    window.addEventListener('keydown', onKey);
    onInput((ev) => {
      if (ev.type === 'noteon' || ev.type === 'noteoff') {
        const d = KH.detect(KH.Input.heldNotes());
        $('#g-detect', el).innerHTML = d ? `<b>${detectHtml(d)}</b>` : '';
      }
    });
    setPads({ 2: pause, 1: () => game && game.nextPending() && KH.Audio.play(game.nextPending().notes, 0.8), 3: quit });
    cleanup.push(() => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(startup);
      if (game) game.destroy();
      game = KH.currentGame = null;
    });
  };

  // RESULTS
  screens.results = (el, { key, idx, from, source, mode, r, tempo, loopDone }) => {
    const it = item(key);
    const pk = it.progKey;
    const li = idx != null ? idx : lessonIdxOf(key);
    const lesson = li >= 0 ? KH.LESSONS[li] : null;
    const wasDone = lesson ? lessonDone(lesson.id) : false;
    const p = (state.songs[pk] = state.songs[pk] || {});
    let newBest = false;
    if (mode === 'wait') p.waitDone = true;
    else {
      if (r.score > (p.best || 0) && !loopDone) {
        p.best = r.score;
        newBest = true;
      }
      if (!loopDone && (tempo == null || tempo >= 0.999)) p.stars = Math.max(p.stars || 0, r.stars);
      else if (!loopDone) p.stars = Math.max(p.stars || 0, Math.min(r.stars, 1)); // slower tempo: at most 1 star
    }
    p.last = Date.now();
    // adaptive tempo
    let tempoMsg = '';
    if (mode === 'play' && tempo != null && !loopDone && pk.startsWith('lib:')) {
      if (r.stars >= 2 && tempo < 0.999) {
        state.tempo[pk] = Math.min(1, Math.round((tempo + 0.1) * 10) / 10);
        tempoMsg = `Mandou bem a ${Math.round(tempo * 100)}%: na próxima vez o tempo sobe para <b>${Math.round(state.tempo[pk] * 100)}%</b>.`;
      } else if (r.stars === 0 && tempo > 0.6) {
        state.tempo[pk] = Math.round((tempo - 0.1) * 10) / 10;
        tempoMsg = `Vamos com calma: na próxima vez o tempo fica em <b>${Math.round(state.tempo[pk] * 100)}%</b>.`;
      } else if (tempo < 0.999) tempoMsg = `Tempo atual: ${Math.round(tempo * 100)}%. Faça 2 estrelas para acelerar.`;
      else if (r.stars === 3) tempoMsg = 'Tempo original, 3 estrelas. Que tal o próximo nível?';
    }
    if (!loopDone && it.part !== 'melody' && (mode === 'wait' || r.stars > 0)) learnChords(it);
    const passed = mode === 'wait' || r.stars > 0;
    const recovered = loopDone ? [] : KH.Practice.confirmInSong(state,key,r.log);
    const spots = loopDone ? [] : KH.Practice.remember(state,key,r.log);
    const award = passed && !loopDone ? complete('song', {
      key, title: it.title, tune: r.log.filter(e => e.state === 'hit').slice(0,6).map(e => e.notes),
    }) : null;
    save();
    if (passed) KH.Audio.sparkle();
    const justFinished = lesson && !wasDone && lessonDone(lesson.id);
    const nextLesson = lesson ? KH.LESSONS[li + 1] : null;
    const rest = lesson ? lesson.songs.filter((k) => k !== key && !songDone(k)) : [];
    const nextKey = rest[0] || null;
    const { tips, hard } = analyse({ ...r, mode }, it, spots);
    const recovery = recovered.length === 1 ? `Você acertou na música o trecho do compasso ${recovered[0]} que treinou no Eco.` :
      `Você acertou na música os trechos que treinou no Eco nos compassos ${recovered.join(', ')}.`;
    const msg = loopDone ? 'Trecho dominado no tempo original.' :
      mode === 'wait' ? 'Treino concluído' :
      ['Tente de novo', 'Uma estrela', 'Muito bem', 'Três estrelas'][r.stars];
    const libNext = it.lib && mode === 'play' && r.stars >= 2 && it.level < 4
      ? libKey(it.lib.id, it.part, it.level + 1, it.transpose) : null;
    const stats = [
      [r.accuracy + '%', 'Precisão'],
      [r.maxCombo, 'Maior combo'],
      mode === 'play' && !loopDone ? [r.score.toLocaleString('pt-BR'), newBest ? 'Novo recorde' : 'Pontos'] :
        [r.counts.wrong, r.counts.wrong === 1 ? 'Nota errada' : 'Notas erradas'],
    ];
    const backLabel = from === 'home' ? 'Hoje' : from === 'songs' ? 'Voltar à música' :
      from === 'lessons' ? 'Biblioteca' : lesson ? 'Músicas da lição' : 'Hoje';
    const nextText = nextKey ? item(nextKey).title : nextLesson?.title;
    const nextPrimary = mode === 'play' && passed;
    el.innerHTML = `
      <div class="page results">
        <div class="result-heading">
          ${cover(it)}
          <div><p class="eyebrow">${msg}</p>
          <h2>${esc(it.title)}</h2>
          <p class="sub">${it.partName}${it.keyName ? ' · Tom ' + esc(it.keyName) : ''}</p></div>
          ${mode === 'play' && !loopDone ? `<span class="r-stars" aria-label="${r.stars} de 3 estrelas">${[1,2,3].map(i => icon('star', 30, i <= r.stars)).join('')}</span>` :
            `<span class="completion">${icon('check', 30)}</span>`}
        </div>
        <div class="stat-row">
          ${stats.map(([n,caption]) => `<div class="stat"><b>${n}</b><span>${caption}</span></div>`).join('')}
        </div>
        ${mode === 'play' ? `<div class="grades">
          ${['Perfeito','Ótimo','Bom','Errou'].map((label,i) =>
            `<span>${label} <b>${r.counts[['perfect','great','good','miss'][i]]}</b></span>`).join('')}
        </div>` : ''}
        ${KH.practiceUI.badge(award)}
        ${award?.dayDone ? `<div class="unlock">${icon('check',19)} Treino do dia completo</div>` : ''}
        ${justFinished && nextLesson ? `<div class="unlock">${icon('book', 19)} Nova lição liberada · <b>${nextLesson.title}</b></div>` : ''}
        <section class="coach">
          ${recovered.length ? `<h3 class="recovery">${icon('check',19)} ${recovery}</h3>` : '<h3>Na próxima vez</h3>'}
          ${tips.map(t => `<p>${t}</p>`).join('')}
          ${tempoMsg ? `<p>${tempoMsg}</p>${tempo < 1 && r.stars > 1 ? '<p>Abaixo do tempo original, a biblioteca registra até uma estrela por nível.</p>' : ''}` : ''}
          <div class="coach-actions">
            ${spots.length ? `<button class="btn" id="r-echo">${icon('phones',16)} Revisar erros no Eco</button>` : ''}
            ${hard && !loopDone ? `<button class="btn" id="r-loop">${icon('repeat', 16)} Treinar compassos ${hard.bar}–${hard.bar + 1}</button>` : ''}
            ${r.rec?.length ? `<button class="btn" id="r-listen">${icon('volume', 16)} Ouvir sua versão</button>` : ''}
          </div>
        </section>
        <div class="home-actions">
          <button class="btn ghost" id="r-back">${icon('left', 14)} ${backLabel}</button>
          <button class="btn ${mode === 'play' && (!passed || !(libNext || nextKey || nextLesson)) ? 'primary' : ''}" id="r-retry">${icon('repeat', 16)} Tentar de novo</button>
          ${mode === 'wait' ? `<button class="btn primary" id="r-play">${icon('play', 15)} Jogar com a banda</button>` : ''}
          ${libNext ? `<button class="btn primary" id="r-level">Treinar no nível ${it.level + 1} ${icon('right', 14)}</button>` : ''}
          ${nextKey || (nextLesson && lessonDone(lesson.id)) ? `<button class="btn ${nextPrimary ? 'primary' : ''}" id="${nextKey ? 'r-song' : 'r-next'}" title="${esc(nextText)}">${nextKey ? 'Próxima música' : 'Próxima lição'} ${icon('right', 14)}</button>` : ''}
        </div>
      </div>`;
    const go = (k, m) => show('game', { key: k, mode: m, idx: li >= 0 ? li : undefined, from, source });
    const retry = () => go(key, mode);
    $('#r-retry', el).onclick = retry;
    const back = () => {
      if (from === 'songs' && it.lib) show('song', { id: it.lib.id, source });
      else if (from === 'lessons') show('songs', {restore:true});
      else if (from === 'home' || !lesson) show('home');
      else show('intro', { idx: li, songs: true });
    };
    $('#r-back', el).onclick = back;
    const bind = (id, fn) => {
      const b = $('#' + id, el);
      if (b) b.onclick = fn;
      return b;
    };
    const rp = bind('r-play', () => go(key, 'play'));
    const rl = bind('r-level', () => {
      state.lastSetup[it.lib.id] = { part: it.part, level: it.level + 1, tr: it.transpose, chosen: true };
      save();
      go(libNext, 'wait');
    });
    const rs = bind('r-song', () => go(nextKey, 'wait'));
    const rn = bind('r-next', () => show('intro', li + 1));
    KH.practiceUI.bindWeek(el,state);
    bind('r-echo', () => show('echo', {
      focus: spots,
      origin: from === 'songs' && it.lib ? { screen:'song', arg:{ id:it.lib.id, source } } :
        lesson && from !== 'home' ? { screen:'intro', arg:{ idx:li, songs:true } } : null,
    }));
    bind('r-loop', () => show('game', { key, mode: 'play', idx: li >= 0 ? li : undefined, from, source, loop: { t0: hard.t0, t1: hard.t1, bar: hard.bar, tempo: 0.7, pass: 1 } }));
    const lb = bind('r-listen', () => {
      if (stopTake) {
        stopTake();
        lb.innerHTML = icon('volume', 16) + ' Ouvir sua versão';
        return;
      }
      lb.innerHTML = icon('stop', 15) + ' Parar';
      playTake(r, loopDone ? sliceItem(it, loopDone.t0, loopDone.t1) : it, () => (lb.innerHTML = icon('volume', 16) + ' Ouvir sua versão'));
    });
    cleanup.push(() => stopTake && stopTake());
    setPads({ 0: rp ? () => rp.click() : rl ? () => rl.click() : rs ? () => rs.click() : rn ? () => rn.click() : retry, 1: retry, 3: back });
  };

  // A song card with Practice / Play buttons
  function songCard(it, highlight) {
    const p = songProg(it.key);
    const done = songDone(it.key);
    return `
      <div class="scard ${highlight ? 'hl' : ''} ${done ? 'done' : ''}" data-key="${it.key}">
        ${cover(it)}
        <div class="st">
          <b>${it.title}</b>
          <span class="sp">${roleText(it)}</span>
          <span class="so">${it.origin}</span>
          ${it.chords.length && it.part !== 'melody' ? `<span class="sc">${chordChips(it.chords)}</span>` : ''}
        </div>
        <div class="ss">${p.stars || p.waitDone ? `<span>${stars(p.stars || 0)}</span>` : ''}${p.best ? `<small>Recorde ${p.best.toLocaleString()}</small>` : ''}</div>
        <div class="sb">
          <button class="btn" data-mode="wait">${icon('metronome', 16)} Treino${p.waitDone ? ' ✓' : ''}</button>
          <button class="btn primary" data-mode="play">${icon('play', 15)} Jogar</button>
        </div>
      </div>`;
  }
  function bindSongCards(root, extra) {
    root.querySelectorAll('.scard').forEach((c) => {
      c.querySelectorAll('button[data-mode]').forEach((b) => {
        b.onclick = () => show('game', { key: c.dataset.key, mode: b.dataset.mode, ...extra });
      });
    });
  }

  // Library and Favorites keep independent searches and scroll positions.
  const newFilter = () => ({ q: '', genre: 'all', level: 0, onlyKnown: false, sort: 'rec', limit: 60, scroll: 0 });
  const libraryFilters = { songs: newFilter(), favorites: newFilter() };
  const searchable = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  screens.favorites = (el, arg) => screens.songs(el, arg);
  screens.songs = (el, arg = {}) => {
    const source = current;
    const favorites = source === 'favorites';
    const filter = libraryFilters[source];
    const known = knownIds();
    const getSongs = () => favorites ? state.favorites.map(lib).filter(Boolean) : libAll();
    const genres = [...new Set(getSongs().map(e => e.genre))]
      .sort((a,b) => (KH.GENRES[a] || a).localeCompare(KH.GENRES[b] || b, 'pt-BR'));
    const options = (options) => options.map(([key,label]) => `<option value="${key}">${label}</option>`).join('');
    const dropdown = (id, label, opts) => `<label class="dropdown">
      <select id="${id}" aria-label="${label}">${options(opts)}</select>${icon('down', 12)}</label>`;
    const genresList = [['all', 'Todos os gêneros']];
    if (getSongs().some(e => KH.MidiLibrary.has(e.id))) genresList.push(['midi', 'Com MIDI']);
    if (getSongs().some(e => KH.MidiLibrary.study(e.id))) {
      genresList.push(['reference', 'MIDI da música'], ['study', 'MIDI de estudo']);
    }
    if (getSongs().some(e => e.melody)) genresList.push(['melody', 'Com melodia']);
    if (!favorites) genresList.push(['lessons', 'Das lições']);
    genresList.push(...genres.map(g => [g, KH.GENRES[g] || g]));
    if (!genresList.some(([g]) => g === filter.genre)) filter.genre = 'all';
    el.innerHTML = `<div class="page library">
      <div class="lib-head">
        <label class="search">
          ${icon('search', 18)}
          <input type="search" id="lib-q" aria-label="Buscar música ou artista" placeholder="Buscar música ou artista" value="${esc(filter.q)}">
          <kbd>⌘ F</kbd>
        </label>
        ${favorites ? '' : `<button class="btn primary" id="lib-import">${icon('plus', 16)} Importar cifra</button>`}
      </div>
      <div class="lib-opts">
        ${dropdown('lib-genres', 'Gênero', genresList)}
        ${dropdown('lib-level', 'Nível', [[0, 'Todos os níveis'], ...Object.entries(KH.LEVELS).map(([n,l]) => [n,l.name])])}
        <label class="only-known"><input type="checkbox" id="lib-known" ${filter.onlyKnown ? 'checked' : ''}> Só acordes que sei</label>
        ${dropdown('lib-sort', 'Ordenar', [['rec', 'Recomendadas'], ['easy', 'Mais fáceis'], ['az','A a Z']])}
      </div>
      <div id="lib-body"></div>
    </div>`;
    const body = $('#lib-body', el);
    const playHistory = new Map();
    for (const [key, prog] of Object.entries(state.songs)) {
      if (!key.startsWith('lib:') || !songDone(key)) continue;
      const id = key.split(':')[1];
      playHistory.set(id, Math.max(playHistory.get(id) || 0, prog.stars || 0));
    }
    const row = (e, f) => {
      const played = playHistory.has(e.id);
      const arrangement = KH.MidiLibrary.label(e.id) || (e.melody ? 'Com melodia' : 'Cifra');
      const stars = playHistory.get(e.id);
      const missing = f.missing.length;
      const badge = !missing ? 'Você já sabe' + (f.k ? ' em ' + KH.keyName(e, f.k) : '')
        : missing === 1 ? 'Aprenda ' + missingText(f) : missing + ' novos';
      return `<div class="track-row">
        <button class="lib-row" data-id="${e.id}">
          <span class="track-title">
            ${cover(e)}
            <span><b>${esc(e.title)}</b><small>${esc(e.artist || 'Minha cifra')} · ${arrangement}</small></span>
          </span>
          <span class="track-genre">${KH.GENRES[e.genre] || esc(e.genre)}</span>
          <span class="fit ${!missing ? 'ok' : missing === 1 ? 'one' : ''}">${!missing ? icon('check', 14) : ''} ${badge}</span>
          ${levelBars(e.level || 2)}
          <span class="track-result">${played ? (stars ? '★'.repeat(stars) : icon('check', 15)) : ''}</span>
        </button>${heartButton(e)}
      </div>`;
    };
    const empty = (title, message, action) => `
      <div class="empty">
        ${icon(favorites ? 'heart' : 'search', 40)}
        <h2>${title}</h2><p class="sub">${message}</p>
        <button class="btn" id="empty-action">${action}</button>
      </div>`;
    const count = n => subtitle(n + (n === 1 ? ' música' : ' músicas'));
    const sync = () => {
      $('#lib-q', el).value = filter.q;
      $('#lib-genres', el).value = filter.genre;
      $('#lib-level', el).value = filter.level;
      $('#lib-known', el).checked = filter.onlyKnown;
      $('#lib-sort', el).value = filter.sort;
    };
    function reset() {
      Object.assign(filter, newFilter());
      sync();
      render();
    }
    function render() {
      const q = searchable(filter.q.trim());
      const lessonsOnly = filter.genre === 'lessons';
      for (const input of el.querySelectorAll('#lib-level, #lib-sort, #lib-known')) {
        input.closest('label').hidden = lessonsOnly;
      }
      if (lessonsOnly) {
        const keys = allSongKeys().filter(k => songOpen(k) && !item(k).hidden)
          .filter(k => !q || searchable(item(k).title + ' ' + item(k).origin).includes(q));
        count(keys.length);
        body.innerHTML = keys.length ? `<div class="songlist">${keys.map(k => songCard(item(k), false)).join('')}</div>` :
          empty('Sem músicas disponíveis', q ? 'Tente outro título ou remova os filtros.' : 'Complete a primeira lição para tocar as músicas do curso.', q ? 'Limpar filtros' : 'Ver lições');
        if (keys.length) bindSongCards(body, { from: 'lessons' });
        else $('#empty-action', body).onclick = q ? reset : () => show('map');
        return;
      }
      const all = getSongs();
      if (!all.length && favorites) {
        Object.assign(filter, newFilter());
        count(0);
        $('.lib-head', el).hidden = $('.lib-opts', el).hidden = true;
        body.innerHTML = empty('Suas músicas favoritas', 'Clique no coração ao lado de uma música para guardá-la aqui.', 'Explorar biblioteca');
        $('#empty-action', body).onclick = () => show('songs');
        return;
      }
      let list = all.filter(e => (filter.genre === 'all' || filter.genre === e.genre || (filter.genre === 'melody' && e.melody) ||
        (filter.genre === 'midi' && KH.MidiLibrary.has(e.id)) ||
        (filter.genre === 'reference' && KH.MidiLibrary.has(e.id) && !KH.MidiLibrary.study(e.id)) ||
        (filter.genre === 'study' && KH.MidiLibrary.study(e.id))) &&
        (!filter.level || (e.level || 2) === filter.level) &&
        (!q || searchable(e.title + ' ' + (e.artist || '')).includes(q)));
      const fits = new Map(list.map(e => [e.id, fit(e, known)]));
      if (filter.onlyKnown) list = list.filter(e => !fits.get(e.id).missing.length);
      const score = e => fits.get(e.id).missing.length * 3 + (e.level || 2) + (e.user ? -10 : 0);
      const az = (a,b) => a.title.localeCompare(b.title, 'pt-BR');
      list.sort(filter.sort === 'az' ? az : filter.sort === 'easy'
        ? (a,b) => (a.level || 2) - (b.level || 2) || az(a,b) : (a,b) => score(a) - score(b) || az(a,b));
      count(list.length);
      if (!list.length) {
        body.innerHTML = empty('Nenhuma música encontrada', 'Tente outro título, artista ou combinação de filtros.', 'Limpar filtros');
        $('#empty-action', body).onclick = reset;
        return;
      }
      let html = '';
      if (!favorites && !q && filter.genre === 'all' && !filter.level && !filter.onlyKnown && filter.sort === 'rec') {
        const counts = {};
        for (const { missing } of fits.values()) {
          if (missing.length === 1) counts[missing[0]] = (counts[missing[0]] || 0) + 1;
        }
        const top = Object.entries(counts).sort((a,b) => b[1] - a[1])[0];
        if (top) {
          const chord = KH.triadName(top[0]);
          html = `<button class="tipbox" id="lib-learn" data-c="${chord}">
            ${icon('keys')} <span>Aprenda <b>${chord}</b> para tocar mais ${top[1] === 1 ? 'uma música' : top[1] + ' músicas'}.</span>
            <b>Ver acorde ${icon('right', 13)}</b>
          </button>`;
        }
      }
      html += `<div class="track-heading" aria-hidden="true">
        <span>Música</span><span class="track-genre">Gênero</span><span>Acordes</span><span>Nível</span>
      </div>
      <div class="lib-list">${list.slice(0, filter.limit).map(e => row(e, fits.get(e.id))).join('')}</div>`;
      if (list.length > filter.limit) html += `<button class="btn more" id="lib-more">Mostrar mais ${icon('down', 14)}</button>`;
      body.innerHTML = html;
      body.querySelectorAll('.lib-row').forEach(b => b.onclick = () => show('song', { id: b.dataset.id, source }));
      bindHearts(body, favorites ? render : null);
      const more = $('#lib-more', body);
      if (more) more.onclick = () => {
        const offset = filter.limit;
        filter.limit += 120;
        render();
        body.querySelectorAll('.lib-row')[offset]?.focus({ preventScroll: true });
      };
      const learn = $('#lib-learn', body);
      if (learn) learn.onclick = () => show('lab', { chord: learn.dataset.c });
    }
    sync();
    for (const [id, prop] of Object.entries({ q: 'q', genres: 'genre', level: 'level', known: 'onlyKnown', sort: 'sort' })) {
      const input = $('#lib-' + id, el);
      input.oninput = () => {
        filter[prop] = id === 'level' ? +input.value : id === 'known' ? input.checked : input.value;
        filter.limit = 60;
        el.scrollTop = 0;
        render();
      };
    }
    if (!favorites) $('#lib-import', el).onclick = () => show('import');
    render();
    if (arg.restore) el.scrollTop = filter.scroll;
    cleanup.push(() => { filter.scroll = el.scrollTop; });
    setPads({ 3: () => show('home') });
  };

  function updateMemoryBadge() {
    const badge = $('#memory-due');
    const now = Date.now();
    const count = Object.values(state.memory?.progress || {}).filter(p => KH.Recall.due(p, now)).length;
    badge.hidden = !count;
    badge.textContent = count;
    badge.title = count === 1 ? 'Um acorde para revisar' : count + ' acordes para revisar';
  }

  screens.echo = (el, arg) => {
    const next = KH.LESSONS.findIndex((l,i) => unlocked(i) && !lessonDone(l.id));
    KH.echoScreen(el, arg, { state, save, show, cleanup, makeKeyboard, onInput, setPads, subtitle,
      item, complete, lesson: next < 0 ? KH.LESSONS.length : next });
  };

  screens.memory = (el, arg) => KH.memoryScreen(el, arg, {
    state, save, show, cleanup, makeKeyboard, onInput, setPads, subtitle, updateMemoryBadge, libAll, complete,
  });

  // Keep repetitions and bar lines. The chord reference below is intentionally unique.
  function sequence(events, meter) {
    return events.map((e, i) => {
      const bar = i && Math.floor(e.t / meter) !== Math.floor(events[i - 1].t / meter);
      const label = e.label || e.notes.map(KH.noteNameOct).join('+');
      return `<span role="listitem"${bar ? ' class="bar"' : ''}>${esc(label)}</span>`;
    }).join('');
  }

  const durationLabel = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  const midiPartPicker = (midi, entry, part) => {
    const option = (v, label) => `<option value="${v}"${v === part ? ' selected' : ''}>${esc(label)}</option>`;
    return `<label class="dropdown midi-part">
      <select id="sg-part" aria-label="Parte para praticar">
        <optgroup label="MIDI">
          ${option('midi', midi.guide.label)}
          ${midi.playable.length > 1 ? midi.playable.map(p => option(p.id, p.label)).join('') : ''}
          ${midi.study || midi.canEstimate ? option('midi-chords', midi.study ? 'Acordes da cifra' : 'Acordes estimados') : ''}
        </optgroup>
        <optgroup label="Partitura de estudo">
          ${option('chords', 'Cifra')}
          ${entry.melody ? option('melody', 'Melodia da partitura') : ''}
        </optgroup>
      </select>${icon('down', 12)}
    </label>`;
  };
  const midiLevels = chords => {
    const hints = chords ? [
      'Toque as tríades a cada mudança ou início de compasso.',
      'Repita cada acorde a cada dois tempos.',
      'Toque um acorde por tempo.',
      'Acrescente o baixo com a mão esquerda a cada troca.',
    ] : [
      'Toque uma nota de cada vez. O arranjo completo acompanha você.',
      'Toque até duas notas juntas, com menos simplificações.',
      'Toque até três notas e acompanhe as passagens rápidas.',
      'Toque até cinco notas de uma vez, adaptadas às 25 teclas.',
    ];
    return [null, ...hints.map((desc, i) => ({ name: KH.LEVELS[i + 1].name, desc }))];
  };

  // SONG: choose part, level and key
  screens.song = (el, { id, source = 'songs', setup: initialSetup }) => {
    $('#view-title').textContent = titles[source];
    const back = () => show(source, { restore: true });
    const e = lib(id);
    if (!e) return show('songs');
    const known = knownIds();
    const f = fit(e, known);
    const easyK = KH.easyTranspose(e, 1);
    const midi = KH.MidiLibrary.read(e);
    const saved = state.lastSetup[id];
    const onlyKnown = libraryFilters[source]?.onlyKnown;
    const chartSetup = KH.librarySetup(e, saved, easyK, f, onlyKnown);
    // Old versions remembered a chart choice before MIDI was available.
    const setup = initialSetup || (midi && !onlyKnown
      ? saved?.midiSource || KH.Midi.isPart(saved?.part) ? saved : { part: midi.study ? 'midi-chords' : 'midi', level: saved?.level || 1, tr: 0 }
      : chartSetup);
    let { part, level, tr } = setup;
    if (KH.Midi.isPart(part)) {
      if (!midi) ({ part, level, tr } = chartSetup);
      else if (part === 'midi-chords' ? !midi.study && !midi.canEstimate : !midi.playable.some(p => p.id === part)) part = 'midi';
    }
    let stopAudio;
    const silence = () => {
      stopAudio?.();
      stopAudio = null;
    };
    window.addEventListener('blur', silence);
    cleanup.push(() => {
      window.removeEventListener('blur', silence);
      silence();
    });
    const render = () => {
      silence();
      if (part === 'melody' && !e.melody) part = 'chords';
      const it = item(libKey(id, part, level, part === 'melody' ? 0 : tr));
      const pk = it.progKey;
      const p = songProg(pk);
      const isMidi = !!it.song.midi;
      const notes = part === 'melody' || (isMidi && !KH.Midi.isChords(part));
      const tempo = state.settings.adaptive ? state.tempo[pk] || (isMidi ? 1 : .8) : state.settings.speed;
      const demo = isMidi ? null : KH.songDemo(it, it.song.meter * 4, state.settings.band !== false);
      const targets = isMidi ? it.song.events.slice(0, 10) : demo.score.filter(b => b.index != null);
      const fileName = KH.MidiLibrary.source(id);
      const fileError = KH.MidiLibrary.failure(id);
      const custom = KH.MidiLibrary.custom(id);
      const displayKey = isMidi ? (tr ? (tr > 0 ? '+' : '') + tr : '0') : KH.keyName(e, tr);
      let duration = isMidi ? midi.total - midi.intro : 0;
      const canSolo = isMidi && part.startsWith('midi-') && !KH.Midi.isChords(part);
      const midiType = KH.MidiLibrary.label(id);
      const format = isMidi ? midiType + ' · ' + durationLabel(Math.round(duration)) : notes ? 'Melodia de estudo' : 'Cifra de estudo';
      if (isMidi) KH.Midi.prepare(it.song);
      const chips = it.chords.map(c => {
        const familiar = known.has(KH.triadId(c));
        return `<button class="cchip ${familiar ? '' : 'unk'}" data-c="${esc(c)}" title="Ouvir ${esc(c)}${familiar ? '' : ' · acorde novo'}">${esc(c)}<small>${esc(KH.chordName(c))}</small></button>`;
      }).join('');
      const keyBtn = (k, label) => `<button class="chip" aria-pressed="${tr === k}" data-k="${k}">${label} · ${KH.keyName(e, k)}</button>`;
      const levels = isMidi ? midiLevels(!notes) : part === 'melody' ? KH.MELODY_LEVELS : KH.LEVELS;
      const roles = [['chords','Acordes'], ['melody','Melodia']];
      const oldFocus = document.activeElement;
      const focusAttr = ['data-p', 'data-l', 'data-k', 'data-d'].find(a => oldFocus.hasAttribute(a));
      el.innerHTML = `
        <div class="page song-page${isMidi ? ' midi-song' : ''}">
          <div class="sg-head">
            ${cover(e)}
            <div class="sg-info">
              <h2>${esc(e.title)}</h2>
              ${e.artist ? `<p class="artist">${esc(e.artist)}</p>` : ''}
              <p class="sub">${[KH.GENRES[e.genre], e.year, it.song.bpm + ' bpm', it.song.meterName || it.song.meter + '/4', format].filter(Boolean).join(' · ')}</p>
              <div class="sg-demo">
                <button class="btn small" id="sg-preview" aria-pressed="false">${icon('play', 14)} ${isMidi ? 'Ouvir MIDI' : 'Ouvir trecho'}</button>
                <div class="sequence" id="sg-score" role="list" aria-label="${notes ? 'Notas' : 'Acordes'} na ordem da música">${sequence(targets, it.song.meter)}</div>
              </div>
              ${isMidi ? `<div class="midi-timeline">
                <span id="sg-time">0:00</span>
                <input id="sg-seek" type="range" aria-label="Posição da música" min="0" max="${duration}" step=".1" value="0">
                <span id="sg-duration">${durationLabel(Math.round(duration))}</span>
                ${canSolo ? `<button id="sg-solo" aria-pressed="false" title="Ouvir apenas a faixa selecionada na prévia">Só esta faixa</button>` : ''}
              </div>` : ''}
            </div>
            ${heartButton(e)}
            ${e.user ? `<button class="btn small danger" id="sg-del">${icon('trash', 15)} Apagar</button>` : ''}
          </div>

          <section class="song-settings">
            <div class="section-head">
              <h3>Nível</h3>
              ${midi ? midiPartPicker(midi, e, part) : e.melody ? `<div class="seg" aria-label="Parte">${roles.map(([id, label]) =>
                `<button aria-pressed="${part === id}" data-p="${id}">${label}</button>`).join('')}</div>` : ''}
            </div>
            <div class="levels">${[1,2,3,4].map(l => {
              const lp = songProg(`lib:${id}:${part}:${l}`);
              return `<button class="lvl" aria-pressed="${level === l}" data-l="${l}" title="${levels[l].desc}">
                ${levelBars(l)}<b>${levels[l].name}</b>${lp.stars ? `<em>${'★'.repeat(lp.stars)}</em>` : lp.waitDone ? icon('check', 14) : ''}
              </button>`;
            }).join('')}</div>
            <p class="hint" aria-live="polite">${levels[level].desc}</p>
          </section>
          ${part === 'chords' || isMidi ? `<section class="sg-key">
            <div class="section-head"><h3>${isMidi ? 'Transposição' : 'Tom'}</h3></div>
            <div class="chips keys">
              ${isMidi ? `<button class="chip" aria-pressed="${tr === 0}" data-k="0">Tom do MIDI</button>` : keyBtn(0, 'Original')}
              ${!isMidi && easyK !== 0 ? keyBtn(easyK, 'Simplificado') : ''}
              ${!isMidi && f.k !== 0 && f.k !== easyK ? keyBtn(f.k, 'Acordes conhecidos') : ''}
              <div class="stepper">
                <button data-d="-1" aria-label="Descer meio tom" title="Descer meio tom">${icon('minus', 15)}</button>
                <b aria-live="polite">${displayKey}</b>
                <button data-d="1" aria-label="Subir meio tom" title="Subir meio tom">${icon('plus', 15)}</button>
              </div>
            </div>
          </section>` : ''}
          ${chips ? `<section>
            <div class="section-head">
              <h3>${isMidi && !midi.study ? 'Acordes estimados' : 'Acordes'} <small>Clique para ouvir</small></h3>
              <button class="btn ghost small" id="sg-memory">${icon('cards', 16)} Memorizar</button>
              ${it.chords.some(c => !known.has(KH.triadId(c))) ? '<span class="new-key">Acorde novo</span>' : ''}
            </div>
            <div class="sg-chords">${chips}</div>
          </section>` : ''}
          <div class="midi-file">
            <span class="hint" title="${esc(fileError || (midi?.study ? 'Acompanhamento da cifra, sem a melodia original.' : fileName) || '')}">${esc(fileError || (midi?.study ? 'Acompanhamento da cifra, sem a melodia original.' : fileName ? midiType + ' · ' + fileName : e.melody ? 'Partitura de estudo' : 'Cifra sem melodia gravada'))}</span>
            <input type="file" id="sg-file" accept=".mid,.midi,.kar,audio/midi" hidden>
            <button class="btn ghost small" id="sg-link">${icon('plus', 14)} ${midi ? 'Trocar MIDI' : 'Vincular MIDI'}</button>
            ${custom ? `<button class="btn ghost small danger" id="sg-unlink">Remover MIDI</button>` : ''}
          </div>
          <div class="modes">
            <button class="mode" id="sg-wait">
              ${icon('metronome', 24)}
              <span><b>Treino ${p.waitDone ? icon('check', 16) : ''}</b>
              <small>A música espera você acertar.</small></span>
              <kbd>Pad 1</kbd>
            </button>
            <button class="mode hot" id="sg-play">
              ${icon('play', 22)}
              <span><b>Jogar com a banda ${p.stars ? stars(p.stars) : ''}</b>
              <small>${state.settings.adaptive ? 'Tempo adaptativo' : 'Velocidade'} · ${Math.round(tempo * 100)}%</small></span>
              <kbd>Pad 2</kbd>
            </button>
          </div>
        </div>`;
      if (focusAttr) $(`[${focusAttr}="${oldFocus.getAttribute(focusAttr)}"]`, el)?.focus({ preventScroll: true });
      bindHearts(el);
      const preview = $('#sg-preview', el);
      const line = $('#sg-score', el);
      const picker = $('#sg-part', el);
      if (picker) picker.onchange = () => {
        if (KH.Midi.isPart(picker.value) !== isMidi) tr = 0;
        part = picker.value;
        render();
        $('#sg-part', el).focus({ preventScroll: true });
      };
      const link = $('#sg-link', el);
      const unlink = $('#sg-unlink', el);
      const fileInput = $('#sg-file', el);
      link.onclick = () => { silence(); fileInput.click(); };
      const changeFile = async file => {
        silence();
        link.disabled = true;
        if (unlink) unlink.disabled = true;
        try {
          await KH.MidiLibrary.update(e, file);
          resetLib();
          delete state.lastSetup[id];
          save();
          if (link.isConnected) show('song', { id, source });
          toast(file ? 'MIDI vinculado a ' + e.title : 'MIDI pessoal removido.', 2200);
        } catch (error) {
          toast(error.message);
        } finally {
          link.disabled = false;
          if (unlink) unlink.disabled = false;
          fileInput.value = '';
        }
      };
      fileInput.onchange = () => { if (fileInput.files[0]) changeFile(fileInput.files[0]); };
      if (unlink) unlink.onclick = () => {
        if (confirm('Remover o MIDI pessoal desta música? O arquivo original no disco será mantido.')) changeFile(null);
      };
      if (isMidi) {
        const slider = $('#sg-seek', el);
        const elapsed = $('#sg-time', el);
        const solo = $('#sg-solo', el);
        let mix = it.song;
        labelRange(slider);
        let current = -2;
        const signal = (t, clock) => {
          slider.value = t;
          labelRange(slider);
          elapsed.textContent = durationLabel(t);
          slider.setAttribute('aria-valuetext', elapsed.textContent);
          const events = it.song.events;
          const beat = clock.beat(t + mix.intro);
          let l = 0, r = events.length;
          while (l < r) {
            const mid = (l + r) >> 1;
            if (events[mid].t <= beat + 1e-6) l = mid + 1;
            else r = mid;
          }
          if (current === l - 1) return;
          current = l - 1;
          const first = Math.max(0, current - 1);
          line.innerHTML = sequence(events.slice(first, first + 10), it.song.meter);
          line.children[current - first]?.setAttribute('aria-current', 'true');
        };
        const listen = from => {
          silence();
          preview.setAttribute('aria-pressed', 'true');
          preview.innerHTML = icon('stop', 14) + ' Parar MIDI';
          const stop = KH.Midi.listen(mix, { from: from + mix.intro,
            frame: (seconds, clock) => signal(seconds - mix.intro, clock), done: silence });
          stopAudio = () => {
            stop();
            preview.setAttribute('aria-pressed', 'false');
            preview.innerHTML = icon('play', 14) + ' Ouvir MIDI';
            current = -2;
            line.innerHTML = sequence(targets, it.song.meter);
            slider.value = 0;
            labelRange(slider);
            elapsed.textContent = '0:00';
            slider.setAttribute('aria-valuetext', '0:00');
          };
        };
        if (solo) solo.onclick = () => {
          const playing = preview.getAttribute('aria-pressed') === 'true';
          const position = slider.valueAsNumber + mix.intro;
          const isolate = solo.getAttribute('aria-pressed') !== 'true';
          silence();
          mix = isolate ? KH.Midi.isolate(it.song) : it.song;
          duration = mix.time.at(mix.length) - mix.intro;
          solo.setAttribute('aria-pressed', String(isolate));
          slider.max = duration;
          $('#sg-duration', el).textContent = durationLabel(Math.round(duration));
          const t = playing && position < mix.intro + duration ? Math.max(0, position - mix.intro) : 0;
          current = -2;
          signal(t, KH.songTimeline(mix));
          if (playing) listen(t);
        };
        let resume = false;
        slider.oninput = () => {
          const position = slider.valueAsNumber;
          if (preview.getAttribute('aria-pressed') === 'true') resume = true;
          silence();
          signal(position, KH.songTimeline(it.song));
        };
        slider.onchange = () => {
          if (resume) listen(slider.valueAsNumber);
          resume = false;
        };
        preview.onclick = () => {
          if (preview.getAttribute('aria-pressed') === 'true') silence();
          else listen(slider.valueAsNumber >= duration - .1 ? 0 : slider.valueAsNumber);
        };
      } else preview.onclick = () => {
        const playing = preview.getAttribute('aria-pressed') === 'true';
        silence();
        if (playing) return;
        const bus = KH.Audio.bus();
        const spb = 60 / it.song.bpm;
        const started = performance.now();
        let raf, current, pos = 0;
        preview.setAttribute('aria-pressed', 'true');
        preview.innerHTML = icon('stop', 14) + ' Parar trecho';
        stopAudio = () => {
          cancelAnimationFrame(raf);
          bus?.stop();
          current?.removeAttribute('aria-current');
          line.scrollLeft = 0;
          preview.setAttribute('aria-pressed', 'false');
          preview.innerHTML = icon('play', 14) + ' Ouvir trecho';
        };
        const tick = () => {
          const beat = (performance.now() - started) / (1000 * spb);
          if (beat >= demo.length) return silence();
          while (pos < demo.score.length && demo.score[pos].t <= beat) {
            const b = demo.score[pos++];
            if (b.index != null) {
              current?.removeAttribute('aria-current');
              current = line.children[b.index];
              current.setAttribute('aria-current', 'true');
              line.scrollLeft = current.offsetLeft - (line.clientWidth - current.offsetWidth) / 2;
            }
            if ((beat - b.t) * spb < .25) KH.fireBacking(b, b.dur * spb, bus);
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      };
      const start = (mode) => {
        state.lastSetup[id] = { part, level, tr, chosen: true, ...(midi ? { midiSource: true } : {}) };
        save();
        show('game', { key: it.key, mode, from: 'songs', source });
      };
      $('#sg-wait', el).onclick = () => start('wait');
      $('#sg-play', el).onclick = () => start('play');
      const memory = $('#sg-memory', el);
      if (memory) memory.onclick = () => show('memory', {
        deck: KH.Recall.songDeck(it.chords, level, e.title),
        origin: { screen: 'song', arg: { id, source, setup: { part, level, tr } } },
      });
      const del = $('#sg-del', el);
      if (del) del.onclick = async () => {
        if (!confirm('Apagar esta cifra?')) return;
        if (custom) {
          try { await KH.MidiLibrary.update(e, null); }
          catch (error) { toast(error.message); return; }
        }
        state.userSongs = state.userSongs.filter((x) => x.id !== id);
        state.favorites = state.favorites.filter(x => x !== id);
        KH.Practice.forgetSong(state,id);
        triadCache.delete(id);
        KH.LIBRARY.splice(KH.LIBRARY.findIndex((x) => x.id === id), 1);
        resetLib();
        save();
        back();
      };
      el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => ((part = b.dataset.p), render())));
      el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => ((level = +b.dataset.l), render())));
      el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => ((tr = +b.dataset.k), render())));
      el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => ((tr = ((tr + +b.dataset.d + 17) % 12) - 5), render())));
      el.querySelectorAll('.sg-chords .cchip').forEach((b) => (b.onclick = () => {
        silence();
        const c = KH.parseChord(b.dataset.c);
        const bus = KH.Audio.bus();
        const first = it.song.events.find(e => e.label === b.dataset.c && !e.lhOnly);
        const notes = first?.notes || KH.voice(KH.chordPcs(c, level), null);
        KH.fireBacking({ kind: 'keys', notes }, 1.1, bus);
        b.classList.add('playing');
        const timer = setTimeout(silence, 1100);
        stopAudio = () => {
          clearTimeout(timer);
          bus?.stop();
          b.classList.remove('playing');
        };
      }));
      setPads({ 0: () => start('wait'), 1: () => start('play'), 3: back });
    };
    render();
  };

  // IMPORT a cifra
  screens.import = (el) => {
    el.innerHTML = `
      <div class="page import">
        <p class="sub">Cole os acordes acima da letra. Durante a prática, a letra acompanha a música e fica salva só neste Mac.</p>
        <div class="im-grid">
          <label class="text-field">Cifra<textarea id="im-text" spellcheck="false" placeholder="[Intro] G D Em C&#10;&#10;G              D&#10;Primeira linha da letra&#10;Em             C&#10;Segunda linha da letra"></textarea></label>
          <div class="im-side">
            <label>Título<input id="im-title" placeholder="Minha música"></label>
            <label>Artista<input id="im-artist" placeholder="Opcional"></label>
            <label>Ritmo<select id="im-style">${Object.entries(KH.STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
            <label>Tempo (bpm)<input id="im-bpm" type="number" required value="90" min="40" max="200"></label>
            <label>Compasso<select id="im-meter"><option value="4">4/4</option><option value="3">3/4 (valsa)</option></select></label>
            <label>Por acorde<select id="im-per"><option value="1">1 compasso</option><option value="2">2 compassos</option><option value="0.5">meio compasso</option></select></label>
            <small>Use barras para separar compassos, como em <b>| C G | Am F |</b>.</small>
          </div>
        </div>
        <div id="im-preview" class="im-preview" aria-live="polite"></div>
        <div class="home-actions"><button class="btn" id="im-back">Cancelar</button><button class="btn primary" id="im-save" disabled>Salvar e tocar ${icon('right', 14)}</button></div>
      </div>`;
    let parsed = null;
    const preview = () => {
      const meter = +$('#im-meter', el).value;
      const res = KH.parseCifra($('#im-text', el).value, {
        title: $('#im-title', el).value.trim(),
        artist: $('#im-artist', el).value.trim(),
        style: $('#im-style', el).value,
        bpm: +$('#im-bpm', el).value || 90,
        meter,
        perChord: meter * +$('#im-per', el).value,
      });
      parsed = res.entry;
      const box = $('#im-preview', el);
      const validBpm = $('#im-bpm', el).checkValidity();
      $('#im-save', el).disabled = !parsed || !validBpm;
      if (!validBpm) return (box.innerHTML = '<p class="bad">Escolha um andamento entre 40 e 200 bpm.</p>');
      if (!$('#im-text', el).value.trim()) return (box.innerHTML = '');
      if (!parsed) return (box.innerHTML = `<p class="bad">${esc(res.warnings.join(' '))}</p>`);
      if (!$('#im-title', el).value && parsed.title !== 'Minha música') $('#im-title', el).placeholder = parsed.title;
      box.innerHTML = `<b>${esc(parsed.title)}</b>${parsed.artist ? ' · ' + esc(parsed.artist) : ''} · tom ${parsed.key} · ${res.stats.bars} compassos · ${res.stats.lines} linhas de letra<div class="sg-chords">${chordChips(res.stats.chords)}</div>`;
    };
    el.querySelectorAll('textarea, input, select').forEach((x) => (x.oninput = x.onchange = preview));
    $('#im-back', el).onclick = () => show('songs');
    $('#im-save', el).onclick = () => {
      preview();
      if (!parsed || $('#im-save', el).disabled) return;
      state.userSongs.push(parsed);
      KH.addSongs([parsed]);
      resetLib();
      save();
      toast('Cifra salva na biblioteca.', 2000);
      show('song', { id: parsed.id });
    };
    setPads({ 3: () => show('songs') });
  };

  // JAM: the band loops a progression, you improvise with the notes that fit
  const JAMS = [
    { name: 'Quatro Mágicos', prog: 'C | G | Am | F', key: 'C' },
    { name: 'Anos 50', prog: 'C | Am | F | G', key: 'C' },
    { name: 'Pop triste', prog: 'Am | F | C | G', key: 'Am' },
    { name: 'Blues de 12 compassos', prog: 'C7 | F7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 | G7', key: 'C', blues: true, style: 'shuffle' },
    { name: 'ii–V–I (jazz)', prog: 'Dm7 | G7 | Cmaj7 | Cmaj7', key: 'C', style: 'swing' },
    { name: 'Andaluz (flamenco)', prog: 'Am | G | F | E', key: 'Am' },
    { name: 'Cânone', prog: 'C | G | Am | Em | F | C | F | G', key: 'C' },
    { name: 'Reggae em um acorde', prog: 'Am | Am | D | D', key: 'Am', style: 'reggae' },
    { name: 'Bossa suave', prog: 'Cmaj7 | Am7 | Dm7 | G7', key: 'C', style: 'bossa' },
  ];
  const jamUI = { i: 0, k: 0, style: 'pop', bpm: 92 };
  screens.jam = (el) => {
    el.innerHTML = `
      <div class="page jam">
        <p class="sub">Toque com a banda ou improvise nas teclas destacadas.</p>
        <div class="jam-ctl">
          <label>Progressão<select id="j-prog">${JAMS.map((j, i) => `<option value="${i}">${j.name}</option>`).join('')}</select></label>
          <label>Tom<select id="j-key"></select></label>
          <label>Ritmo<select id="j-style">${Object.entries(KH.STYLES).filter(([k]) => k !== 'waltz').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
          <label><span>Andamento <b id="j-bpmv">${jamUI.bpm} bpm</b></span><input type="range" id="j-bpm" min="60" max="140" value="${jamUI.bpm}"></label>
        </div>
        <div class="jam-now">
          <div><small>Agora</small><b id="j-now"></b></div>
          <div><small>A seguir</small><b id="j-next"></b></div>
          <div class="beats" aria-label="Pulso" id="j-beats"><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="progression" id="j-chords" aria-label="Sequência de acordes"></div>
        <div class="instrument">
          <div class="instrument-bar">
            <div class="scale" id="j-scale"></div>
            <div class="detect" id="j-detect"></div>
          </div>
          <div id="j-kb" class="kb-wrap"></div>
        </div>
        <div class="home-actions">
          <button class="btn big primary" id="j-play">${icon('play', 16)} Começar</button>
          <button class="btn big" id="j-rec">${icon('record', 16)} Gravar</button>
          <button class="btn big" id="j-listen" disabled>${icon('volume', 17)} Ouvir gravação</button>
        </div>
      </div>`;
    const prog = $('#j-prog', el);
    const key = $('#j-key', el);
    const style = $('#j-style', el);
    const bpm = $('#j-bpm', el);
    const transport = $('#j-play', el);
    const record = $('#j-rec', el);
    const listen = $('#j-listen', el);
    const badges = $('#j-chords', el);
    const dots = [...$('#j-beats', el).children];
    prog.value = jamUI.i;
    style.value = jamUI.style;
    labelRange(bpm);
    const kb = makeKeyboard($('#j-kb', el));
    let running = false, recording = false;
    let raf, start, recStart, lastTake, rec;
    let song, scale, activeIndex, lastBeat, fired, loopN;

    function highlight(beat) {
      const events = song.events;
      const i = Math.max(0, events.findLastIndex(e => e.t <= beat + 1e-6));
      if (i !== activeIndex) {
        activeIndex = i;
        const cur = events[i];
        const next = events[(i + 1) % events.length];
        $('#j-now', el).innerHTML = chordHtml(cur.label);
        $('#j-next', el).innerHTML = chordHtml(next.label);
        [...badges.children].forEach((cell,n) => cell.classList.toggle('active', i === n));
        kb.set({ keys: cur.notes, keys2: scale });
      }
      const beatNumber = running ? Math.floor(beat) % 4 : -1;
      if (beatNumber !== lastBeat) {
        lastBeat = beatNumber;
        dots.forEach((d,i) => d.classList.toggle('on', i === beatNumber));
      }
    }
    function build() {
      const j = JAMS[jamUI.i];
      key.innerHTML = Array.from({length:12}, (_,i) => i-5).map(k =>
        `<option value="${k}">${KH.keyName(j, k)}${k ? '' : ' · Original'}</option>`).join('');
      key.value = jamUI.k;
      const entry = { id: 'jam', title: j.name, key: j.key, style: jamUI.style, bpm: jamUI.bpm,
        meter: 4, sections: { A: j.prog }, form: 'A' };
      song = KH.arrangeSong(entry, { part: 'chords', level: 1, transpose: jamUI.k, accompaniment: false }).song;
      const tonic = mod12(KH.notePc(j.key.replace(/m$/, '')) + jamUI.k);
      const minor = /m$/.test(j.key);
      const iv = j.blues ? [0, 3, 5, 6, 7, 10] : minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
      const pcs = iv.map(x => mod12(tonic + x));
      scale = [];
      for (let m = KH.KEY_LOW; m <= KH.KEY_HIGH; m++) if (pcs.includes(m % 12)) scale.push(m);
      $('#j-scale', el).innerHTML = `${j.blues ? 'Escala blues' : minor ? 'Pentatônica menor' : 'Pentatônica maior'} <b>${pcs.map(p => KH.NAMES[p]).join(' · ')}</b>`;
      badges.innerHTML = song.events.map(e => `<span>${e.label}</span>`).join('');
      activeIndex = -1;
      highlight(0);
    }

    function tick() {
      if (!running) return;
      const spb = 60 / jamUI.bpm;
      const now = (performance.now() - start) / 1000 / spb;
      const n = Math.floor(now / song.length);
      const beat = now - n * song.length;
      if (n !== loopN) {
        loopN = n;
        fired = -1;
      }
      for (let i = fired + 1; i < song.backing.length && song.backing[i].t <= beat; i++) {
        fired = i;
        const b = song.backing[i];
        if (beat - b.t < .4) KH.fireBacking(b, (b.dur || .5) * spb);
      }
      highlight(beat);
      raf = requestAnimationFrame(tick);
    }
    function stopPlayback() {
      stopTake?.();
      listen.innerHTML = icon('volume', 17) + ' Ouvir gravação';
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
      transport.innerHTML = icon('play',16) + ' Começar';
      if (recording) toggleRec();
      highlight(0);
    }
    function play() {
      if (running) return stop();
      stopPlayback();
      KH.Audio.init();
      running = true;
      start = performance.now();
      fired = -1;
      loopN = 0;
      transport.innerHTML = icon('stop', 15) + ' Parar';
      tick();
    }
    function toggleRec() {
      recording = !recording;
      record.innerHTML = recording ? icon('stop',15) + ' Parar gravação' : icon('record',16) + ' Gravar';
      record.setAttribute('aria-pressed', recording);
      for (const control of [bpm, prog, key, style]) control.disabled = recording;
      if (recording) {
        if (!running) play();
        listen.disabled = true;
        rec = [];
        recStart = performance.now();
      } else {
        const dur = (performance.now() - recStart) / 1000;
        for (const note of KH.Input.heldNotes()) rec.push({t:dur, note, off:true});
        const spb = 60 / jamUI.bpm;
        const offset = ((recStart - start) / 1000 / spb) % song.length;
        const backing = [];
        for (let lp = 0; lp * song.length < dur / spb + offset + 1; lp++) {
          for (const b of song.backing) {
            const t = b.t + lp * song.length - offset;
            if (t >= 0 && t * spb <= dur) backing.push({ ...b, t });
          }
        }
        if (rec.some(n => !n.off)) lastTake = { r: { rec, spb }, it: { song: { backing } } };
        else toast('Toque algumas notas enquanto grava.', 2500);
        listen.disabled = !lastTake;
      }
    }
    onInput(ev => {
      if (ev.type !== 'noteon' && ev.type !== 'noteoff') return;
      const held = KH.Input.heldNotes();
      kb.pressed(held);
      const d = KH.detect(held);
      $('#j-detect', el).innerHTML = d ? detectHtml(d) : '';
      if (recording) rec.push({ t: (performance.now() - recStart) / 1000, note: ev.note, vel: ev.vel || 100, off: ev.type === 'noteoff' });
    });
    transport.onclick = play;
    record.onclick = toggleRec;
    listen.onclick = () => {
      if (stopTake) return stopPlayback();
      if (!lastTake) return;
      stop();
      listen.innerHTML = icon('stop', 15) + ' Parar reprodução';
      playTake(lastTake.r, lastTake.it, stopPlayback);
    };
    const restart = () => {
      const was = running;
      stopPlayback();
      if (was) stop();
      build();
      if (was) play();
    };
    prog.onchange = () => {
      jamUI.i = +prog.value;
      jamUI.style = style.value = JAMS[jamUI.i].style || 'pop';
      restart();
    };
    key.onchange = () => { jamUI.k = +key.value; restart(); };
    style.onchange = () => { jamUI.style = style.value; restart(); };
    bpm.oninput = () => { $('#j-bpmv', el).textContent = bpm.value + ' bpm'; };
    bpm.onchange = () => { jamUI.bpm = +bpm.value; restart(); };
    build();
    cleanup.push(() => {
      cancelAnimationFrame(raf);
      stopTake?.();
    });
    setPads({ 0: play, 1: toggleRec, 3: () => show('home') });
  };

  // CHORD LAB
  screens.lab = (el, arg) => {
    const roots = KH.NAMES;
    const types = ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', '6', 'm6', 'add9'];
    el.innerHTML = `
      <div class="page lab">
        <p class="sub">Toque para identificar um acorde ou escolha a tônica e o tipo para aprender a tocá-lo.</p>
        <div class="lab-ctl">
          <div>
            <span id="tonic">Tônica</span>
            <div class="chips" role="group" aria-labelledby="tonic" id="l-roots">${roots.map((r,i) =>
              `<button class="chip" data-r="${i}" title="${KH.SOLFEGE[i]}" aria-label="${KH.SOLFEGE[i]}">${r}</button>`).join('')}</div>
          </div>
          <label>Tipo de acorde
            <select id="l-types">${types.map(t => {
              const short = KH.CHORD_TYPES[t].short;
              return `<option value="${t}">${short[0].toUpperCase() + short.slice(1)}${t ? ' (' + t + ')' : ''}</option>`;
            }).join('')}</select>
          </label>
        </div>
        <div class="instrument">
          <div class="instrument-bar">
            <div class="lab-detect" role="status">
              <div class="lab-name"><b id="l-name"></b><span id="l-full"></span></div>
              <div id="l-detail"></div>
            </div>
            <div class="l-notes" id="l-notes"></div>
            <button class="btn small" id="l-listen">${icon('volume', 16)} Ouvir</button>
          </div>
          <div id="l-kb" class="kb-wrap"></div>
        </div>
        <div class="l-explain" id="l-explain"></div>
        <details class="cheat">
          <summary>Guia de acordes</summary>
          <ul>
            <li><b>Notas</b>: C = Dó · D = Ré · E = Mi · F = Fá · G = Sol · A = Lá · B = Si. ♯ = sustenido, ♭ = bemol.</li>
            <li><b>Semitom</b> = a tecla imediatamente seguinte (preta ou branca). <b>Tom</b> = 2 semitons.</li>
            <li><b>Tríade</b> = toca uma, pula uma, toca uma, pula uma, toca uma.</li>
            <li><b>Maior</b> = Tônica <b>+4 +3</b> semitons (alegre). <b>Menor</b> = Tônica <b>+3 +4</b> (triste). Na cifra, o "m" indica menor: Am = Lá menor.</li>
            <li>No tom de Dó, os acordes são: <b>C · Dm · Em · F · G · Am · Bdim</b> (I ii iii IV V vi vii°).</li>
            <li><b>Quatro mágicos</b> = I–V–vi–IV. Em Dó: C G Am F. Em Sol: G D Em C. Em Fá: F C Dm B♭.</li>
            <li><b>Inversão</b> = mesmas notas, outra ordem. Use para a mão se mover o mínimo possível.</li>
            <li><b>Acordes com sétima</b> = mais um "pula" em cima: 1-3-5-7.</li>
            <li><b>Dedos</b>: 1 = polegar · 2 = indicador · 3 = médio · 4 = anelar · 5 = mínimo. A mão fantasma mostra quais usar.</li>
          </ul>
        </details>
      </div>`;
    const kb = makeKeyboard($('#l-kb', el));
    let root = 0;
    let type = '';
    let built;
    let hands;
    let lastChord;
    const drawNotes = (d, pcs, label) => {
      $('#l-name', el).textContent = d.name;
      $('#l-full', el).textContent = d.full && d.full !== d.name ? d.full : '';
      $('#l-detail', el).textContent = label + ' · ' + d.detail + (d.feel ? ' · ' + d.feel : '');
      const r = d.root ?? pcs[0];
      $('#l-notes', el).innerHTML = [...new Set(pcs)]
        .sort((a,b) => mod12(a - r) - mod12(b - r))
        .map(pc => `<span>${KH.NAMES[pc]}<small>${pc === r ? 'Tônica' : '+' + mod12(pc - r) + ' · ' + KH.INTERVALS[mod12(pc-r)].split(' (')[0]}</small></span>`)
        .join('');
    };
    const showBuilt = (sound = true) => {
      el.querySelectorAll('#l-roots .chip').forEach(btn => btn.setAttribute('aria-pressed', +btn.dataset.r === root));
      $('#l-types', el).value = type;
      const t = KH.CHORD_TYPES[type];
      let base = 60 + root;
      if (base + t.iv[t.iv.length - 1] > KH.KEY_HIGH) base -= 12;
      built = KH.chord(base, type);
      hands = KH.fingerChord(built.notes);
      kb.set({ keys: built.notes, hands });
      drawNotes({name: built.label, full: KH.chordName(built.label), root, detail: t.formula}, built.notes.map(mod12), 'Modelo');
      lastChord = null;
      const fingerTxt = hands.length ? Object.entries(hands[0].fingers).sort((a,b) => a[1] - b[1])
        .map(([f,m]) => `<span><i>${f}</i> ${KH.noteName(m)} <small>${KH.FINGER_NAMES[f]}</small></span>`).join('') : '';
      $('#l-explain', el).innerHTML = `
        <div><h3>${KH.chordName(built.label)}</h3><p>${t.formula} · ${t.feel}</p></div>
        <div class="fingers-txt" aria-label="Dedos da mão direita">${fingerTxt}</div>
        <button class="btn small" id="l-memory">${icon('cards', 16)} Memorizar</button>`;
      $('#l-memory', el).onclick = () => show('memory', {
        deck: { kind: 'picked', ids: [KH.Recall.idFor(root, type)] },
        origin: { screen: 'lab', arg: { ...arg, model: { root, type } } },
      });
      if (sound) KH.Audio.play(built.notes, 1.2);
    };
    el.querySelectorAll('#l-roots .chip').forEach(btn => btn.onclick = () => {
      root = +btn.dataset.r;
      showBuilt();
    });
    $('#l-types', el).onchange = e => { type = e.target.value; showBuilt(); };
    $('#l-listen', el).onclick = () => showBuilt();
    onInput(ev => {
      if (ev.type !== 'noteon' && ev.type !== 'noteoff') return;
      const held = KH.Input.heldNotes().sort((a,b) => a - b);
      kb.pressed(held);
      // On release keep the complete chord visible, even if the fingers lift one by one.
      if (ev.type === 'noteon') {
        lastChord = { d: KH.detect(held), pcs: held.map(mod12) };
        drawNotes(lastChord.d, lastChord.pcs, 'Ao vivo');
      } else if (!held.length && lastChord) drawNotes(lastChord.d, lastChord.pcs, 'Você tocou');
    });
    if (arg?.chord) {
      const c = KH.parseChord(arg.chord);
      if (c && c.root != null) {
        root = c.root;
        type = c.third === 3 ? (c.fifth === 6 ? 'dim' : 'm') : '';
      }
    }
    if (arg?.model) ({ root, type } = arg.model);
    showBuilt(!!arg?.chord && !arg.model);
    setPads({ 1: () => showBuilt(), 3: () => show(arg?.chord ? 'songs' : 'home', { restore: true }) });
  };

  // ---------- Settings ----------
  function refreshDevices() {
    const I = KH.Input;
    const input = $('#s-dev');
    const { options, selected } = deviceOptions();
    input.replaceChildren(...options.map(d => new Option(d.name, d.id)));
    input.value = selected;
    input.disabled = !I.devices.length;
    const descriptions = {
      unsupported: 'Este navegador não oferece suporte a MIDI. Use o teclado do Mac.',
      denied: 'Permita o acesso a MIDI para usar um teclado externo.',
      error: 'Não foi possível acessar a entrada MIDI. Conecte o teclado novamente.',
      connected: selected !== 'all' ? 'Recebendo notas apenas desta entrada.'
        : I.selectedId !== 'all' ? 'O teclado escolhido está desconectado. Todas as entradas estão ativas.'
        : 'Recebendo notas de todos os teclados conectados.',
    };
    $('#s-device-info').textContent = descriptions[I.status] || 'Conecte um teclado via USB ou toque com as teclas A, S, D, F, G, H, J e K.';
  }

  screens.settings = (el) => {
    const S = state.settings;
    const toggle = (id, field, title, detail) => `
      <label class="setting">
        <span>${title}<small>${detail}</small></span>
        <input id="s-${id}" data-setting="${field}" type="checkbox" role="switch" ${S[field] ? 'checked' : ''}>
      </label>`;
    el.innerHTML = `
      <div class="page settings">
        <h2>Som e teclado</h2>
        <div class="settings-group">
          <div class="setting">
            <span><label for="s-dev">Entrada MIDI</label><small id="s-device-info"></small></span>
            <select id="s-dev" aria-describedby="s-device-info"></select>
          </div>
          <div class="setting">
            <span><label for="s-vol">Volume</label><small>Use também o Knob 1 do MPK Mini.</small></span>
            <div class="setting-slider">
              <input type="range" id="s-vol" min="0" max="1" step="0.01">
              <output for="s-vol" id="s-volv"></output>
            </div>
          </div>
          ${toggle('band', 'band', 'Banda de apoio', 'Acompanhe a bateria, o baixo e a melodia.')}
          ${toggle('met', 'metronome', 'Metrônomo', 'Marca o tempo nas músicas sem bateria.')}
        </div>
        <h2>Ritmo</h2>
        <div class="settings-group">
          ${toggle('adapt', 'adaptive', 'Tempo adaptativo', 'Na biblioteca, comece a 80% e ganhe velocidade conforme acerta.')}
          <div class="setting">
            <span><label for="s-speed">Velocidade do jogo</label><small>Vale para as lições e para músicas sem tempo adaptativo.</small></span>
            <select id="s-speed">
              ${[[0.6, 'Lenta · 60%'], [0.8, 'Tranquila · 80%'], [1, 'Normal · 100%'], [1.15, 'Rápida · 115%']]
                .map(([v, t]) => `<option value="${v}" ${S.speed === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="setting">
            <span><label for="s-off">Sincronização</label><small>Se os acertos parecem atrasados, arraste para a direita.</small></span>
            <div class="setting-slider">
              <input type="range" id="s-off" min="-150" max="150" step="5" value="${S.offsetMs}">
              <output for="s-off" id="s-offv"></output>
            </div>
          </div>
        </div>
        <h2>Aprendizado</h2>
        <div class="settings-group">
          ${toggle('lab', 'labels', 'Nomes das notas', 'Mostra o nome de cada nota no teclado e durante o jogo.')}
          ${toggle('hands', 'hands', 'Guia de mãos', 'Veja onde posicionar as mãos e os dedos.')}
          ${toggle('unl', 'unlockAll', 'Liberar todas as lições', 'Estude em qualquer ordem sem alterar seu progresso.')}
        </div>
        <h2>Progresso</h2>
        <div class="settings-group">
          <div class="setting">
            <span>Recomeçar os estudos<small>As favoritas, as cifras importadas e os ajustes serão mantidos.</small></span>
            <button class="btn danger small" id="s-reset">Apagar progresso…</button>
          </div>
        </div>
      </div>`;
    refreshDevices();
    renderVolume();
    $('#s-dev', el).onchange = e => selectDevice(e.target.value);
    $('#s-vol', el).oninput = e => setVolume(e.target.valueAsNumber);
    $('#s-speed', el).onchange = e => { S.speed = +e.target.value; save(); };
    for (const input of el.querySelectorAll('[data-setting]')) {
      input.onchange = () => { S[input.dataset.setting] = input.checked; save(); };
    }
    const offset = $('#s-off', el);
    const renderOffset = () => {
      $('#s-offv', el).textContent = S.offsetMs + ' ms';
      offset.setAttribute('aria-valuetext', S.offsetMs + ' milissegundos');
      labelRange(offset);
    };
    renderOffset();
    offset.oninput = () => { S.offsetMs = offset.valueAsNumber; renderOffset(); save(); };
    $('#s-reset', el).onclick = () => {
      if (!confirm('Apagar todo o progresso? Você perderá suas estrelas, sua sequência, os discos da semana, as revisões de acordes e os resultados das músicas e lições. Esta ação não pode ser desfeita.')) return;
      state.progress = {};
      state.songs = {};
      state.tempo = {};
      state.learned = [];
      delete state.memory;
      delete state.practice;
      updateMemoryBadge();
      state.daily = null;
      state.streak = { count: 0, last: null };
      save();
      toast('Progresso apagado.');
    };
    setPads({ 3: () => show('home') });
  };

  // ---------- Mac navigation ----------
  function toggleSidebar() {
    if (window.matchMedia('(max-width: 760px)').matches) {
      $('#sidebar').classList.toggle('open');
      return;
    }
    document.body.classList.toggle('collapsed');
    state.settings.sidebarHidden = document.body.classList.contains('collapsed');
    save();
  }
  function shortcuts() {
    $('#midi-panel').hidePopover();
    const dialog = $('#shortcuts');
    const row = (keys, action) => `<div><span>${action}</span><kbd>${keys}</kbd></div>`;
    dialog.innerHTML = `
      <div class="section-head">
        <h2 id="shortcuts-title">Atalhos</h2>
        <button class="icon-button" aria-label="Fechar" autofocus>${icon('close')}</button>
      </div>
      <h3>Teclado do Mac</h3>
      ${row('A S D F G H J K', 'Teclas brancas · Dó a Dó')}
      ${row('W E T Y U', 'Teclas pretas')}
      ${row('Z / X', 'Descer ou subir uma oitava')}
      ${row('Espaço', 'Pausar ou continuar')}
      ${row('Esc', 'Sair da música ou da rodada')}
      ${row('?', 'Ver dica em Memorizar e no Eco musical')}
      ${row('Enter', 'Ouvir de novo no Eco musical')}
      ${row('← / →', 'Estudar a posição anterior ou seguinte')}
      <h3>AKAI MPK Mini</h3>
      ${row('Pad 1', 'Começar, avançar ou ver dica')}
      ${row('Pad 2', 'Ouvir ou jogar no ritmo')}
      ${row('Pad 3', 'Pausar ou continuar')}
      ${row('Pad 4', 'Voltar')}
      ${row('Knob 1', 'Volume')}
      <h3>Navegação</h3>
      ${row('⌘ F', 'Buscar na biblioteca')}
      ${row('⌘ 1 – 8', 'Alternar entre as seções')}
      ${row('⌥ ⌘ S', 'Alternar barra lateral')}
      ${row('⌘ ,', 'Abrir ajustes')}`;
    $('button', dialog).onclick = () => dialog.close();
    dialog.showModal();
  }
  function handleCommand(action) {
    if (document.querySelector('dialog[open]')) return;
    if (current === 'game') {
      if (action === 'back') padActions[3]?.();
      return;
    }
    if (action === 'sidebar') toggleSidebar();
    else if (action === 'shortcuts') shortcuts();
    else if (action === 'back') padActions[3]?.();
    else if (action === 'search') {
      if (current !== 'songs' && (current !== 'favorites' || $('.lib-head').hidden)) show('songs');
      $('#lib-q').select();
    } else if (titles[action] && current !== action) show(action);
  }

  function boot() {
    document.body.classList.toggle('mac', !!window.keysHeroMenu);
    KH.Audio.volume = state.settings.volume;
    KH.Input.selectedId = state.settings.device || 'all';
    KH.Input.bindComputerKeyboard();
    document.body.classList.toggle('collapsed', !!state.settings.sidebarHidden);
    document.querySelectorAll('[data-icon]').forEach(btn => {
      btn.insertAdjacentHTML('afterbegin', icon(btn.dataset.icon, 19));
    });
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.onclick = () => show(btn.dataset.nav);
    });
    $('#collapse').onclick = $('#expand').onclick = toggleSidebar;
    $('#back').onclick = () => handleCommand('back');
    $('#nav-shortcuts').onclick = shortcuts;
    $('#shortcuts').addEventListener('click', e => {
      if (e.target !== e.currentTarget) return;
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) e.target.close();
    });
    $('#midi-panel').onkeydown = e => {
      if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const buttons = [...e.currentTarget.querySelectorAll('button')];
      const index = buttons.indexOf(document.activeElement);
      buttons[(index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
    };
    $('#volume').oninput = e => setVolume(e.target.valueAsNumber);
    $('#mute').onclick = () => setVolume(state.settings.volume ? 0 : previousVolume);
    renderVolume();
    document.addEventListener('input', e => {
      if (e.target.type === 'range') labelRange(e.target);
    });
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('#sidebar, #expand')) $('#sidebar').classList.remove('open');
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') $('#sidebar').classList.remove('open');
      if (window.keysHeroMenu || (!e.metaKey && !e.ctrlKey)) return;
      const nav = ['home','map','songs','favorites','jam','lab','memory','echo'];
      const action = { KeyF: 'search', Comma: 'settings', BracketLeft: 'back',
        KeyS: e.altKey ? 'sidebar' : null, Slash: 'shortcuts' }[e.code] || nav[Number(e.key) - 1];
      if (action) {
        e.preventDefault();
        handleCommand(action);
      }
    });
    window.keysHeroMenu?.listen(handleCommand);
    window.addEventListener('focus', updateMemoryBadge);
    const unlock = () => {
      KH.Audio.init();
      KH.Input.initMIDI();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    // Try MIDI straight away (Chrome may show a permission prompt).
    KH.Input.initMIDI().then(renderStatus);
    renderStatus();
    show('home');
  }

  KH.app = { show, state };
  document.addEventListener('DOMContentLoaded', () => KH.MidiLibrary.ready.then(boot));
})();
