// A listening game and a playable seven-day practice history.
(function () {
  const KH = window.KH;
  const P = KH.Practice;
  const { icon, escape: esc } = KH.ui;
  const dayCount = n => n + (n === 1 ? ' dia' : ' dias');
  const tones = (notes, duration = .45) => {
    for (const m of notes) KH.Audio.tone(m, duration, 'keys', 90);
  };
  const blocked = () => document.querySelector('dialog[open], #midi-panel:popover-open');

  // The record nods along with the demo and smiles when a phrase is complete.
  function vinyl() {
    return `<svg class="vinyl" viewBox="0 0 230 204" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <g class="v-notes">
        <path fill="#492754" d="M16 36l23-8v25c0 8-15 12-15 4 0-5 6-8 10-7V38l-13 5v16c0 7-15 11-15 4 0-5 6-8 10-7z"/>
        <path fill="#8d46ad" d="M193 14q4 10 16 12l2 9-12-4 4 16c2 9-17 16-18 6-1-5 5-9 11-9l-8-28z"/>
        <path fill="#fffcdf" d="M165 9q1 11 11 13-10 2-11 14-2-12-12-14 10-2 12-13ZM31 153q1 10 12 12-11 1-12 14-2-13-12-14 10-2 12-12ZM207 137q1 8 9 10-8 1-9 9-2-8-10-9 8-2 10-10"/>
      </g>
      <ellipse cx="115" cy="188" rx="62" ry="7" fill="#8b401f" opacity=".19"/>
      <g class="v-head">
        <path d="M33 101a82 82 0 0 1 164 0" stroke="#34203d" stroke-width="14" fill="none"/>
        <path d="M38 82a79 79 0 0 1 154 0" stroke="#8c5bf1" stroke-width="11" stroke-linecap="round" fill="none"/>
        <path d="M48 55Q68 14 115 14" stroke="#c1a7ff" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="115" cy="109" r="77" fill="#20182d"/>
        <circle cx="115" cy="107" r="75.5" fill="#28223b" stroke="#4b3c59" stroke-width="2"/>
        <g class="v-grooves">
          ${Array.from({ length: 8 }, (_,i) => `<circle cx="115" cy="107" r="${44 + i*4}" fill="none" stroke="#51415f" stroke-width="1"/>`).join('')}
          <path d="M58 63A72 72 0 0 1 97 37l7 28a43 43 0 0 0-22 15ZM174 150a73 73 0 0 1-39 27l-8-29a44 44 0 0 0 23-16Z" fill="#f3d7ff" opacity=".18"/>
          <path d="m141 40 8 4-13 24-5-2ZM82 171l-7-5 15-23 6 3Z" fill="#fff" opacity=".3"/>
        </g>
        <circle cx="115" cy="107" r="42" fill="#17152a"/>
        <circle cx="115" cy="107" r="38.5" fill="#ff7852"/>
        <path d="M79 97a38 38 0 0 1 73 0q-35-22-73 0" fill="#ff9a61"/>
        <g class="v-eyes" fill="#261933">
          <ellipse cx="101" cy="101" rx="5.5" ry="9"/><ellipse cx="129" cy="101" rx="5.5" ry="9"/>
          <circle cx="102" cy="97" r="1.8" fill="white"/><circle cx="130" cy="97" r="1.8" fill="white"/>
        </g>
        <path class="v-laugh" d="M98 101q4-9 11 0m13 0q5-9 11 0" fill="none" stroke="#261933" stroke-width="4" stroke-linecap="round"/>
        <g fill="#ffcc95"><ellipse cx="91" cy="114" rx="6" ry="3"/><ellipse cx="139" cy="114" rx="6" ry="3"/></g>
        <path d="M103 116q12 5 24 0c-2 18-22 18-24 0Z" fill="#25182e"/>
        <path d="M109 127q6-8 12 0-6 5-12 0" fill="#ffbec2"/>
        ${[false,true].map(flip=>`<g transform="${flip?'translate(230 0) scale(-1 1)':''}">
          <rect x="18" y="86" width="35" height="56" rx="17" fill="#37255b"/>
          <rect x="20" y="83" width="28" height="54" rx="14" fill="#8c5bf1"/>
          <rect x="37" y="79" width="19" height="63" rx="9.5" fill="#292039"/>
          <path d="M34 89Q26 91 26 105" fill="none" stroke="#d0b7ff" stroke-width="4" stroke-linecap="round"/>
        </g>`).join('')}
      </g>
    </svg>`;
  }

  const disc = (kind = 'song') => `<span class="groove groove-${kind}" aria-hidden="true"><i></i></span>`;
  const badge = award => award?.fresh ? `<button class="day-award" data-week>
      ${disc(award.kind)}<span><b>Disco do dia conquistado</b>
      <small>${dayCount(award.count)} em sequência · Ouvir minha semana</small></span>${icon('right',15)}</button>` : '';

  function weekButton(state) {
    const n = P.streak(state.streak);
    const credited = state.streak.last === P.date();
    return `<button data-week class="week-button ${credited ? 'earned' : ''}" aria-label="Discos da semana, ${dayCount(n)} em sequência">
      <span class="mini-sleeve">${disc('song')}${disc('memory')}${disc('echo')}</span>
      <span class="streak">${n ? dayCount(n)+' em sequência' : 'Minha semana'}</span>
      ${icon('right',13)}</button>`;
  }

  function weekDialog(el, state) {
    if (blocked()) return;
    const week = P.week(state);
    const n = P.streak(state.streak);
    const short = day => new Date(day+'T12:00:00').toLocaleDateString('pt-BR', {weekday:'short'}).replace('.','');
    const dayTitle = day => new Date(day+'T12:00:00').toLocaleDateString('pt-BR', {weekday:'long',day:'numeric',month:'long'});
    const d = document.createElement('dialog');
    d.className = 'week-sheet';
    d.setAttribute('aria-labelledby','week-title');
    const count = week.filter(x => x.earned).length;
    d.innerHTML = `<div class="section-head"><h2 id="week-title">Minha semana</h2>
        <button class="icon-button" aria-label="Fechar" autofocus>${icon('close')}</button></div>
      <section class="week-copy">
        <h3>${n ? dayCount(n) + ' em sequência' : count ? 'Comece outra sequência' : 'Seu primeiro disco'}</h3>
        <p>${count ? dayCount(count) + ' de prática nos últimos 7 dias.' : 'Conclua um treino para ganhar o disco de hoje.'}</p>
        <div class="week-days">${week.map(({ day, entry, today, earned },i) =>
          `<button data-day="${i}" class="${today?'today-slot':''}" aria-label="${dayTitle(day)} · ${entry?.tune.length ? 'Ouvir ' + esc(entry.title) : earned ? 'Dia concluído' : 'Sem treino registrado'}" ${entry?.tune.length?'':'disabled'}>
            ${earned ? disc(entry?.kind || 'song') : '<span class="groove-slot"></span>'}
            <small>${today?'Hoje':short(day)}</small>
          </button>`).join('')}</div>
        <p id="week-playing" role="status">${week.some(x => x.entry?.tune.length) ? 'Clique em um disco para ouvir o trecho daquele dia.' : 'Um dia de prática vale um disco.'}</p>
        <p class="week-tip">Complete um Treino, ganhe uma estrela em Jogar ou termine uma rodada de Eco musical ou Memorizar tocando os exercícios. Um disco por dia mantém a sequência. O treino do dia é uma meta extra.</p>
      </section>`;
    el.append(d);
    let timers = [];
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
      d.querySelector('.spinning')?.classList.remove('spinning');
    };
    d.querySelector('.icon-button').onclick = () => d.close();
    d.onclose = () => { stop(); d.remove(); };
    d.onclick = event => {
      if (event.target !== d) return;
      const r = d.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) d.close();
    };
    d.querySelectorAll('[data-day]:enabled').forEach(b => b.onclick = () => {
      stop();
      const { tune, title } = week[+b.dataset.day].entry;
      d.querySelector('#week-playing').textContent = title;
      b.classList.add('spinning');
      const gap = tune.some(notes => notes.length > 1) ? 630 : 390;
      tune.forEach((notes,i) => timers.push(setTimeout(() => {
        if (d.open && d.isConnected) tones(notes, gap/1350);
      }, i*gap)));
      timers.push(setTimeout(stop, gap*tune.length));
    });
    d.showModal();
  }

  function bindWeek(el,state) {
    el.querySelectorAll('[data-week]').forEach(b => b.onclick = () => weekDialog(el,state));
  }

  KH.practiceUI = { vinyl, badge, weekButton, bindWeek };

  KH.echoScreen = function (el, arg = {}, env) {
    const { state, save, show, cleanup, makeKeyboard, onInput, setPads, subtitle, item, lesson, complete } = env;
    const $ = selector => el.querySelector(selector);
    const back = () => arg.origin ? show(arg.origin.screen, arg.origin.arg) : show('home');
    const again = () => show('echo', { origin: arg.origin });
    document.querySelector('#back').hidden = false;
    const on = (target,name,fn) => {
      target.addEventListener(name,fn);
      cleanup.push(() => target.removeEventListener(name,fn));
    };
    const round = arg.round || (!arg.focus && state.practice?.active) || P.create(state,item,lesson,arg.focus);
    const practice = state.practice;
    const source = round.calls.find(c => c.key);
    const completed = arg.report;
    if (completed) {
      const { first, fixed, award } = completed;
      const song = source && item(source.key);
      const action = song ? () => show('game', {
        key:source.key, mode:'wait', idx:arg.origin?.arg?.idx, source:arg.origin?.arg?.source,
        from:arg.origin?.screen === 'song' ? 'songs' : arg.origin?.screen === 'intro' ? undefined : 'home',
      }) : again;
      const praise = first === 3 ? 'De primeira!' : fixed ? 'Você acertou na revisão!' : 'Rodada concluída';
      el.innerHTML = `<div class="page echo-done">
        <section class="echo-end-art">${vinyl()}</section>
        <h2>${praise}</h2>
        <p>${first} de 3 trechos sem dica.${fixed ? ' O trecho que você reviu saiu sem ajuda.' :
          first === 3 ? (song ? ' Agora toque a música inteira.' : ' Vamos aumentar o desafio?') : ' Tente mais uma vez de ouvido.'}</p>
        <div class="echo-recap">${round.calls.map((call,i) => `<button data-recap="${i}" class="${round.results[i].clean ? 'clean' : ''}">
          ${icon('volume',18)} <span><small>${call.retry ? 'Revisão' : 'Trecho ' + (i+1)}</small>
          <b>${esc(call.phrase.map(n => n.name).join(' · '))}</b></span>
          <span>${round.results[i].clean ? 'Sem dica' : 'Com ajuda'} ${icon(round.results[i].clean?'check':'light',16)}</span></button>`).join('')}</div>
        ${badge(award)}
        <div class="home-actions"><button class="btn ghost" id="eco-done">Concluir</button>
          ${song ? '<button class="btn" id="eco-again">Outra rodada</button>' : ''}
          <button class="btn primary" id="eco-song" title="${esc(song?.title || 'Outra rodada')}">${icon('play',15)} ${song ? 'Treinar a música' : 'Outra rodada'}</button></div>
        ${song ? `<p class="echo-next">${esc(song.title)}</p>` : ''}
      </div>`;
      bindWeek(el,state);
      $('#eco-done').onclick = back;
      if ($('#eco-again')) $('#eco-again').onclick = again;
      $('#eco-song').onclick = action;
      let timers = [];
      const stop = () => {
        timers.forEach(clearTimeout);
        timers = [];
        $('.echo-recap .playing')?.classList.remove('playing');
      };
      cleanup.push(stop);
      el.querySelectorAll('[data-recap]').forEach(b => b.onclick = () => {
        stop();
        b.classList.add('playing');
        const seq = round.calls[+b.dataset.recap].phrase;
        seq.forEach((ch,i) => timers.push(setTimeout(() => {
          if (!blocked()) tones(ch.notes);
        },i*580)));
        timers.push(setTimeout(stop,seq.length*580));
      });
      on(window,'keydown',e => { if (e.key === 'Escape' && !blocked()) back(); });
      setPads({0:action, 1:again, 3:back});
      return;
    }

    subtitle(round.focused ? 'Revisar erros' : 'Ouça e repita');
    el.innerHTML = `<div class="page echo-play">
      <div class="echo-main">
        <div class="echo-bar">
          <span id="eco-count"></span><div id="eco-progress" aria-hidden="true"></div>
          <button class="btn small" id="eco-pause">${icon('pause',14)} Pausar</button>
        </div>
        <div class="echo-stage">
          <div class="echo-guide">${vinyl()}</div>
          <div class="echo-phrase">
            <p class="eyebrow" id="eco-part"></p>
            <h2 aria-live="polite" id="eco-head"></h2>
            <div id="eco-pattern" role="list" aria-label="Sequência"></div>
            <div class="echo-actions">
              <button class="btn" id="eco-replay">${icon('volume',17)} Ouvir de novo</button>
              <button class="btn" id="eco-tip">${icon('light',17)} Ver dica</button>
            </div>
          </div>
        </div>
        <p role="status" aria-atomic="true" id="eco-status"></p>
        <div class="instrument echo-instrument">
          <div class="instrument-bar">
            <span id="eco-held"></span><span id="eco-mac"></span>
            <button class="btn small" disabled id="eco-clear">Limpar</button>
          </div>
          <div class="kb-wrap" id="eco-kb"></div>
          <div class="echo-instructions" id="eco-controls"></div>
        </div>
      </div>
      <div class="echo-pause" hidden>
        <h2>Rodada pausada</h2><p>Ouça o trecho de novo quando quiser continuar.</p>
        <button class="btn primary" id="eco-resume">${icon('play',15)} Continuar</button>
        <button class="btn ghost" id="eco-exit">Voltar</button>
      </div>
    </div>`;
    const kb = makeKeyboard($('#eco-kb'), { pick });
    const chosen = new Set();
    const queue = new Set();
    let phase, call, active, report, releaseGate, verify, prior = [], guide = false;
    const notes = () => [...KH.Input.heldNotes(), ...chosen];
    const muted = () => state.settings.volume === 0;
    const names = ns => uniqueNames(ns).join(' · ');
    const uniqueNames = ns => [...new Set(ns.map(KH.noteName))];
    const later = (fn, ms) => {
      const t = setTimeout(() => {
        queue.delete(t);
        fn();
      },ms);
      queue.add(t);
      return t;
    };
    const cancel = () => {
      for (const t of queue) clearTimeout(t);
      queue.clear();
    };
    const remember = () => {
      // A targeted review from a song leaves a suspended daily game untouched.
      if (!round.focused) practice.active = report ? null : round;
      save();
    };
    function status(text, mood='') {
      $('#eco-status').textContent = text;
      $('#eco-status').dataset.mood = mood;
    }
    function change(next, title) {
      phase = next;
      $('.echo-play').dataset.phase = next;
      $('#eco-head').textContent = title;
      $('#eco-tip').disabled = phase !== 'respond' || guide;
      $('#eco-replay').disabled = phase !== 'respond';
    }
    function progress() {
      $('#eco-count').textContent = call.retry ? 'Segunda chance' :
        `Trecho ${Math.min(round.index + (phase === 'right' ? 0 : 1),3)} de 3`;
      $('#eco-progress').innerHTML = round.calls.map((_,i) =>
        `<i class="${round.results[i] ? round.results[i].clean ? 'ok' : 'help' : i === round.index && phase !== 'right' ? 'on' : ''}"></i>`).join('');
    }
    function tiles(beat = -1) {
      $('#eco-pattern').innerHTML = call.phrase.map((c,i) => {
        const done = i < round.step;
        const current = phase === 'listen' ? beat === i : i === round.step;
        const known = done || guide || i === 0 || phase === 'right' ||
          (phase === 'listen' && muted() && i === beat) ||
          (phase === 'listen' && !call.retry && (round.index === 0 ? i <= beat : round.index === 1 && i === beat));
        const name = known ? c.name : '?';
        return `<span class="echo-tile ${name.length > 4 ? 'wide' : ''} ${done ? 'ok' : current ? 'on' : ''}" role="listitem" aria-label="${known ? esc(name) : 'Som '+(i+1)}">
          ${known ? esc(name) : current && phase === 'listen' ? icon('wave',23) : '?'}
        </span>`;
      }).join('');
    }
    function keyboard(target) {
      const ns = target?.notes || [];
      const hands = guide && target ? target.hands : [];
      const fingers = {};
      for (const hand of hands) for (const [f,m] of Object.entries(hand.fingers)) fingers[m] = f;
      kb.set({ keys: ns, hands, fingers });
      const mac = !!KH.Input.computerKeyFor(60, true);
      $('#eco-mac').innerHTML = mac && ns.length ?
        'No Mac &nbsp;' + ns.map(m => `<kbd>${esc(KH.Input.computerKeyFor(m,true))}</kbd>`).join(' + ') : '';
      $('#eco-controls').innerHTML = mac ?
        'Teclas brancas &nbsp; <kbd>A S D F G H J K</kbd> &nbsp; ou clique nas teclas do piano.' :
        'Toque no MIDI ou clique nas teclas do piano.';
    }
    function updateHeld(played = notes()) {
      const extra = active && phase === 'respond' ? P.match(active,played).extra : [];
      kb.pressed(played, extra);
      $('#eco-held').innerHTML = `${icon('keys',18)} ${played.length ? names(played) : 'Nenhuma nota'}`;
      $('#eco-clear').disabled = !chosen.size || phase !== 'respond';
    }
    function prompt() {
      active = call.phrase[round.step];
      prior = [];
      change('respond', 'Sua vez');
      tiles();
      keyboard(guide || !round.step ? active : null);
      releaseGate = !!KH.Input.heldNotes().length;
      status(releaseGate ? 'Solte as teclas para começar.' : guide ?
        'Toque as teclas destacadas.' : round.step ? 'Continue a sequência.' :
        active.pcs.length > 1 ? 'Toque cada acorde de uma vez. Solte antes de trocar.' :
          `Comece em ${active.name} e repita o que ${muted() ? 'viu' : 'ouviu'}.`);
      updateHeld();
    }
    function play(slower = false) {
      cancel();
      chosen.clear();
      const nextCall = round.calls[round.index];
      // Plan the hand position across the phrase. Keep display-only fingerings
      // out of the saved round and preserve the player's other settings.
      const phrase = KH.fingerSong(nextCall.phrase.map(c => ({ ...c })),KH.KEY_LOW,KH.KEY_HIGH);
      call = { ...nextCall, phrase };
      active = null;
      $('#eco-part').textContent = call.retry ? 'Mais uma vez, sem dica' :
        call.bar ? `${call.label} · Compasso ${call.bar}` : call.label;
      change('listen', muted() ? 'Observe' : 'Escute');
      $('#eco-replay').innerHTML = icon(muted() ? 'repeat' : 'volume',17) + (muted() ? ' Ver de novo' : ' Ouvir de novo');
      progress();
      tiles();
      keyboard(null);
      updateHeld([]);
      status(muted() ? 'Som desligado. Memorize a ordem das teclas destacadas.' :
        slower ? 'O mesmo trecho, mais devagar.' :
        round.index === 0 ? 'Observe as teclas. Depois, toque na mesma ordem.' :
          'Guarde a sequência. A primeira tecla é a sua referência.');
      const beat = (call.phrase.some(c => c.notes.length > 1) ? 780 : 540) * (slower ? 1.35 : 1);
      const prep = slower ? 250 : 580;
      call.phrase.forEach((target,i) => {
        later(() => {
          tiles(i);
          const show = guide || muted() || !i || (!call.retry && round.index < 2);
          keyboard(show ? target : null);
          tones(target.notes,beat / 1400);
        }, prep+i*beat);
        later(() => keyboard(null), prep+(i+.77)*beat);
      });
      later(prompt,prep+call.phrase.length*beat);
    }

    function help(text) {
      if (phase !== 'respond') return;
      if (!round.assisted) {
        round.assisted = true;
        remember();
      }
      guide = true;
      $('#eco-tip').disabled = true;
      tiles();
      keyboard(active);
      status(text || 'Siga as teclas destacadas. Depois, tente sem a dica.', 'help');
    }
    function succeed() {
      if (phase !== 'respond' || blocked()) return;
      clearTimeout(verify);
      chosen.clear();
      prior = [];
      round.step++;
      const full = round.step === call.phrase.length;
      tiles();
      if (!full) {
        prompt();
        if (releaseGate) status('Solte as teclas para continuar.', 'good');
        remember();
        return;
      }
      change('right', call.retry && !round.assisted ? 'Agora foi!' : round.assisted ? 'Conseguiu!' : 'Muito bem!');
      keyboard(null);
      updateHeld();
      const aided = round.assisted;
      report = P.finishPhrase(round,state);
      progress();
      guide = false;
      status(aided ? 'Você completou o trecho com ajuda.' : 'Trecho completo, sem dica.', 'good');
      if (report) {
        report.award = complete('echo', { key: source?.key, title: 'Eco musical · ' + (source?.label || 'Ouça e repita'),
          tune: (source || call).phrase.map(c => c.notes) });
        KH.Audio.sparkle();
      }
      remember();
      later(next,report ? 1050 : 940);
    }
    function next() {
      if (report) show('echo', { round, report, origin: arg.origin });
      else play();
    }
    function input(released, click = false) {
      if (phase !== 'respond' || blocked()) return;
      const played = notes();
      updateHeld(played);
      if (releaseGate) {
        if (!played.length) {
          releaseGate = false;
          status(guide ? 'Toque as teclas destacadas.' : 'Continue a sequência.');
        } else status('Solte as teclas antes do próximo som.');
        return;
      }
      clearTimeout(verify);
      queue.delete(verify);
      const match = P.match(active,played);
      if (released && prior.length && P.match(active,prior).exact) return succeed();
      if (match.exact) {
        if (click) return succeed();
        verify = later(succeed,100);
      } else if (match.extra.length) {
        help(click && !match.missing.length
          ? 'Clique de novo em ' + names(match.extra) + ' para soltar.'
          : P.explain(match,active.pcs.length === 1));
      } else if (released && !played.length && prior.length && !guide) {
        help('Toque ' + names(active.notes) + ' ao mesmo tempo.');
      } else if (played.length && !released) {
        status(`${active.pcs.length-match.missing.length} de ${active.pcs.length} notas. Continue.`);
      }
      prior = played;
    }
    function pick(m) {
      if (phase !== 'respond' || blocked() || releaseGate) return;
      if (active.pcs.length === 1) chosen.clear();
      const removed = chosen.delete(m);
      if (!removed) {
        chosen.add(m);
        tones([m]);
      }
      input(removed,true);
    }
    function pause() {
      if (phase === 'paused') return;
      cancel();
      phase = 'paused';
      $('.echo-play').dataset.phase = phase;
      chosen.clear();
      KH.Input.releaseAll();
      $('.echo-main').inert = true;
      $('.echo-pause').hidden = false;
      $('#eco-resume').focus();
    }
    function resume() {
      if (phase !== 'paused' || blocked()) return;
      KH.Input.releaseAll();
      $('.echo-main').inert = false;
      $('.echo-pause').hidden = true;
      el.focus();
      next();
    }
    const toggle = () => phase === 'paused' ? resume() : pause();
    const replay = () => { if (phase === 'respond' && !blocked()) play(true); };
    const hint = () => { if (phase === 'respond' && !blocked()) help(); };
    $('#eco-pause').onclick = pause;
    $('#eco-resume').onclick = resume;
    $('#eco-exit').onclick = back;
    $('#eco-replay').onclick = replay;
    $('#eco-tip').onclick = hint;
    $('#eco-clear').onclick = () => {
      chosen.clear();
      prior = [];
      input(true);
    };
    onInput(e => {
      if (e.type === 'interrupt') pause();
      if (e.type === 'noteon' || e.type === 'noteoff') input(e.type === 'noteoff');
      if ((e.type === 'devices' || e.type === 'pcoctave') && phase === 'respond') keyboard(guide || !round.step ? active : null);
    });
    setPads({ 0: () => phase === 'paused' ? resume() : hint(), 1: replay, 2: toggle, 3: back });
    on(window,'keydown',e => {
      if (blocked() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches('input')) return;
      if (e.key === 'Escape') back();
      else if (e.code === 'Space' && !e.target.matches('button:focus-visible')) toggle();
      else if (e.key === '?') hint();
      else if (e.key === 'Enter' && !e.target.matches('button')) replay();
      else return;
      e.preventDefault();
    });
    on(document,'visibilitychange',() => { if (document.hidden) pause(); });
    on(document.querySelector('#midi-panel'),'beforetoggle',e => { if (e.newState === 'open') pause(); });
    const observer = new MutationObserver(() => { if (blocked()) pause(); });
    observer.observe(document.querySelector('#shortcuts'),{ attributes: true, attributeFilter:['open'] });
    cleanup.push(() => {
      observer.disconnect();
      cancel();
    });
    guide = round.assisted;
    remember();
    play();
  };
})();
