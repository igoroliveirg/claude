// Run from keys-hero with: ./node_modules/.bin/electron tools/check-interface.js
// Keep this test usable with the app's existing dependencies and no MIDI device.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');

app.commandLine.appendSwitch('mute-audio');

// Executed in the sandboxed renderer, with no Node APIs or real user data.
async function checkInterface() {
  const { KH } = window;
  const { show, state } = KH.app;
  const $ = selector => document.querySelector(selector);
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const until = async (predicate, message) => {
    const deadline = performance.now() + 6000;
    while (!predicate()) {
      check(performance.now() < deadline, message);
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  };
  const checkLayout = name => {
    const view = $('.screen.active');
    check(view.scrollWidth <= view.clientWidth + 1, name + ' overflows the window');
    check(!view.querySelector('path[d="undefined"]'), name + ' uses an unknown symbol');
    check(!/\b(undefined|NaN)\b/.test(view.innerText), name + ' has a missing value');
  };

  check($('#screen-home.active'), 'Missing home screen');
  check(new Set(state.daily.tasks.map(t => t.key)).size === state.daily.tasks.length, 'Duplicate daily exercise');
  $('.record .favorite').click();
  $('#nav-favorites').click();
  check($('.lib-row')?.dataset.id === state.favorites[0], 'Favorite not found');
  $('.lib-row').click();
  $('#back').click();
  check($('#nav-favorites').hasAttribute('aria-current'), 'Song did not return to Favorites');

  for (const name of ['home', 'map', 'songs', 'import', 'settings', 'jam', 'memory', 'lab']) {
    show(name);
    checkLayout(name);
  }
  for (const key of ['a', 'd', 'g']) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code: 'Key' + key.toUpperCase(), bubbles: true }));
  }
  for (const key of ['g', 'd', 'a']) {
    document.body.dispatchEvent(new KeyboardEvent('keyup', { key, code: 'Key' + key.toUpperCase(), bubbles: true }));
  }
  check($('#l-name').textContent === 'C' && !KH.Input.held.size, 'Chord changed on release');

  // A single chord from the lab, hands-free MIDI, and a suspended review.
  $('#l-memory').click();
  check($('.mem-symbol')?.textContent === 'C', 'Wrong chord from the lab');
  $('#mem-study').click();
  check($('#mem-compare').textContent === 'Treinar C e Cm', 'Major/minor practice missing');
  $('#mem-start').click();
  checkLayout('recall');
  check(!$('#mem-kb .target'), 'The prompt revealed a note before a hint');
  const send = (down, notes) => {
    for (const note of notes) KH.Input.onMessage({ id: 'virtual' }, { data: [down ? 144 : 128,note,90] });
  };
  send(true,[60,64]);
  window.dispatchEvent(new Event('blur'));
  check(!$('.mem-pause').hidden && !state.memory.active.assisted, 'Blur graded a partial chord');
  $('#mem-continue').click();
  const inversion = [64,67,72,84];
  send(true,inversion);
  send(false,inversion);
  check(state.memory.progress.C?.hits === 1, 'A quick inverted C did not count');
  $('#back').click();
  $('#mem-start').click();
  send(true,[60,63,67]);
  send(false,[60,63,67]);
  check(/Troque E♭ por E/.test($('#mem-status').textContent), 'Missing semitone correction');
  const direct = [60,64,67];
  send(true,direct);
  send(false,direct);
  check(state.memory.active.done[1].kind === 'guided', 'An error earned first-try credit');
  $('#back').click();
  $('#mem-start').click();
  $('#mem-hint').click();
  check(document.querySelectorAll('#mem-kb .target').length === 3, 'Missing chord hint');
  check($('#mem-kb').getBoundingClientRect().bottom <= innerHeight + 1, 'Hint hides the piano');
  $('#mem-pause').click();
  send(true,direct);
  send(false,direct);
  check(state.memory.progress.C.attempts === 2, 'Notes counted during a pause');
  $('#mem-continue').click();
  for (const m of direct) document.querySelectorAll('#mem-kb .key')[m-48].click();
  await until(() => $('.mem-results') && !state.memory.active, 'Round did not finish');
  check(state.memory.progress.C.hits === 1 && state.memory.progress.C.attempts === 3, 'Wrong recall score');
  check($('.mem-results #mem-again').textContent.includes('Repetir'), 'No retry after a hint');

  check(state.streak.count === 1 && $('.day-award'), 'Completed recall did not earn a day');
  $('.day-award').click();
  check(document.querySelectorAll('.week-days button:enabled').length === 1, 'Wrong number of records');
  $('.week-days button:enabled').click();
  check($('#week-playing').textContent.includes('Memorizar'), 'Wrong record');
  $('.week-sheet .icon-button').click();

  show('home');
  $('#go-echo').click();
  checkLayout('Echo');
  const phase = value => $('.echo-play')?.dataset.phase === value;
  send(true, [60]);
  send(false, [60]);
  check(!state.practice.active.step, 'Playing during a demonstration counted');
  $('#eco-pause').click();
  check(phase('paused') && $('.echo-main').inert, 'Pause failed');
  $('#eco-resume').click();
  await until(() => phase('respond'), 'Echo was not ready');
  check($('#eco-kb .target') && $('#eco-pattern').textContent.includes('?'), 'Missing first-note reference');
  send(true, [60]);
  send(false, [60]);
  send(true, [61]);
  send(false, [61]);
  check($('#eco-status').textContent.includes('Ré (D)'), 'Correction must connect solfège to piano labels');
  check($('#eco-status').textContent.includes('Suba meio tom'), 'Missing correction');
  check(state.practice.active.assisted, 'Assistance was not saved');
  $('#back').click();
  $('#nav-echo').click();
  await until(() => phase('respond'), 'Echo did not resume');
  check(state.practice.active.step === 1 && $('#eco-tip').disabled, 'Resume forgot the last note or assistance');
  document.querySelectorAll('#eco-kb .key')[62-48].click();
  const active = state.practice.active;
  check(phase('right') && active.calls[3].retry && !active.results[0].clean, 'Missing second chance');
  check($('#eco-count').textContent === 'Trecho 1 de 3', 'Echo count jumped ahead');
  check($('#eco-kb').getBoundingClientRect().bottom <= innerHeight + 1, 'Echo hides the piano');
  for (let index=1; index<4; index++) {
    await until(() => phase('respond'), 'No response period for phrase ' + (index+1));
    check(active.index === index, 'Wrong exercise after retry');
    check(!$('#eco-tip').disabled, 'The guide was carried into the next phrase');
    for (const chord of active.calls[index].phrase) {
      send(true, chord.notes);
      send(false, chord.notes);
    }
    check(phase('right'), 'Valid MIDI phrase was rejected');
  }
  await until(() => $('.echo-recap'), 'Missing round summary');
  check(!state.practice.active && state.practice.echoes === 1, 'Finished game was not cleared');
  check(active.results[3].recovered && $('.echo-done p').textContent.includes('2 de 3'), 'Recovery earned first-try credit');
  check(!$('.day-award') && state.streak.count === 1, 'Second activity earned another day');
  check(!state.daily.tasks.some(t => t.done), 'Unrelated song was marked complete');
  $('#eco-done').click();
  check($('#screen-home.active'), 'Round summary did not return home');

  let slides = 0;
  for (const [i, lesson] of KH.LESSONS.entries()) {
    show('intro', i);
    for (const [j, slide] of lesson.slides.entries()) {
      const name = `Lesson ${i+1}, step ${j+1}`;
      check($('#s-title').textContent === slide.title, name + ' has incorrect content');
      checkLayout(name);
      check($('#next').getBoundingClientRect().bottom <= innerHeight + 1, name + ' hides the Next button');
      if (slide.tryIt) {
        const buttons = document.querySelectorAll('#s-kb .key');
        for (const step of slide.tryIt) {
          if (lesson.id === 'c-major') {
            for (const m of [60,63,67]) buttons[m-48].click();
            check($('#s-detect').textContent.includes('Troque E♭ por E'), 'No guidance on a wrong third');
            buttons[64-48].click();
            check(!$('#next.success'), 'Extra pitch accepted');
            buttons[63-48].click();
          } else if (step.notes.length > 1) {
            for (const m of step.notes) buttons[m-48].click();
          } else {
            send(true, step.notes);
            send(false, step.notes);
          }
        }
        check($('#next.success'), name + ' could not be played');
      }
      $('#next').click();
      slides++;
    }
    check($('[data-mode="wait"]') && $('[data-mode="play"]'), 'Missing song controls for ' + lesson.id);
  }

  show('home');
  $('.d-task').click();
  await frame();
  const game = KH.currentGame;
  check(game?.running, 'Could not start practice');
  $('#g-pause').click();
  check(game.paused && !$('.pause-shade').hidden, 'Pause overlay not shown');
  $('#g-resume').click();
  check(!game.paused, 'Game did not resume');
  $('#g-back').click();
  check($('#screen-home.active') && !game.running, 'Practice did not close cleanly');

  let songs = 0;
  for (const { id } of KH.LIBRARY) {
    if (id.startsWith('exemplo-')) continue;
    show('song', { id });
    check($('#sg-memory'), 'Missing chord practice for ' + id);
    check($('#sg-wait') && $('#sg-play'), 'Missing practice controls for ' + id);
    songs++;
  }
  show('home');
  check(KH.Input.listeners.size === 1, 'An input listener survived navigation');
  return `${innerWidth}×${innerHeight} · ${slides} lesson steps · ${songs} song pages`;
}

async function run() {
  await app.whenReady();
  app.dock?.hide();
  const window = new BrowserWindow({
    show: false, width: 900, height: 620, useContentSize: true,
    webPreferences: {
      contextIsolation: true, sandbox: true, backgroundThrottling: false,
      // A partition without the "persist:" prefix is unique to this process.
      partition: 'interface-check', preload: path.resolve(__dirname, '../preload.js'),
    },
  });
  const contents = window.webContents;
  const errors = [];
  contents.on('console-message', event => {
    if (event.level === 'error') errors.push(event.message);
  });
  contents.session.setPermissionCheckHandler(() => false);
  contents.session.setPermissionRequestHandler((_wc, _type, respond) => respond(false));
  await window.loadFile(path.resolve(__dirname, '../index.html'));
  console.log(await contents.executeJavaScript(`(${checkInterface.toString()})()`));
  if (errors.length) throw new Error(errors.join('\n'));
}

run().then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
