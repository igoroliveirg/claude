// Memorizar — practice a small group of chords, then take them to a song.
(function () {
  const KH = window.KH;
  const R = KH.Recall;
  const { icon, escape: esc } = KH.ui;
  const chartCache = new WeakMap();
  const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
  const symbols = (pcs, chord) => pcs.map(pc =>
    chord.tones.find(tone => tone.pc === pc)?.symbol || KH.NAMES[pc]).join(' · ');
  const time = ms => ms == null ? '—' : (Math.max(ms, 100) / 1000).toFixed(1).replace('.', ',') + ' s';
  const today = () => Date.now();
  const pending = p => R.due(p, today());
  const byDate = p => !p ? 'Novo' : pending(p) ? 'Hoje' :
    p.due === R.day(today(), 1) ? 'Amanhã' : new Date(p.due).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  const blocked = () => document.querySelector('dialog[open], #midi-panel:popover-open');
  const presets = {
    auto: ['Automático', 'Revisões e acordes frequentes nas suas músicas'],
    triads: ['Maiores e menores', '24 tríades em todos os tons'],
    sevenths: ['Com sétima', '36 acordes com 7, maj7 e m7'],
    picked: ['Minha seleção', 'Escolha até oito acordes'],
  };

  function beginnerChart(song) {
    if (!chartCache.has(song)) {
      const symbols = [...new Set(KH.expandChart(song).segs.map(s => s.sym))];
      const simple = R.songDeck(symbols, 1, song.title);
      const intermediate = R.songDeck(symbols, 3, song.title);
      const used = [...new Set([...simple.ids, ...intermediate.ids])];
      chartCache.set(song, { ...simple, used });
    }
    return chartCache.get(song);
  }

  // Three screen-printed designs shared by the deck and the active cue.
  function print(id, style) {
    const motifs = [
      `<circle cx="92" cy="83" r="31" fill="#ff784f"/>
        <path d="M-5 130Q52 69 125 120V175H-5Z" fill="#ef4d34"/>
        ${Array.from({length: 11}, (_,i) => `<path d="M-8 ${109+i*5}C43 ${70+i*5} 64 ${158+i*5} 128 ${116+i*5}" stroke="#442033" stroke-width="2.5" fill="none"/>`).join('')}`,
      `<circle cx="39" cy="139" r="61" fill="#36244f"/>
        ${Array.from({length: 7}, (_,i) => `<circle cx="39" cy="139" r="${26+i*4.9}" fill="none" stroke="#635288" stroke-width="1.6"/>`).join('')}
        <circle cx="39" cy="139" r="20" fill="#ffb13d"/><circle cx="39" cy="139" r="4" fill="#37294a"/>
        <path fill="#ffe4ae" d="M93 71Q94 91 111 92Q95 93 93 112Q92 94 75 92Q92 91 93 71"/>`,
      `<path d="M0 99L120 74V173H0Z" fill="#ffb73e"/>
        ${Array.from({length: 11}, (_,i) => `<path d="M${-21+i*14} 170l46 -85" stroke="#be353c" stroke-width="5"/>`).join('')}
        <circle cx="105" cy="157" r="50" fill="#341d3e"/>
        <path fill="#fff2c6" d="M105 120Q107 145 125 147Q104 150 105 175Q102 150 84 147Q104 145 105 120Z"/>`,
    ];
    return `<span class="mem-print ink-${style}" aria-hidden="true">
      <svg viewBox="0 0 120 164" focusable="false">${motifs[style]}</svg>
      <b style="--chars:${id.length}">${esc(id)}</b></span>`;
  }
  const fan = ids => `<div class="mem-fan" data-count="${Math.min(3,ids.length)}" aria-hidden="true">${
    ids.slice(0, 3).map((id,i) => print(id,i)).join('')
  }</div>`;

  function guide(kb, c) {
    if (!c) return kb.set({});
    const hands = KH.fingerChord(c.notes);
    const fingers = {};
    for (const h of hands) for (const [finger,note] of Object.entries(h.fingers)) fingers[note] = finger;
    const names = Object.fromEntries(c.notes.map((m,i) => [m, c.tones[i].symbol]));
    kb.set({ keys: c.notes, fingers, hands, names });
  }
  function hear(chord) {
    KH.Audio.init();
    KH.Audio.play(chord.notes, 1.1);
  }
  const modelNotes = c => c.tones.map(tone =>
    `<span>${tone.symbol} <small>${tone.solfege}</small></span>`).join('');
  const instrument = () => `<div class="instrument mem-instrument">
    <div class="instrument-bar">
      <div class="mem-held" id="mem-held"></div>
      <div class="mem-map" id="mem-map"></div>
      <button class="btn small" id="mem-clear" disabled>Limpar</button>
    </div>
    <div class="kb-wrap" id="mem-kb"></div>
    <div class="mem-instructions" id="mem-instructions"></div>
  </div>`;

  KH.memoryScreen = function (el, arg = {}, env) {
    const { state, save, show, cleanup, makeKeyboard, onInput, setPads, subtitle, updateMemoryBadge, libAll, complete } = env;
    const $ = selector => el.querySelector(selector);
    const each = (selector, fn) => el.querySelectorAll(selector).forEach(fn);
    const profile = state.memory ||= { active: null };
    profile.deck ||= { kind: 'auto' };
    const progress = profile.progress ||= {};
    const session = profile.active;
    const origin = arg.origin;
    const deck = arg.deck || session?.deck || arg.round?.deck || profile.deck;
    const describe = id => R.chordFor(id, deck);
    const displayId = id => describe(id).symbol;
    const subset = ids => ({ kind: 'picked', ids, spellings: deck.spellings });
    const go = extra => show('memory', { deck: arg.deck, origin, ...extra });
    const overview = () => go({});
    const exit = () => origin ? show(origin.screen, origin.arg) : show('home');
    const view = arg.view;
    const back = view === 'study' ? () => go(arg.from || {}) : view ? overview : exit;
    const library = libAll();
    const usage = {};
    for (const e of library) {
      const chart = beginnerChart(e);
      for (const id of chart.used) usage[id] = (usage[id] || 0) + 1;
    }
    const resume = session && (!arg.deck || JSON.stringify(session.deck) === JSON.stringify(deck));
    const ids = resume ? session.cards : R.plan(deck, progress, usage);
    const title = deck.kind === 'song' ? deck.title : deck.kind === 'auto' ?
      ids.join() === R.essentials.join() ? 'Acordes essenciais' : 'Prática de hoje' :
      deck.kind === 'picked' && ids.length === 1 ? describe(ids[0]).name : presets[deck.kind][0];
    document.querySelector('#back').hidden = !view && !origin;
    function on(target, name, fn, capture = false) {
      target.addEventListener(name, fn, capture);
      cleanup.push(() => target.removeEventListener(name, fn, capture));
    }
    function shortcuts(fn) {
      on(window, 'keydown', e => {
        if (blocked() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat ||
            e.target.matches('input,select,textarea')) return;
        if (e.key === 'Escape') back();
        else if (!fn?.(e)) return;
        e.preventDefault();
      });
    }
    function start(selected = deck, cards = ids) {
      profile.active = { ...R.createRound(cards), deck: selected };
      save();
      go({ view: 'quiz', deck: origin ? selected : undefined });
    }
    function play() {
      if (resume) go({ view: 'quiz' });
      else if (session) replace(() => start());
      else start();
    }
    function matching(cards) {
      return library.filter(e => {
        const c = beginnerChart(e);
        return !c.simplified && c.ids.length && c.ids.every(id => cards.includes(id));
      }).sort((a,b) => Number(state.favorites.includes(b.id)) - Number(state.favorites.includes(a.id)) ||
        beginnerChart(b).ids.length - beginnerChart(a).ids.length || (a.bpm || 0) - (b.bpm || 0));
    }
    function songList(entries) {
      if (!entries.length) return '';
      return `<section class="mem-songs">
        <div class="section-head"><h2>Toque em uma música</h2>
          ${entries.length > 3 ? `<button class="btn small ghost" id="mem-all" aria-expanded="false" aria-controls="mem-grid">Ver todas (${entries.length})</button>` :
            `<span>${count(entries.length,'música')} no nível iniciante</span>`}</div>
        <div id="mem-grid">${entries.map((e,i) => `<button ${i > 2 ? 'hidden' : ''} data-song="${esc(e.id)}">${KH.cover(e)}
          <span><b>${esc(e.title)}</b><small>${esc(e.artist || beginnerChart(e).ids.join(' · '))}</small></span>
          ${icon('right',15)}</button>`).join('')}</div>
      </section>`;
    }
    function bindSongs() {
      const toggle = $('#mem-all');
      if (toggle) {
        const original = toggle.textContent;
        toggle.onclick = () => {
          const expand = toggle.getAttribute('aria-expanded') === 'false';
          toggle.setAttribute('aria-expanded', expand);
          toggle.textContent = expand ? 'Mostrar menos' : original;
          each('[data-song]', (btn,i) => btn.hidden = i > 2 && !expand);
        };
      }
      each('[data-song]', btn => btn.onclick = () => show('song', {
        id: btn.dataset.song, source: 'memory', setup: { part: 'chords', level: 1, tr: 0 },
      }));
    }
    function dialog(name, contents) {
      // close fires asynchronously. Remove a former picker before reusing
      // its button IDs in a replacement confirmation.
      each('dialog:not([open])', closed => closed.remove());
      const d = document.createElement('dialog');
      d.className = 'mem-dialog';
      d.setAttribute('aria-labelledby','mem-dlg-title');
      d.innerHTML = `<div class="section-head"><h2 id="mem-dlg-title">${name}</h2>
        <button class="icon-button" aria-label="Fechar">${icon('close')}</button></div>${contents}`;
      el.append(d);
      d.querySelector('button').onclick = () => d.close();
      d.onclose = () => d.remove();
      d.onclick = e => {
        if (e.target !== d) return;
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) d.close();
      };
      d.showModal();
      return d;
    }
    function replace(next) {
      const d = dialog('Começar outra rodada?', `<p>Os resultados já registrados ficam no histórico. A rodada em andamento será encerrada.</p>
        <footer><button class="btn" id="mem-cancel">Cancelar</button><button class="btn primary" id="mem-replace">Começar outra</button></footer>`);
      $('#mem-cancel').onclick = () => d.close();
      $('#mem-replace').onclick = () => {
        d.close();
        profile.active = null;
        save();
        next();
      };
    }
    function help() {
      dialog('Como memorizar os acordes', `<section class="mem-help">
        <h3>1. Aprenda o desenho</h3>
        <p>Abra um acorde, escute e toque devagar. Observe os intervalos. Em Dó maior, conte quatro semitons de Dó até Mi e três de Mi até Sol.</p>
        <h3>2. Tente antes de olhar</h3>
        <p>Ao ver a cifra, toque as notas juntas. Valem inversões e outras oitavas. Sem teclado, clique nas teclas para montar o acorde.</p>
        <h3>3. Corrija e tente de novo</h3>
        <p>Ver a dica, ouvir, errar ou pular tira o acerto de primeira. Esses acordes têm prioridade na revisão. O tempo típico é a mediana dos últimos cinco acertos de primeira.</p>
        <h3>4. Volte em outro dia</h3>
        <p>Dois acertos de primeira seguidos levam o acorde para amanhã. Se acertar nas revisões, o intervalo cresce para 3, 7, 14, 30 e 60 dias. São intervalos sugeridos. Você pode praticar antes.</p>
        <h3>Pesquisas sobre prática e memória</h3>
        <a href="https://pubmed.ncbi.nlm.nih.gov/25150680/" target="_blank" rel="noopener">Tentar lembrar antes de rever ↗</a>
        <a href="https://pubmed.ncbi.nlm.nih.gov/23508339/" target="_blank" rel="noopener">Ordem de prática ao piano ↗</a>
        <a href="https://doi.org/10.1007/s10648-020-09572-8" target="_blank" rel="noopener">Revisões espaçadas ↗</a>
      </section>`);
    }

    function picker() {
      const previous = profile.picked || [];
      const current = deck.kind === 'song' ? 'picked' : deck.kind;
      const selected = new Set(current === 'picked' ? ids : previous);
      const d = dialog('Escolher acordes', `<section class="mem-choose">
        <label>Conjunto<select id="mem-preset">${Object.entries(presets).map(([key, [name]]) =>
          `<option value="${key}" ${key === current ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
        <p id="mem-description"></p>
        <section id="mem-custom">
          <label>Tipo<select id="mem-type">${R.types.map(t => {
            const name = KH.CHORD_TYPES[t].name;
            return `<option value="${t}">${name[0].toUpperCase() + name.slice(1)}${t ? ' ('+t+')' : ''}</option>`;
          }).join('')}</select></label>
          <div id="mem-choices">${KH.NAMES.map((_, root) => `<button data-root="${root}"></button>`).join('')}</div>
        </section>
        <div class="section-head"><h3 id="mem-picked-title"></h3>
          <button id="mem-reset" class="btn ghost small">Limpar</button></div>
        <div id="mem-chosen" aria-live="polite"></div>
        <footer><button class="btn" id="mem-cancel">Cancelar</button>
          <button class="btn primary" id="mem-select">Usar conjunto</button></footer>
      </section>`);
      const preset = $('#mem-preset'), type = $('#mem-type');
      function refresh() {
        const kind = preset.value;
        const custom = kind === 'picked';
        $('#mem-description').textContent = presets[kind][1] + '.';
        $('#mem-custom').hidden = $('#mem-reset').hidden = !custom;
        $('#mem-reset').disabled = !selected.size;
        $('#mem-select').disabled = custom && !selected.size;
        each('[data-root]', btn => {
          const id = R.idFor(+btn.dataset.root, type.value);
          btn.textContent = id;
          btn.title = R.catalog.get(id).name;
          btn.setAttribute('aria-pressed', selected.has(id));
          btn.disabled = !selected.has(id) && selected.size >= R.maxCards;
        });
        $('#mem-picked-title').textContent = custom ? `Seleção (${selected.size}/${R.maxCards})` : 'Próxima rodada';
        const next = custom ? [...selected] : R.plan({ kind }, progress, usage);
        $('#mem-chosen').innerHTML = next.map(id => custom ?
          `<button data-remove="${id}" aria-label="Remover ${id}">${esc(id)} ${icon('close', 13)}</button>` :
          `<span>${esc(id)}</span>`).join('') || 'Escolha um acorde acima.';
        each('[data-remove]', btn => btn.onclick = () => {
          selected.delete(btn.dataset.remove);
          refresh();
          $('#mem-type').focus();
        });
      }
      each('[data-root]', btn => btn.onclick = () => {
        const id = btn.textContent;
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        refresh();
      });
      $('#mem-reset').onclick = () => { selected.clear(); refresh(); };
      $('#mem-cancel').onclick = () => d.close();
      $('#mem-select').onclick = () => {
        const kind = preset.value;
        const next = kind === 'picked' ? { kind, ids: [...selected] } : { kind };
        d.close();
        const use = () => {
          profile.deck = next;
          if (kind === 'picked') profile.picked = next.ids;
          save();
          show('memory');
        };
        if (session && JSON.stringify(next) !== JSON.stringify(session.deck)) replace(use);
        else use();
      };
      type.onchange = preset.onchange = refresh;
      refresh();
    }

    function table(cards, results) {
      return `<table class="mem-table">
        <thead><tr><th>Acorde</th><th>De primeira</th><th>Tempo típico</th><th>Revisão</th><th></th></tr></thead>
        <tbody>${cards.map(id => {
          const p = progress[id];
          const c = describe(id);
          const attempts = results?.filter(item => item.id === id);
          const hits = attempts?.filter(item => item.kind === 'clean');
          const correct = results ? hits.length : p?.hits;
          const total = results ? attempts.length : p?.attempts;
          const times = results ? hits.map(item => item.ms) : p?.times;
          return `<tr><th scope="row"><button data-study="${id}" aria-label="Estudar ${esc(c.name)}">
            <b class="mem-symbol" data-len="${c.symbol.length}">${esc(c.symbol)}</b>${esc(c.name)}</button></th>
            <td>${total ? correct + ' de ' + total : '—'}</td>
            <td>${time(R.median(times))}</td>
            <td class="${pending(p) ? 'mem-due' : ''}">${byDate(p)}</td>
            <td>${icon('right', 15)}</td></tr>`;
        }).join('')}</tbody>
      </table>`;
    }
    function bindTable(cards, from) {
      each('[data-study]', btn => {
        btn.closest('tr').onclick = () => go({ view: 'study', cards, index: cards.indexOf(btn.dataset.study), from });
      });
    }

    function home() {
      const history = R.allowedIds(Object.keys(progress)).sort((a, b) =>
        progress[a].due - progress[b].due || progress[b].last - progress[a].last);
      const due = history.filter(id => pending(progress[id]));
      const matches = matching(ids);
      const n = resume ? session.size - session.done.length : R.roundSize(ids.length);
      const lead = deck.kind === 'song' && deck.simplified ?
        'Alguns acordes foram simplificados para esta rodada.' :
        deck.kind === 'song' && deck.ids.length > ids.length ?
          `Pratique ${ids.length} dos ${deck.ids.length} acordes da música nesta rodada.` :
          'Veja a cifra e toque o acorde de memória.';
      const note = resume ? 'Continue de onde parou.' :
        matches.length && deck.kind !== 'song' ? `Use ${ids.length === 1 ? 'este acorde' : 'estes acordes'} em ${count(matches.length, 'música')} da biblioteca.` :
        'Se precisar, peça uma dica.';
      el.innerHTML = `<div class="page mem-home">
        <section class="mem-hero">
          <div class="mem-lead">
            <div class="eyebrow">${count(ids.length,'acorde')} · ${count(n,'desafio')}${resume ? (n === 1 ? ' restante' : ' restantes') : ''}</div>
            <h2 title="${esc(title)}">${esc(title)}</h2>
            <p>${lead} ${note}</p>
            <div class="mem-actions">
              <button class="btn" id="mem-start">${icon('play',15)} ${resume ? 'Continuar rodada' : 'Começar rodada'}</button>
              <button class="btn" id="mem-picker">${icon('sliders',17)} Escolher acordes</button>
            </div>
          </div>${fan(ids.map(displayId))}
        </section>
        <div class="section-head mem-list-heading"><div class="seg" role="group" aria-label="Acordes">
          <button id="mem-round">Nesta rodada</button><button id="mem-history">Histórico</button>
        </div>
        <div class="mem-list-actions"><button class="btn small ghost" id="mem-help">${icon('info',16)} Como funciona</button>
          <button id="mem-study" class="btn small">${icon('book',15)} Estudar posições</button>
          <button id="mem-review" class="btn small">${icon('repeat',15)} Revisar hoje (${Math.min(4,due.length)})</button></div></div>
        <section id="mem-list"></section>
        <div id="mem-matches">${songList(matches)}</div>
      </div>`;
      const list = historical => {
        const cards = historical ? history : ids;
        $('#mem-history').setAttribute('aria-pressed', historical);
        $('#mem-round').setAttribute('aria-pressed', !historical);
        $('#mem-matches').hidden = historical;
        $('#mem-list').innerHTML = cards.length ? table(cards) :
          `<p class="mem-empty">Ao terminar um desafio, seus resultados aparecem aqui.</p>`;
        bindTable(cards, { history: historical });
        $('#mem-review').hidden = !historical || !due.length;
        $('#mem-study').hidden = !cards.length || !$('#mem-review').hidden;
        $('#mem-study').onclick = () => go({ view: 'study', cards, index: 0, from: { history: historical } });
        $('#mem-review').onclick = () => {
          const review = () => start(subset(due.slice(0,4)), due.slice(0,4));
          if (session) replace(review);
          else review();
        };
      };
      $('#mem-round').onclick = () => list(false);
      $('#mem-history').onclick = () => list(true);
      $('#mem-start').onclick = play;
      $('#mem-picker').onclick = picker;
      $('#mem-help').onclick = help;
      list(!!arg.history);
      const opened = R.day(today());
      on(window, 'focus', () => {
        if (!blocked() && opened !== R.day(today())) go({ history: $('#mem-history').getAttribute('aria-pressed') === 'true' });
      });
      bindSongs();
      setPads({ 0: play, 1: () => $('[data-study]')?.click(), 3: exit });
      shortcuts();
    }

    // Keep one piano mounted through the entire round. A click latches a note
    // so that a trackpad can play polyphonically, too.
    function practice(study) {
      const round = study ? null : session;
      let index = study ? arg.index : 0;
      const cards = study ? arg.cards : round.cards;
      const selected = new Set();
      const held = () => [...KH.Input.heldNotes(), ...selected];
      let chord, started, paused = false, completed = false, ready = false;
      let checkTimer, advanceTimer, touchTime, last = [], attack = [], message = '';
      const leave = back;
      const single = study && (arg.from?.history || arg.from?.view === 'results');
      function playCards(selection) {
        const launch = () => start(subset(selection), selection);
        if (session) replace(launch);
        else launch();
      }
      const begin = () => single ? playCards([chord.id]) : play();
      subtitle(study ? 'Estudar posições' : title);
      el.innerHTML = `<div class="page mem-practice">
        <div class="mem-bar">
          <span id="mem-position"></span>
          <div id="mem-track" aria-hidden="true"></div>
          ${study ? `<button class="icon-button" id="mem-prev" aria-label="Acorde anterior">${icon('left')}</button>
            <button class="icon-button" id="mem-next" aria-label="Próximo acorde">${icon('right')}</button>
            <button class="btn small primary" id="mem-start">${icon('play',14)} ${resume ? 'Continuar rodada' : 'Começar rodada'}</button>` :
            `<button class="btn small" id="mem-pause" title="Pausar (espaço)">${icon('pause',14)} Pausar</button>`}
        </div>
        <section class="mem-cue" id="mem-cue">
          <div id="mem-card"></div>
          <div class="mem-prompt">
            <h2 id="mem-name" aria-live="polite"></h2>
            <p id="mem-task"></p>
            <div class="mem-actions">
              <button class="btn" id="mem-hear" title="${study ? 'Ouvir o acorde' : 'Ouvir a resposta conta como ajuda'}">${icon('volume',17)} Ouvir</button>
              ${study ? `<button class="btn" id="mem-compare"></button>` : `<button class="btn" id="mem-hint">${icon('light',17)} Ver dica</button>
                <button class="btn ghost" id="mem-skip">Pular ${icon('right',15)}</button>`}
            </div>
          </div>
        </section>
        <div id="mem-status" role="status" aria-atomic="true"></div>
        ${instrument()}
        <div class="mem-pause" hidden>
          <h2>Rodada pausada</h2><p>Seu progresso está salvo.</p>
          <button class="btn primary" id="mem-continue">${icon('play',16)} Continuar</button>
          <button class="btn ghost" id="mem-exit">Sair da rodada</button>
        </div>
      </div>`;
      const kb = makeKeyboard($('#mem-kb'), { pick: pickNote });
      function say(text, mood = '') {
        const status = $('#mem-status');
        status.dataset.mood = mood;
        if (status.textContent !== text) status.textContent = text;
      }
      function instructions() {
        const mac = !!KH.Input.computerKeyFor(60, true);
        const model = study || round.guide || completed;
        const tip = study ? 'Toque as notas destacadas.' : 'Clique nas teclas para montar o acorde.';
        $('#mem-map').innerHTML = mac && model ?
          `No Mac &nbsp;${chord.notes.map(m => `<kbd>${esc(KH.Input.computerKeyFor(m,true))}</kbd>`).join(' + ')}` : '';
        $('#mem-instructions').innerHTML = mac ?
          `<span>Teclas brancas &nbsp; <kbd>A S D F G H J K</kbd></span><span>${tip}</span>` :
          `<span>${study ? 'Experimente em outra oitava ou inversão.' : 'Toque no teclado MIDI ou clique nas teclas para montar o acorde.'}</span>`;
      }
      function updateHeld(notes) {
        const pcs = R.classes(notes.sort((a,b) => a - b));
        const extra = pcs.filter(pc => !chord.pcs.includes(pc));
        kb.pressed(notes, extra);
        const display = pcs.length ? symbols(pcs, chord) : 'Nenhuma nota';
        $('#mem-held').innerHTML = `${icon('keys',19)} <span>${display}</span>`;
        $('#mem-clear').disabled = !selected.size || completed;
      }
      function reveal() {
        guide(kb, chord);
        $('#mem-task').innerHTML = modelNotes(chord);
        if (!study) $('#mem-hint').disabled = true;
        instructions();
      }
      function assist(showKeys) {
        if (completed || paused || study) return;
        const changed = !round.assisted || (showKeys && !round.guide);
        round.assisted = true;
        if (showKeys && !round.guide) {
          round.guide = true;
          reveal();
        }
        if (changed) save();
      }
      function render() {
        if (paused) return;
        clearTimeout(checkTimer);
        selected.clear();
        completed = ready = false;
        last = attack = [];
        message = '';
        const id = study ? cards[index] : round.current;
        chord = describe(id);
        // Viewing the answer to a suspended question is a hint, too.
        if (study && session?.current === id && !session.assisted) {
          session.assisted = true;
          save();
        }
        const step = study ? index : round.done.length;
        const size = study ? cards.length : round.size;
        $('#mem-position').textContent = (study ? 'Acorde ' : 'Desafio ') + (step+1) + ' de ' + size;
        $('#mem-track').innerHTML = study ? '' : Array.from({length: size}, (_,i) =>
          `<i class="${round.done[i]?.kind || (i === step ? 'current' : '')}"></i>`).join('');
        $('#mem-card').innerHTML = print(chord.symbol, cards.indexOf(id) % 3);
        $('#mem-name').innerHTML = `<span>${esc(chord.symbol)} · </span>${esc(chord.name)}`;
        $('#mem-task').textContent = 'Toque o acorde de memória.';
        if (!study) {
          $('#mem-skip').disabled = $('#mem-hear').disabled = $('#mem-hint').disabled = false;
        }
        if (study || round.guide) reveal();
        else guide(kb, null);
        updateHeld(held());
        instructions();
        if (study) {
          if (single) $('#mem-start').textContent = 'Praticar ' + chord.symbol;
          const pair = $('#mem-compare');
          pair.hidden = !['','m'].includes(chord.type);
          if (!pair.hidden) {
            const major = R.idFor(chord.root, '');
            const minor = R.idFor(chord.root, 'm');
            const other = describe(chord.type ? major : minor);
            pair.textContent = `Treinar ${displayId(major)} e ${displayId(minor)}`;
            pair.onclick = () => playCards([major, minor]);
            say(`Para tocar ${other.symbol}, ${chord.type ? 'suba' : 'desça'} ${chord.tones[1].symbol} meio tom até ${other.tones[1].symbol}. Mantenha ${chord.tones[0].symbol} e ${chord.tones[2].symbol}.`);
          } else {
            const gaps = chord.notes.slice(1).map((note,i) => note - chord.notes[i]);
            say('A partir de ' + chord.tones[0].solfege + ', suba ' + gaps.join(' + ') + ' semitons.');
          }
        } else {
          say(round.assisted ? 'Com ajuda · Tente tocar agora.' : 'Toque as ' + chord.pcs.length + ' notas juntas. Qualquer inversão vale.');
          started = performance.now();
        }
      }
      function elapsed() {
        return round.elapsed + (started == null ? 0 : performance.now() - started);
      }
      function advance() {
        if (!ready || paused || blocked()) return;
        if (KH.Input.heldNotes().length) {
          say('Solte as teclas para continuar.');
          return;
        }
        if (round.current) render();
        else go({ view: 'results', round, deck: arg.deck });
      }
      function finish(skipped, ms) {
        if (study || completed || paused || blocked()) return;
        clearTimeout(checkTimer);
        completed = true;
        started = null;
        const result = R.finishCard(round, progress, skipped ? 'skip' : 'played', ms);
        if (!round.current) {
          profile.active = null;
          const played = round.done.filter(a => a.kind !== 'skip');
          if (played.length) round.award = complete('memory', {
            title: 'Memorizar · ' + round.cards.map(displayId).join(' · '),
            tune: played.map(a => describe(a.id).notes),
          });
        }
        updateMemoryBadge();
        save();
        if (skipped) reveal();
        $('#mem-hint').disabled = $('#mem-skip').disabled = $('#mem-hear').disabled = $('#mem-clear').disabled = true;
        $('#mem-track .current').className = result.kind;
        const clean = result.kind === 'clean';
        if (skipped) say('Vamos rever este acorde.', 'help');
        else say(clean ? 'De primeira · ' + time(result.ms) : 'Acertou com ajuda. Vamos repetir mais tarde.', 'good');
        advanceTimer = setTimeout(() => {
          ready = true;
          advance();
        }, skipped ? 1600 : 750);
      }
      function feedback(notes) {
        const { missing, extra } = R.compare(chord.id, notes);
        if (extra.length && missing.length) {
          const distance = KH.mod12(missing[0] - extra[0]);
          const move = missing.length === 1 && extra.length === 1 && (distance === 1 || distance === 11) ?
            (distance === 1 ? ' Suba meio tom.' : ' Desça meio tom.') : '';
          return `Troque ${symbols(extra, chord)} por ${symbols(missing, chord)}.${move}`;
        }
        if (extra.length) return `Solte ${symbols(extra, chord)}.`;
        return `${missing.length === 1 ? 'Falta' : 'Faltam'} ${symbols(missing, chord)}.`;
      }
      function correct(notes) {
        assist(true);
        message = feedback(notes);
        say(message, 'help');
      }
      function played(released = false) {
        if (paused || blocked()) return;
        const notes = held();
        updateHeld(notes);
        if (completed) return advance();
        const match = R.compare(chord.id, notes);
        if (study) {
          if (match.exact) say('Acertou! ' + chord.name + '.', 'good');
          else if (notes.length && !released) say(feedback(notes), match.extra.length ? 'help' : '');
          return;
        }
        // Wait briefly for the other fingers. On a quick release, evaluate the
        // full chord just played, before it breaks into individual notes.
        clearTimeout(checkTimer);
        if (released && last.length && R.compare(chord.id, last).exact) {
          finish(false, touchTime);
          return;
        }
        if (!released) attack = notes;
        if (released && last.length && (!notes.length || R.compare(chord.id, last).extra.length)) {
          if (!message) correct(attack);
        }
        last = notes;
        if (match.exact) {
          touchTime = elapsed();
          checkTimer = setTimeout(() => finish(false, touchTime), 120);
        } else if (match.extra.length) {
          assist(false);
          checkTimer = setTimeout(() => correct(notes), 130);
        } else if (notes.length && !released) {
          message = '';
          say(`${chord.pcs.length - match.missing.length} de ${chord.pcs.length} notas. Continue.`);
        }
      }
      function pickNote(m) {
        if (completed || paused || blocked()) return;
        const remove = selected.delete(m);
        if (!remove) {
          selected.add(m);
          KH.Audio.init();
          KH.Audio.play([m], .6);
        }
        played(remove);
      }
      function listen() {
        if (completed || paused || blocked()) return;
        if (!study) {
          assist(false);
          if (!round.guide) say('Com ajuda · Agora toque o acorde que você ouviu.');
        }
        hear(chord);
      }
      function hint() {
        if (completed || paused || blocked() || round.guide) return;
        assist(true);
        say('Com ajuda · Toque as notas destacadas.');
      }
      function freeze() {
        if (started != null) {
          round.elapsed = elapsed();
          started = null;
          save();
        }
      }
      function pause() {
        if (paused || study) return;
        paused = true;
        clearTimeout(checkTimer);
        freeze();
        selected.clear();
        last = [];
        KH.Input.releaseAll();
        $('.mem-pause').hidden = false;
        for (const selector of ['.mem-bar','.mem-cue','#mem-status','.mem-instrument']) $(selector).inert = true;
        $('#mem-continue').focus();
      }
      function unpause() {
        if (!paused || blocked()) return;
        KH.Input.releaseAll();
        paused = false;
        $('.mem-pause').hidden = true;
        for (const selector of ['.mem-bar','.mem-cue','#mem-status','.mem-instrument']) $(selector).inert = false;
        el.focus();
        if (completed) advance();
        else render();
      }
      function cycle(n) {
        index = (index + n + cards.length) % cards.length;
        render();
      }
      $('#mem-hear').onclick = listen;
      $('#mem-clear').onclick = () => {
        selected.clear();
        played(true);
        if (study) say('Toque as notas destacadas.');
      };
      if (study) {
        $('#mem-next').disabled = $('#mem-prev').disabled = cards.length < 2;
        $('#mem-prev').onclick = () => cycle(-1);
        $('#mem-next').onclick = () => cycle(1);
        $('#mem-start').onclick = begin;
        setPads({ 0: begin, 1: listen, 2: () => cycle(1), 3: leave });
      } else {
        $('#mem-hint').onclick = hint;
        $('#mem-skip').onclick = () => finish(true, elapsed());
        $('#mem-pause').onclick = pause;
        $('#mem-continue').onclick = unpause;
        $('#mem-exit').onclick = leave;
        setPads({ 0: () => paused ? unpause() : hint(), 1: listen, 2: () => paused ? unpause() : pause(), 3: leave });
        on(window,'pagehide', freeze);
        on(document,'visibilitychange', () => { if (document.hidden) pause(); });
        on(document.querySelector('#midi-panel'), 'beforetoggle', e => { if (e.newState === 'open') pause(); });
        const observer = new MutationObserver(() => { if (blocked()) pause(); });
        observer.observe(document.querySelector('#shortcuts'), { attributes: true, attributeFilter: ['open'] });
        cleanup.push(() => {
          observer.disconnect();
          clearTimeout(checkTimer);
          clearTimeout(advanceTimer);
          freeze();
        });
      }
      onInput(e => {
        if (e.type === 'interrupt') pause();
        if (e.type === 'noteon' || e.type === 'noteoff') played(e.type === 'noteoff');
        if (e.type === 'devices' || e.type === 'pcoctave') instructions();
      });
      shortcuts(e => {
        if (study && ['ArrowRight','ArrowLeft'].includes(e.key)) cycle(e.key === 'ArrowRight' ? 1 : -1);
        else if (!study && e.code === 'Space' && !e.target.matches('button:focus-visible')) paused ? unpause() : pause();
        else if (!study && e.key === '?') hint();
        else return false;
        return true;
      });
      render();
    }

    function results(round) {
      const clean = round.done.filter(a => a.kind === 'clean');
      const difficult = R.allowedIds(round.done.filter(a => a.kind !== 'clean').map(a => a.id));
      const times = clean.map(a => a.ms);
      const typical = R.median(times);
      const matches = matching(round.cards);
      const missed = difficult.length > 0;
      const pair = R.slowPair(round);
      const pairLabel = pair.map(displayId).join(' e ');
      const tip = missed ? `Tente ${new Intl.ListFormat('pt-BR').format(difficult.map(displayId))} de novo, sem pedir a dica.` :
        pair.length ? `${pairLabel} levaram mais tempo. Pratique a troca entre eles.` :
        round.cards.some(id => pending(progress[id])) ? 'Repita os acordes marcados para hoje.' :
          'Confira a data da próxima revisão de cada acorde.';
      const fromSong = origin?.screen === 'song';
      el.innerHTML = `<div class="page mem-results">
        <section class="mem-hero">
          <div class="mem-lead">
            <div class="eyebrow">Rodada concluída</div>
            <h2>${clean.length} de ${round.size} sem ajuda</h2>
            <p>${typical ? 'Tempo típico de ' + time(typical) + '. ' : ''}${esc(tip)}</p>
            <div class="mem-actions">
              <button class="btn" id="mem-again">${icon(missed ? 'repeat' : fromSong ? 'notes' : 'play', 15)}
                ${missed ? 'Repetir difíceis' : fromSong ? 'Voltar à música' : 'Próxima rodada'}</button>
              <button class="btn" id="mem-end">${missed && fromSong ? 'Voltar à música' : 'Concluir'}</button>
            </div>
          </div>${fan(round.cards.map(displayId))}
        </section>
        ${KH.practiceUI.badge(round.award)}
        ${round.award?.dayDone ? `<div class="unlock">${icon('check',19)} Treino do dia completo</div>` : ''}
        <div class="section-head"><h2>Resultados da rodada</h2>
          <div class="mem-list-actions">
            ${pair.length ? `<button class="btn small ghost" id="mem-speed">${icon('clock',15)} Treinar ${esc(pairLabel)}</button>` : ''}
            <button class="btn small" id="mem-repeat">${icon('repeat',15)} Mesmos acordes</button>
          </div>
        </div>
        ${table(round.cards, round.done)}
        ${songList(matches)}
      </div>`;
      const again = () => {
        if (missed) start(subset(difficult), difficult);
        else if (fromSong) exit();
        else start(deck, R.plan(deck, progress, usage));
      };
      if (pair.length) $('#mem-speed').onclick = () => start(subset(pair), pair);
      $('#mem-repeat').onclick = () => start(round.deck, round.cards);
      $('#mem-end').onclick = missed && fromSong ? exit : overview;
      $('#mem-again').onclick = again;
      KH.practiceUI.bindWeek(el,state);
      bindTable(round.cards, { view: 'results', round });
      bindSongs();
      setPads({ 0: again, 1: () => $('#mem-repeat').click(), 3: overview });
      shortcuts();
    }

    if (view === 'quiz' && session) practice(false);
    else if (view === 'study') practice(true);
    else if (view === 'results') results(arg.round);
    else home();
  };
})();
