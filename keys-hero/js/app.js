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
    { progress: {}, settings: { volume: 0.7, metronome: true, labels: true, speed: 1, offsetMs: 0, unlockAll: false, device: 'all' } },
    load()
  );
  state.settings = Object.assign({ volume: 0.7, metronome: true, labels: true, speed: 1, offsetMs: 0, unlockAll: false, device: 'all' }, state.settings);
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) {}
  };

  const lessonDone = (id) => {
    const p = state.progress[id];
    return !!(p && (p.waitDone || p.stars > 0));
  };
  const unlocked = (i) => state.settings.unlockAll || i === 0 || lessonDone(KH.LESSONS[i - 1].id);
  const totalStars = () => Object.values(state.progress).reduce((s, p) => s + (p.stars || 0), 0);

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
    container.appendChild(el);

    let targets = new Set();
    let secondary = new Set();
    const api = {
      set({ keys: t = [], keys2 = [], fingers = {}, labels = true } = {}) {
        targets = new Set(t);
        secondary = new Set(keys2);
        for (const [m, o] of keys) {
          o.k.classList.toggle('target', targets.has(m));
          o.k.classList.toggle('second', secondary.has(m));
          const show = labels && (targets.has(m) || m % 12 === 0);
          o.lab.textContent = show ? KH.noteName(m) : '';
          o.fin.textContent = fingers[m] || '';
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
    let txt = 'Connecting…';
    if (I.status === 'connected') {
      cls = 'ok';
      txt = '🎹 ' + I.deviceLabel();
    } else if (I.status === 'nodevice') txt = 'No MIDI keyboard found: plug in your MPK Mini';
    else if (I.status === 'unsupported') {
      cls = 'bad';
      txt = 'This browser has no MIDI: use Google Chrome';
    } else if (I.status === 'denied') {
      cls = 'bad';
      txt = 'MIDI permission denied: allow MIDI access and restart';
    } else if (I.status === 'error') {
      cls = 'bad';
      txt = 'MIDI could not start: replug the MPK Mini and reopen the app';
    } else if (I.status === 'idle') txt = 'Click anywhere to connect';
    s.className = 'pill ' + cls;
    s.textContent = txt;
    if (current === 'settings') screens.settings($('#screen-settings'));
  }

  let octaveHintShown = false;
  function checkOctaveHint(m) {
    if (octaveHintShown) return;
    if (m < KH.KEY_LOW - 6 || m > KH.KEY_HIGH + 6) {
      octaveHintShown = true;
      toast('Your MPK Mini is in a different octave. That\'s fine, any octave counts! Press both Octave buttons together to reset it.');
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
    el.innerHTML = `
      <div class="hero">
        <div class="logo-big">KEYS<span>HERO</span></div>
        <p class="tag">Learn keyboard & chords with your <b>AKAI MPK Mini</b>: one small level at a time.</p>
        <div class="home-actions">
          <button class="btn big primary" id="go-continue">▶ ${allDone ? 'Replay lessons' : lessonDone(KH.LESSONS[0].id) ? 'Continue: ' + next.title : 'Start lesson 1'}</button>
          <button class="btn big" id="go-map">🗺️ All lessons</button>
          <button class="btn big" id="go-lab">🧪 Chord Lab</button>
        </div>
        <div class="stat-row">
          <div class="stat"><b>${KH.LESSONS.filter((l) => lessonDone(l.id)).length}/${KH.LESSONS.length}</b><span>lessons</span></div>
          <div class="stat"><b>${totalStars()}</b><span>stars ★</span></div>
        </div>
        <div class="how">
          <div><b>1 · Learn</b><br>Short explanation, listen, try it on your keys</div>
          <div><b>2 · Practice</b><br>Falling notes wait for you, no stress</div>
          <div><b>3 · Play</b><br>Real time, combos & ⭐ stars</div>
        </div>
        <p class="hint">MPK pads: <b>Pad 1</b> = start / next · <b>Pad 2</b> = listen · <b>Pad 3</b> = pause · <b>Pad 4</b> = back · <b>Knob 1</b> = volume<br>
        No keyboard plugged in? Use your computer keys <kbd>A</kbd> <kbd>W</kbd> <kbd>S</kbd> <kbd>E</kbd> <kbd>D</kbd> <kbd>F</kbd> … <kbd>K</kbd> (Z / X shift the octave).</p>
      </div>`;
    const startNext = () => show('intro', allDone ? 0 : nextIdx);
    $('#go-continue', el).onclick = startNext;
    $('#go-map', el).onclick = () => show('map');
    $('#go-lab', el).onclick = () => show('lab');
    setPads({ 0: startNext, 3: () => show('map') });
  };

  // MAP
  screens.map = (el) => {
    let html = '<div class="page"><h1>Your journey</h1><p class="sub">Finish a lesson (Practice <i>or</i> Play) to unlock the next one. Earn stars in Play mode.</p>';
    let w = 0;
    KH.LESSONS.forEach((l, i) => {
      if (l.world !== w) {
        if (w) html += '</div>';
        w = l.world;
        const W = KH.WORLDS[w];
        html += `<h2 class="world" style="--wc:${W.color}">World ${w} · ${W.name}</h2><div class="cards">`;
      }
      const p = state.progress[l.id] || {};
      const open = unlocked(i);
      html += `<button class="card ${open ? '' : 'locked'} ${lessonDone(l.id) ? 'done' : ''}" data-i="${i}" ${open ? '' : 'disabled'} style="--wc:${KH.WORLDS[w].color}">
          <div class="emoji">${open ? l.emoji : '🔒'}</div>
          <div class="num">Lesson ${i + 1}</div>
          <div class="title">${l.title}</div>
          <div class="goal">${l.goal}</div>
          <div class="stars">${stars(p.stars || 0)}</div>
        </button>`;
    });
    html += '</div></div>';
    el.innerHTML = html;
    el.querySelectorAll('.card').forEach((c) => (c.onclick = () => show('intro', +c.dataset.i)));
    setPads({ 3: () => show('home') });
  };

  // INTRO (slides)
  screens.intro = (el, idx) => {
    const lesson = KH.LESSONS[idx];
    const slides = lesson.slides.concat([{ final: true }]);
    let s = 0;
    let kb = null;
    let tryStep = 0;
    let tryDone = false;

    el.innerHTML = `
      <div class="page slide-page">
        <div class="slide-top"><span class="crumb">Lesson ${idx + 1} · ${lesson.emoji} ${lesson.title}</span><button class="btn small ghost" id="skip">Skip to game ⏭</button></div>
        <div class="slide-card">
          <h1 id="s-title"></h1>
          <div id="s-text" class="s-text"></div>
          <div id="s-try" class="try"></div>
          <div id="s-detect" class="detect"></div>
          <div id="s-kb" class="kb-wrap"></div>
          <div id="s-modes" class="modes"></div>
        </div>
        <div class="slide-nav">
          <button class="btn" id="prev">← Back</button>
          <div id="dots" class="dots"></div>
          <button class="btn" id="listen">🔊 Listen</button>
          <button class="btn primary" id="next">Next →</button>
        </div>
      </div>`;
    kb = makeKeyboard($('#s-kb', el));

    const playSlide = () => {
      const sl = slides[s];
      if (sl.demo) {
        sl.demo.forEach((ch, i) => setTimeout(() => {
          KH.Audio.play(ch, 0.9);
          kb.set({ keys: ch });
        }, i * 1000));
        setTimeout(() => kb.set({ keys: sl.keys || [], keys2: sl.keys2, fingers: sl.fingers }), sl.demo.length * 1000 + 100);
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
          const name = st.notes.length > 2 ? KH.detect(st.notes).name : st.notes.map(KH.noteName).join(' ');
          const cls = i < tryStep || tryDone ? 'ok' : i === tryStep ? 'now' : '';
          return `<span class="step ${cls}">${i < tryStep || tryDone ? '✓ ' : ''}${name}</span>`;
        })
        .join('<span class="arrow">→</span>');
      if (tryDone) box.innerHTML += '<div class="great">Nailed it! 🎉</div>';
      const cur = sl.tryIt[Math.min(tryStep, sl.tryIt.length - 1)];
      kb.set({ keys: cur.notes, fingers: sl.fingers || {} });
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
      if (sl.final) {
        const p = state.progress[lesson.id] || {};
        $('#s-title', el).textContent = 'Ready to play?';
        $('#s-text', el).innerHTML = `<b>Goal:</b> ${lesson.goal}. Pick a mode:`;
        $('#s-try', el).innerHTML = '';
        $('#s-kb', el).style.display = 'none';
        $('#listen', el).style.visibility = 'hidden';
        $('#next', el).style.visibility = 'hidden';
        $('#s-modes', el).innerHTML = `
          <button class="mode" id="m-wait"><div class="mi">🐢</div><b>Practice</b><span>Notes wait until you play them. Learn the moves without pressure.</span>${p.waitDone ? '<em>✓ done</em>' : ''}<small>Pad 1</small></button>
          <button class="mode hot" id="m-play"><div class="mi">🔥</div><b>Play</b><span>Real time with the beat. Hit the notes on the line for combos & stars.</span><em>${stars(p.stars || 0)}</em><small>Pad 2</small></button>`;
        $('#m-wait', el).onclick = () => show('game', { idx, mode: 'wait' });
        $('#m-play', el).onclick = () => show('game', { idx, mode: 'play' });
        setPads({ 0: () => show('game', { idx, mode: 'wait' }), 1: () => show('game', { idx, mode: 'play' }), 3: back });
        return;
      }
      $('#s-kb', el).style.display = '';
      $('#listen', el).style.visibility = sl.play || sl.keys || sl.demo || sl.tryIt ? 'visible' : 'hidden';
      $('#next', el).style.visibility = 'visible';
      $('#s-title', el).textContent = sl.title;
      $('#s-text', el).innerHTML = sl.text;
      kb.set({ keys: sl.keys || [], keys2: sl.keys2 || [], fingers: sl.fingers || {} });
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
      $('#s-detect', el).innerHTML = d ? `You're playing: <b>${d.name}</b> <span>${d.detail}</span>` : '';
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
  screens.game = (el, { idx, mode }) => {
    const lesson = KH.LESSONS[idx];
    el.innerHTML = `
      <div class="hud">
        <button class="btn small ghost" id="g-back">✕</button>
        <div class="h-title">${lesson.emoji} ${lesson.title} <span class="tagm ${mode}">${mode === 'wait' ? 'PRACTICE' : 'PLAY'}</span></div>
        <div class="h-next">Next: <b id="g-next">–</b></div>
        <div class="h-score"><b id="g-score">0</b><span>score</span></div>
        <div class="h-combo"><b id="g-combo">0</b><span>combo <i id="g-mult">x1</i></span></div>
        <button class="btn small ghost" id="g-pause">❚❚</button>
        <div class="h-prog"><i id="g-prog"></i></div>
      </div>
      <div class="detect game-detect" id="g-detect"></div>
      <canvas id="g-canvas"></canvas>`;
    const canvas = $('#g-canvas', el);
    const last = {};
    const setText = (id, v) => {
      if (last[id] !== v) {
        last[id] = v;
        $('#' + id, el).textContent = v;
      }
    };
    requestAnimationFrame(() => {
      game = new KH.Game(canvas, lesson, mode, state.settings, {
        onHud(h) {
          setText('g-score', h.score.toLocaleString());
          setText('g-combo', String(h.combo));
          setText('g-mult', 'x' + h.mult);
          const nx = h.next ? h.next.label || h.next.notes.map(KH.noteName).join(' ') : '🎉';
          setText('g-next', nx);
          const pw = Math.round(h.progress * 100) + '%';
          if (last.prog !== pw) {
            last.prog = pw;
            $('#g-prog', el).style.width = pw;
          }
        },
        onEnd(r) {
          show('results', { idx, mode, r });
        },
      });
      game.start();
      KH.currentGame = game;
    });
    const pause = () => game && game.togglePause();
    const quit = () => show('intro', idx);
    $('#g-pause', el).onclick = pause;
    $('#g-back', el).onclick = quit;
    const key = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        pause();
      }
      if (e.key === 'Escape') quit();
    };
    window.addEventListener('keydown', key);
    onInput((ev) => {
      if (ev.type === 'noteon' || ev.type === 'noteoff') {
        const d = KH.detect(KH.Input.heldNotes());
        $('#g-detect', el).innerHTML = d ? `<b>${d.name}</b>` : '';
      }
    });
    setPads({ 2: pause, 1: () => game && game.nextPending() && KH.Audio.play(game.nextPending().notes, 0.8), 3: quit });
    cleanup.push(() => {
      window.removeEventListener('keydown', key);
      if (game) game.destroy();
      game = null;
    });
  };

  // RESULTS
  screens.results = (el, { idx, mode, r }) => {
    const lesson = KH.LESSONS[idx];
    const p = (state.progress[lesson.id] = state.progress[lesson.id] || {});
    let newBest = false;
    if (mode === 'wait') p.waitDone = true;
    else {
      if (r.score > (p.best || 0)) {
        p.best = r.score;
        newBest = true;
      }
      p.stars = Math.max(p.stars || 0, r.stars);
    }
    save();
    const passed = mode === 'wait' || r.stars > 0;
    if (passed) KH.Audio.sparkle();
    const hasNext = idx < KH.LESSONS.length - 1;
    const msg =
      mode === 'wait'
        ? r.accuracy >= 90 ? 'Clean! Now try Play mode for stars ⭐' : 'Lesson complete! Repeat it once more or try Play mode.'
        : r.stars === 3 ? 'LEGENDARY! 🔥' : r.stars === 2 ? 'Great job! One more run for 3 stars?' : r.stars === 1 ? 'You passed! Keep going!' : 'So close! Try Practice mode first, or lower the speed in Settings.';
    el.innerHTML = `
      <div class="page results">
        <div class="r-emoji">${passed ? (r.stars === 3 ? '🏆' : '🎉') : '💪'}</div>
        <h1>${lesson.title}</h1>
        ${mode === 'play' ? `<div class="r-stars">${stars(r.stars)}</div>` : '<div class="r-stars">✓ Practice complete</div>'}
        <p class="sub">${msg}</p>
        <div class="stat-row">
          ${mode === 'play' ? `<div class="stat"><b>${r.score.toLocaleString()}</b><span>score${newBest ? ' · NEW BEST' : ''}</span></div>` : ''}
          <div class="stat"><b>${r.accuracy}%</b><span>accuracy</span></div>
          <div class="stat"><b>${r.maxCombo}</b><span>best combo</span></div>
        </div>
        ${mode === 'play' ? `<div class="grades"><span class="gp">Perfect ${r.counts.perfect}</span><span class="gg">Great ${r.counts.great}</span><span class="gd">Good ${r.counts.good}</span><span class="gm">Miss ${r.counts.miss}</span></div>` : `<div class="grades"><span class="gm">Wrong notes: ${r.counts.wrong}</span></div>`}
        <div class="home-actions">
          <button class="btn big" id="r-retry">↻ Again</button>
          ${mode === 'wait' ? '<button class="btn big primary" id="r-play">🔥 Play mode</button>' : ''}
          ${hasNext && lessonDone(lesson.id) ? '<button class="btn big primary" id="r-next">Next lesson →</button>' : ''}
          <button class="btn big ghost" id="r-map">🗺️ Lessons</button>
        </div>
      </div>`;
    const retry = () => show('game', { idx, mode });
    const nextL = () => show('intro', idx + 1);
    $('#r-retry', el).onclick = retry;
    $('#r-map', el).onclick = () => show('map');
    const rp = $('#r-play', el);
    if (rp) rp.onclick = () => show('game', { idx, mode: 'play' });
    const rn = $('#r-next', el);
    if (rn) rn.onclick = nextL;
    setPads({ 0: rn ? nextL : retry, 1: retry, 3: () => show('map') });
  };

  // CHORD LAB
  screens.lab = (el) => {
    const roots = KH.NAMES;
    const types = ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', '6', 'm6', 'add9'];
    el.innerHTML = `
      <div class="page lab">
        <h1>🧪 Chord Lab</h1>
        <p class="sub">Play anything on your MPK Mini and the lab will tell you what it is and <b>why</b>. Or pick a chord below to see how it's built.</p>
        <div class="lab-detect">
          <div class="big-name" id="l-name">Play some keys…</div>
          <div class="l-detail" id="l-detail">Try C + E + G</div>
          <div class="l-notes" id="l-notes"></div>
        </div>
        <div id="l-kb" class="kb-wrap tall"></div>
        <div class="builder">
          <div><label>Root</label><div class="chips" id="l-roots">${roots.map((r, i) => `<button class="chip" data-r="${i}">${r}</button>`).join('')}</div></div>
          <div><label>Type</label><div class="chips" id="l-types">${types.map((t) => `<button class="chip" data-t="${t}">${t === '' ? 'major' : t === 'm' ? 'minor' : t}</button>`).join('')}</div></div>
          <div class="l-explain" id="l-explain"></div>
        </div>
        <div class="cheat">
          <h3>Cheat sheet: how chords work</h3>
          <ul>
            <li><b>Half step</b> = the very next key (black or white). <b>Whole step</b> = 2 half steps.</li>
            <li><b>Triad</b> = play one, skip one, play one, skip one, play one.</li>
            <li><b>Major</b> = Root <b>+4 +3</b> half steps (happy). <b>Minor</b> = Root <b>+3 +4</b> (sad).</li>
            <li>In the key of C, the chords are: <b>C · Dm · Em · F · G · Am · Bdim</b> (I ii iii IV V vi vii°).</li>
            <li><b>Magic four</b> = I–V–vi–IV. In C: C G Am F. In G: G D Em C. In F: F C Dm B♭.</li>
            <li><b>Inversion</b> = same notes, different order. Use it so your hand moves as little as possible.</li>
            <li><b>7th chords</b> = add one more "skip" on top: 1-3-5-7.</li>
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
      kb.set({ keys: c.notes });
      $('#l-explain', el).innerHTML = `<b>${c.label}</b> (${t.name}) = ${c.notes.map(KH.noteName).join(' · ')}<br>Formula: <b>${t.formula}</b> · Feel: <i>${t.feel}</i>
        <div class="steps">${c.notes.map((m, i) => `<span>${KH.noteName(m)} <small>${i === 0 ? 'root' : '+' + (m - c.notes[0]) + ' · ' + KH.INTERVALS[(m - c.notes[0]) % 12]}</small></span>`).join('')}</div>`;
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
      $('#l-detail', el).textContent = d.detail + (d.feel ? ' · ' + d.feel : '');
      if (held.length >= 2) {
        const r = d.root != null ? d.root : mod12(held[0]);
        $('#l-notes', el).innerHTML = [...new Set(held.map(mod12))]
          .sort((a, b) => mod12(a - r) - mod12(b - r))
          .map((pc) => `<span style="--hue:${KH.pcHue(pc)}">${KH.NAMES[pc]}<small>${pc === r ? 'root' : '+' + mod12(pc - r) + ' ' + KH.INTERVALS[mod12(pc - r)].split(' (')[0]}</small></span>`)
          .join('');
      } else $('#l-notes', el).innerHTML = '';
    });
    setPads({ 3: () => show('home') });
  };

  // SETTINGS
  screens.settings = (el) => {
    const S = state.settings;
    const I = KH.Input;
    el.innerHTML = `
      <div class="page settings">
        <h1>⚙️ Settings</h1>
        <div class="set">
          <label>MIDI input</label>
          <select id="s-dev"><option value="all">All inputs</option>${I.devices.map((d) => `<option value="${d.id}" ${S.device === d.id ? 'selected' : ''}>${d.name}</option>`).join('')}</select>
          <small>${I.status === 'connected' ? 'Found: ' + I.devices.map((d) => d.name).join(', ') : 'No device yet. Plug in the MPK Mini with USB. It appears automatically.'}</small>
        </div>
        <div class="set"><label>Volume</label><input type="range" id="s-vol" min="0" max="1" step="0.01" value="${S.volume}"><small>MPK Knob 1 also controls volume.</small></div>
        <div class="set"><label>Play-mode speed</label>
          <select id="s-speed">${[[0.6, 'Slow (60%)'], [0.8, 'Relaxed (80%)'], [1, 'Normal (100%)'], [1.15, 'Fast (115%)']].map(([v, t]) => `<option value="${v}" ${S.speed == v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="set"><label><input type="checkbox" id="s-met" ${S.metronome ? 'checked' : ''}> Metronome click during songs</label></div>
        <div class="set"><label><input type="checkbox" id="s-lab" ${S.labels ? 'checked' : ''}> Show note names on keys & notes</label></div>
        <div class="set"><label>Timing offset: <b id="s-offv">${S.offsetMs} ms</b></label><input type="range" id="s-off" min="-150" max="150" step="5" value="${S.offsetMs}"><small>If your hits always feel "late", move this to the right.</small></div>
        <div class="set"><label><input type="checkbox" id="s-unl" ${S.unlockAll ? 'checked' : ''}> Unlock all lessons</label></div>
        <div class="set"><button class="btn danger" id="s-reset">Reset all progress</button></div>
      </div>`;
    $('#s-dev', el).onchange = (e) => { S.device = I.selectedId = e.target.value; save(); };
    $('#s-vol', el).oninput = (e) => { S.volume = +e.target.value; KH.Audio.setVolume(S.volume); save(); };
    $('#s-speed', el).onchange = (e) => { S.speed = +e.target.value; save(); };
    $('#s-met', el).onchange = (e) => { S.metronome = e.target.checked; save(); };
    $('#s-lab', el).onchange = (e) => { S.labels = e.target.checked; save(); };
    $('#s-off', el).oninput = (e) => { S.offsetMs = +e.target.value; $('#s-offv', el).textContent = S.offsetMs + ' ms'; save(); };
    $('#s-unl', el).onchange = (e) => { S.unlockAll = e.target.checked; save(); };
    $('#s-reset', el).onclick = () => {
      if (confirm('Reset all lesson progress and stars?')) {
        state.progress = {};
        save();
        toast('Progress reset.');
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
