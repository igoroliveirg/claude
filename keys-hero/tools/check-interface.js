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

  await KH.MidiLibrary.ready;
  await until(() => $('#screen-home.active'), 'Missing home screen');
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

  show('songs');
  $('#lib-genres').value = 'melody';
  $('#lib-genres').dispatchEvent(new Event('input'));
  while ($('#lib-more')) $('#lib-more').click();
  const melodies = KH.LIBRARY.filter(e => e.melody && !e.id.startsWith('exemplo-'));
  check(document.querySelectorAll('.lib-row').length === melodies.length &&
    melodies.every(e => $(`.lib-row[data-id="${e.id}"]`)), 'Incorrect melody filter');
  $('#lib-genres').value = 'all';
  $('#lib-genres').dispatchEvent(new Event('input'));

  // Select through the actual search result, including two charts that used
  // to collapse into the very same beginner game and two shared harmonies.
  for (const [id, first] of [
    ['no-one-alicia-keys', 'E'], ['demons-imagine-dragons', 'Eb'],
    ['london-bridge', 'G4'], ['mary-had-a-little-lamb', 'E4'],
  ]) {
    const entry = KH.LIBRARY.find(e => e.id === id);
    show('songs');
    $('#lib-q').value = entry.title;
    $('#lib-q').dispatchEvent(new Event('input'));
    await until(() => $(`.lib-row[data-id="${id}"]`), 'No search result for ' + id);
    $(`.lib-row[data-id="${id}"]`).click();
    check($('#sg-score span').textContent === first, 'Wrong preview for ' + id);
    $('#sg-preview').click();
    check($('#sg-score [aria-current]')?.textContent === first, 'No preview position for ' + id);
    $('#sg-preview').click();
    check(!$('#sg-score [aria-current]'), 'Preview did not stop for ' + id);
    for (const mode of ['wait', 'play']) {
      $('#sg-' + mode).click();
      await frame();
      const g = KH.currentGame;
      check(g?.lesson.id === id && g.mode === mode, 'Stale game for ' + id);
      check(g.backing.some(b => b.cue && b.notes && b.time < 0), 'Missing musical count-in for ' + id);
      g.update(0);
      check(!g.rec.length && !g.score && g.nextPending().i === 0, 'Demo scored for ' + id);
      check($('#g-line [aria-current]')?.textContent === first, 'Wrong player order for ' + id);
      checkLayout(mode + ' ' + id);
      $('#g-back').click();
      check(!g.running && !g.bus, 'Player survived navigation for ' + id);
    }
  }
  let songs = 0;
  for (const { id, melody } of KH.LIBRARY) {
    if (id.startsWith('exemplo-')) continue;
    show('song', { id });
    check($('#sg-memory'), 'Missing chord practice for ' + id);
    check($('#sg-preview') && $('#sg-score span'), 'Missing song preview for ' + id);
    if (melody) check($('[data-p="melody"][aria-pressed="true"]'), 'Melody not selected for ' + id);
    else check($('[data-k="0"][aria-pressed="true"]'), 'Key changed for ' + id);
    check($('#sg-wait') && $('#sg-play'), 'Missing practice controls for ' + id);
    songs++;
  }
  // Import an in-memory performance through the actual file input. Two
  // channels enter at different times and have different preview durations.
  const id = 'no-one-alicia-keys';
  const entry = KH.LIBRARY.find(e => e.id === id);
  const track = [0, 192, 0, 0, 193, 34, 0, 144, 64, 94, 96, 128, 64, 0,
    0, 145, 48, 82, 96, 129, 48, 0, 0, 144, 67, 90, 96, 128, 67, 0, 0, 255, 47, 0];
  const bytes = Uint8Array.of(77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
    77, 84, 114, 107, 0, 0, 0, track.length, ...track);
  show('song', { id });
  const transfer = new DataTransfer();
  transfer.items.add(new File([bytes], 'piano-e-baixo.mid'));
  $('#sg-file').files = transfer.files;
  $('#sg-file').dispatchEvent(new Event('change'));
  await until(() => $('#sg-part')?.value === 'midi', 'Missing MIDI exercise');
  check(KH.MidiLibrary.custom(id) && $('#sg-unlink'), 'Missing personal MIDI');
  check($('#sg-seek').max === '1.5', 'Incorrect MIDI duration');
  checkLayout('MIDI preview');
  $('#sg-part').value = 'midi-0-1';
  $('#sg-part').dispatchEvent(new Event('change'));
  $('#sg-solo').click();
  check($('#sg-seek').max === '0.5', 'The solo includes other tracks');
  $('#sg-preview').click();
  check($('#sg-preview').matches('[aria-pressed=true]'), 'Solo playback did not start');
  $('#sg-preview').click();
  $('#sg-part').value = 'midi-chords';
  $('#sg-part').dispatchEvent(new Event('change'));
  check(!$('#sg-solo') && $('#sg-score span'), 'Missing estimated chord practice');
  $('#sg-play').click();
  await frame();
  const session = KH.currentGame;
  check(session.lesson.song.midi && session.backing.length === 3, 'The game substituted a chart');
  checkLayout('MIDI game');
  $('#g-back').click();
  await KH.MidiLibrary.update(entry, null);
  show('song', { id });
  check(!$('#sg-part') && !$('#sg-seek'), 'Removed file is still active');
  show('home');
  check(KH.Input.listeners.size === 1, 'An input listener survived navigation');
  return `${innerWidth}×${innerHeight} · ${slides} lesson steps · ${songs} song pages`;
}

async function run() {
  await app.whenReady();
  const audio = process.argv.includes('--midi-audio');
  const { ipcMain } = require('electron');
  // Only the opt-in audio check reads the installed Mac arrangements. Both
  // checks run in memory and leave saved progress and personal imports alone.
  if (audio) {
    const root = path.join(app.getPath('appData'), 'Keys Hero');
    require('../midi-files')({ getPath: () => root }, ipcMain);
  } else ipcMain.on('midi:catalog', event => { event.returnValue = {}; });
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
  const check = audio ? require('./check-midi-audio') : checkInterface;
  console.log(await contents.executeJavaScript(`(${check.toString()})()`));
  if (errors.length) throw new Error(errors.join('\n'));
}

run().then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
