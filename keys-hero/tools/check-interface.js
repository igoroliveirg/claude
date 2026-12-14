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
  await new Promise(resolve => setTimeout(resolve, 1050));
  check($('.mem-results') && !state.memory.active, 'Round did not finish');
  check(state.memory.progress.C.hits === 1 && state.memory.progress.C.attempts === 3, 'Wrong recall score');
  check($('.mem-results #mem-again').textContent.includes('Repetir'), 'No retry after a hint');

  let slides = 0;
  for (const [i, lesson] of KH.LESSONS.entries()) {
    show('intro', i);
    for (const [j, slide] of lesson.slides.entries()) {
      const name = `Lesson ${i+1}, step ${j+1}`;
      check($('#s-title').textContent === slide.title, name + ' has incorrect content');
      checkLayout(name);
      check($('#next').getBoundingClientRect().bottom <= innerHeight + 1, name + ' hides the Next button');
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
  contents.session.setPermissionCheckHandler(() => false);
  contents.session.setPermissionRequestHandler((_wc, _type, respond) => respond(false));
  await window.loadFile(path.resolve(__dirname, '../index.html'));
  console.log(await contents.executeJavaScript(`(${checkInterface.toString()})()`));
}

run().then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
