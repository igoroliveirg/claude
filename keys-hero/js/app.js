// App shell: screens, lesson slides, chord lab, settings, progress.
(function () {
  const KH = window.KH;
  const $ = (s, el = document) => el.querySelector(s);
  const mod12 = KH.mod12;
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
    return full ? `${sym} <small class="cname">${full}</small>` : sym;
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
  const GENRE_EMOJI = { pop: '🎤', rock: '🎸', mpb: '🇧🇷', sertanejo: '🤠', pagode: '🥁', bossa: '🌊', gospel: '🙏', infantil: '🧸', natal: '🎄', classica: '🎻', folclore: '🪗', jazz: '🎷', reggae: '🌴', soul: '💜', forro: '🪗', country: '🤠', latina: '💃', trilha: '🎬', indie: '🌙', eletronica: '🎧', hino: '⛪', meus: '📝' };
  // keys: lesson songs "mary:chords"; library "lib:<id>:<part>:<level>:<transpose>"; warm-ups "warm:C,G,Am"
  const item = (key) => {
    if (itemCache[key]) return itemCache[key];
    let it = null;
    if (key.startsWith('lib:')) {
      const [, id, part, lv, tr] = key.split(':');
      const e = lib(id);
      if (!e) return null;
      it = KH.arrangeSong(e, { part, level: +lv, transpose: +tr || 0, key, band: true });
      it.key = key;
      it.emoji = GENRE_EMOJI[e.genre] || '🎵';
      it.progKey = `lib:${id}:${part}:${lv}`;
      it.lib = e;
      it.origin = [e.artist, e.year].filter(Boolean).join(' · ');
    } else if (key.startsWith('warm:')) {
      const chords = key.slice(5).split(',');
      const e = { id: 'warm', title: 'Aquecimento: trocas de acordes', key: chords[0], style: 'ballad', bpm: 66, meter: 4, sections: { A: chords.join(' | ') }, form: 'A*2' };
      it = KH.arrangeSong(e, { part: 'chords', level: 1, key });
      it.key = key;
      it.emoji = '🔥';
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
  const maxStars = () => allSongKeys().length * 3;
  const lessonIdxOf = (key) => KH.LESSONS.findIndex((l) => l.songs.includes(key));
  const songOpen = (key) => unlocked(lessonIdxOf(key));
  // chords you know = chords taught by lessons you have reached
  const knownChords = () => {
    const out = [];
    KH.LESSONS.forEach((l) => {
      if (lessonDone(l.id)) out.push(...l.teaches);
    });
    return out;
  };
  const songsPlayed = () => new Set(allSongKeys().filter(songDone).map((k) => k.split(':')[0])).size;
  const songsTotal = () => new Set(allSongKeys().map((k) => k.split(':')[0]).filter((id) => !KH.songById(id).hidden)).size;
  const chordChips = (list, cls = '') => list.map((c) => `<span class="cchip ${cls}">${c}<small>${KH.chordName(c) || ''}</small></span>`).join('');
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
    if (it.part === 'melody') return;
    const set = new Set(state.learned);
    it.chords.forEach((c) => {
      const id = KH.triadId(c);
      if (id) set.add(id);
    });
    state.learned = [...set];
  };

  // ---------- daily plan & streak ----------
  const today = () => new Date().toLocaleDateString('sv');
  const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString('sv');
  function dailyPlan() {
    if (state.daily && state.daily.date === today()) return state.daily;
    const tasks = [];
    const known = [...knownIds()].map(KH.triadName);
    const warm = known.length >= 2 ? known.slice(-4) : null;
    tasks.push(warm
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
      tasks.push({ kind: 'Novidade', key: k, idx: li, text: item(k).title + ' (lição ' + (li + 1) + ')' });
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
  // called after any song finishes; returns true when it completed the day's plan
  function markDaily(key) {
    const d = dailyPlan();
    const base = (k) => (k.startsWith('lib:') ? k.split(':').slice(0, 4).join(':') : k);
    let changed = false;
    for (const t of d.tasks) if (!t.done && base(t.key) === base(key)) (t.done = true), (changed = true);
    if (changed && d.tasks.every((t) => t.done) && state.streak.last !== today()) {
      state.streak.count = state.streak.last === yesterday() ? state.streak.count + 1 : 1;
      state.streak.last = today();
      return true;
    }
    return false;
  }
  const streakNow = () => (state.streak.last === today() || state.streak.last === yesterday() ? state.streak.count : 0);

  // ---------- listen back ----------
  let stopTake = null;
  function playTake(r, it, onDone) {
    if (stopTake) stopTake();
    KH.Audio.init();
    const timers = [];
    const t0 = Math.min(0, ...r.rec.map((n) => n.t));
    const at = (sec, fn) => timers.push(setTimeout(fn, Math.max(0, (sec - t0) * 1000)));
    for (const b of it.song.backing) at(b.t * r.spb, () => KH.fireBacking(b, (b.dur || 0.5) * r.spb));
    for (const n of r.rec) at(n.t, () => (n.off ? KH.Audio.noteOff(n.note) : KH.Audio.noteOn(n.note, n.vel)));
    const end = Math.max(...r.rec.map((n) => n.t), ...it.song.backing.map((b) => b.t * r.spb), 0) + 1.5;
    at(end, () => {
      stopTake = null;
      onDone && onDone();
    });
    stopTake = () => {
      timers.forEach(clearTimeout);
      [...KH.Audio.voices.keys()].forEach((m) => KH.Audio.noteOff(m, true));
      stopTake = null;
    };
    return stopTake;
  }

  // ---------- feedback ----------
  // Reads the per-note log of a run and says what to fix.
  function analyse(r, it) {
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
      if (d > 70) tips.push(`⏱️ Você está tocando um pouco <b>atrasado</b> (média +${Math.round(d)} ms). Prepare a mão antes da nota chegar à linha.`);
      else if (d < -70) tips.push(`⏱️ Você está <b>adiantado</b> (média ${Math.round(d)} ms). Espere a nota tocar a linha.`);
    }
    const worstMiss = groups.filter((g) => g.miss >= 2).sort((a, b) => b.miss / b.n - a.miss / a.n)[0];
    if (worstMiss) {
      const pc = Object.entries(worstMiss.missing).sort((a, b) => b[1] - a[1])[0];
      tips.push(`🎯 <b>${worstMiss.name}</b> escapou ${worstMiss.miss} de ${worstMiss.n} vezes${pc ? ` — quase sempre faltou o <b>${KH.NAMES[pc[0]]}</b> (${KH.SOLFEGE[pc[0]]})` : ''}.`);
    }
    if (r.mode === 'play') {
      const late = groups.filter((g) => g.devs.length >= 2 && avg(g.devs) > 0.12 && g !== worstMiss).sort((a, b) => avg(b.devs) - avg(a.devs))[0];
      if (late) tips.push(`🔀 A troca para <b>${late.name}</b> está lenta (+${Math.round(avg(late.devs) * 1000)} ms). Treine só essa troca algumas vezes.`);
    }
    const wrong = groups.filter((g) => g.wrongs >= 3).sort((a, b) => b.wrongs - a.wrongs)[0];
    if (wrong && wrong !== worstMiss) tips.push(`✋ Várias notas erradas no <b>${wrong.name}</b>. Confira a posição da mão fantasma.`);
    // hardest 2-bar window
    let hard = null;
    const span = meter * 2;
    const last = r.log.length ? r.log[r.log.length - 1].t : 0;
    for (let t0 = 0; t0 <= last; t0 += meter) {
      const evs = r.log.filter((e) => e.t >= t0 && e.t < t0 + span);
      const score = evs.reduce((s, e) => s + (e.state === 'miss' ? 1 : 0) + 0.4 * (e.wrongs || 0) + (e.dev > 0.12 ? 0.4 : 0), 0);
      if (score >= 2 && (!hard || score > hard.score)) hard = { t0, t1: t0 + span, score, bar: t0 / meter + 1 };
    }
    if (!tips.length) tips.push(r.accuracy >= 90 ? '🌟 Nenhum ponto fraco. Hora de subir o nível ou o tempo!' : '👍 Sem um erro que se repita. Continue praticando a música inteira.');
    return { tips, hard };
  }

  // part of an item, for loop practice
  function sliceItem(it, t0, t1) {
    const inR = (x) => x.t >= t0 - 1e-6 && x.t < t1 - 1e-6;
    return {
      ...it,
      song: {
        ...it.song,
        events: it.song.events.filter(inR).map((e) => ({ ...e, t: e.t - t0 })),
        backing: it.song.backing.filter(inR).map((b) => ({ ...b, t: b.t - t0 })),
      },
      lyrics: (it.lyrics || []).filter(inR).map((l) => ({ ...l, t: l.t - t0 })),
    };
  }

    // ---------- DOM keyboard (used in slides & Chord Lab) ----------
  function makeKeyboard(container, opts = {}) {
    const low = opts.low || KH.KEY_LOW;
    const high = opts.high || KH.KEY_HIGH;
    const whites = [];
    for (let m = low; m <= high; m++) if (!KH.isBlack(m)) whites.push(m);
    const el = document.createElement('div');
    el.className = 'kb';
    const keys = new Map();
    const ww = 100 / whites.length;
    for (let m = low; m <= high; m++) {
      const k = document.createElement('div');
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
      k.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        KH.Audio.init();
        KH.Input.noteOn(m, 100);
        const up = () => {
          KH.Input.noteOff(m);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointerup', up);
      });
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
      if (W > 0) ghost.draw(g, state.settings.hands === false ? [] : handShapes, geo(), dt);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    let targets = new Set();
    let secondary = new Set();
    const api = {
      set({ keys: t = [], keys2 = [], fingers = {}, labels = true, hands = [] } = {}) {
        handShapes = hands || [];
        targets = new Set(t);
        secondary = new Set(keys2);
        for (const [m, o] of keys) {
          o.k.classList.toggle('target', targets.has(m));
          o.k.classList.toggle('second', secondary.has(m));
          const show = labels && (targets.has(m) || m % 12 === 0);
          o.lab.textContent = show ? KH.noteName(m) : '';
          o.fin.textContent = state.settings.hands === false ? fingers[m] || '' : '';
        }
      },
      pressed(notes) {
        const set = new Set(notes.map(KH.foldNote));
        for (const [m, o] of keys) o.k.classList.toggle('down', set.has(m));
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
  function show(name, arg) {
    cleanup.forEach((f) => f());
    cleanup = [];
    KH.Input.releaseAll();
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const el = $('#screen-' + name);
    el.classList.add('active');
    current = name;
    screens[name](el, arg);
    document.body.dataset.screen = name;
  }
  const onInput = (fn) => cleanup.push(KH.Input.on(fn));

  // Pads: 1 = main action, 2 = listen/replay, 3 = pause, 4 = back
  let padActions = {};
  const setPads = (a) => (padActions = a || {});
  KH.Input.on((ev) => {
    if (ev.type === 'pad') {
      const fn = padActions[ev.pad];
      if (fn) fn();
    }
    if (ev.type === 'cc' && ev.cc === 70) {
      state.settings.volume = ev.value / 127;
      KH.Audio.setVolume(state.settings.volume);
      save();
    }
    if (ev.type === 'devices') renderStatus();
    if (ev.type === 'noteon') checkOctaveHint(ev.note);
  });

  function renderStatus() {
    const s = $('#midi-status');
    const I = KH.Input;
    let cls = 'warn';
    let txt = 'Conectando…';
    if (I.status === 'connected') {
      cls = 'ok';
      txt = '🎹 ' + I.deviceLabel();
    } else if (I.status === 'nodevice') txt = 'Nenhum teclado MIDI encontrado: conecte seu MPK Mini';
    else if (I.status === 'unsupported') {
      cls = 'bad';
      txt = 'Este navegador não tem MIDI: use o Google Chrome';
    } else if (I.status === 'denied') {
      cls = 'bad';
      txt = 'Permissão de MIDI negada: permita o acesso MIDI e reinicie';
    } else if (I.status === 'error') {
      cls = 'bad';
      txt = 'Não foi possível iniciar o MIDI: reconecte o MPK Mini e reabra o app';
    } else if (I.status === 'idle') txt = 'Clique em qualquer lugar para conectar';
    s.className = 'pill ' + cls;
    s.textContent = txt;
    if (current === 'settings') screens.settings($('#screen-settings'));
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

  // HOME
  screens.home = (el) => {
    const nextIdx = Math.max(0, KH.LESSONS.findIndex((l, i) => unlocked(i) && !lessonDone(l.id)));
    const allDone = KH.LESSONS.every((l) => lessonDone(l.id));
    const next = KH.LESSONS[allDone ? 0 : nextIdx];
    const known = knownChords();
    const started = lessonDone(KH.LESSONS[0].id);
    const nextSongs = next.songs.map(item).filter((it) => !it.hidden);
    const plan = dailyPlan();
    el.innerHTML = `
      <div class="hero">
        <div class="logo-big">KEYS<span>HERO</span></div>
        <p class="tag">Aprenda teclado <b>tocando músicas</b> no seu MPK Mini. Cada acorde novo já libera músicas para tocar.</p>
        <div class="home-actions">
          <button class="btn big primary" id="go-continue">▶ ${allDone ? 'Rever as lições' : started ? 'Continuar: ' + next.title : 'Começar a lição 1'}</button>
          <button class="btn big" id="go-songs">🎵 Biblioteca</button>
          <button class="btn big" id="go-map">🗺️ Lições</button>
        </div>
        ${!allDone && nextSongs.length ? `<p class="up-next">Na próxima lição você toca: ${nextSongs.map((it) => `<b>${it.emoji} ${it.title}</b>`).join(' · ')}</p>` : ''}
        <div class="daily">
          <div class="d-head"><b>📅 Treino do dia</b><span class="streak ${streakNow() ? 'on' : ''}">🔥 ${streakNow()} ${streakNow() === 1 ? 'dia' : 'dias'} seguidos</span></div>
          <div class="d-tasks">${plan.tasks.map((t, i) => `<button class="d-task ${t.done ? 'done' : ''}" data-i="${i}"><span class="d-k">${t.done ? '✓' : i + 1}</span><span><small>${t.kind}</small><b>${t.text}</b></span></button>`).join('')}</div>
          <p class="d-foot">${plan.tasks.every((t) => t.done) ? 'Feito por hoje! Volte amanhã para manter a sequência. 🎉' : 'Uns 10 minutos. Complete os três para manter a sequência.'}</p>
        </div>
        <div class="stat-row">
          <div class="stat"><b>${songsPlayed()}<small>/${songsTotal()}</small></b><span>músicas tocadas</span></div>
          <div class="stat"><b>${knownIds().size}</b><span>acordes que você sabe</span></div>
          <div class="stat"><b>${libAll().length}</b><span>músicas na biblioteca</span></div>
          <div class="stat"><b>${totalStars()}</b><span>estrelas ★</span></div>
        </div>
        ${knownIds().size ? `<div class="known">${chordChips([...knownIds()].map(KH.triadName))}</div>` : ''}
        <p class="hint">Pads do MPK: <b>Pad 1</b> = começar / avançar · <b>Pad 2</b> = ouvir · <b>Pad 3</b> = pausar · <b>Pad 4</b> = voltar · <b>Knob 1</b> = volume<br>
        Sem teclado conectado? Use as teclas do computador <kbd>A</kbd> <kbd>W</kbd> <kbd>S</kbd> <kbd>E</kbd> <kbd>D</kbd> <kbd>F</kbd> … <kbd>K</kbd> (Z / X mudam a oitava).</p>
      </div>`;
    const startNext = () => show('intro', allDone ? 0 : nextIdx);
    $('#go-continue', el).onclick = startNext;
    $('#go-map', el).onclick = () => show('map');
    $('#go-songs', el).onclick = () => show('songs');
    el.querySelectorAll('.d-task').forEach((b) => (b.onclick = () => {
      const t = plan.tasks[+b.dataset.i];
      show('game', { key: t.key, mode: 'wait', idx: t.idx, from: t.key.startsWith('lib:') ? 'songs' : t.idx != null ? undefined : 'home' });
    }));
    setPads({ 0: startNext, 3: () => show('map') });
  };

  // MAP: the journey, one timeline per world
  screens.map = (el) => {
    const L = KH.LESSONS;
    const done = L.filter((l) => lessonDone(l.id)).length;
    const nextIdx = L.findIndex((l, i) => unlocked(i) && !lessonDone(l.id));
    const starsNow = totalStars();
    const starsMax = maxStars();
    const pct = (a, b) => Math.round((a / b) * 100);
    let html = `
      <div class="page journey">
        <div class="j-head">
          <div>
            <h1>Sua jornada</h1>
            <p class="sub">Cada lição ensina uma coisa nova e termina em músicas. Toque uma delas (Treino <i>ou</i> Jogar) para liberar a próxima lição.</p>
          </div>
          <div class="j-stats">
            <div><b>${done}<small>/${L.length}</small></b><span>lições</span></div>
            <div><b>${songsPlayed()}<small>/${songsTotal()}</small></b><span>músicas</span></div>
            <div><b>${starsNow}<small>/${starsMax}</small></b><span>estrelas ★</span></div>
          </div>
        </div>
        <div class="j-bar"><i style="width:${pct(done, L.length)}%"></i></div>`;
    const worlds = [...new Set(L.map((l) => l.world))];
    for (const w of worlds) {
      const W = KH.WORLDS[w];
      const items = L.map((l, i) => ({ l, i })).filter((x) => x.l.world === w);
      const wDone = items.filter((x) => lessonDone(x.l.id)).length;
      const wOpen = items.some((x) => unlocked(x.i));
      html += `
        <section class="world-block ${wOpen ? '' : 'locked'} ${wDone === items.length ? 'complete' : ''}">
          <div class="world-head">
            <span class="wnum">${wDone === items.length ? '✓' : w}</span>
            <div class="wtitle"><small>Mundo ${w}</small><h2>${W.name}</h2></div>
            <div class="wprog"><span>${wDone} de ${items.length}</span><div class="wbar"><i style="width:${pct(wDone, items.length)}%"></i></div></div>
          </div>
          <div class="track">`;
      for (const { l, i } of items) {
        const open = unlocked(i);
        const isDone = lessonDone(l.id);
        const cur = i === nextIdx;
        const cls = isDone ? 'done' : cur ? 'current' : open ? 'open' : 'locked';
        const node = isDone ? '✓' : open ? String(i + 1) : '🔒';
        const its = l.songs.map(item).filter((it) => !it.hidden);
        const st = l.songs.reduce((a, k) => a + (songProg(k).stars || 0), 0);
        const chips = its.map((it) => `<span class="schip ${songDone(it.key) ? 'ok' : ''}">${it.emoji} ${it.title}</span>`).join('');
        const learn = l.teaches.length ? `<span class="ltag new">+ ${l.teaches.join(' ')}</span>` : '';
        html += `
            <button class="lrow ${cls}" data-i="${i}" ${open ? '' : 'disabled'}>
              <span class="node">${node}</span>
              <span class="lemoji">${l.emoji}</span>
              <span class="ltext">
                <small>Lição ${i + 1}</small>
                <b>${l.title}</b>
                <span class="lgoal">${l.goal}</span>
                ${chips ? `<span class="schips">${chips}</span>` : ''}
              </span>
              <span class="lmeta">
                <span class="tags">${learn}</span>
                <span class="stars">${st ? '★ ' + st + '<span class="dim">/' + l.songs.length * 3 + '</span>' : ''}</span>
              </span>
              <span class="go">${cur ? (done ? 'Continuar' : 'Começar') + ' →' : open ? '→' : ''}</span>
            </button>`;
      }
      html += '</div></section>';
    }
    html += '</div>';
    el.innerHTML = html;
    el.querySelectorAll('.lrow:not([disabled])').forEach((c) => (c.onclick = () => show('intro', +c.dataset.i)));
    const curEl = el.querySelector('.lrow.current');
    if (curEl) curEl.scrollIntoView({ block: 'center' });
    setPads({ 0: () => nextIdx >= 0 && show('intro', nextIdx), 3: () => show('home') });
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

    el.innerHTML = `
      <div class="page slide-page">
        <div class="slide-top"><span class="crumb">Lição ${idx + 1} · ${lesson.emoji} ${lesson.title}</span><button class="btn small ghost" id="skip">Ir para as músicas 🎵</button></div>
        <div class="slide-card">
          <h1 id="s-title"></h1>
          <div id="s-text" class="s-text"></div>
          <div id="s-try" class="try"></div>
          <div id="s-detect" class="detect"></div>
          <div id="s-kb" class="kb-wrap"></div>
          <div id="s-modes" class="modes"></div>
        </div>
        <div class="slide-nav">
          <button class="btn" id="prev">← Voltar</button>
          <div id="dots" class="dots"></div>
          <button class="btn" id="listen">🔊 Ouvir</button>
          <button class="btn primary" id="next">Avançar →</button>
        </div>
      </div>`;
    kb = makeKeyboard($('#s-kb', el));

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
      const sl = slides[s];
      if (sl.demo) {
        sl.demo.forEach((ch, i) => setTimeout(() => {
          KH.Audio.play(ch, 0.9);
          kb.set({ keys: ch, hands: handsFor(sl, ch) });
        }, i * 1000));
        setTimeout(() => kb.set({ keys: sl.keys || [], keys2: sl.keys2, fingers: sl.fingers, hands: handsFor(sl, sl.keys) }), sl.demo.length * 1000 + 100);
        return;
      }
      const notes = sl.play || sl.keys || (sl.tryIt && sl.tryIt[tryStep] && sl.tryIt[tryStep].notes);
      if (!notes) return;
      KH.Audio.play(notes, 1.1, sl.arp || 0);
      if (sl.play2) setTimeout(() => KH.Audio.play(sl.play2, 1.1), 1300);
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
          const name = nameOf(st.notes);
          const cls = i < tryStep || tryDone ? 'ok' : i === tryStep ? 'now' : '';
          return `<span class="step ${cls}">${i < tryStep || tryDone ? '✓ ' : ''}${name}</span>`;
        })
        .join('<span class="arrow">→</span>');
      if (tryDone) box.innerHTML += '<div class="great">Mandou bem! 🎉</div>';
      const cur = sl.tryIt[Math.min(tryStep, sl.tryIt.length - 1)];
      kb.set({ keys: cur.notes, fingers: sl.fingers || {}, hands: handsFor(sl, cur.notes, cur.bassPc) });
      $('#next', el).classList.toggle('pulse', tryDone);
    };

    const render = () => {
      const sl = slides[s];
      tryStep = 0;
      tryDone = false;
      $('#dots', el).innerHTML = slides.map((_, i) => `<i class="${i === s ? 'on' : ''}"></i>`).join('');
      $('#prev', el).disabled = s === 0;
      $('#s-detect', el).textContent = '';
      $('#s-modes', el).innerHTML = '';
      $('.slide-card', el).classList.toggle('final', !!sl.final);
      if (sl.final) {
        const known = knownChords().concat(lesson.teaches.filter((c) => !knownChords().includes(c)));
        const its = lesson.songs.map(item);
        $('#s-title', el).textContent = its.length > 1 ? 'Hora de tocar!' : 'Hora de tocar';
        $('#s-text', el).innerHTML = (lesson.teaches.length
          ? `Novo: ${chordChips(lesson.teaches, 'new')} &nbsp;Acordes que você usa agora: ${chordChips(known)}<br>`
          : '') + 'Comece no <b>Treino</b> (a música espera você) e depois tente <b>Jogar</b> no ritmo, com a banda. Tocar <b>qualquer</b> música abaixo libera a próxima lição.';
        $('#s-try', el).innerHTML = '';
        $('#s-kb', el).style.display = 'none';
        $('#listen', el).style.visibility = 'hidden';
        $('#next', el).style.visibility = 'hidden';
        $('#s-modes', el).className = 'songlist';
        $('#s-modes', el).innerHTML = its.map((it, k) => songCard(it, k === its.findIndex((x) => !songDone(x.key)))).join('');
        bindSongCards($('#s-modes', el), { idx });
        const first = its.find((x) => !songDone(x.key)) || its[0];
        setPads({ 0: () => show('game', { key: first.key, mode: 'wait', idx }), 1: () => show('game', { key: first.key, mode: 'play', idx }), 3: back });
        return;
      }
      $('#s-modes', el).className = 'modes';
      $('#s-kb', el).style.display = '';
      $('#listen', el).style.visibility = sl.play || sl.keys || sl.demo || sl.tryIt ? 'visible' : 'hidden';
      $('#next', el).style.visibility = 'visible';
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

    onInput((ev) => {
      if (ev.type !== 'noteon' && ev.type !== 'noteoff') return;
      const held = KH.Input.heldNotes();
      kb.pressed(held);
      const d = KH.detect(held);
      $('#s-detect', el).innerHTML = d ? `Você está tocando: <b>${detectHtml(d)}</b> <span>${d.detail}</span>` : '';
      const sl = slides[s];
      if (ev.type === 'noteon' && sl && sl.tryIt && !tryDone) {
        const st = sl.tryIt[tryStep];
        const pcs = new Set(held.map(mod12));
        const need = [...new Set(st.notes.map(mod12))];
        const bassOk = st.bassPc == null || mod12(Math.min(...held)) === st.bassPc;
        if (need.every((p) => pcs.has(p)) && bassOk) {
          tryStep++;
          if (tryStep >= sl.tryIt.length) {
            tryDone = true;
            KH.Audio.sparkle();
          }
          renderTry();
        }
      }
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
    const { key, mode, idx, from, loop } = arg;
    const base = item(key);
    const lesson = loop ? sliceItem(base, loop.t0, loop.t1) : base;
    // tempo: loops climb from 70%; Play uses the adaptive tempo per song/level
    const pk = base.progKey;
    const tempo = loop ? loop.tempo : mode === 'play' && state.settings.adaptive && pk.startsWith('lib:') ? state.tempo[pk] || 0.8 : null;
    el.innerHTML = `
      <div class="hud">
        <button class="btn small ghost" id="g-back">✕</button>
        <div class="h-title">${lesson.emoji} ${lesson.title} <small class="h-part">${lesson.partName}</small> <span class="tagm ${mode}">${mode === 'wait' ? 'TREINO' : 'JOGAR'}</span>${tempo != null && tempo < 0.999 ? ` <span class="tagm tempo">${Math.round(tempo * 100)}%</span>` : ''}${loop ? ` <span class="tagm loop">🔁 compassos ${loop.bar}–${loop.bar + 1} · volta ${loop.pass}</span>` : ''}</div>
        <div class="h-next">Próximo: <b id="g-next">–</b></div>
        <div class="h-score"><b id="g-score">0</b><span>pontos</span></div>
        <div class="h-combo"><b id="g-combo">0</b><span>combo <i id="g-mult">x1</i></span></div>
        <button class="btn small ghost" id="g-pause">❚❚</button>
        <div class="h-prog"><i id="g-prog"></i></div>
      </div>
      <div class="detect game-detect" id="g-detect"></div>
      <div class="lyric" id="g-lyric"></div>
      <canvas id="g-canvas"></canvas>`;
    const canvas = $('#g-canvas', el);
    const last = {};
    const setText = (id, v, html) => {
      if (last[id] !== v) {
        last[id] = v;
        $('#' + id, el)[html ? 'innerHTML' : 'textContent'] = v;
      }
    };
    requestAnimationFrame(() => {
      game = new KH.Game(canvas, lesson, mode, state.settings, {
        onHud(h) {
          setText('g-score', h.score.toLocaleString());
          setText('g-combo', String(h.combo));
          setText('g-mult', 'x' + h.mult);
          const nx = h.next ? (h.next.label ? chordHtml(h.next.label.replace(/\s*\+\s*baixo$/, '')) + (h.next.bassPc != null ? ' <small class="cname">+ baixo</small>' : '') : nameOf(h.next.notes)) : '🎉';
          setText('g-next', nx, true);
          if (lesson.lyrics && lesson.lyrics.length) setText('g-lyric', h.lyric || h.lyricNext ? `${h.section ? `<small>${h.section}</small>` : ''}<b>${h.lyric || ''}</b><span>${h.lyricNext || ''}</span>` : '', true);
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
              toast(`Trecho dominado no tempo normal! 🔥`);
              return show('results', { key, idx, from, mode, r, loopDone: loop });
            }
            const next = clean ? Math.min(1, Math.round((loop.tempo + 0.1) * 10) / 10) : loop.tempo;
            toast(clean ? `Limpo! Subindo para ${Math.round(next * 100)}%` : `${r.accuracy}% de precisão. Mais uma volta em ${Math.round(next * 100)}%`, 2500);
            return show('game', { ...arg, loop: { ...loop, tempo: next, pass: loop.pass + 1 } });
          }
          show('results', { key, idx, from, mode, r, tempo });
        },
      }, { tempo });
      game.start();
      KH.currentGame = game;
    });
    const pause = () => game && game.togglePause();
    const quit = () => (from === 'songs' ? show('song', { id: base.lib ? base.lib.id : null }) : from === 'home' || idx == null ? show('home') : show('intro', { idx, songs: true }));
    $('#g-pause', el).onclick = pause;
    $('#g-back', el).onclick = quit;
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        pause();
      }
      if (e.key === 'Escape') quit();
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
      if (game) game.destroy();
      game = null;
    });
  };

  // RESULTS
  screens.results = (el, { key, idx, from, mode, r, tempo, loopDone }) => {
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
        tempoMsg = `⏩ Mandou bem a ${Math.round(tempo * 100)}%: na próxima vez o tempo sobe para <b>${Math.round(state.tempo[pk] * 100)}%</b>.`;
      } else if (r.stars === 0 && tempo > 0.6) {
        state.tempo[pk] = Math.round((tempo - 0.1) * 10) / 10;
        tempoMsg = `🐢 Vamos com calma: na próxima vez o tempo fica em <b>${Math.round(state.tempo[pk] * 100)}%</b>.`;
      } else if (tempo < 0.999) tempoMsg = `Tempo atual: ${Math.round(tempo * 100)}%. Faça 2 estrelas para acelerar.`;
      else if (r.stars === 3) tempoMsg = '🏁 Tempo original, 3 estrelas. Que tal o próximo nível?';
    }
    if (it.part !== 'melody' && (mode === 'wait' || r.stars > 0)) learnChords(it);
    const dayDone = markDaily(key);
    save();
    const passed = mode === 'wait' || r.stars > 0;
    if (passed) KH.Audio.sparkle();
    const justFinished = lesson && !wasDone && lessonDone(lesson.id);
    const nextLesson = lesson ? KH.LESSONS[li + 1] : null;
    const rest = lesson ? lesson.songs.filter((k) => k !== key && !songDone(k)) : [];
    const nextKey = rest[0] || null;
    const { tips, hard } = analyse({ ...r, mode }, it);
    const msg = loopDone
      ? 'Trecho difícil dominado no tempo original! Agora toque a música inteira.'
      : mode === 'wait'
        ? r.accuracy >= 90 ? 'Limpo! Agora tente <b>Jogar</b>: no ritmo, com a banda, valendo estrelas ⭐' : 'Música concluída! Mais uma vez, ou tente o modo Jogar.'
        : r.stars === 3 ? 'LENDÁRIO! 🔥' : r.stars === 2 ? 'Muito bem! Mais uma rodada para 3 estrelas?' : r.stars === 1 ? 'Você passou! Continue assim!' : 'Quase! Use o Treino ou o trecho difícil abaixo.';
    let unlock = '';
    if (justFinished && nextLesson) {
      const ns = nextLesson.songs.map(item).filter((x) => !x.hidden);
      unlock = `<div class="unlock"><b>🔓 Nova lição liberada: ${nextLesson.emoji} ${nextLesson.title}</b>
        ${nextLesson.teaches.length ? `<span>Você vai aprender ${chordChips(nextLesson.teaches, 'new')}</span>` : ''}
        ${ns.length ? `<span>e tocar: ${ns.map((x) => `${x.emoji} ${x.title}`).join(' · ')}</span>` : ''}</div>`;
    }
    // library: suggest the next level when this one is comfortable
    const libNext = it.lib && mode === 'play' && r.stars >= 2 && it.level < 4 ? libKey(it.lib.id, it.part, it.level + 1, it.transpose) : null;
    el.innerHTML = `
      <div class="page results">
        <div class="r-emoji">${loopDone ? '🔁' : passed ? (r.stars === 3 ? '🏆' : '🎉') : '💪'}</div>
        <h1>${it.emoji} ${it.title}</h1>
        <p class="r-part">${it.partName}${it.keyName ? ' · tom ' + it.keyName : ''}</p>
        ${loopDone ? '' : mode === 'play' ? `<div class="r-stars">${stars(r.stars)}</div>` : '<div class="r-stars">✓ Treino concluído</div>'}
        <p class="sub">${msg}</p>
        ${dayDone ? `<div class="unlock"><b>🔥 Treino do dia completo! Sequência: ${state.streak.count} ${state.streak.count === 1 ? 'dia' : 'dias'}</b></div>` : ''}
        <div class="stat-row">
          ${mode === 'play' && !loopDone ? `<div class="stat"><b>${r.score.toLocaleString()}</b><span>pontos${newBest ? ' · NOVO RECORDE' : ''}</span></div>` : ''}
          <div class="stat"><b>${r.accuracy}%</b><span>precisão</span></div>
          <div class="stat"><b>${r.maxCombo}</b><span>maior combo</span></div>
        </div>
        ${mode === 'play' ? `<div class="grades"><span class="gp">Perfeito ${r.counts.perfect}</span><span class="gg">Ótimo ${r.counts.great}</span><span class="gd">Bom ${r.counts.good}</span><span class="gm">Errou ${r.counts.miss}</span></div>` : `<div class="grades"><span class="gm">Notas erradas: ${r.counts.wrong}</span></div>`}
        <div class="coach">
          <h3>O que melhorar</h3>
          ${tips.map((t) => `<p>${t}</p>`).join('')}
          ${tempoMsg ? `<p>${tempoMsg}</p>` : ''}
          <div class="coach-actions">
            ${hard && !loopDone ? `<button class="btn" id="r-loop">🔁 Treinar o trecho difícil (compassos ${hard.bar}–${hard.bar + 1})</button>` : ''}
            ${r.rec && r.rec.length ? '<button class="btn" id="r-listen">▶ Ouvir sua versão</button>' : ''}
          </div>
        </div>
        ${unlock}
        <div class="home-actions">
          <button class="btn big" id="r-retry">↻ De novo</button>
          ${mode === 'wait' ? '<button class="btn big primary" id="r-play">🔥 Jogar com a banda</button>' : ''}
          ${libNext ? `<button class="btn big primary" id="r-level">Subir para o nível ${it.level + 1}: ${KH.LEVELS[it.level + 1].name} →</button>` : ''}
          ${nextKey ? `<button class="btn big ${mode === 'play' && passed ? 'primary' : ''}" id="r-song">Próxima música: ${item(nextKey).emoji} ${item(nextKey).title} →</button>` : ''}
          ${!nextKey && nextLesson && lessonDone(lesson.id) ? `<button class="btn big ${mode === 'play' && passed ? 'primary' : ''}" id="r-next">Próxima lição →</button>` : ''}
          <button class="btn big ghost" id="r-back">${from === 'songs' ? '← Voltar à música' : lesson ? '← Músicas da lição' : '← Início'}</button>
        </div>
      </div>`;
    const go = (k, m) => show('game', { key: k, mode: m, idx: li >= 0 ? li : undefined, from });
    const retry = () => go(key, mode);
    $('#r-retry', el).onclick = retry;
    const back = () => (from === 'songs' && it.lib ? show('song', { id: it.lib.id }) : lesson ? show('intro', { idx: li, songs: true }) : show('home'));
    $('#r-back', el).onclick = back;
    const bind = (id, fn) => {
      const b = $('#' + id, el);
      if (b) b.onclick = fn;
      return b;
    };
    const rp = bind('r-play', () => go(key, 'play'));
    const rl = bind('r-level', () => {
      state.lastSetup[it.lib.id] = { part: it.part, level: it.level + 1, tr: it.transpose };
      save();
      go(libNext, 'wait');
    });
    const rs = bind('r-song', () => go(nextKey, 'wait'));
    const rn = bind('r-next', () => show('intro', li + 1));
    bind('r-loop', () => show('game', { key, mode: 'play', idx: li >= 0 ? li : undefined, from, loop: { t0: hard.t0, t1: hard.t1, bar: hard.bar, tempo: 0.7, pass: 1 } }));
    const lb = bind('r-listen', () => {
      if (stopTake) {
        stopTake();
        lb.textContent = '▶ Ouvir sua versão';
        return;
      }
      lb.textContent = '■ Parar';
      playTake(r, loopDone ? sliceItem(it, loopDone.t0, loopDone.t1) : it, () => (lb.textContent = '▶ Ouvir sua versão'));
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
        <div class="se">${it.emoji}</div>
        <div class="st">
          <b>${it.title}</b>
          <span class="sp">${roleText(it)}</span>
          <span class="so">${it.origin}</span>
          ${it.chords.length && it.part !== 'melody' ? `<span class="sc">${chordChips(it.chords)}</span>` : ''}
        </div>
        <div class="ss">${p.stars || p.waitDone ? `<span>${stars(p.stars || 0)}</span>` : ''}${p.best ? `<small>Recorde ${p.best.toLocaleString()}</small>` : ''}</div>
        <div class="sb">
          <button class="btn" data-mode="wait">🐢 Treino${p.waitDone ? ' ✓' : ''}</button>
          <button class="btn primary" data-mode="play">🔥 Jogar</button>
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

  // LIBRARY
  const libUI = { q: '', genre: 'all', level: 0, onlyKnown: false, sort: 'rec', limit: 60 };
  screens.songs = (el) => {
    const known = knownIds();
    const all = libAll();
    const genres = [...new Set(all.map((e) => e.genre))].sort((a, b) => (KH.GENRES[a] || a).localeCompare(KH.GENRES[b] || b));
    el.innerHTML = `
      <div class="page library">
        <div class="lib-head">
          <div><h1>🎵 Biblioteca</h1><p class="sub">${all.length} músicas · 4 níveis cada · qualquer tom. Você sabe ${known.size} acordes.</p></div>
          <button class="btn primary" id="lib-import">➕ Colar uma cifra</button>
        </div>
        <input id="lib-q" class="search" placeholder="Buscar música ou artista…" value="${libUI.q.replace(/"/g, '&quot;')}">
        <div class="chips filters" id="lib-genres"><button class="chip" data-g="all">Todos</button><button class="chip" data-g="lessons">📚 Das lições</button>${genres.map((g) => `<button class="chip" data-g="${g}">${GENRE_EMOJI[g] || ''} ${KH.GENRES[g] || g}</button>`).join('')}</div>
        <div class="lib-opts">
          <span>Dificuldade:</span>${[0, 1, 2, 3, 4].map((l) => `<button class="chip small" data-l="${l}">${l ? '●'.repeat(l) : 'todas'}</button>`).join('')}
          <label><input type="checkbox" id="lib-known" ${libUI.onlyKnown ? 'checked' : ''}> Só as que já sei tocar</label>
          <select id="lib-sort"><option value="rec">Recomendadas</option><option value="easy">Mais fáceis</option><option value="az">A–Z</option></select>
        </div>
        <div id="lib-body"></div>
      </div>`;
    const body = $('#lib-body', el);
    const row = (e) => {
      const f = fit(e, known);
      const prog = Object.keys(state.songs).filter((k) => k.startsWith('lib:' + e.id + ':'));
      const st = Math.max(0, ...prog.map((k) => state.songs[k].stars || 0));
      const badge = f.missing.length === 0 ? `<span class="fit ok">✓ você já sabe os acordes${f.k ? ' (em ' + KH.keyName(e, f.k) + ')' : ''}</span>` : f.missing.length === 1 ? `<span class="fit one">falta 1 acorde: ${missingText(f)}</span>` : `<span class="fit">${f.missing.length} acordes novos</span>`;
      return `<button class="lib-row" data-id="${e.id}">
        <span class="le">${GENRE_EMOJI[e.genre] || '🎵'}</span>
        <span class="lt"><b>${e.title}</b><small>${[e.artist, KH.GENRES[e.genre]].filter(Boolean).join(' · ')}${e.melody ? ' · 🎶 com melodia' : ''}</small></span>
        ${badge}
        <span class="lv" title="dificuldade">${'●'.repeat(e.level || 2)}<i>${'●'.repeat(4 - (e.level || 2))}</i></span>
        <span class="ls">${prog.length ? (st ? '★'.repeat(st) : '✓') : ''}</span>
      </button>`;
    };
    const render = () => {
      el.querySelectorAll('#lib-genres .chip').forEach((c) => c.classList.toggle('on', c.dataset.g === libUI.genre));
      el.querySelectorAll('.lib-opts .chip').forEach((c) => c.classList.toggle('on', +c.dataset.l === libUI.level));
      $('#lib-sort', el).value = libUI.sort;
      if (libUI.genre === 'lessons') {
        const keys = allSongKeys().filter((k) => !item(k).hidden && songOpen(k));
        body.innerHTML = `<div class="songlist">${keys.map((k) => songCard(item(k), false)).join('')}</div>`;
        bindSongCards(body, { from: 'home' });
        return;
      }
      const q = libUI.q.trim().toLowerCase();
      let list = all.filter((e) =>
        (libUI.genre === 'all' || e.genre === libUI.genre) &&
        (!libUI.level || (e.level || 2) === libUI.level) &&
        (!q || (e.title + ' ' + (e.artist || '')).toLowerCase().includes(q)));
      const fits = new Map(list.map((e) => [e.id, fit(e, known)]));
      if (libUI.onlyKnown) list = list.filter((e) => fits.get(e.id).missing.length === 0);
      const score = (e) => fits.get(e.id).missing.length * 3 + (e.level || 2) + (e.user ? -10 : 0);
      list.sort(libUI.sort === 'az' ? (a, b) => a.title.localeCompare(b.title) : libUI.sort === 'easy' ? (a, b) => (a.level || 2) - (b.level || 2) || a.title.localeCompare(b.title) : (a, b) => score(a) - score(b) || a.title.localeCompare(b.title));
      let html = '';
      if (!q && libUI.genre === 'all' && !libUI.onlyKnown && !libUI.level && libUI.sort === 'rec') {
        const ready = list.filter((e) => fits.get(e.id).missing.length === 0).slice(0, 8);
        const one = list.filter((e) => fits.get(e.id).missing.length === 1);
        // which single chord unlocks the most songs?
        const counts = {};
        one.forEach((e) => fits.get(e.id).missing.forEach((id) => (counts[id] = (counts[id] || 0) + 1)));
        const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        if (ready.length) html += `<h2 class="sec">🎯 Prontas para você <span>${list.filter((e) => fits.get(e.id).missing.length === 0).length}</span></h2><div class="lib-list">${ready.map(row).join('')}</div>`;
        if (top) html += `<div class="tipbox">💡 Aprendendo só o acorde <b>${KH.triadName(top[0])}</b> você libera mais <b>${top[1]} músicas</b>. <button class="btn small" id="lib-learn" data-c="${KH.triadName(top[0])}">Ver no Laboratório</button></div>`;
        html += `<h2 class="sec">Todas as músicas <span>${list.length}</span></h2>`;
      }
      html += `<div class="lib-list">${list.slice(0, libUI.limit).map(row).join('')}</div>`;
      if (list.length > libUI.limit) html += `<button class="btn more" id="lib-more">Mostrar mais (${list.length - libUI.limit})</button>`;
      if (!list.length) html += '<p class="sub">Nada encontrado. Que tal colar a cifra dessa música? ➕</p>';
      body.innerHTML = html;
      body.querySelectorAll('.lib-row').forEach((b) => (b.onclick = () => show('song', { id: b.dataset.id })));
      const more = $('#lib-more', body);
      if (more) more.onclick = () => ((libUI.limit += 120), render());
      const lr = $('#lib-learn', body);
      if (lr) lr.onclick = () => show('lab', { chord: lr.dataset.c });
    };
    $('#lib-q', el).oninput = (e) => ((libUI.q = e.target.value), (libUI.limit = 60), render());
    el.querySelectorAll('#lib-genres .chip').forEach((c) => (c.onclick = () => ((libUI.genre = c.dataset.g), (libUI.limit = 60), render())));
    el.querySelectorAll('.lib-opts .chip').forEach((c) => (c.onclick = () => ((libUI.level = +c.dataset.l), render())));
    $('#lib-known', el).onchange = (e) => ((libUI.onlyKnown = e.target.checked), render());
    $('#lib-sort', el).onchange = (e) => ((libUI.sort = e.target.value), render());
    $('#lib-import', el).onclick = () => show('import');
    render();
    setPads({ 3: () => show('home') });
  };

  // SONG: choose part, level and key
  screens.song = (el, { id }) => {
    const e = lib(id);
    if (!e) return show('songs');
    const known = knownIds();
    const f = fit(e, known);
    const easyK = KH.easyTranspose(e, 1);
    const setup = state.lastSetup[id] || { part: 'chords', level: Math.min(2, e.level || 1) === 1 ? 1 : 1, tr: f.missing.length === 0 ? f.k : easyK };
    let { part, level, tr } = setup;
    const render = () => {
      if (part === 'melody' && !e.melody) part = 'chords';
      const it = item(libKey(id, part, level, part === 'melody' ? 0 : tr));
      const pk = it.progKey;
      const p = songProg(pk);
      const tempo = state.settings.adaptive ? state.tempo[pk] || 0.8 : state.settings.speed;
      const chips = it.chords.map((c) => {
        const tid = KH.triadId(c);
        return `<button class="cchip ${known.has(tid) ? '' : 'unk'}" data-c="${c}" title="${known.has(tid) ? 'você já sabe' : 'acorde novo'}">${c}<small>${KH.chordName(c) || ''}</small></button>`;
      }).join('');
      const keyBtn = (k, label) => `<button class="chip ${tr === k ? 'on' : ''}" data-k="${k}">${label} <small>${KH.keyName(e, k)}</small></button>`;
      const levels = part === 'melody' ? KH.MELODY_LEVELS : KH.LEVELS;
      el.innerHTML = `
        <div class="page song-page">
          <button class="btn small ghost" id="sg-back">← Biblioteca</button>
          <div class="sg-head">
            <div class="sg-emoji">${GENRE_EMOJI[e.genre] || '🎵'}</div>
            <div><h1>${e.title}</h1><p class="sub">${[e.artist, e.year, KH.GENRES[e.genre], KH.STYLES[e.style] && 'ritmo ' + KH.STYLES[e.style].toLowerCase(), e.bpm + ' bpm'].filter(Boolean).join(' · ')}</p></div>
            ${e.user ? '<button class="btn small danger" id="sg-del">Apagar</button>' : ''}
          </div>
          ${e.melody ? `<div class="seg"><button class="chip ${part === 'chords' ? 'on' : ''}" data-p="chords">🎹 Acordes</button><button class="chip ${part === 'melody' ? 'on' : ''}" data-p="melody">🎶 Melodia</button></div>` : ''}
          <h3>Nível</h3>
          <div class="levels">${[1, 2, 3, 4].map((l) => {
            const lp = songProg(`lib:${id}:${part}:${l}`);
            return `<button class="lvl ${level === l ? 'on' : ''}" data-l="${l}"><b>${'●'.repeat(l)} ${levels[l].name}</b><span>${levels[l].desc}</span><em>${lp.stars ? '★'.repeat(lp.stars) : lp.waitDone ? '✓ treinado' : ''}</em></button>`;
          }).join('')}</div>
          ${part === 'chords' ? `<h3>Tom</h3>
          <div class="chips keys">
            ${keyBtn(0, 'Original')}
            ${easyK !== 0 ? keyBtn(easyK, 'Fácil (menos teclas pretas)') : ''}
            ${f.k !== 0 && f.k !== easyK ? keyBtn(f.k, 'Com os acordes que você sabe') : ''}
            <button class="chip" data-d="-1">−½ tom</button><button class="chip" data-d="1">+½ tom</button>
            ${![0, easyK, f.k].includes(tr) ? `<span class="chip on">${KH.keyName(e, tr)}</span>` : ''}
          </div>` : ''}
          <h3>Acordes desta versão <small>(clique para ouvir)</small></h3>
          <div class="sg-chords">${chips}</div>
          ${it.chords.some((c) => !known.has(KH.triadId(c))) ? '<p class="hint">Os acordes com borda laranja são novos para você. A mão fantasma mostra como tocar cada um.</p>' : ''}
          <div class="modes">
            <button class="mode" id="sg-wait"><div class="mi">🐢</div><b>Treino</b><span>A música espera você acertar cada acorde.</span>${p.waitDone ? '<em>✓ feito</em>' : ''}<small>Pad 1</small></button>
            <button class="mode hot" id="sg-play"><div class="mi">🔥</div><b>Jogar com a banda</b><span>No ritmo, valendo estrelas. Tempo: ${Math.round(tempo * 100)}%${state.settings.adaptive ? ' (sobe quando você vai bem)' : ''}.</span><em>${stars(p.stars || 0)}</em><small>Pad 2</small></button>
          </div>
        </div>`;
      const start = (mode) => {
        state.lastSetup[id] = { part, level, tr };
        save();
        show('game', { key: it.key, mode, from: 'songs' });
      };
      $('#sg-back', el).onclick = () => show('songs');
      $('#sg-wait', el).onclick = () => start('wait');
      $('#sg-play', el).onclick = () => start('play');
      const del = $('#sg-del', el);
      if (del) del.onclick = () => {
        if (!confirm('Apagar esta cifra?')) return;
        state.userSongs = state.userSongs.filter((x) => x.id !== id);
        KH.LIBRARY.splice(KH.LIBRARY.findIndex((x) => x.id === id), 1);
        resetLib();
        save();
        show('songs');
      };
      el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => ((part = b.dataset.p), render())));
      el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => ((level = +b.dataset.l), render())));
      el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => ((tr = +b.dataset.k), render())));
      el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => ((tr = ((tr + +b.dataset.d + 17) % 12) - 5), render())));
      el.querySelectorAll('.sg-chords .cchip').forEach((b) => (b.onclick = () => {
        const c = KH.parseChord(b.dataset.c);
        KH.Audio.play(KH.voice(KH.chordPcs(c, level), null), 1.1);
      }));
      setPads({ 0: () => start('wait'), 1: () => start('play'), 3: () => show('songs') });
    };
    render();
  };

  // IMPORT a cifra
  screens.import = (el) => {
    el.innerHTML = `
      <div class="page import">
        <button class="btn small ghost" id="im-back">← Biblioteca</button>
        <h1>➕ Colar uma cifra</h1>
        <p class="sub">Copie a cifra de qualquer site ou caderno (acordes na linha de cima, letra embaixo) e cole aqui. A letra aparece como karaokê enquanto você toca e fica só neste computador.</p>
        <div class="im-grid">
          <textarea id="im-text" placeholder="[Intro] G D Em C&#10;&#10;G              D&#10;Primeira linha da letra&#10;Em             C&#10;Segunda linha da letra"></textarea>
          <div class="im-side">
            <label>Título<input id="im-title"></label>
            <label>Artista<input id="im-artist"></label>
            <label>Ritmo<select id="im-style">${Object.entries(KH.STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
            <label>Andamento (bpm)<input id="im-bpm" type="number" value="90" min="40" max="200"></label>
            <label>Compasso<select id="im-meter"><option value="4">4/4 (a maioria)</option><option value="3">3/4 (valsa)</option></select></label>
            <label>Cada acorde dura<select id="im-per"><option value="1">1 compasso</option><option value="2">2 compassos</option><option value="0.5">meio compasso</option></select></label>
            <small>Dica: se a cifra tiver barras (| C G | Am F |), elas são respeitadas.</small>
          </div>
        </div>
        <div id="im-preview" class="im-preview"></div>
        <div class="home-actions"><button class="btn big primary" id="im-save" disabled>Salvar e tocar →</button></div>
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
      $('#im-save', el).disabled = !parsed;
      if (!$('#im-text', el).value.trim()) return (box.innerHTML = '');
      if (!parsed) return (box.innerHTML = `<p class="bad">${res.warnings.join(' ')}</p>`);
      if (!$('#im-title', el).value && parsed.title !== 'Minha música') $('#im-title', el).placeholder = parsed.title;
      box.innerHTML = `<b>${parsed.title}</b>${parsed.artist ? ' · ' + parsed.artist : ''} · tom ${parsed.key} · ${res.stats.bars} compassos · ${res.stats.lines} linhas de letra<div class="sg-chords">${chordChips(res.stats.chords)}</div>`;
    };
    el.querySelectorAll('textarea, input, select').forEach((x) => (x.oninput = x.onchange = preview));
    $('#im-back', el).onclick = () => show('songs');
    $('#im-save', el).onclick = () => {
      preview();
      if (!parsed) return;
      state.userSongs.push(parsed);
      KH.addSongs([parsed]);
      resetLib();
      save();
      toast('Cifra salva na sua biblioteca! 📝');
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
        <h1>🎸 Jam</h1>
        <p class="sub">A banda repete a progressão e você improvisa. Não existe nota errada: as teclas destacadas são as que combinam com o tom. Sem pontos, só música.</p>
        <div class="jam-ctl">
          <label>Progressão<select id="j-prog">${JAMS.map((j, i) => `<option value="${i}">${j.name}</option>`).join('')}</select></label>
          <label>Tom<select id="j-key">${[...Array(12)].map((_, k) => `<option value="${k - 5}">${k - 5 === 0 ? 'original' : (k - 5 > 0 ? '+' : '') + (k - 5)}</option>`).join('')}</select></label>
          <label>Ritmo<select id="j-style">${Object.entries(KH.STYLES).filter(([k]) => k !== 'waltz').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
          <label>Andamento <b id="j-bpmv">${jamUI.bpm}</b><input type="range" id="j-bpm" min="60" max="140" value="${jamUI.bpm}"></label>
        </div>
        <div class="jam-now"><div><small>agora</small><b id="j-now">–</b></div><div class="next"><small>depois</small><b id="j-next">–</b></div><div class="scale" id="j-scale"></div></div>
        <div id="j-kb" class="kb-wrap tall"></div>
        <div class="home-actions">
          <button class="btn big primary" id="j-play">▶ Começar</button>
          <button class="btn big" id="j-rec">⏺ Gravar</button>
          <button class="btn big" id="j-listen" disabled>▶ Ouvir gravação</button>
        </div>
      </div>`;
    $('#j-prog', el).value = jamUI.i;
    $('#j-key', el).value = jamUI.k;
    $('#j-style', el).value = jamUI.style;
    const kb = makeKeyboard($('#j-kb', el));
    let running = false;
    let raf = 0;
    let start = 0;
    let fired = -1;
    let loopN = 0;
    let arr = null;
    let entry = null;
    let recording = false;
    let rec = [];
    let recStart = 0;
    let lastTake = null;
    const build = () => {
      const j = JAMS[jamUI.i];
      entry = { id: 'jam', title: j.name, key: j.key, style: jamUI.style, bpm: jamUI.bpm, meter: 4, sections: { A: j.prog }, form: 'A' };
      arr = KH.arrangeSong(entry, { part: 'chords', level: 1, transpose: jamUI.k });
      const tonic = (KH.notePc(j.key.replace(/m$/, '')) + jamUI.k + 12) % 12;
      const minor = /m$/.test(j.key);
      const iv = j.blues ? [0, 3, 5, 6, 7, 10] : minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
      const pcs = iv.map((x) => (tonic + x) % 12);
      const scale = [];
      for (let m = KH.KEY_LOW; m <= KH.KEY_HIGH; m++) if (pcs.includes(m % 12)) scale.push(m);
      $('#j-scale', el).innerHTML = `Notas que combinam (${j.blues ? 'escala blues' : minor ? 'pentatônica menor' : 'pentatônica maior'}): <b>${pcs.map((p) => KH.NAMES[p]).join(' ')}</b>`;
      return scale;
    };
    let scale = build();
    const chordAt = (beat) => {
      const ev = arr.song.events.filter((e) => e.t <= beat + 1e-6).pop() || arr.song.events[0];
      return ev;
    };
    const tick = () => {
      if (!running) return;
      const spb = 60 / jamUI.bpm;
      const len = arr.song.length;
      const now = (performance.now() - start) / 1000 / spb; // beats since start
      const n = Math.floor(now / len);
      const beat = now - n * len;
      if (n !== loopN) {
        loopN = n;
        fired = -1;
      }
      const B = arr.song.backing;
      for (let i = fired + 1; i < B.length && B[i].t <= beat; i++) {
        fired = i;
        KH.fireBacking(B[i], (B[i].dur || 0.5) * spb);
      }
      const cur = chordAt(beat);
      const nx = arr.song.events.find((e) => e.t > beat + 1e-6) || arr.song.events[0];
      if ($('#j-now', el).textContent !== cur.label) {
        $('#j-now', el).innerHTML = chordHtml(cur.label);
        $('#j-next', el).innerHTML = chordHtml(nx.label);
        kb.set({ keys: cur.notes, keys2: scale, hands: [] });
      }
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      $('#j-play', el).textContent = '▶ Começar';
      if (recording) toggleRec();
    };
    const play = () => {
      if (running) return stop();
      KH.Audio.init();
      scale = build();
      running = true;
      start = performance.now() + 60;
      fired = -1;
      loopN = 0;
      $('#j-play', el).textContent = '■ Parar';
      tick();
    };
    const toggleRec = () => {
      recording = !recording;
      $('#j-rec', el).textContent = recording ? '⏹ Parar gravação' : '⏺ Gravar';
      $('#j-rec', el).classList.toggle('rec', recording);
      if (recording) {
        if (!running) play();
        rec = [];
        recStart = performance.now();
      } else {
        const dur = (performance.now() - recStart) / 1000;
        const spb = 60 / jamUI.bpm;
        // the band part for the recorded span, aligned to the loop
        const offset = ((recStart - start) / 1000 / spb) % arr.song.length;
        const backing = [];
        for (let lp = 0; lp * arr.song.length < dur / spb + offset + 1; lp++)
          for (const b of arr.song.backing) {
            const t = b.t + lp * arr.song.length - offset;
            if (t >= 0 && t * spb <= dur) backing.push({ ...b, t });
          }
        lastTake = { r: { rec, spb }, it: { song: { backing } } };
        $('#j-listen', el).disabled = !rec.length;
      }
    };
    onInput((ev) => {
      if (ev.type !== 'noteon' && ev.type !== 'noteoff') return;
      kb.pressed(KH.Input.heldNotes());
      if (recording) rec.push({ t: (performance.now() - recStart) / 1000, note: ev.note, vel: ev.vel || 100, off: ev.type === 'noteoff' });
    });
    $('#j-play', el).onclick = play;
    $('#j-rec', el).onclick = toggleRec;
    $('#j-listen', el).onclick = () => {
      if (!lastTake) return;
      stop();
      playTake(lastTake.r, lastTake.it);
    };
    const restart = () => {
      const was = running;
      if (was) stop();
      scale = build();
      kb.set({ keys: arr.song.events[0].notes, keys2: scale, hands: [] });
      if (was) play();
    };
    $('#j-prog', el).onchange = (e) => {
      jamUI.i = +e.target.value;
      jamUI.style = JAMS[jamUI.i].style || 'pop';
      $('#j-style', el).value = jamUI.style;
      restart();
    };
    $('#j-key', el).onchange = (e) => ((jamUI.k = +e.target.value), restart());
    $('#j-style', el).onchange = (e) => ((jamUI.style = e.target.value), restart());
    $('#j-bpm', el).oninput = (e) => {
      jamUI.bpm = +e.target.value;
      $('#j-bpmv', el).textContent = jamUI.bpm;
    };
    $('#j-bpm', el).onchange = restart;
    kb.set({ keys: arr.song.events[0].notes, keys2: scale, hands: [] });
    cleanup.push(() => {
      stop();
      stopTake && stopTake();
    });
    setPads({ 0: play, 1: toggleRec, 3: () => show('home') });
  };

  // CHORD LAB
  screens.lab = (el, arg) => {
    const roots = KH.NAMES;
    const types = ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', '6', 'm6', 'add9'];
    el.innerHTML = `
      <div class="page lab">
        <h1>🧪 Laboratório de Acordes</h1>
        <p class="sub">Toque qualquer coisa no seu MPK Mini e o laboratório diz o que é e <b>por quê</b>. Ou escolha um acorde abaixo para ver como ele é montado e como posicionar a mão.</p>
        <div class="lab-detect">
          <div class="big-name" id="l-name">Toque algumas teclas…</div>
          <div class="l-full" id="l-full"></div>
          <div class="l-detail" id="l-detail">Tente C + E + G (Dó, Mi, Sol)</div>
          <div class="l-notes" id="l-notes"></div>
        </div>
        <div id="l-kb" class="kb-wrap tall"></div>
        <div class="builder">
          <div><label>Tônica</label><div class="chips" id="l-roots">${roots.map((r, i) => `<button class="chip" data-r="${i}">${r} <small>${KH.SOLFEGE[i]}</small></button>`).join('')}</div></div>
          <div><label>Tipo</label><div class="chips" id="l-types">${types.map((t) => `<button class="chip" data-t="${t}">${t === '' ? 'maior' : t === 'm' ? 'm <small>menor</small>' : t + ' <small>' + KH.CHORD_TYPES[t].short + '</small>'}</button>`).join('')}</div></div>
          <div class="l-explain" id="l-explain"></div>
        </div>
        <div class="cheat">
          <h3>Cola: como os acordes funcionam</h3>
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
        </div>
      </div>`;
    const kb = makeKeyboard($('#l-kb', el));
    kb.set({});
    let root = 0;
    let type = '';
    const showBuilt = () => {
      el.querySelectorAll('#l-roots .chip').forEach((c) => c.classList.toggle('on', +c.dataset.r === root));
      el.querySelectorAll('#l-types .chip').forEach((c) => c.classList.toggle('on', c.dataset.t === type));
      const t = KH.CHORD_TYPES[type];
      let base = 60 + root;
      if (base + t.iv[t.iv.length - 1] > KH.KEY_HIGH) base -= 12;
      const c = KH.chord(base, type);
      const hands = KH.fingerChord(c.notes);
      kb.set({ keys: c.notes, hands });
      const fingerTxt = hands.length
        ? Object.entries(hands[0].fingers).sort((a, b) => a[1] - b[1]).map(([f, m]) => `${KH.noteName(m)} = dedo ${f} (${KH.FINGER_NAMES[f]})`).join(' · ')
        : '';
      $('#l-explain', el).innerHTML = `<b>${c.label}</b> <span class="cname">${KH.chordName(c.label)}</span> = ${c.notes.map((m) => KH.noteName(m) + ' (' + KH.solfege(m) + ')').join(' · ')}<br>Fórmula: <b>${t.formula}</b> · Sensação: <i>${t.feel}</i>
        <div class="steps">${c.notes.map((m, i) => `<span>${KH.noteName(m)} <small>${i === 0 ? 'tônica' : '+' + (m - c.notes[0]) + ' · ' + KH.INTERVALS[(m - c.notes[0]) % 12]}</small></span>`).join('')}</div>
        ${fingerTxt ? `<div class="fingers-txt">✋ Mão direita: ${fingerTxt}</div>` : ''}`;
      KH.Audio.play(c.notes, 1.2);
    };
    el.querySelectorAll('#l-roots .chip').forEach((c) => (c.onclick = () => { root = +c.dataset.r; showBuilt(); }));
    el.querySelectorAll('#l-types .chip').forEach((c) => (c.onclick = () => { type = c.dataset.t; showBuilt(); }));
    onInput((ev) => {
      if (ev.type !== 'noteon' && ev.type !== 'noteoff') return;
      const held = KH.Input.heldNotes().sort((a, b) => a - b);
      kb.pressed(held);
      const d = KH.detect(held);
      if (!d) return;
      $('#l-name', el).textContent = d.name;
      $('#l-full', el).textContent = d.full && d.full !== d.name ? d.full : '';
      $('#l-detail', el).textContent = d.detail + (d.feel ? ' · ' + d.feel : '');
      if (held.length >= 2) {
        const r = d.root != null ? d.root : mod12(held[0]);
        $('#l-notes', el).innerHTML = [...new Set(held.map(mod12))]
          .sort((a, b) => mod12(a - r) - mod12(b - r))
          .map((pc) => `<span style="--hue:${KH.pcHue(pc)}">${KH.NAMES[pc]}<small>${pc === r ? 'tônica' : '+' + mod12(pc - r) + ' ' + KH.INTERVALS[mod12(pc - r)].split(' (')[0]}</small></span>`)
          .join('');
      } else $('#l-notes', el).innerHTML = '';
    });
    if (arg && arg.chord) {
      const c = KH.parseChord(arg.chord);
      if (c && c.root != null) {
        root = c.root;
        type = c.third === 3 ? (c.fifth === 6 ? 'dim' : 'm') : '';
        showBuilt();
      }
    }
    setPads({ 3: () => show('home') });
  };

  // SETTINGS
  screens.settings = (el) => {
    const S = state.settings;
    const I = KH.Input;
    el.innerHTML = `
      <div class="page settings">
        <h1>⚙️ Ajustes</h1>
        <div class="set">
          <label>Entrada MIDI</label>
          <select id="s-dev"><option value="all">Todas as entradas</option>${I.devices.map((d) => `<option value="${d.id}" ${S.device === d.id ? 'selected' : ''}>${d.name}</option>`).join('')}</select>
          <small>${I.status === 'connected' ? 'Encontrado: ' + I.devices.map((d) => d.name).join(', ') : 'Nenhum dispositivo ainda. Conecte o MPK Mini via USB: ele aparece automaticamente.'}</small>
        </div>
        <div class="set"><label>Volume</label><input type="range" id="s-vol" min="0" max="1" step="0.01" value="${S.volume}"><small>O Knob 1 do MPK também controla o volume.</small></div>
        <div class="set"><label>Velocidade do modo Jogar (quando o tempo adaptativo está desligado)</label>
          <select id="s-speed">${[[0.6, 'Lenta (60%)'], [0.8, 'Tranquila (80%)'], [1, 'Normal (100%)'], [1.15, 'Rápida (115%)']].map(([v, t]) => `<option value="${v}" ${S.speed == v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="set"><label><input type="checkbox" id="s-adapt" ${S.adaptive !== false ? 'checked' : ''}> Tempo adaptativo: as músicas da biblioteca começam em 80% e aceleram quando você vai bem</label></div>
        <div class="set"><label><input type="checkbox" id="s-band" ${S.band !== false ? 'checked' : ''}> Banda de apoio (bateria, baixo e melodia cantada)</label></div>
        <div class="set"><label><input type="checkbox" id="s-met" ${S.metronome ? 'checked' : ''}> Metrônomo (nas músicas sem bateria)</label></div>
        <div class="set"><label><input type="checkbox" id="s-lab" ${S.labels ? 'checked' : ''}> Mostrar nomes das notas nas teclas e nas notas</label></div>
        <div class="set"><label><input type="checkbox" id="s-hands" ${S.hands !== false ? 'checked' : ''}> Mostrar mãos fantasmas (posição da mão e dedos)</label></div>
        <div class="set"><label>Ajuste de tempo: <b id="s-offv">${S.offsetMs} ms</b></label><input type="range" id="s-off" min="-150" max="150" step="5" value="${S.offsetMs}"><small>Se seus acertos sempre parecem "atrasados", mova para a direita.</small></div>
        <div class="set"><label><input type="checkbox" id="s-unl" ${S.unlockAll ? 'checked' : ''}> Liberar todas as lições</label></div>
        <div class="set"><button class="btn danger" id="s-reset">Apagar todo o progresso</button></div>
      </div>`;
    $('#s-dev', el).onchange = (e) => { S.device = I.selectedId = e.target.value; save(); };
    $('#s-vol', el).oninput = (e) => { S.volume = +e.target.value; KH.Audio.setVolume(S.volume); save(); };
    $('#s-speed', el).onchange = (e) => { S.speed = +e.target.value; save(); };
    $('#s-adapt', el).onchange = (e) => { S.adaptive = e.target.checked; save(); };
    $('#s-band', el).onchange = (e) => { S.band = e.target.checked; save(); };
    $('#s-met', el).onchange = (e) => { S.metronome = e.target.checked; save(); };
    $('#s-lab', el).onchange = (e) => { S.labels = e.target.checked; save(); };
    $('#s-hands', el).onchange = (e) => { S.hands = e.target.checked; save(); };
    $('#s-off', el).oninput = (e) => { S.offsetMs = +e.target.value; $('#s-offv', el).textContent = S.offsetMs + ' ms'; save(); };
    $('#s-unl', el).onchange = (e) => { S.unlockAll = e.target.checked; save(); };
    $('#s-reset', el).onclick = () => {
      if (confirm('Apagar todo o progresso das lições e estrelas?')) {
        state.progress = {};
        state.songs = {};
        state.tempo = {};
        state.learned = [];
        state.daily = null;
        state.streak = { count: 0, last: null };
        save();
        toast('Progresso apagado.');
      }
    };
    setPads({ 3: () => show('home') });
  };

  // ---------- boot ----------
  function boot() {
    KH.Audio.volume = state.settings.volume;
    KH.Input.selectedId = state.settings.device || 'all';
    KH.Input.bindComputerKeyboard();
    $('#nav-home').onclick = () => show('home');
    $('#nav-map').onclick = () => show('map');
    $('#nav-songs').onclick = () => show('songs');
    $('#nav-jam').onclick = () => show('jam');
    $('#nav-lab').onclick = () => show('lab');
    $('#nav-set').onclick = () => show('settings');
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
  document.addEventListener('DOMContentLoaded', boot);
})();
